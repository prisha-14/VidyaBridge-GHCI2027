import { describe, expect, it } from "vitest";
import { findSubjectAdapter, SUPPORTED_VALIDATOR_MATRIX } from "../src/lib/subjects/adapters";
import { detectQuestionLanguage, processDynamicQuestion } from "../src/lib/questions/pipeline";

describe("SubjectAdapter Registry & 18+ Unseen Multilingual Questions", () => {
  it("exposes all 5 deterministic adapters and keeps physics Bayesian scoped strictly to Newton's 2nd Law", () => {
    expect(SUPPORTED_VALIDATOR_MATRIX).toHaveLength(5);
    const n2 = SUPPORTED_VALIDATOR_MATRIX.find((m) => m.id === "newtons_second_law");
    expect(n2?.physicsBayesianApplicable).toBe(true);
    for (const m of SUPPORTED_VALIDATOR_MATRIX.filter((x) => x.id !== "newtons_second_law")) {
      expect(m.physicsBayesianApplicable).toBe(false);
    }
  });

  // 1-4: Newton's Second Law (EN, TE, mixed, changed values + grams/kN)
  it("solves unseen English, Telugu, mixed & Romanised Newton's 2nd Law questions dynamically", async () => {
    const q1 = await processDynamicQuestion({
      questionText: "A 10 kg box is pushed with 45 N right and friction is 15 N left. Find acceleration.",
      useAi: false,
    });
    expect(q1.detectedLanguage).toBe("en");
    expect(q1.validationStatus).toBe("deterministically_verified");
    expect(q1.expectedAnswer).toBe(3);
    expect(q1.expectedUnit).toBe("m/s²");
    expect(q1.physicsBayesianApplicable).toBe(true);

    const q2 = await processDynamicQuestion({
      questionText: "4 కిలోగ్రాముల బ్లాక్‌పై 28 న్యూటన్ల బలం మరియు 8 న్యూటన్ల ఘర్షణ పనిచేస్తున్నాయి. త్వరణం ఎంత?",
      useAi: false,
    });
    expect(q2.detectedLanguage).toBe("te");
    expect(q2.validationStatus).toBe("deterministically_verified");
    expect(q2.expectedAnswer).toBe(5);
    expect(q2.diagnosticFocus[0]).toMatch(/Telugu/i);

    const q3 = await processDynamicQuestion({
      questionText: "8 kg cart మీద 50 N push force మరియు 10 N friction ఉంది. acceleration ఎంత?",
      useAi: false,
    });
    expect(q3.detectedLanguage).toBe("mixed");
    expect(q3.validationStatus).toBe("deterministically_verified");
    expect(q3.expectedAnswer).toBe(5);

    const q4 = await processDynamicQuestion({
      questionText: "500 g mass pai 4 N balam మరియు 1 N garshana unte tvaranam entha?",
      useAi: false,
    });
    expect(q4.validationStatus).toBe("deterministically_verified");
    expect(q4.expectedAnswer).toBe(6); // (4 - 1) / 0.5 kg = 6 m/s²
  });

  // 5-8: Ohm's Law (I, V, R, Telugu units)
  it("solves unseen Ohm's Law questions in English, Telugu, and mixed forms", async () => {
    const q5 = await processDynamicQuestion({
      questionText: "A 18 V source is connected across a 6 Ω resistor. What is the current?",
      useAi: false,
    });
    expect(q5.adapterId).toBe("ohms_law");
    expect(q5.validationStatus).toBe("deterministically_verified");
    expect(q5.expectedAnswer).toBe(3);
    expect(q5.expectedUnit).toBe("A");
    expect(q5.physicsBayesianApplicable).toBe(false);

    const q6 = await processDynamicQuestion({
      questionText: "24 వోల్ట్ల బ్యాటరీకి 8 ఓమ్ల నిరోధం కనెక్ట్ చేస్తే విద్యుత్ ప్రవాహం ఎంత?",
      useAi: false,
    });
    expect(q6.detectedLanguage).toBe("te");
    expect(q6.adapterId).toBe("ohms_law");
    expect(q6.validationStatus).toBe("deterministically_verified");
    expect(q6.expectedAnswer).toBe(3);

    const q7 = await processDynamicQuestion({
      questionText: "If current is 250 mA through a 2 kΩ resistor, find voltage.",
      useAi: false,
    });
    expect(q7.expectedAnswer).toBe(500);
    expect(q7.expectedUnit).toBe("V");

    const q8 = await processDynamicQuestion({
      questionText: "A 15 V supply drives 3 A current. Calculate resistance.",
      useAi: false,
    });
    expect(q8.expectedAnswer).toBe(5);
    expect(q8.expectedUnit).toBe("Ω");
  });

  // 9-11: Linear Equations (changed coefficients, negative b, Telugu framing)
  it("solves unseen linear equations dynamically", async () => {
    const q9 = await processDynamicQuestion({ questionText: "Solve 5x - 7 = 18", useAi: false });
    expect(q9.adapterId).toBe("linear_equations");
    expect(q9.validationStatus).toBe("deterministically_verified");
    expect(q9.expectedAnswer).toBe(5);

    const q10 = await processDynamicQuestion({ questionText: "x విలువ కనుగొనండి: 7x + 4 = 32", useAi: false });
    // Single math variable "x" keeps language classified as Telugu so we focus on Telugu maths wording
    expect(q10.detectedLanguage).toBe("te");
    expect(q10.diagnosticFocus[0]).toMatch(/Telugu/i);
    expect(q10.expectedAnswer).toBe(4);

    const q11 = await processDynamicQuestion({ questionText: "Find x: 2x + 9 = 25", useAi: false });
    expect(q11.expectedAnswer).toBe(8);
  });

  // 12-14: Speed, Distance & Time (EN, TE, min conversion + distance solve)
  it("solves unseen speed, distance & time questions in English and Telugu", async () => {
    const q12 = await processDynamicQuestion({
      questionText: "A train covers 210 km in 3 hours. What is its speed?",
      useAi: false,
    });
    expect(q12.adapterId).toBe("speed_distance_time");
    expect(q12.validationStatus).toBe("deterministically_verified");
    expect(q12.expectedAnswer).toBe(70);
    expect(q12.expectedUnit).toBe("km/h");

    const q13 = await processDynamicQuestion({
      questionText: "ఒక కారు 2 గంటలలో 150 కి.మీ దూరం ప్రయాణిస్తుంది. దాని వేగం ఎంత?",
      useAi: false,
    });
    expect(q13.detectedLanguage).toBe("te");
    expect(q13.expectedAnswer).toBe(75);
    expect(q13.expectedUnit).toBe("km/h");

    const q14 = await processDynamicQuestion({
      questionText: "A runner moves 400 m in 50 s. Calculate speed.",
      useAi: false,
    });
    expect(q14.expectedAnswer).toBe(8);
    expect(q14.expectedUnit).toBe("m/s");
  });

  // 15-17: Basic Percentages (EN, Telugu, ratio out of)
  it("solves unseen percentage questions dynamically", async () => {
    const q15 = await processDynamicQuestion({ questionText: "What is 18% of 500?", useAi: false });
    expect(q15.adapterId).toBe("basic_percentage");
    expect(q15.expectedAnswer).toBe(90);

    const q16 = await processDynamicQuestion({ questionText: "400 లో 15 శాతం ఎంత?", useAi: false });
    expect(q16.detectedLanguage).toBe("te");
    expect(q16.expectedAnswer).toBe(60);

    const q17 = await processDynamicQuestion({ questionText: "A student scored 36 out of 48. Find percentage.", useAi: false });
    expect(q17.expectedAnswer).toBe(75);
    expect(q17.expectedUnit).toBe("%");
  });

  // 18-22: Edge cases — missing info, bad zero denominator, ambiguous, Romanised TE, unsupported subjects
  it("handles missing info, zero denominators, ambiguous inputs, and unsupported subjects honestly", async () => {
    const missingForce = await processDynamicQuestion({
      questionText: "A 5 kg object accelerates on a floor. What is its acceleration?",
      useAi: false,
    });
    expect(missingForce.validationStatus).toBe("requires_review");
    expect(missingForce.expectedAnswer).toBeUndefined();

    const zeroResistor = await processDynamicQuestion({
      questionText: "A 10 V battery is connected to a 0 Ω resistor. Find current.",
      useAi: false,
    });
    expect(zeroResistor.validationStatus).toBe("requires_review");

    const ambiguousPct = await processDynamicQuestion({
      questionText: "Explain what percentage means in exams.",
      useAi: false,
    });
    expect(ambiguousPct.validationStatus).toBe("requires_review");

    expect(detectQuestionLanguage("Oka vasthuvu pai balam unte tvaranam entha?")).toBe("te_romanized");

    const chem = await processDynamicQuestion({
      questionText: "Balance the chemical equation for photosynthesis using CO2 and H2O.",
      useAi: false,
    });
    expect(chem.adapterId).toBeNull();
    expect(chem.validationStatus).toBe("explanation_only");
    expect(chem.physicsBayesianApplicable).toBe(false);
    expect(chem.warning).toMatch(/No deterministic validator/i);

    const cs = await processDynamicQuestion({
      questionText: "What is the time complexity of binary search on a sorted array?",
      useAi: false,
    });
    expect(findSubjectAdapter(cs.originalQuestion)).toBeNull();
    expect(cs.physicsBayesianApplicable).toBe(false);
  });
});
