import { describe, expect, it } from "vitest";
import {
  buildNetForceOptions,
  classifyErrorSignature,
  generateFreshNetForceParams,
  normalizeToSI,
  solveNetForceAccel,
  verifyQuestionVariant,
} from "@/lib/physics/verifier";
import { SEED_QUESTIONS } from "@/lib/data/seed";

describe("Deterministic Physics Verifier", () => {
  it("computes net force and acceleration accurately", () => {
    const res = solveNetForceAccel({ massKg: 5, pushForceN: 30, frictionForceN: 10 });
    expect(res.netForceN).toBe(20);
    expect(res.accelMs2).toBe(4);
    expect(res.direction).toBe("right");

    // Friction never accelerates backward past zero
    const staticCase = solveNetForceAccel({ massKg: 5, pushForceN: 8, frictionForceN: 12 });
    expect(staticCase.netForceN).toBe(0);
    expect(staticCase.accelMs2).toBe(0);
    expect(staticCase.direction).toBe("stationary");
  });

  it("normalizes SI units properly", () => {
    expect(normalizeToSI(500, "g")).toEqual({ value: 0.5, siUnit: "kg" });
    expect(normalizeToSI(2, "kN")).toEqual({ value: 2000, siUnit: "N" });
    expect(normalizeToSI(4, "m/s2")).toEqual({ value: 4, siUnit: "m/s²" });
  });

  it("classifies distractor error signatures deterministically", () => {
    const params = { family: "net_force_accel" as const, massKg: 5, pushForceN: 30, frictionForceN: 10 };
    expect(classifyErrorSignature(params, undefined, 8)).toBe("added_friction");
    expect(classifyErrorSignature(params, undefined, 6)).toBe("ignored_friction");
    expect(classifyErrorSignature(params, undefined, 20)).toBe("stopped_at_net_force");
    expect(classifyErrorSignature(params, undefined, 4)).toBeNull();
  });

  it("passes all seeded curated questions and rejects hallucinated variants", () => {
    for (const q of SEED_QUESTIONS) {
      expect(q.verifierStatus).toBe("passed");
    }

    const base = SEED_QUESTIONS.find((q) => q.id === "q_n2_base")!;
    const hallucinated = {
      ...base,
      id: "q_bad",
      role: "counterfactual_probe" as const,
      variantType: "telugu_parallel" as const,
      parentTemplateId: base.id,
      numericAnswer: 7, // Wrong! Should be 4
    };
    const res = verifyQuestionVariant(hallucinated, base);
    expect(res.status).toBe("rejected");
    expect(res.log.some((c) => !c.passed && c.name.includes("Expected answer invariance"))).toBe(true);

    const driftedMass = {
      ...base,
      id: "q_drift",
      variantType: "simplified_en" as const,
      parentTemplateId: base.id,
      params: { ...base.params, massKg: 8 },
    };
    expect(verifyQuestionVariant(driftedMass, base).status).toBe("rejected");
  });

  it("generates fresh integer-friendly reassessment problems with distinct distractors", () => {
    const fresh = generateFreshNetForceParams({ massKg: 5, pushForceN: 30, frictionForceN: 10 });
    expect(Number.isInteger(fresh.accelMs2)).toBe(true);
    const { options, correctOptionId } = buildNetForceOptions(fresh);
    expect(options).toHaveLength(4);
    const correctOpt = options.find((o) => o.id === correctOptionId);
    expect(correctOpt?.numericValue).toBe(fresh.accelMs2);
    expect(new Set(options.map((o) => o.numericValue)).size).toBe(4);
  });

  it("ensures every seeded lesson supports the minimum 2-probe diagnostic gate", () => {
    for (const lessonId of ["lesson_newton_2nd", "lesson_newton_1st", "lesson_newton_3rd"]) {
      const probes = SEED_QUESTIONS.filter(
        (q) => q.lessonId === lessonId && q.role === "counterfactual_probe"
      );
      const uniqueVariants = new Set(probes.map((q) => q.variantType));
      expect(uniqueVariants.size).toBeGreaterThanOrEqual(3);
      expect(probes.every((q) => q.verifierStatus === "passed")).toBe(true);
    }
  });
});
