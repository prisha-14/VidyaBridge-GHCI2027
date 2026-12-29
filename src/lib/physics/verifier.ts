import type {
  QuestionOption,
  QuestionParams,
  QuestionTemplate,
  VerifierCheck,
  VerifierStatus,
} from "@/types/domain";

/**
 * Deterministic Physics Solver & Invariance Verifier.
 * Never delegates numerical calculation, unit checking, or answer correctness to an LLM.
 */

export interface NetForceSolution {
  netForceN: number;
  accelMs2: number;
  direction: "right" | "left" | "stationary";
}

export function solveNetForceAccel(params: {
  massKg: number;
  pushForceN: number;
  frictionForceN: number;
  pushDirection?: "right" | "left";
}): NetForceSolution {
  const { massKg, pushForceN, frictionForceN, pushDirection = "right" } = params;
  if (!Number.isFinite(massKg) || massKg <= 0) {
    throw new Error("Mass must be a positive finite number (kg).");
  }
  if (!Number.isFinite(pushForceN) || pushForceN < 0) {
    throw new Error("Push force must be non-negative (N).");
  }
  if (!Number.isFinite(frictionForceN) || frictionForceN < 0) {
    throw new Error("Friction force must be non-negative (N).");
  }

  // Friction opposes attempted motion, never accelerates an object backward past zero.
  const netMag = Math.max(0, pushForceN - frictionForceN);
  const accel = roundTo(netMag / massKg, 3);
  return {
    netForceN: roundTo(netMag, 3),
    accelMs2: accel,
    direction: netMag === 0 ? "stationary" : pushDirection,
  };
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function normalizeToSI(
  value: number,
  unit: string
): { value: number; siUnit: string } {
  const u = unit.trim().toLowerCase().replace(/\^2/g, "²").replace(/\s+/g, "");
  switch (u) {
    case "g":
      return { value: value / 1000, siUnit: "kg" };
    case "kg":
      return { value, siUnit: "kg" };
    case "kn":
      return { value: value * 1000, siUnit: "N" };
    case "n":
      return { value, siUnit: "N" };
    case "cm/s²":
    case "cm/s2":
      return { value: value / 100, siUnit: "m/s²" };
    case "m/s²":
    case "m/s2":
      return { value, siUnit: "m/s²" };
    default:
      return { value, siUnit: unit.trim() };
  }
}

/**
 * Classifies a student's chosen distractor / numeric response into a transparent error signature.
 */
export function classifyErrorSignature(
  params: QuestionParams,
  selectedOption: QuestionOption | undefined,
  numericInput?: number
): string | null {
  if (selectedOption?.errorSignature) {
    return selectedOption.errorSignature;
  }

  if (params.family === "net_force_accel") {
    const val = numericInput ?? selectedOption?.numericValue;
    if (
      val === undefined ||
      params.massKg === undefined ||
      params.pushForceN === undefined ||
      params.frictionForceN === undefined
    ) {
      return null;
    }

    const { massKg, pushForceN, frictionForceN } = params;
    const expected = solveNetForceAccel({ massKg, pushForceN, frictionForceN });
    const eps = 0.05;

    if (Math.abs(val - expected.accelMs2) < eps) return null; // correct
    if (Math.abs(val - (pushForceN + frictionForceN) / massKg) < eps) {
      return "added_friction";
    }
    if (Math.abs(val - pushForceN / massKg) < eps) {
      return "ignored_friction";
    }
    if (Math.abs(val - expected.netForceN) < eps) {
      return "stopped_at_net_force";
    }
    if (Math.abs(val - expected.netForceN * massKg) < eps) {
      return "multiplied_mass_force";
    }
    if (
      expected.netForceN > 0 &&
      Math.abs(val - massKg / expected.netForceN) < eps
    ) {
      return "inverted_ratio";
    }
    if (Math.abs(val - (pushForceN - frictionForceN) * 0) < eps && expected.netForceN > 0) {
      return "assumed_zero_accel";
    }
    return "unclassified_numeric_error";
  }

  return "unclassified_error";
}

/**
 * Verifies a single QuestionTemplate deterministically AND (when parent is provided)
 * enforces counterfactual invariance across values, units, and expected answer.
 */
export function verifyQuestionVariant(
  candidate: QuestionTemplate,
  parent?: QuestionTemplate
): { status: VerifierStatus; log: VerifierCheck[] } {
  const log: VerifierCheck[] = [];

  // Check 1: Options integrity & unique correct option
  const optionIds = new Set(candidate.options.map((o) => o.id));
  const correctOpt = candidate.options.find(
    (o) => o.id === candidate.correctOptionId
  );
  log.push({
    name: "Options & unique answer key",
    passed: optionIds.size === candidate.options.length && Boolean(correctOpt),
    expected: "Distinct option IDs with valid correctOptionId",
    actual: `${candidate.options.length} options, correct=${correctOpt?.id ?? "missing"}`,
  });

  // Check 2: Family-specific deterministic physics check
  const isIsolatedConcept = candidate.variantType === "concept_contrast";

  if (candidate.params.family === "net_force_accel" && !isIsolatedConcept) {
    const { massKg, pushForceN, frictionForceN, pushDirection = "right" } =
      candidate.params;
    if (
      typeof massKg === "number" &&
      typeof pushForceN === "number" &&
      typeof frictionForceN === "number"
    ) {
      const solved = solveNetForceAccel({
        massKg,
        pushForceN,
        frictionForceN,
        pushDirection,
      });

      const matchesNumeric =
        candidate.numericAnswer !== undefined &&
        Math.abs(candidate.numericAnswer - solved.accelMs2) < 0.01;
      log.push({
        name: "Newton's 2nd Law calculation (a = F_net / m)",
        passed: matchesNumeric,
        expected: `${solved.accelMs2} m/s² (F_net=${solved.netForceN} N)`,
        actual: `${candidate.numericAnswer ?? "missing"} ${candidate.unit ?? ""}`,
      });

      const correctOptMatches =
        correctOpt?.numericValue === undefined ||
        Math.abs(correctOpt.numericValue - solved.accelMs2) < 0.01;
      log.push({
        name: "Correct MCQ option matches physics solution",
        passed: correctOptMatches,
        expected: `${solved.accelMs2}`,
        actual: `${correctOpt?.numericValue ?? "non-numeric"}`,
      });

      const unitOk =
        !candidate.unit ||
        normalizeToSI(1, candidate.unit).siUnit === "m/s²";
      log.push({
        name: "SI unit consistency",
        passed: unitOk,
        expected: "m/s²",
        actual: candidate.unit ?? "unspecified",
      });

      // Check numeric presence inside English/Telugu stems for non-math-isolated prompts
      if (candidate.variantType !== "math_isolated") {
        const stemToCheck =
          candidate.variantType === "telugu_parallel"
            ? candidate.stemLocalized.te ?? candidate.stemEn
            : candidate.stemEn;
        const numbersFound =
          stemToCheck.includes(String(massKg)) &&
          stemToCheck.includes(String(pushForceN)) &&
          stemToCheck.includes(String(frictionForceN));
        log.push({
          name: "Prompt preserves all quantitative givens",
          passed: numbersFound,
          expected: `${massKg}, ${pushForceN}, ${frictionForceN}`,
          actual: numbersFound ? "All present" : "Missing given value in stem",
        });
      }

      // Check FBD consistency if diagram is attached
      if (candidate.diagramSpec) {
        const pushF = candidate.diagramSpec.forces.find(
          (f) => f.kind === "applied"
        );
        const fricF = candidate.diagramSpec.forces.find(
          (f) => f.kind === "friction"
        );
        const diagOk =
          Boolean(pushF && fricF) &&
          pushF?.magnitudeN === pushForceN &&
          fricF?.magnitudeN === frictionForceN &&
          pushF?.direction !== fricF?.direction &&
          (candidate.diagramSpec.massKg === undefined ||
            candidate.diagramSpec.massKg === massKg);
        log.push({
          name: "Free-Body Diagram vector & magnitude parity",
          passed: diagOk,
          expected: `push=${pushForceN}N ${pushDirection}, friction=${frictionForceN}N opposite, m=${massKg}kg`,
          actual: diagOk ? "Exact parity" : "Diagram mismatch",
        });
      }
    } else {
      log.push({
        name: "Parameter completeness",
        passed: false,
        expected: "massKg, pushForceN, frictionForceN",
        actual: "Incomplete numeric params",
      });
    }
  } else {
    // Qualitative / conceptual probe structural check
    const hasTwoPlusOptions = candidate.options.length >= 2;
    log.push({
      name: "Qualitative probe structure",
      passed: hasTwoPlusOptions && Boolean(correctOpt),
      expected: "≥ 2 choices with keyed misconception/correct IDs",
      actual: `${candidate.options.length} choices`,
    });
  }

  // Check 3: Cross-variant counterfactual invariance (when parent exists)
  if (
    parent &&
    candidate.variantType !== "concept_contrast" &&
    candidate.params.family === "net_force_accel"
  ) {
    const pParams = parent.params;
    const cParams = candidate.params;
    const massSame = pParams.massKg === cParams.massKg;
    const pushSame = pParams.pushForceN === cParams.pushForceN;
    const fricSame = pParams.frictionForceN === cParams.frictionForceN;
    const dirSame =
      (pParams.pushDirection ?? "right") === (cParams.pushDirection ?? "right");
    const ansSame =
      parent.numericAnswer !== undefined &&
      candidate.numericAnswer !== undefined &&
      Math.abs(parent.numericAnswer - candidate.numericAnswer) < 0.01;

    log.push({
      name: "Counterfactual mass invariance",
      passed: massSame,
      expected: `${pParams.massKg} kg`,
      actual: `${cParams.massKg} kg`,
    });
    log.push({
      name: "Counterfactual force & direction invariance",
      passed: pushSame && fricSame && dirSame,
      expected: `${pParams.pushForceN} N ${pParams.pushDirection ?? "right"}, ${pParams.frictionForceN} N opposite`,
      actual: `${cParams.pushForceN} N ${cParams.pushDirection ?? "right"}, ${cParams.frictionForceN} N opposite`,
    });
    log.push({
      name: "Expected answer invariance",
      passed: ansSame,
      expected: `${parent.numericAnswer} ${parent.unit ?? ""}`.trim(),
      actual: `${candidate.numericAnswer} ${candidate.unit ?? ""}`.trim(),
    });
  }

  const allPassed = log.every((c) => c.passed);
  const criticalFailed = log.some(
    (c) => !c.passed && !c.name.includes("structure")
  );
  const status: VerifierStatus = allPassed
    ? "passed"
    : criticalFailed
      ? "rejected"
      : "needs_check";

  return { status, log };
}

/**
 * Generates clean, deterministic fresh numeric parameters for equivalent reassessment items.
 * Guarantees integer net force and exact integer acceleration (no ugly floating decimals).
 */
export function generateFreshNetForceParams(exclude?: {
  massKg?: number;
  pushForceN?: number;
  frictionForceN?: number;
}): {
  massKg: number;
  pushForceN: number;
  frictionForceN: number;
  pushDirection: "right" | "left";
  netForceN: number;
  accelMs2: number;
} {
  const presets = [
    { massKg: 8, pushForceN: 50, frictionForceN: 18, pushDirection: "right" as const }, // F=32, a=4
    { massKg: 4, pushForceN: 34, frictionForceN: 10, pushDirection: "right" as const }, // F=24, a=6
    { massKg: 6, pushForceN: 45, frictionForceN: 15, pushDirection: "left" as const },  // F=30, a=5
    { massKg: 10, pushForceN: 65, frictionForceN: 25, pushDirection: "right" as const }, // F=40, a=4
    { massKg: 5, pushForceN: 42, frictionForceN: 12, pushDirection: "right" as const }, // F=30, a=6
  ];

  const candidates = presets.filter(
    (p) =>
      !(
        p.massKg === exclude?.massKg &&
        p.pushForceN === exclude?.pushForceN &&
        p.frictionForceN === exclude?.frictionForceN
      )
  );
  const pick =
    candidates[Math.floor(Math.random() * candidates.length)] ?? presets[0];
  const solved = solveNetForceAccel(pick);
  return { ...pick, netForceN: solved.netForceN, accelMs2: solved.accelMs2 };
}

/**
 * Builds deterministic MCQ options with pedagogically meaningful error signatures.
 */
export function buildNetForceOptions(params: {
  massKg: number;
  pushForceN: number;
  frictionForceN: number;
}): { options: QuestionOption[]; correctOptionId: string } {
  const { massKg, pushForceN, frictionForceN } = params;
  const correct = roundTo((pushForceN - frictionForceN) / massKg, 2);
  const added = roundTo((pushForceN + frictionForceN) / massKg, 2);
  const ignoredFric = roundTo(pushForceN / massKg, 2);
  const stoppedAtNet = roundTo(pushForceN - frictionForceN, 2);

  // Deduplicate if any distractors collide numerically
  const used = new Set<number>([correct]);
  const distractorPool: Array<{ val: number; sig: string }> = [
    { val: added, sig: "added_friction" },
    { val: ignoredFric, sig: "ignored_friction" },
    { val: stoppedAtNet, sig: "stopped_at_net_force" },
    { val: roundTo(massKg / (pushForceN - frictionForceN), 2), sig: "inverted_ratio" },
    { val: roundTo(correct + 2, 2), sig: "unclassified_numeric_error" },
  ];

  const chosenDistractors: Array<{ val: number; sig: string }> = [];
  for (const d of distractorPool) {
    if (d.val > 0 && !used.has(d.val) && chosenDistractors.length < 3) {
      used.add(d.val);
      chosenDistractors.push(d);
    }
  }

  const options: QuestionOption[] = [
    {
      id: "opt_a",
      labelEn: `${correct} m/s²`,
      labelTe: `${correct} మీ/సె²`,
      numericValue: correct,
      unit: "m/s²",
      errorSignature: null,
    },
    {
      id: "opt_b",
      labelEn: `${chosenDistractors[0].val} m/s²`,
      labelTe: `${chosenDistractors[0].val} మీ/సె²`,
      numericValue: chosenDistractors[0].val,
      unit: "m/s²",
      errorSignature: chosenDistractors[0].sig,
    },
    {
      id: "opt_c",
      labelEn: `${chosenDistractors[1].val} m/s²`,
      labelTe: `${chosenDistractors[1].val} మీ/సె²`,
      numericValue: chosenDistractors[1].val,
      unit: "m/s²",
      errorSignature: chosenDistractors[1].sig,
    },
    {
      id: "opt_d",
      labelEn: `${chosenDistractors[2].val} m/s²`,
      labelTe: `${chosenDistractors[2].val} మీ/సె²`,
      numericValue: chosenDistractors[2].val,
      unit: "m/s²",
      errorSignature: chosenDistractors[2].sig,
    },
  ];

  // Rotate positions deterministically by force sum so correct answer isn't always A
  const shift = (pushForceN + massKg) % 4;
  const rotated = [...options.slice(shift), ...options.slice(0, shift)];
  const labels = ["opt_a", "opt_b", "opt_c", "opt_d"];
  let correctOptionId = "opt_a";
  const finalOptions = rotated.map((opt, idx) => {
    const newId = labels[idx];
    if (opt.errorSignature === null) correctOptionId = newId;
    return { ...opt, id: newId };
  });

  return { options: finalOptions, correctOptionId };
}
