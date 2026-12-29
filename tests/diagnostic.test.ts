import { describe, expect, it } from "vitest";
import {
  applyBaselineAttempt,
  applyProbeOutcome,
  buildWhyThisDiagnosis,
  computeDnaUpdates,
  createInitialBeliefState,
  decayBarrierAfterFailedReassessment,
  evaluateDiagnosis,
  evaluateTeachBackDeterministic,
  extractDeterministicCues,
  selectNextProbe,
} from "@/lib/diagnostic/engine";

describe("Counterfactual Learning Diagnostic Engine", () => {
  it("never assigns a diagnosis after a single wrong baseline response", () => {
    const s0 = createInitialBeliefState();
    const cues = extractDeterministicCues("net force అర్థం కాలేదు");
    const s1 = applyBaselineAttempt(s0, "added_friction", cues, false);
    const eval1 = evaluateDiagnosis(s1, false);
    expect(eval1.status).toBe("insufficient");
    expect(eval1.shouldContinueProbing).toBe(true);
    expect(eval1.primaryBarrier).toBeNull();
  });

  it("diagnoses Lakshmi as PROBABLE VOCAB (83.1%) from 8 m/s² after 2 probes", () => {
    let s = createInitialBeliefState();
    const cues = extractDeterministicCues("net force మరియు friction అంటే అర్థం కాలేదు");
    s = applyBaselineAttempt(s, "added_friction", cues, false);
    expect(s.current.VOCAB * 100).toBeCloseTo(19.7, 0);

    // Probe 1 selector picks Telugu parallel first for Telugu-medium learner
    expect(selectNextProbe(s, ["telugu_parallel", "glossary_scaffold", "visual_fbd", "concept_contrast"], "te")).toBe(
      "telugu_parallel"
    );
    s = applyProbeOutcome(s, "telugu_parallel", true);
    expect(s.current.VOCAB * 100).toBeCloseTo(43.2, 0);
    expect(evaluateDiagnosis(s, false).shouldContinueProbing).toBe(true);

    // Probe 2 isolates VOCAB vs LANG via glossary scaffold
    expect(selectNextProbe(s, ["telugu_parallel", "glossary_scaffold", "visual_fbd", "concept_contrast"], "te")).toBe(
      "glossary_scaffold"
    );
    s = applyProbeOutcome(s, "glossary_scaffold", true);
    expect(s.current.VOCAB * 100).toBeCloseTo(83.1, 0);
    expect(s.current.LANG * 100).toBeCloseTo(11.4, 0);

    const d = evaluateDiagnosis(s, false);
    expect(d.status).toBe("probable");
    expect(d.primaryBarrier).toBe("VOCAB");
    expect(d.needsTeacherReview).toBe(false);
  });

  it("diagnoses Rahul as PROBABLE CONCEPT (87.5%) from the exact same 8 m/s² answer", () => {
    let s = createInitialBeliefState();
    s = applyBaselineAttempt(s, "added_friction", [], false);
    s = applyProbeOutcome(s, "telugu_parallel", false);
    expect(s.current.VOCAB * 100).toBeCloseTo(2.5, 0);

    s = applyProbeOutcome(s, "visual_fbd", false);
    expect(s.current.VISUAL * 100).toBeCloseTo(3.1, 0);
    expect(evaluateDiagnosis(s, false).shouldContinueProbing).toBe(true);

    s = applyProbeOutcome(s, "concept_contrast", false);
    expect(s.current.CONCEPT * 100).toBeCloseTo(87.5, 0);

    const d = evaluateDiagnosis(s, false);
    expect(d.status).toBe("probable");
    expect(d.primaryBarrier).toBe("CONCEPT");
  });

  it("diagnoses Priya as PROBABLE VISUAL (71.5%) from the exact same 8 m/s² answer", () => {
    let s = createInitialBeliefState();
    s = applyBaselineAttempt(s, "added_friction", [], false);
    s = applyProbeOutcome(s, "telugu_parallel", false);
    expect(selectNextProbe(s, ["telugu_parallel", "visual_fbd", "concept_contrast"], "bilingual")).toBe(
      "visual_fbd"
    );
    s = applyProbeOutcome(s, "visual_fbd", true);
    expect(s.current.VISUAL * 100).toBeCloseTo(71.5, 0);

    const d = evaluateDiagnosis(s, false);
    expect(d.status).toBe("probable");
    expect(d.primaryBarrier).toBe("VISUAL");
  });

  it("escalates contradictory evidence to AMBIGUOUS teacher review instead of forcing a label", () => {
    let s = createInitialBeliefState();
    s = applyBaselineAttempt(s, "added_friction", [], false);
    s = applyProbeOutcome(s, "telugu_parallel", true);
    s = applyProbeOutcome(s, "visual_fbd", false);
    s = applyProbeOutcome(s, "concept_contrast", false);

    const d = evaluateDiagnosis(s, false);
    expect(d.status).toBe("ambiguous");
    expect(d.needsTeacherReview).toBe(true);
    expect(s.current.CONCEPT * 100).toBeCloseTo(42.2, 0);
  });

  it("lowers barrier confidence on failed reassessment and conservatively updates Learning DNA", () => {
    let s = createInitialBeliefState();
    s = applyBaselineAttempt(s, "added_friction", [], false);
    s = applyProbeOutcome(s, "telugu_parallel", true);
    s = applyProbeOutcome(s, "glossary_scaffold", true);
    const before = s.current.VOCAB;
    s = decayBarrierAfterFailedReassessment(s, "VOCAB");
    expect(s.current.VOCAB).toBeLessThan(before);
    expect(s.contradictoryFlag).toBe(true);

    const dna = computeDnaUpdates([], "l1", "s1", "VOCAB", true, false);
    const vocab = dna.find((d) => d.dimension === "VOCAB");
    expect(vocab?.masteryScore).toBe(64); // 50 + 14 conservative gain
    expect(vocab?.evidenceCount).toBe(1);
  });

  it("builds transparent Why-This-Diagnosis reports including guessing & contradictory signals", () => {
    let s = createInitialBeliefState();
    s = applyBaselineAttempt(s, "added_friction", [], false);
    s = applyProbeOutcome(s, "telugu_parallel", true);
    s = applyProbeOutcome(s, "visual_fbd", false);
    s = applyProbeOutcome(s, "concept_contrast", false);
    const ev = evaluateDiagnosis(s, false);

    const report = buildWhyThisDiagnosis({
      beliefState: s,
      diagnosisStatus: ev.status,
      primaryBarrier: ev.primaryBarrier,
      secondaryBarrier: ev.secondaryBarrier,
      baselineCorrect: false,
      attempts: [{ stage: "baseline", isCorrect: false, confidenceRating: 1 }],
    });

    expect(report.confidenceLabel).toBe("Uncertain / Mixed");
    expect(report.contradictoryEvidence.length).toBeGreaterThanOrEqual(2);
    expect(report.alternativeExplanations.length).toBeGreaterThanOrEqual(2);
    expect(report.remainingUncertainty).toMatch(/NOT proven accuracy/i);
  });

  it("evaluates bilingual Teach-It-Back explanations without penalizing fluency", () => {
    const goodTe = evaluateTeachBackDeterministic(
      "ఒకే బలంతో బరువైన ఆటోను నెడితే త్వరణం తక్కువ ఉంటుంది. a = F/m కాబట్టి.",
      "voice"
    );
    expect(goodTe.conceptsMentioned.length).toBeGreaterThanOrEqual(3);
    expect(goodTe.correctReasoning.length).toBeGreaterThanOrEqual(1);
    expect(goodTe.possibleMisconceptions).toHaveLength(0);
    expect(goodTe.speechUncertaintyNote).toBeTruthy();
    expect(goodTe.fluencyNotice).toMatch(/never penalized/i);

    const misconception = evaluateTeachBackDeterministic(
      "A heavier cart accelerates faster when pushed with the same force.",
      "text"
    );
    expect(misconception.possibleMisconceptions.length).toBeGreaterThanOrEqual(1);
    expect(misconception.speechUncertaintyNote).toBeUndefined();
  });

  it("recalculates What-If scenarios dynamically when a single probe flips", () => {
    let base = createInitialBeliefState();
    base = applyBaselineAttempt(base, "added_friction", [], false);

    // Scenario A: Telugu FAIL + Visual PASS → VISUAL
    const scenarioA = applyProbeOutcome(applyProbeOutcome(base, "telugu_parallel", false), "visual_fbd", true);
    expect(evaluateDiagnosis(scenarioA, false).primaryBarrier).toBe("VISUAL");

    // Flip ONLY visual_fbd from PASS → FAIL + add concept_contrast FAIL → CONCEPT
    const scenarioB = applyProbeOutcome(
      applyProbeOutcome(applyProbeOutcome(base, "telugu_parallel", false), "visual_fbd", false),
      "concept_contrast",
      false
    );
    expect(evaluateDiagnosis(scenarioB, false).primaryBarrier).toBe("CONCEPT");

    // Flip ONLY telugu_parallel from FAIL → PASS with visual_fbd FAIL → AMBIGUOUS (Teacher Review)
    const scenarioC = applyProbeOutcome(
      applyProbeOutcome(applyProbeOutcome(base, "telugu_parallel", true), "visual_fbd", false),
      "concept_contrast",
      false
    );
    expect(evaluateDiagnosis(scenarioC, false).needsTeacherReview).toBe(true);
  });
});
