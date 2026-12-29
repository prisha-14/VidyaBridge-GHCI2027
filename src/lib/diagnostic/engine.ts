import {
  ALL_BARRIERS,
  type BarrierType,
  type BeliefState,
  type BeliefVector,
  type DiagnosisStatus,
  type ExtractedCue,
  type LearningDnaRecord,
  type VariantType,
} from "@/types/domain";

/**
 * Counterfactual Learning Diagnostic Engine.
 *
 * Uses transparent Bayesian probability updates over 6 barrier hypotheses.
 * Likelihood weights below are expert-designed heuristic priors documented in
 * PROJECT_PLAN.md and explicitly intended for empirical calibration during the
 * Round 1 proposed pilot study (20-30 students).
 */

export const PROBE_VARIANTS: VariantType[] = [
  "telugu_parallel",
  "glossary_scaffold",
  "simplified_en",
  "visual_fbd",
  "step_decomposed",
  "math_isolated",
  "concept_contrast",
];

// Order matters for vector alignment: [VOCAB, LANG, CONCEPT, MATH, Q_COMP, VISUAL]
export const LIKELIHOOD_MATRIX: Record<
  Exclude<VariantType, "base_en">,
  { pass: BeliefVector; fail: BeliefVector }
> = {
  telugu_parallel: {
    pass: { VOCAB: 3.0, LANG: 3.0, CONCEPT: 0.25, MATH: 0.25, Q_COMP: 0.6, VISUAL: 0.8 },
    fail: { VOCAB: 0.2, LANG: 0.2, CONCEPT: 1.8, MATH: 1.8, Q_COMP: 1.4, VISUAL: 1.5 },
  },
  glossary_scaffold: {
    pass: { VOCAB: 4.0, LANG: 0.7, CONCEPT: 0.3, MATH: 0.3, Q_COMP: 0.5, VISUAL: 0.6 },
    fail: { VOCAB: 0.25, LANG: 1.9, CONCEPT: 1.3, MATH: 1.2, Q_COMP: 1.2, VISUAL: 1.2 },
  },
  simplified_en: {
    pass: { VOCAB: 0.8, LANG: 3.8, CONCEPT: 0.3, MATH: 0.3, Q_COMP: 1.6, VISUAL: 0.7 },
    fail: { VOCAB: 1.5, LANG: 0.25, CONCEPT: 1.4, MATH: 1.3, Q_COMP: 0.8, VISUAL: 1.3 },
  },
  visual_fbd: {
    pass: { VOCAB: 0.6, LANG: 0.6, CONCEPT: 0.25, MATH: 0.25, Q_COMP: 1.3, VISUAL: 4.0 },
    fail: { VOCAB: 1.0, LANG: 1.0, CONCEPT: 1.8, MATH: 1.6, Q_COMP: 1.2, VISUAL: 0.15 },
  },
  step_decomposed: {
    pass: { VOCAB: 0.7, LANG: 1.1, CONCEPT: 0.35, MATH: 0.5, Q_COMP: 3.8, VISUAL: 1.2 },
    fail: { VOCAB: 1.1, LANG: 1.0, CONCEPT: 1.8, MATH: 1.7, Q_COMP: 0.2, VISUAL: 1.1 },
  },
  math_isolated: {
    pass: { VOCAB: 1.2, LANG: 1.2, CONCEPT: 1.2, MATH: 0.15, Q_COMP: 1.1, VISUAL: 1.2 },
    fail: { VOCAB: 0.6, LANG: 0.6, CONCEPT: 0.9, MATH: 4.2, Q_COMP: 0.6, VISUAL: 0.6 },
  },
  concept_contrast: {
    pass: { VOCAB: 1.2, LANG: 1.2, CONCEPT: 0.18, MATH: 1.2, Q_COMP: 1.1, VISUAL: 1.2 },
    fail: { VOCAB: 0.5, LANG: 0.5, CONCEPT: 4.5, MATH: 0.6, Q_COMP: 0.6, VISUAL: 0.5 },
  },
};

// Weak baseline error-signature nudges (NEVER diagnostic by themselves!)
export const BASELINE_ERROR_NUDGES: Record<string, BeliefVector> = {
  added_friction: { VOCAB: 1.0, LANG: 1.1, CONCEPT: 1.4, MATH: 0.9, Q_COMP: 1.0, VISUAL: 1.3 },
  ignored_friction: { VOCAB: 1.3, LANG: 1.1, CONCEPT: 0.9, MATH: 0.8, Q_COMP: 1.3, VISUAL: 1.2 },
  stopped_at_net_force: { VOCAB: 0.9, LANG: 1.0, CONCEPT: 0.9, MATH: 1.3, Q_COMP: 1.5, VISUAL: 0.9 },
  multiplied_mass_force: { VOCAB: 0.8, LANG: 0.8, CONCEPT: 1.2, MATH: 1.5, Q_COMP: 0.9, VISUAL: 0.8 },
  inverted_ratio: { VOCAB: 0.8, LANG: 0.8, CONCEPT: 1.1, MATH: 1.6, Q_COMP: 0.9, VISUAL: 0.8 },
  assumed_zero_accel: { VOCAB: 1.0, LANG: 1.0, CONCEPT: 1.5, MATH: 0.9, Q_COMP: 1.0, VISUAL: 1.0 },
  heavier_faster_misconception: { VOCAB: 0.8, LANG: 0.8, CONCEPT: 1.6, MATH: 0.8, Q_COMP: 0.9, VISUAL: 0.9 },
  force_proportional_velocity: { VOCAB: 0.8, LANG: 0.8, CONCEPT: 1.6, MATH: 0.8, Q_COMP: 0.9, VISUAL: 0.9 },
};

const MAX_CUE_MULTIPLIER = 1.4; // Hard cap so self-reported text cannot override counterfactual tests
const MAX_PROBES = 3;
const MIN_PROBES_FOR_DIAGNOSIS = 2;

export function createUniformBelief(): BeliefVector {
  const v = 1 / ALL_BARRIERS.length;
  return {
    VOCAB: v,
    LANG: v,
    CONCEPT: v,
    MATH: v,
    Q_COMP: v,
    VISUAL: v,
  };
}

export function normalizeBelief(raw: BeliefVector): BeliefVector {
  const sum = ALL_BARRIERS.reduce((acc, k) => acc + Math.max(0.0001, raw[k]), 0);
  const out = {} as BeliefVector;
  for (const k of ALL_BARRIERS) {
    out[k] = Math.max(0.0001, raw[k]) / sum;
  }
  return out;
}

export function multiplyBelief(
  prior: BeliefVector,
  likelihood: BeliefVector
): BeliefVector {
  const raw = {} as BeliefVector;
  for (const k of ALL_BARRIERS) {
    raw[k] = prior[k] * likelihood[k];
  }
  return normalizeBelief(raw);
}

export function createInitialBeliefState(): BeliefState {
  const uniform = createUniformBelief();
  return {
    current: uniform,
    probesCompleted: 0,
    usedVariants: [],
    history: [
      {
        step: 0,
        label: "Uniform Prior",
        trigger: "No assumptions made before evidence is collected.",
        belief: uniform,
        deltaNote: "All 6 barriers start equally likely (16.7%).",
      },
    ],
    contradictoryFlag: false,
  };
}

/**
 * Deterministic lightweight cue extractor for English + Telugu student reasoning text.
 * Used always (and optionally augmented by Gemini when GEMINI_API_KEY is present).
 */
export function extractDeterministicCues(reasoningText: string): ExtractedCue[] {
  const text = reasoningText.trim().toLowerCase();
  if (!text) return [];
  const cues: ExtractedCue[] = [];

  // Vocabulary cues (English + Telugu)
  const vocabPatterns = [
    /net force/,
    /friction/,
    /meaning of/,
    /what is ['"]?net/,
    /didn'?t know what .* means/,
    /don'?t know .* term/,
    /అర్థం కాలేదు/,
    /అంటే ఏమిటి/,
    /పదం తెలియదు/,
    /తెలియలేదు/,
  ];
  if (vocabPatterns.some((re) => re.test(text))) {
    cues.push({
      kind: "explicit_term_confusion",
      phrase: reasoningText.trim().slice(0, 100),
      barrier: "VOCAB",
      weightMultiplier: 1.4,
      origin: "deterministic",
    });
  }

  // Language syntax cues
  if (/confusing sentence|hard english|long sentence|grammar|వాక్యం అర్థం/.test(text)) {
    cues.push({
      kind: "syntax_confusion",
      phrase: reasoningText.trim().slice(0, 100),
      barrier: "LANG",
      weightMultiplier: 1.35,
      origin: "deterministic",
    });
  }

  // Conceptual misconception cues
  if (/heavier .* faster|add both forces|bigger mass .* more accel|బరువైన.*వేగం|రెండు బలాలు కలప/.test(text)) {
    cues.push({
      kind: "misconception_statement",
      phrase: reasoningText.trim().slice(0, 100),
      barrier: "CONCEPT",
      weightMultiplier: 1.35,
      origin: "deterministic",
    });
  }

  // Math cues
  if (/divide|rearrange|equation|formula|algebra|unit|గణితం|సమీకరణం|భాగించ/.test(text)) {
    cues.push({
      kind: "math_difficulty",
      phrase: reasoningText.trim().slice(0, 100),
      barrier: "MATH",
      weightMultiplier: 1.35,
      origin: "deterministic",
    });
  }

  // Visual cues
  if (/picture|diagram|visual|direction|left.*right|imagine|పటం|దిశ|ఊహించ/.test(text)) {
    cues.push({
      kind: "visual_difficulty",
      phrase: reasoningText.trim().slice(0, 100),
      barrier: "VISUAL",
      weightMultiplier: 1.35,
      origin: "deterministic",
    });
  }

  // Cap at 1 dominant cue to prevent double-counting text mentions
  return cues.slice(0, 1);
}

export function applyBaselineAttempt(
  state: BeliefState,
  errorSignature: string | null | undefined,
  cues: ExtractedCue[],
  isCorrect: boolean
): BeliefState {
  if (isCorrect) {
    return {
      ...state,
      history: [
        ...state.history,
        {
          step: state.history.length,
          label: "Baseline Correct",
          trigger: "Solved unhinted English item on first attempt.",
          variantType: "base_en",
          isCorrect: true,
          belief: state.current,
          deltaNote: "No barrier intervention needed on this item.",
        },
      ],
    };
  }

  let updated = state.current;
  const notes: string[] = [];

  if (errorSignature && BASELINE_ERROR_NUDGES[errorSignature]) {
    updated = multiplyBelief(updated, BASELINE_ERROR_NUDGES[errorSignature]);
    notes.push(`Weak error-pattern signal (${errorSignature.replace(/_/g, " ")})`);
  }

  if (cues.length > 0) {
    const cue = cues[0];
    const capped = Math.min(MAX_CUE_MULTIPLIER, Math.max(1.0, cue.weightMultiplier));
    const cueVector: BeliefVector = {
      VOCAB: 1,
      LANG: 1,
      CONCEPT: 1,
      MATH: 1,
      Q_COMP: 1,
      VISUAL: 1,
    };
    cueVector[cue.barrier] = capped;
    updated = multiplyBelief(updated, cueVector);
    notes.push(`Explicit reasoning cue → ${cue.barrier} (×${capped.toFixed(1)}, capped)`);
  }

  return {
    ...state,
    current: updated,
    history: [
      ...state.history,
      {
        step: state.history.length,
        label: "Baseline Q0",
        trigger: "Answered unhinted English problem incorrectly.",
        variantType: "base_en",
        isCorrect: false,
        belief: updated,
        deltaNote:
          notes.length > 0
            ? `${notes.join(" · ")}. No diagnosis yet (0/2+ probes).`
            : "No strong prior nudge. Collecting controlled probe evidence (0/2+ probes).",
      },
    ],
  };
}

export function applyProbeOutcome(
  state: BeliefState,
  variantType: Exclude<VariantType, "base_en">,
  isCorrect: boolean,
  label?: string
): BeliefState {
  const row = LIKELIHOOD_MATRIX[variantType];
  const likelihood = isCorrect ? row.pass : row.fail;
  const updated = multiplyBelief(state.current, likelihood);
  const topBefore = rankBarriers(state.current)[0];
  const topAfter = rankBarriers(updated)[0];

  const prevTeluguPassed = state.history.some(
    (h) => h.variantType === "telugu_parallel" && h.isCorrect === true
  );
  const nowPhysicsFailed =
    (variantType === "concept_contrast" || variantType === "visual_fbd") &&
    !isCorrect;
  const contradictoryFlag =
    state.contradictoryFlag || (prevTeluguPassed && nowPhysicsFailed);

  const deltaPct = Math.round((updated[topAfter.barrier] - state.current[topAfter.barrier]) * 100);
  const sign = deltaPct >= 0 ? "+" : "";

  return {
    current: updated,
    probesCompleted: state.probesCompleted + 1,
    usedVariants: state.usedVariants.includes(variantType)
      ? state.usedVariants
      : [...state.usedVariants, variantType],
    contradictoryFlag,
    history: [
      ...state.history,
      {
        step: state.history.length,
        label: label ?? `Probe ${state.probesCompleted + 1}`,
        trigger: `${variantType.replace(/_/g, " ")} → ${isCorrect ? "Passed" : "Missed"}`,
        variantType,
        isCorrect,
        belief: updated,
        deltaNote: `${topAfter.barrier} moved to ${(topAfter.prob * 100).toFixed(1)}% (${sign}${deltaPct} pp)${
          topBefore.barrier !== topAfter.barrier
            ? `; overtook ${topBefore.barrier}`
            : ""
        }.`,
      },
    ],
  };
}

export function rankBarriers(
  belief: BeliefVector
): Array<{ barrier: BarrierType; prob: number }> {
  return ALL_BARRIERS.map((barrier) => ({ barrier, prob: belief[barrier] })).sort(
    (a, b) => b.prob - a.prob
  );
}

export function shannonEntropy(belief: BeliefVector): number {
  let h = 0;
  for (const k of ALL_BARRIERS) {
    const p = belief[k];
    if (p > 0) h -= p * Math.log2(p);
  }
  return h;
}

/**
 * Selects the next unused counterfactual probe that maximizes Expected Information Gain (EIG),
 * respecting regional-medium triage ergonomics (check Telugu parallel first when unused).
 */
export function selectNextProbe(
  state: BeliefState,
  availableVariants: VariantType[],
  priorSchoolLang: "te" | "en" | "bilingual" | "other" = "te"
): Exclude<VariantType, "base_en"> | null {
  const usable = availableVariants.filter(
    (v): v is Exclude<VariantType, "base_en"> =>
      v !== "base_en" && !state.usedVariants.includes(v)
  );
  if (usable.length === 0) return null;

  // Ergonomic triage rule for regional-language students: test native-language parallel first
  if (
    state.probesCompleted === 0 &&
    (priorSchoolLang === "te" || priorSchoolLang === "bilingual") &&
    usable.includes("telugu_parallel")
  ) {
    return "telugu_parallel";
  }

  // If Telugu passed and VOCAB vs LANG are both top candidates, isolate VOCAB cleanly with glossary scaffold
  const ranked = rankBarriers(state.current);
  const teluguPassed = state.history.some(
    (h) => h.variantType === "telugu_parallel" && h.isCorrect
  );
  if (
    teluguPassed &&
    usable.includes("glossary_scaffold") &&
    (ranked[0].barrier === "VOCAB" || ranked[0].barrier === "LANG") &&
    ranked[1].barrier === "LANG"
  ) {
    return "glossary_scaffold";
  }

  // If Telugu failed and VISUAL is still plausible, test Free-Body Diagram next
  const teluguFailed = state.history.some(
    (h) => h.variantType === "telugu_parallel" && h.isCorrect === false
  );
  if (
    teluguFailed &&
    usable.includes("visual_fbd") &&
    !state.usedVariants.includes("visual_fbd")
  ) {
    return "visual_fbd";
  }

  // General case: maximize Expected Information Gain via Shannon entropy reduction
  const currentH = shannonEntropy(state.current);
  let bestVariant: Exclude<VariantType, "base_en"> = usable[0];
  let bestGain = -Infinity;

  for (const variant of usable) {
    const row = LIKELIHOOD_MATRIX[variant];
    // Estimate P(pass) as dot product of belief and normalized pass-affinity
    let rawPassProb = 0;
    let rawFailProb = 0;
    for (const k of ALL_BARRIERS) {
      rawPassProb += state.current[k] * row.pass[k];
      rawFailProb += state.current[k] * row.fail[k];
    }
    const total = rawPassProb + rawFailProb;
    const pPass = total > 0 ? rawPassProb / total : 0.5;
    const pFail = 1 - pPass;

    const hPass = shannonEntropy(multiplyBelief(state.current, row.pass));
    const hFail = shannonEntropy(multiplyBelief(state.current, row.fail));
    const expectedGain = currentH - (pPass * hPass + pFail * hFail);

    if (expectedGain > bestGain) {
      bestGain = expectedGain;
      bestVariant = variant;
    }
  }

  return bestVariant;
}

export interface DiagnosisEvaluation {
  status: DiagnosisStatus;
  shouldContinueProbing: boolean;
  primaryBarrier: BarrierType | null;
  secondaryBarrier: BarrierType | null;
  confidence: number;
  margin: number;
  needsTeacherReview: boolean;
  reasonEn: string;
}

/**
 * Evaluates stopping & confidence gates.
 * Strictly forbids declaring any diagnosis from a single attempt (requires >= 2 probes).
 */
export function evaluateDiagnosis(
  state: BeliefState,
  baselineCorrect: boolean | undefined,
  maxProbes = MAX_PROBES
): DiagnosisEvaluation {
  if (baselineCorrect === true) {
    return {
      status: "no_barrier",
      shouldContinueProbing: false,
      primaryBarrier: null,
      secondaryBarrier: null,
      confidence: 1,
      margin: 1,
      needsTeacherReview: false,
      reasonEn: "Baseline English question was solved correctly without hints.",
    };
  }

  const ranked = rankBarriers(state.current);
  const top = ranked[0];
  const second = ranked[1];
  const margin = top.prob - second.prob;

  // Hard gate: never diagnose before >= 2 controlled probes
  if (state.probesCompleted < MIN_PROBES_FOR_DIAGNOSIS) {
    return {
      status: "insufficient",
      shouldContinueProbing: true,
      primaryBarrier: null,
      secondaryBarrier: null,
      confidence: top.prob,
      margin,
      needsTeacherReview: false,
      reasonEn: `Collecting evidence (${state.probesCompleted}/${MIN_PROBES_FOR_DIAGNOSIS} minimum probes complete). No barrier assigned yet.`,
    };
  }

  // High confidence probable barrier
  if (top.prob >= 0.65 && margin >= 0.18 && !state.contradictoryFlag) {
    return {
      status: "probable",
      shouldContinueProbing: false,
      primaryBarrier: top.barrier,
      secondaryBarrier: second.barrier,
      confidence: top.prob,
      margin,
      needsTeacherReview: false,
      reasonEn: `Strong converging evidence across ${state.probesCompleted} controlled probes (${(top.prob * 100).toFixed(1)}% vs ${(second.prob * 100).toFixed(1)}% runner-up).`,
    };
  }

  // Can we gather one more probe to sharpen certainty?
  if (state.probesCompleted < maxProbes) {
    return {
      status: "insufficient",
      shouldContinueProbing: true,
      primaryBarrier: top.barrier,
      secondaryBarrier: second.barrier,
      confidence: top.prob,
      margin,
      needsTeacherReview: false,
      reasonEn: `Evidence still separating ${top.barrier} (${(top.prob * 100).toFixed(1)}%) and ${second.barrier} (${(second.prob * 100).toFixed(1)}%). Running 1 more targeted probe.`,
    };
  }

  // Max probes reached — check tentative vs ambiguous/teacher review
  if (top.prob >= 0.48 && margin >= 0.12 && !state.contradictoryFlag) {
    return {
      status: "tentative",
      shouldContinueProbing: false,
      primaryBarrier: top.barrier,
      secondaryBarrier: second.barrier,
      confidence: top.prob,
      margin,
      needsTeacherReview: false,
      reasonEn: `Moderate confidence after ${state.probesCompleted} probes (${(top.prob * 100).toFixed(1)}%). Will verify with an independent problem.`,
    };
  }

  return {
    status: "ambiguous",
    shouldContinueProbing: false,
    primaryBarrier: top.barrier,
    secondaryBarrier: second.barrier,
    confidence: top.prob,
    margin,
    needsTeacherReview: true,
    reasonEn: state.contradictoryFlag
      ? `Mixed signals detected (e.g., solved the Telugu parallel yet missed a physics/visual check). Escalated for teacher review.`
      : `Top candidates remain too close (${top.barrier}: ${(top.prob * 100).toFixed(1)}%, ${second.barrier}: ${(second.prob * 100).toFixed(1)}%). Escalated for teacher review.`,
  };
}

/**
 * Decay confidence in a failed intervention's target barrier and elevate the secondary hypothesis.
 */
export function decayBarrierAfterFailedReassessment(
  state: BeliefState,
  failedBarrier: BarrierType
): BeliefState {
  const penalty: BeliefVector = {
    VOCAB: 1.15,
    LANG: 1.15,
    CONCEPT: 1.15,
    MATH: 1.15,
    Q_COMP: 1.15,
    VISUAL: 1.15,
  };
  penalty[failedBarrier] = 0.4;
  const updated = multiplyBelief(state.current, penalty);
  const top = rankBarriers(updated)[0];

  return {
    ...state,
    current: updated,
    contradictoryFlag: true,
    history: [
      ...state.history,
      {
        step: state.history.length,
        label: "Reassessment Missed",
        trigger: `Fresh English item missed after ${failedBarrier} intervention.`,
        isCorrect: false,
        belief: updated,
        deltaNote: `Confidence in ${failedBarrier} lowered. Re-checking ${top.barrier} (${(top.prob * 100).toFixed(1)}%) and prerequisite skills.`,
      },
    ],
  };
}

/**
 * Computes conservative Learning DNA updates using evidence-weighted moving steps.
 * Low evidence_count keeps changes visible as tentative rather than claiming instant mastery.
 */
export function computeDnaUpdates(
  current: LearningDnaRecord[],
  learnerId: string,
  sessionId: string,
  primaryBarrier: BarrierType | null,
  reassessmentCorrect: boolean | null,
  baselineCorrect: boolean
): LearningDnaRecord[] {
  const byDim = new Map<BarrierType, LearningDnaRecord>();
  for (const r of current) byDim.set(r.dimension, r);

  const now = new Date().toISOString();
  const next: LearningDnaRecord[] = [];

  for (const dim of ALL_BARRIERS) {
    const prev = byDim.get(dim) ?? {
      learnerId,
      dimension: dim,
      masteryScore: 50,
      evidenceCount: 0,
      updatedAt: now,
    };

    let delta = 0;
    let inc = 0;

    if (baselineCorrect) {
      delta = 4;
      inc = 1;
    } else if (primaryBarrier === dim) {
      if (reassessmentCorrect === true) {
        // Improved after targeted intervention — modest positive gain, NOT instant 100!
        delta = 14;
        inc = 1;
      } else if (reassessmentCorrect === false) {
        delta = -8;
        inc = 1;
      } else {
        delta = -6;
        inc = 1;
      }
    } else if (reassessmentCorrect === true) {
      // Other non-blocking dimensions showed supporting competency
      delta = 3;
      inc = 1;
    }

    const score = Math.max(10, Math.min(98, Math.round(prev.masteryScore + delta)));
    next.push({
      learnerId,
      dimension: dim,
      masteryScore: score,
      evidenceCount: prev.evidenceCount + inc,
      lastSessionId: inc > 0 ? sessionId : prev.lastSessionId,
      updatedAt: inc > 0 ? now : prev.updatedAt,
    });
  }

  return next;
}

/**
 * Generates an honest, plain-language "Why this diagnosis?" breakdown
 * strictly from observable session evidence and current posterior probabilities.
 * Never fabricates certainty or claims model accuracy.
 */
export function buildWhyThisDiagnosis(params: {
  beliefState: import("@/types/domain").BeliefState;
  diagnosisStatus: DiagnosisStatus;
  primaryBarrier: BarrierType | null;
  secondaryBarrier: BarrierType | null;
  baselineCorrect?: boolean;
  attempts?: Array<{
    stage: string;
    variantType?: VariantType;
    isCorrect: boolean;
    confidenceRating: number;
    reasoningText?: string;
    errorSignature?: string | null;
  }>;
}): import("@/types/domain").WhyDiagnosisReport {
  const { beliefState, diagnosisStatus, primaryBarrier, secondaryBarrier, baselineCorrect } = params;
  const attempts = params.attempts ?? [];
  const ranked = rankBarriers(beliefState.current);
  const top = ranked[0];
  const second = ranked[1];
  const margin = top.prob - second.prob;

  const supporting: string[] = [];
  const contradictory: string[] = [];
  const alternatives: string[] = [];

  if (baselineCorrect === true) {
    return {
      supportingEvidence: ["Solved the unhinted English baseline item correctly on the first attempt."],
      contradictoryEvidence: [],
      alternativeExplanations: ["A correct answer can occasionally happen from guessing; try a fresh equivalent item to confirm mastery."],
      remainingUncertainty: "Low on this single item, but broader mastery needs multiple independent checks.",
      recommendedNextAction: "Proceed to the next concept or try the fresh equivalent check.",
      confidenceLabel: "Strong (Heuristic)",
    };
  }

  for (const h of beliefState.history) {
    if (h.step === 0 || !h.variantType || h.variantType === "base_en") continue;
    const row = LIKELIHOOD_MATRIX[h.variantType];
    const likelihood = h.isCorrect ? row.pass : row.fail;
    const target = primaryBarrier ?? top.barrier;
    if (likelihood[target] >= 1.5) {
      supporting.push(
        `${h.label} (${h.variantType.replace(/_/g, " ")}) was ${h.isCorrect ? "passed" : "missed"} — increases likelihood of ${target}.`
      );
    } else if (likelihood[target] <= 0.6) {
      contradictory.push(
        `${h.label} (${h.variantType.replace(/_/g, " ")}) was ${h.isCorrect ? "passed" : "missed"} — works against ${target} alone.`
      );
    }
  }

  const guessedAttempt = attempts.some((a) => a.confidenceRating <= 1);
  if (guessedAttempt) {
    contradictory.push("Student marked at least one response as guessing / very unsure (confidence 1/5), which weakens single-item signal.");
  }
  if (beliefState.contradictoryFlag) {
    contradictory.push("Mixed signals detected across variants (for example, solved a language-supported check yet missed a physics or diagram check).");
  }

  for (const cand of ranked.slice(1, 3)) {
    alternatives.push(
      `${cand.barrier} remains at ${(cand.prob * 100).toFixed(1)}% (could coexist as a secondary barrier alongside ${primaryBarrier ?? top.barrier}).`
    );
  }
  if (secondaryBarrier && !alternatives.some((a) => a.startsWith(secondaryBarrier))) {
    alternatives.push(`${secondaryBarrier} is the closest competing explanation.`);
  }

  if (supporting.length === 0) {
    supporting.push("Still collecting controlled counterfactual checks — a single wrong answer cannot establish a cause.");
  }

  const uncertaintyText =
    diagnosisStatus === "insufficient"
      ? `Insufficient evidence (${beliefState.probesCompleted}/2+ minimum probes completed). No diagnosis assigned yet.`
      : diagnosisStatus === "ambiguous"
        ? `High uncertainty: top hypothesis (${top.barrier}: ${(top.prob * 100).toFixed(1)}%) and runner-up (${second.barrier}: ${(second.prob * 100).toFixed(1)}%) are too close or conflict. Model probabilities are heuristic priors, NOT proven accuracy.`
        : `Moderate margin (${(margin * 100).toFixed(1)} pp gap between ${(top.prob * 100).toFixed(1)}% and ${(second.prob * 100).toFixed(1)}%). Probabilities reflect heuristic likelihood weights pending empirical calibration in the proposed pilot (n = 20–30 students).`;

  const recommendedNextAction =
    diagnosisStatus === "insufficient"
      ? "Run the next single-factor controlled check before offering hints or corrective feedback."
      : diagnosisStatus === "ambiguous"
        ? "Escalate to Teacher Review to inspect attempt evidence and choose the right support — do not force a single automated label."
        : `Deliver targeted ${primaryBarrier ?? top.barrier} support, then confirm transfer on a fresh unhinted English question with different numbers.`;

  const confidenceLabel: import("@/types/domain").WhyDiagnosisReport["confidenceLabel"] =
    diagnosisStatus === "insufficient"
      ? "Insufficient"
      : diagnosisStatus === "ambiguous"
        ? "Uncertain / Mixed"
        : diagnosisStatus === "tentative"
          ? "Moderate"
          : "Strong (Heuristic)";

  return {
    supportingEvidence: supporting,
    contradictoryEvidence: contradictory,
    alternativeExplanations: alternatives,
    remainingUncertainty: uncertaintyText,
    recommendedNextAction,
    confidenceLabel,
  };
}

/**
 * Evaluates a student's "Teach It Back" explanation deterministically
 * (never penalizes grammar, accent, or English fluency!).
 * Checks physics concepts, inverse mass relationship, and common misconceptions in EN/TE/mixed.
 */
export function evaluateTeachBackDeterministic(
  transcript: string,
  inputMode: "text" | "voice" = "text"
): import("@/types/domain").TeachBackEvaluation {
  const t = transcript.toLowerCase();
  const concepts: string[] = [];
  const correct: string[] = [];
  const missing: string[] = [];
  const misconceptions: string[] = [];

  if (/force|బలం|push|నెట్ట|f_net|net force|ఫలిత బలం/.test(t)) {
    concepts.push("Net / Applied Force (బలం)");
  }
  if (/mass|ద్రవ్యరాశి|heavier|heavy|lighter|బరువ|బరువు|weight/.test(t)) {
    concepts.push("Mass / Heaviness (ద్రవ్యరాశి)");
  }
  if (/accel|త్వరణం|speed up|slow|వేగం మార|faster|slower|తక్కువ|ఎక్కువ/.test(t)) {
    concepts.push("Acceleration / Speed change (త్వరణం)");
  }
  if (/inertia|జడత్వం|resist|వ్యతిరేకి/.test(t)) {
    concepts.push("Inertia (జడత్వం)");
  }
  if (/friction|ఘర్షణ/.test(t)) {
    concepts.push("Friction (ఘర్షణ)");
  }
  if (/a\s*=\s*f\s*\/\s*m|f\s*=\s*m\s*[*·x]?\s*a|divide|భాగించ|inverse|విలోమ/.test(t)) {
    concepts.push("Inverse / Proportional relation (a = F/m)");
  }

  // Check core Newton's 2nd Law intuition: heavier -> smaller acceleration / slower to speed up
  const heavierSlower =
    /(heavier|more mass|bigger mass|larger mass|loaded|బరువైన|ఎక్కువ ద్రవ్యరాశి|బరువు పెరిగి).{0,45}(less|lower|smaller|slower|harder|decreas|half|తక్కువ|తగ్గుతుంది|నెమ్మది)/.test(t) ||
    /(less|smaller|తక్కువ).{0,35}(accel|త్వరణం).{0,35}(heavier|more mass|బరువ)/.test(t) ||
    /inverse|విలోమ/.test(t);

  const heavierFasterTrap =
    /(heavier|more mass|bigger mass|బరువైన|ఎక్కువ ద్రవ్యరాశి).{0,35}(faster|more accel|higher accel|bigger accel|వేగంగా|ఎక్కువ త్వరణం)/.test(t) &&
    !/not |never|doesn't|కాదు|ఎప్పుడూ/.test(t);

  const sameRateTrap =
    /(same accel|equal accel|no change in accel|ఒకే త్వరణం)/.test(t);

  if (heavierSlower) {
    correct.push("You correctly explained that larger mass leads to smaller acceleration for the same force.");
  }
  if (/(friction|ఘర్షణ).{0,35}(oppos|subtract|against|reduce|వ్యతిరేక|తీసివే)/.test(t)) {
    correct.push("You noted that opposing friction reduces the net force.");
  }
  if (/same force|ఒకే బలం|constant force/.test(t)) {
    correct.push("You kept the applied/net force fixed when comparing two masses.");
  }

  if (heavierFasterTrap) {
    misconceptions.push("Common misconception spotted: a heavier object does NOT accelerate faster under the same net force — greater mass means greater inertia, so acceleration decreases.");
  }
  if (sameRateTrap) {
    misconceptions.push("Two different masses do NOT have the same acceleration under the same force (a = F_net / m).");
  }

  if (!heavierSlower) {
    missing.push("State clearly what happens to acceleration when mass increases while force stays the same (it decreases).");
  }
  if (!/a\s*=\s*f\s*\/\s*m|f\s*=\s*m\s*[*·x]?\s*a|divide|భాగించ|inverse|విలోమ/.test(t)) {
    missing.push("Link your intuition to a = F_net / m (dividing the same force by a larger mass gives a smaller number).");
  }
  if (!/inertia|జడత్వం|resist/.test(t)) {
    missing.push("Optional bonus link: mention inertia (జడత్వం) — mass measures resistance to changing motion.");
  }

  return {
    conceptsMentioned: concepts,
    missingRelationships: missing,
    possibleMisconceptions: misconceptions,
    correctReasoning: correct,
    suggestedImprovementEn: heavierSlower
      ? "Strong intuition! Add one quick numerical example (20 N ÷ 5 kg = 4 m/s² vs 20 N ÷ 10 kg = 2 m/s²) to make your explanation airtight."
      : "Try starting with a real example: pushing an empty autorickshaw vs a loaded one with the exact same push — which picks up speed faster, and why?",
    suggestedImprovementTe: heavierSlower
      ? "చక్కని అవగాహన! ఒక చిన్న ఉదాహరణ జోడించండి: 20 N ÷ 5 kg = 4 మీ/సె², 20 N ÷ 10 kg = 2 మీ/సె²."
      : "ఒక నిజ జీవిత ఉదాహరణతో చెప్పండి: ఒకే బలంతో ఖాళీ ఆటోను, బరువైన ఆటోను నెడితే ఏది త్వరగా వేగం పుంజుకుంటుంది?",
    fluencyNotice: "Graded purely on physics concepts and relationships — grammar, spelling, accent, and Telugu/English code-switching are never penalized.",
    speechUncertaintyNote:
      inputMode === "voice"
        ? "Voice transcript was produced by your browser's speech recognition; please verify technical terms like 'acceleration' or 'త్వరణం' before relying on this feedback so recognition errors aren't confused with physics gaps."
        : undefined,
    generationOrigin: "curated",
  };
}
