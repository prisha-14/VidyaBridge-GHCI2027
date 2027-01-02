import { describe, expect, it } from "vitest";
import { findSubjectAdapterV2, isInstructionalNonQuestion } from "../src/lib/subjects/registry";
import { sanitizeProbeForClient } from "../src/lib/db/diagnose-store";
import { VIDYA_COPY, friendlyStageIntro } from "../src/lib/i18n/vidya-copy";
import { runGenericDiagnosis } from "../src/lib/diagnostic/generic-engine";
import { understandQuestion } from "../src/lib/diagnostic/question-understanding";

describe("Student-Friendly Solvable Variants & Usability Guarantees", () => {
  const prompts = [
    { text: "A 5 kg cart pushed with 30 N right and 10 N friction left. Find acceleration.", lang: "en" as const },
    { text: "4 కిలోగ్రాముల బ్లాక్‌పై 28 న్యూటన్ల బలం మరియు 8 న్యూటన్ల ఘర్షణ పనిచేస్తున్నాయి. త్వరణం ఎంత?", lang: "te" as const },
    { text: "24 V battery కి 6 Ω resistor connect చేస్తే current ఎంత?", lang: "mixed" as const },
    { text: "Solve for x: 5x - 7 = 18", lang: "en" as const },
    { text: "A bus travels 180 km in 3 hours. Find average speed.", lang: "en" as const },
    { text: "400 లో 15 శాతం ఎంత?", lang: "te" as const },
    { text: "Calculate 84 / 7", lang: "en" as const },
  ];

  it("NEVER produces internal diagnostic instructions as student-facing questions across all 6 adapters", () => {
    for (const p of prompts) {
      const adapter = findSubjectAdapterV2(p.text);
      expect(adapter, p.text).not.toBeNull();
      const variants = adapter!.generateVariants(p.text, p.lang);
      expect(variants.length, p.text).toBeGreaterThanOrEqual(2);

      for (const v of variants) {
        expect(isInstructionalNonQuestion(v.questionText), `Bad prompt in ${adapter!.id}/${v.id}: ${v.questionText}`).toBe(false);
        expect(v.studentFriendlyInstruction.length).toBeGreaterThan(5);
        expect(v.studentFriendlyInstructionTe.length).toBeGreaterThan(5);
        if (v.answerType === "numeric") {
          expect(typeof v.expectedAnswer).toBe("number");
        }
        // Sanitized client payload MUST hide expectedAnswer and internal objective from main fields
        const safe = sanitizeProbeForClient(v) as Record<string, unknown>;
        expect(safe.expectedAnswer).toBeUndefined();
        expect(safe.diagnosticObjective).toBeUndefined();
        expect(safe.targetHypothesis).toBeUndefined();
      }
    }
  });

  it("attaches real diagram specs and accessible alt text on visual checks & glossaries on vocabulary checks", () => {
    const ohm = findSubjectAdapterV2("24 V battery and 6 Ω resistor")!;
    const ohmVars = ohm.generateVariants("24 V battery and 6 Ω resistor", "en");
    const vis = ohmVars.find((v) => v.kind === "diagram_representation");
    expect(vis?.diagramData?.kind).toBe("circuit");
    expect(vis?.accessibleDescription).toMatch(/circuit/i);

    const vocab = ohmVars.find((v) => v.kind === "vocabulary_support");
    expect(vocab?.supportingGlossary?.length).toBeGreaterThanOrEqual(2);
    expect(vocab?.questionText).toMatch(/24/);
    expect(vocab?.questionText).toMatch(/6/);

    const newton = findSubjectAdapterV2("5 kg block pushed 30 N friction 10 N")!;
    const nVis = newton.generateVariants("5 kg block pushed 30 N friction 10 N", "en").find((v) => v.kind === "diagram_representation");
    expect(nVis?.diagramData?.kind).toBe("fbd");
    expect(nVis?.accessibleDescription).toMatch(/5 kg/);
  });

  it("keeps open-ended geometry, graph, and science questions as real text prompts (never numeric instructional errors)", async () => {
    for (const q of [
      "Find the missing angle in a right triangle with one angle 35 degrees.",
      "Looking at a distance-time graph with a flat horizontal line, what is the speed?",
      "Why does osmosis occur across a semi-permeable membrane?",
    ]) {
      const u = await understandQuestion({ questionText: q, useAi: false });
      const out = runGenericDiagnosis({ understood: u, probes: [] });
      const p = out.nextRecommendedProbe;
      expect(p, q).not.toBeNull();
      expect(isInstructionalNonQuestion(p!.questionText), q).toBe(false);
      expect(p!.answerType).toBe("text");
    }
  });

  it("locks tested language checks & ships complete friendly EN/TE/Bilingual UI copy", () => {
    const ohm = findSubjectAdapterV2("24 V battery and 6 Ω resistor")!;
    const teCheck = ohm.generateVariants("24 V battery and 6 Ω resistor", "te").find((v) => v.kind === "english_equivalent");
    expect(teCheck?.lockTestedLanguage).toBe(true);
    expect(teCheck?.language).toBe("en");

    expect(VIDYA_COPY.te.submitAnswer).toBe("సమాధానం ఇవ్వండి");
    expect(VIDYA_COPY.te.stillStuck).toBe("నాకు ఇంకా అర్థం కాలేదు");
    expect(VIDYA_COPY.en.gentleMissingAnswer).toMatch(/Take your time/i);
    expect(friendlyStageIntro("telugu_equivalent", "en")).toMatch(/Telugu/i);
  });
});
