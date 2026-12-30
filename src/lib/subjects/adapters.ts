import { solveNetForceAccel, roundTo } from "@/lib/physics/verifier";

export type ValidationStatus =
  | "deterministically_verified"
  | "teacher_verified"
  | "ai_draft"
  | "requires_review"
  | "explanation_only";

export interface NumericParam {
  name: string;
  value: number;
  unit: string;
  siValue?: number;
  siUnit?: string;
}

export interface AdapterValidationResult {
  adapterId: string;
  supported: boolean;
  validationStatus: ValidationStatus;
  concept: string;
  topic: string;
  subject: string;
  expectedAnswer?: number;
  expectedUnit?: string;
  expectedDisplay?: string;
  solutionSteps: string[];
  prerequisites: string[];
  numericalParameters: NumericParam[];
  physicsBayesianApplicable: boolean;
  warning?: string;
  checks: Array<{ name: string; passed: boolean; detail: string }>;
}

export interface DynamicVariantCheckInput {
  expectedAnswer?: number;
  expectedUnit?: string;
  numericalParameters?: NumericParam[];
}

export interface SubjectAdapter {
  id: string;
  subject: string;
  topic: string;
  label: string;
  prerequisites: string[];
  physicsBayesianApplicable: boolean;
  matches: (text: string, hintConcept?: string) => boolean;
  validateAndSolve: (text: string, params?: Record<string, number | string>) => AdapterValidationResult;
  checkVariantEquivalence: (
    base: AdapterValidationResult,
    variant: DynamicVariantCheckInput
  ) => { equivalent: boolean; reason: string };
  generateFreshPractice: (baseParams: NumericParam[]) => {
    promptEn: string;
    promptTe: string;
    expectedAnswer: number;
    expectedUnit: string;
    params: NumericParam[];
  } | null;
}

function parseNums(text: string): number[] {
  return (text.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter(Number.isFinite);
}

/** 1. Newton's Second Law adapter (reuses existing deterministic physics verifier). */
const newtonsSecondLawAdapter: SubjectAdapter = {
  id: "newtons_second_law",
  subject: "Physics",
  topic: "Newton's Laws of Motion",
  label: "Newton's Second Law (F_net = m · a)",
  prerequisites: ["Vector direction", "Opposing forces", "Division & SI units"],
  physicsBayesianApplicable: true,
  matches: (text, hint) =>
    /newton|second law|acceleration|త్వరణం|ఘర్షణ|బలం|ద్రవ్యరాశి|friction|tvaranam|garshana|balam|dravyarasi|\b(?:kg|g)\b.*\b(?:kN|N)\b|\b(?:kN|N)\b.*\b(?:kg|g)\b/i.test(
      `${text} ${hint ?? ""}`
    ),
  validateAndSolve: (text, explicit) => {
    const massMatch = text.match(/(\d+(?:\.\d+)?)\s*(kg|g(?![A-Za-z])|కిలోగ్రామ|కిలో|గ్రామ)/i);
    const forceMatches = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(kN|N|న్యూటన్)/gi)];
    const hasMass = typeof explicit?.massKg === "number" || Boolean(massMatch);
    const hasForce = typeof explicit?.pushForceN === "number" || forceMatches.length >= 1;

    if (!hasMass || !hasForce) {
      return {
        adapterId: "newtons_second_law",
        supported: true,
        validationStatus: "requires_review",
        concept: "Newton's Second Law",
        topic: "Newton's Laws of Motion",
        subject: "Physics",
        solutionSteps: ["Missing mass (kg) or force (N) value — cannot compute acceleration safely."],
        prerequisites: ["Vector direction", "Opposing forces", "Division & SI units"],
        numericalParameters: [],
        physicsBayesianApplicable: true,
        warning: "Insufficient numerical values (need mass in kg/g and at least one force in N/kN).",
        checks: [{ name: "Required quantities present", passed: false, detail: `mass=${hasMass}, force=${hasForce}` }],
      };
    }

    const rawMass = typeof explicit?.massKg === "number" ? explicit.massKg : Number(massMatch![1]);
    const massUnitRaw = massMatch?.[2]?.toLowerCase() ?? "kg";
    const massKg = massUnitRaw === "g" || massUnitRaw.startsWith("గ్రా") ? rawMass / 1000 : rawMass;

    const toN = (val: number, unit: string) => (unit.toLowerCase() === "kn" ? val * 1000 : val);
    const fVals = forceMatches.map((m) => ({ raw: Number(m[1]), unit: m[2], n: toN(Number(m[1]), m[2]) }));
    const pushN = typeof explicit?.pushForceN === "number" ? explicit.pushForceN : Math.max(...fVals.map((f) => f.n));
    const frictionN =
      typeof explicit?.frictionForceN === "number"
        ? explicit.frictionForceN
        : fVals.length >= 2
          ? Math.min(...fVals.map((f) => f.n))
          : 0;

    if (massKg <= 0) {
      return {
        adapterId: "newtons_second_law",
        supported: true,
        validationStatus: "requires_review",
        concept: "Newton's Second Law",
        topic: "Newton's Laws of Motion",
        subject: "Physics",
        solutionSteps: ["Mass must be strictly positive."],
        prerequisites: ["SI units"],
        numericalParameters: [],
        physicsBayesianApplicable: true,
        warning: "Invalid mass (must be > 0 kg).",
        checks: [{ name: "Positive mass", passed: false, detail: `${massKg} kg` }],
      };
    }

    const sol = solveNetForceAccel({ massKg, pushForceN: pushN, frictionForceN: frictionN });
    const params: NumericParam[] = [
      { name: "mass", value: rawMass, unit: massUnitRaw.startsWith("g") || massUnitRaw.startsWith("గ్రా") ? "g" : "kg", siValue: massKg, siUnit: "kg" },
      { name: "applied_force", value: pushN, unit: "N", siValue: pushN, siUnit: "N" },
      { name: "opposing_force", value: frictionN, unit: "N", siValue: frictionN, siUnit: "N" },
    ];

    return {
      adapterId: "newtons_second_law",
      supported: true,
      validationStatus: "deterministically_verified",
      concept: "Newton's Second Law",
      topic: "Newton's Laws of Motion",
      subject: "Physics",
      expectedAnswer: sol.accelMs2,
      expectedUnit: "m/s²",
      expectedDisplay: `${sol.accelMs2} m/s²`,
      solutionSteps: [
        `Combine opposing forces: F_net = ${pushN} N − ${frictionN} N = ${sol.netForceN} N`,
        `Apply Newton's Second Law: a = F_net / m = ${sol.netForceN} N ÷ ${massKg} kg = ${sol.accelMs2} m/s²`,
      ],
      prerequisites: ["Vector direction", "Opposing forces", "Division & SI units"],
      numericalParameters: params,
      physicsBayesianApplicable: true,
      checks: [
        { name: "SI units validated", passed: true, detail: `m=${massKg} kg, F_push=${pushN} N, f=${frictionN} N` },
        { name: "Deterministic solver", passed: true, detail: `a = ${sol.accelMs2} m/s²` },
      ],
    };
  },
  checkVariantEquivalence: (base, variant) => {
    if (base.expectedAnswer === undefined || variant.expectedAnswer === undefined) {
      return { equivalent: false, reason: "Missing computed answer for comparison." };
    }
    const ok = Math.abs(base.expectedAnswer - variant.expectedAnswer) < 0.05;
    return {
      equivalent: ok,
      reason: ok ? "Answer and physical relationship preserved." : `Expected ${base.expectedAnswer}, got ${variant.expectedAnswer}.`,
    };
  },
  generateFreshPractice: (baseParams) => {
    const oldMass = baseParams.find((p) => p.name === "mass")?.siValue ?? 5;
    const m = oldMass === 8 ? 6 : 8;
    const fFric = m === 8 ? 12 : 9;
    const fPush = fFric + m * 3;
    const sol = solveNetForceAccel({ massKg: m, pushForceN: fPush, frictionForceN: fFric });
    return {
      promptEn: `A ${m} kg crate is pushed with ${fPush} N to the right while ${fFric} N friction acts to the left. Find its acceleration (m/s²).`,
      promptTe: `${m} కిలోగ్రాముల పెట్టెను కుడివైపుకు ${fPush} న్యూటన్ల బలంతో నెడుతున్నారు. ఎడమవైపుకు ${fFric} న్యూటన్ల ఘర్షణ బలం ఉంది. త్వరణాన్ని (m/s²) కనుగొనండి.`,
      expectedAnswer: sol.accelMs2,
      expectedUnit: "m/s²",
      params: [
        { name: "mass", value: m, unit: "kg", siValue: m, siUnit: "kg" },
        { name: "applied_force", value: fPush, unit: "N", siValue: fPush, siUnit: "N" },
        { name: "opposing_force", value: fFric, unit: "N", siValue: fFric, siUnit: "N" },
      ],
    };
  },
};

/** 2. Ohm's Law adapter (V = I × R). */
const ohmsLawAdapter: SubjectAdapter = {
  id: "ohms_law",
  subject: "Electrical Engineering",
  topic: "DC Circuits",
  label: "Ohm's Law (V = I · R)",
  prerequisites: ["Basic multiplication/division", "SI units (V, A, Ω)"],
  physicsBayesianApplicable: false,
  matches: (text, hint) =>
    /ohm|voltage|resistor|resistance|current|వోల్టేజ్|విద్యుత్|నిరోధం|ఓమ్|\b\d+(?:\.\d+)?\s*(?:V|mV|kΩ|Ω|ohms?|A|mA)\b/i.test(
      `${text} ${hint ?? ""}`
    ),
  validateAndSolve: (text) => {
    const vM = text.match(/(\d+(?:\.\d+)?)\s*(kV|mV|V(?![A-Za-z])|వోల్ట్ల?|వోల్టేజ్)/i);
    const rM = text.match(/(\d+(?:\.\d+)?)\s*(kΩ|kohm|kohms|Ω|ohm|ohms|ఓమ్‌?ల?)/i);
    const iM = text.match(/(\d+(?:\.\d+)?)\s*(mA|A(?![A-Za-z])|ఆంపియర్ల?)/i);

    const V = vM ? Number(vM[1]) * (vM[2].toLowerCase() === "mv" ? 0.001 : vM[2].toLowerCase() === "kv" ? 1000 : 1) : undefined;
    const R = rM ? Number(rM[1]) * (/^k/i.test(rM[2]) ? 1000 : 1) : undefined;
    const I = iM ? Number(iM[1]) * (iM[2].toLowerCase() === "ma" ? 0.001 : 1) : undefined;

    const known = [V !== undefined, R !== undefined, I !== undefined].filter(Boolean).length;
    if (known < 2) {
      return {
        adapterId: "ohms_law",
        supported: true,
        validationStatus: "requires_review",
        concept: "Ohm's Law",
        topic: "DC Circuits",
        subject: "Electrical Engineering",
        solutionSteps: ["Provide any two of voltage (V), current (A/mA), or resistance (Ω/kΩ)."],
        prerequisites: ["SI units (V, A, Ω)"],
        numericalParameters: [],
        physicsBayesianApplicable: false,
        warning: "Need at least two electrical quantities (V, I, or R) to solve deterministically.",
        checks: [{ name: "Two of V/I/R provided", passed: false, detail: `found=${known}` }],
      };
    }

    if (V !== undefined && R !== undefined && I === undefined) {
      if (R <= 0) {
        return {
          adapterId: "ohms_law",
          supported: true,
          validationStatus: "requires_review",
          concept: "Ohm's Law",
          topic: "DC Circuits",
          subject: "Electrical Engineering",
          solutionSteps: ["Resistance must be greater than zero."],
          prerequisites: ["SI units (V, A, Ω)"],
          numericalParameters: [],
          physicsBayesianApplicable: false,
          warning: "Invalid zero/negative resistance.",
          checks: [{ name: "Positive resistance", passed: false, detail: `R=${R} Ω` }],
        };
      }
      const ans = roundTo(V / R, 4);
      return {
        adapterId: "ohms_law",
        supported: true,
        validationStatus: "deterministically_verified",
        concept: "Ohm's Law",
        topic: "DC Circuits",
        subject: "Electrical Engineering",
        expectedAnswer: ans,
        expectedUnit: "A",
        expectedDisplay: `${ans} A`,
        solutionSteps: [`Identify V = ${V} V and R = ${R} Ω`, `Apply Ohm's Law: I = V / R = ${V} ÷ ${R} = ${ans} A`],
        prerequisites: ["SI units (V, A, Ω)", "Division"],
        numericalParameters: [
          { name: "voltage", value: V, unit: "V", siValue: V, siUnit: "V" },
          { name: "resistance", value: R, unit: "Ω", siValue: R, siUnit: "Ω" },
        ],
        physicsBayesianApplicable: false,
        checks: [{ name: "Ohm's Law (I = V/R)", passed: true, detail: `${ans} A` }],
      };
    }

    if (I !== undefined && R !== undefined && V === undefined) {
      const ans = roundTo(I * R, 4);
      return {
        adapterId: "ohms_law",
        supported: true,
        validationStatus: "deterministically_verified",
        concept: "Ohm's Law",
        topic: "DC Circuits",
        subject: "Electrical Engineering",
        expectedAnswer: ans,
        expectedUnit: "V",
        expectedDisplay: `${ans} V`,
        solutionSteps: [`Identify I = ${I} A and R = ${R} Ω`, `Apply Ohm's Law: V = I × R = ${I} × ${R} = ${ans} V`],
        prerequisites: ["SI units (V, A, Ω)", "Multiplication"],
        numericalParameters: [
          { name: "current", value: I, unit: "A", siValue: I, siUnit: "A" },
          { name: "resistance", value: R, unit: "Ω", siValue: R, siUnit: "Ω" },
        ],
        physicsBayesianApplicable: false,
        checks: [{ name: "Ohm's Law (V = I·R)", passed: true, detail: `${ans} V` }],
      };
    }

    const ans = I && I > 0 ? roundTo((V ?? 0) / I, 4) : 0;
    return {
      adapterId: "ohms_law",
      supported: true,
      validationStatus: I && I > 0 ? "deterministically_verified" : "requires_review",
      concept: "Ohm's Law",
      topic: "DC Circuits",
      subject: "Electrical Engineering",
      expectedAnswer: I && I > 0 ? ans : undefined,
      expectedUnit: "Ω",
      expectedDisplay: I && I > 0 ? `${ans} Ω` : undefined,
      solutionSteps: [`Identify V = ${V} V and I = ${I} A`, `Apply Ohm's Law: R = V / I = ${V} ÷ ${I} = ${ans} Ω`],
      prerequisites: ["SI units (V, A, Ω)", "Division"],
      numericalParameters: [
        { name: "voltage", value: V ?? 0, unit: "V", siValue: V ?? 0, siUnit: "V" },
        { name: "current", value: I ?? 0, unit: "A", siValue: I ?? 0, siUnit: "A" },
      ],
      physicsBayesianApplicable: false,
      checks: [{ name: "Ohm's Law (R = V/I)", passed: Boolean(I && I > 0), detail: `${ans} Ω` }],
    };
  },
  checkVariantEquivalence: (base, variant) => {
    const ok =
      base.expectedAnswer !== undefined &&
      variant.expectedAnswer !== undefined &&
      Math.abs(base.expectedAnswer - variant.expectedAnswer) < 0.01;
    return { equivalent: ok, reason: ok ? "Equivalent electrical result." : "Numerical mismatch." };
  },
  generateFreshPractice: () => {
    const V = 24;
    const R = 6;
    return {
      promptEn: `A ${R} Ω resistor is connected across a ${V} V battery. What is the current (in A)?`,
      promptTe: `${V} V బ్యాటరీకి ${R} Ω నిరోధాన్ని కనెక్ట్ చేస్తే విద్యుత్ ప్రవాహం (A) ఎంత?`,
      expectedAnswer: 4,
      expectedUnit: "A",
      params: [
        { name: "voltage", value: V, unit: "V", siValue: V, siUnit: "V" },
        { name: "resistance", value: R, unit: "Ω", siValue: R, siUnit: "Ω" },
      ],
    };
  },
};

/** 3. Linear Equations adapter (ax + b = c). */
const linearEquationAdapter: SubjectAdapter = {
  id: "linear_equations",
  subject: "Mathematics",
  topic: "Algebra",
  label: "Linear Equations (ax + b = c)",
  prerequisites: ["Inverse operations", "Signed numbers"],
  physicsBayesianApplicable: false,
  matches: (text) => /(-?\d+(?:\.\d+)?)\s*x\s*[+-]\s*(\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)/i.test(text),
  validateAndSolve: (text) => {
    const m = text.match(/(-?\d+(?:\.\d+)?)\s*x\s*([+-])\s*(\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)/i);
    if (!m) {
      return {
        adapterId: "linear_equations",
        supported: true,
        validationStatus: "requires_review",
        concept: "Linear Equations",
        topic: "Algebra",
        subject: "Mathematics",
        solutionSteps: ["Expected format like 3x + 5 = 20."],
        prerequisites: ["Inverse operations"],
        numericalParameters: [],
        physicsBayesianApplicable: false,
        checks: [{ name: "Linear form matched", passed: false, detail: "No ax + b = c pattern found" }],
      };
    }
    const a = Number(m[1]);
    const sign = m[2] === "-" ? -1 : 1;
    const b = sign * Number(m[3]);
    const c = Number(m[4]);
    if (a === 0) {
      return {
        adapterId: "linear_equations",
        supported: true,
        validationStatus: "requires_review",
        concept: "Linear Equations",
        topic: "Algebra",
        subject: "Mathematics",
        solutionSteps: ["Coefficient of x cannot be 0."],
        prerequisites: ["Inverse operations"],
        numericalParameters: [],
        physicsBayesianApplicable: false,
        warning: "Degenerate equation (a = 0).",
        checks: [{ name: "Non-zero coefficient", passed: false, detail: "a = 0" }],
      };
    }
    const x = roundTo((c - b) / a, 4);
    const rhsCheck = a * x + b;
    return {
      adapterId: "linear_equations",
      supported: true,
      validationStatus: "deterministically_verified",
      concept: "Linear Equations",
      topic: "Algebra",
      subject: "Mathematics",
      expectedAnswer: x,
      expectedUnit: "",
      expectedDisplay: `x = ${x}`,
      solutionSteps: [
        `Move constant: ${a}x = ${c} − (${b}) = ${roundTo(c - b, 4)}`,
        `Divide by ${a}: x = ${roundTo(c - b, 4)} ÷ ${a} = ${x}`,
        `Verify: ${a}(${x}) + (${b}) = ${roundTo(rhsCheck, 4)}`,
      ],
      prerequisites: ["Inverse operations", "Signed numbers"],
      numericalParameters: [
        { name: "a", value: a, unit: "" },
        { name: "b", value: b, unit: "" },
        { name: "c", value: c, unit: "" },
      ],
      physicsBayesianApplicable: false,
      checks: [{ name: "Substitution check", passed: Math.abs(rhsCheck - c) < 0.01, detail: `${roundTo(rhsCheck, 3)} = ${c}` }],
    };
  },
  checkVariantEquivalence: (base, variant) => {
    const ok = base.expectedAnswer !== undefined && variant.expectedAnswer !== undefined && Math.abs(base.expectedAnswer - variant.expectedAnswer) < 0.001;
    return { equivalent: ok, reason: ok ? "Same root x preserved." : "Solution x changed." };
  },
  generateFreshPractice: () => ({
    promptEn: "Solve for x: 4x + 6 = 26",
    promptTe: "x విలువను కనుగొనండి: 4x + 6 = 26",
    expectedAnswer: 5,
    expectedUnit: "",
    params: [
      { name: "a", value: 4, unit: "" },
      { name: "b", value: 6, unit: "" },
      { name: "c", value: 26, unit: "" },
    ],
  }),
};

/** 4. Speed, Distance & Time adapter. */
const speedDistanceTimeAdapter: SubjectAdapter = {
  id: "speed_distance_time",
  subject: "Physics",
  topic: "Kinematics",
  label: "Speed, Distance & Time (v = d / t)",
  prerequisites: ["Ratios & division", "Time/distance unit conversions"],
  physicsBayesianApplicable: false,
  matches: (text, hint) =>
    /speed|distance|travel|velocity|వేగం|దూరం|సమయం|\bkm\/h\b|\bkm\b.*\b(hr|hours?|min|సెకన్|గంట)/i.test(
      `${text} ${hint ?? ""}`
    ),
  validateAndSolve: (text) => {
    const dM = text.match(/(\d+(?:\.\d+)?)\s*(km(?!\/)|kilometres?|kilometers?|metres?|meters?|కి\.మీ|కిలోమీటర్ల?|మీటర్ల?|m(?![A-Za-z/]))/i);
    const tM = text.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|minutes?|mins?|min|seconds?|secs?|గంటల?|నిమిషా?ల?|సెకన్ల?|h(?![A-Za-z])|s(?![A-Za-z]))/i);
    const vM = text.match(/(\d+(?:\.\d+)?)\s*(km\/h|kmph|m\/s)/i);

    const dM_ok = dM && !/^\s*(?:min|sec)/i.test(text.slice((dM.index ?? 0) + dM[0].length));
    if (dM && dM_ok && tM && !vM) {
      const rawD = Number(dM[1]);
      const dUnit = dM[2].toLowerCase();
      const rawT = Number(tM[1]);
      const tUnit = tM[2].toLowerCase();
      const isKm = dUnit.startsWith("k") || dUnit.startsWith("కి");
      const isHr = tUnit.startsWith("h") || tUnit.startsWith("గ");
      const isMin = tUnit.startsWith("m") || tUnit.startsWith("ని");

      if (rawT <= 0) {
        return {
          adapterId: "speed_distance_time",
          supported: true,
          validationStatus: "requires_review",
          concept: "Speed, Distance & Time",
          topic: "Kinematics",
          subject: "Physics",
          solutionSteps: ["Time must be positive."],
          prerequisites: ["Division"],
          numericalParameters: [],
          physicsBayesianApplicable: false,
          warning: "Invalid zero/negative time.",
          checks: [{ name: "Positive time", passed: false, detail: `${rawT}` }],
        };
      }

      const dMeters = isKm ? rawD * 1000 : rawD;
      const tSec = isHr ? rawT * 3600 : isMin ? rawT * 60 : rawT;
      const preferKmh = isKm && (isHr || isMin);
      const ans = preferKmh ? roundTo(rawD / (tSec / 3600), 2) : roundTo(dMeters / tSec, 2);
      const unit = preferKmh ? "km/h" : "m/s";

      return {
        adapterId: "speed_distance_time",
        supported: true,
        validationStatus: "deterministically_verified",
        concept: "Speed, Distance & Time",
        topic: "Kinematics",
        subject: "Physics",
        expectedAnswer: ans,
        expectedUnit: unit,
        expectedDisplay: `${ans} ${unit}`,
        solutionSteps: [
          `Distance = ${rawD} ${isKm ? "km" : "m"}, Time = ${rawT} ${isHr ? "h" : isMin ? "min" : "s"}`,
          `Apply speed = distance ÷ time = ${ans} ${unit}`,
        ],
        prerequisites: ["Ratios & division", "Time/distance unit conversions"],
        numericalParameters: [
          { name: "distance", value: rawD, unit: isKm ? "km" : "m", siValue: dMeters, siUnit: "m" },
          { name: "time", value: rawT, unit: isHr ? "h" : isMin ? "min" : "s", siValue: tSec, siUnit: "s" },
        ],
        physicsBayesianApplicable: false,
        checks: [{ name: "v = d / t verified", passed: true, detail: `${ans} ${unit}` }],
      };
    }

    if (vM && tM && !dM) {
      const v = Number(vM[1]);
      const t = Number(tM[1]);
      const vUnit = vM[2].toLowerCase();
      const tUnit = tM[2].toLowerCase();
      const dist = roundTo(v * (vUnit.includes("km") ? (tUnit.startsWith("m") ? t / 60 : t) : tUnit.startsWith("m") ? t * 60 : tUnit.startsWith("h") ? t * 3600 : t), 2);
      const dUnit = vUnit.includes("km") ? "km" : "m";
      return {
        adapterId: "speed_distance_time",
        supported: true,
        validationStatus: "deterministically_verified",
        concept: "Speed, Distance & Time",
        topic: "Kinematics",
        subject: "Physics",
        expectedAnswer: dist,
        expectedUnit: dUnit,
        expectedDisplay: `${dist} ${dUnit}`,
        solutionSteps: [`Apply distance = speed × time = ${dist} ${dUnit}`],
        prerequisites: ["Multiplication", "Unit consistency"],
        numericalParameters: [
          { name: "speed", value: v, unit: vM[2] },
          { name: "time", value: t, unit: tM[2] },
        ],
        physicsBayesianApplicable: false,
        checks: [{ name: "d = v × t verified", passed: true, detail: `${dist} ${dUnit}` }],
      };
    }

    return {
      adapterId: "speed_distance_time",
      supported: true,
      validationStatus: "requires_review",
      concept: "Speed, Distance & Time",
      topic: "Kinematics",
      subject: "Physics",
      solutionSteps: ["Provide two of distance, time, or speed with units."],
      prerequisites: ["Unit conversions"],
      numericalParameters: parseNums(text).map((v, i) => ({ name: `val_${i + 1}`, value: v, unit: "" })),
      physicsBayesianApplicable: false,
      warning: "Missing distance, time, or speed unit.",
      checks: [{ name: "Required quantities", passed: false, detail: "Incomplete pair" }],
    };
  },
  checkVariantEquivalence: (base, variant) => {
    const ok = base.expectedAnswer !== undefined && variant.expectedAnswer !== undefined && Math.abs(base.expectedAnswer - variant.expectedAnswer) < 0.05;
    return { equivalent: ok, reason: ok ? "Equivalent speed/distance result." : "Mismatch." };
  },
  generateFreshPractice: () => ({
    promptEn: "A bus travels 180 km in 3 hours. What is its average speed (in km/h)?",
    promptTe: "ఒక బస్సు 3 గంటలలో 180 కి.మీ ప్రయాణిస్తుంది. దాని సగటు వేగం (km/h) ఎంత?",
    expectedAnswer: 60,
    expectedUnit: "km/h",
    params: [
      { name: "distance", value: 180, unit: "km", siValue: 180000, siUnit: "m" },
      { name: "time", value: 3, unit: "h", siValue: 10800, siUnit: "s" },
    ],
  }),
};

/** 5. Basic Percentage Calculations adapter. */
const percentageAdapter: SubjectAdapter = {
  id: "basic_percentage",
  subject: "Mathematics",
  topic: "Percentages & Proportions",
  label: "Basic Percentage Calculations",
  prerequisites: ["Fractions & decimals", "Division by 100"],
  physicsBayesianApplicable: false,
  matches: (text) => /%|percent|percentage|శాతం/i.test(text),
  validateAndSolve: (text) => {
    const ofM = text.match(/(\d+(?:\.\d+)?)\s*(?:%|percent|శాతం)\s*(?:of|లో|మొత్తంలో)?\s*(\d+(?:\.\d+)?)/i);
    if (ofM) {
      const p = Number(ofM[1]);
      const base = Number(ofM[2]);
      const ans = roundTo((p / 100) * base, 4);
      return {
        adapterId: "basic_percentage",
        supported: true,
        validationStatus: "deterministically_verified",
        concept: "Basic Percentages",
        topic: "Percentages & Proportions",
        subject: "Mathematics",
        expectedAnswer: ans,
        expectedUnit: "",
        expectedDisplay: `${ans}`,
        solutionSteps: [`Convert ${p}% to decimal: ${p} ÷ 100 = ${roundTo(p / 100, 4)}`, `Multiply by ${base}: ${roundTo(p / 100, 4)} × ${base} = ${ans}`],
        prerequisites: ["Fractions & decimals", "Division by 100"],
        numericalParameters: [
          { name: "percent", value: p, unit: "%" },
          { name: "base", value: base, unit: "" },
        ],
        physicsBayesianApplicable: false,
        checks: [{ name: "Percentage identity", passed: true, detail: `${p}% of ${base} = ${ans}` }],
      };
    }

    const nums = parseNums(text);
    const outOfM = text.match(/(\d+(?:\.\d+)?)\s*(?:out of|\/)\s*(\d+(?:\.\d+)?)/i);
    if (outOfM && Number(outOfM[2]) > 0) {
      const part = Number(outOfM[1]);
      const whole = Number(outOfM[2]);
      const ans = roundTo((part / whole) * 100, 2);
      return {
        adapterId: "basic_percentage",
        supported: true,
        validationStatus: "deterministically_verified",
        concept: "Basic Percentages",
        topic: "Percentages & Proportions",
        subject: "Mathematics",
        expectedAnswer: ans,
        expectedUnit: "%",
        expectedDisplay: `${ans}%`,
        solutionSteps: [`Divide part by whole: ${part} ÷ ${whole} = ${roundTo(part / whole, 4)}`, `Multiply by 100: ${ans}%`],
        prerequisites: ["Fractions & decimals"],
        numericalParameters: [
          { name: "part", value: part, unit: "" },
          { name: "whole", value: whole, unit: "" },
        ],
        physicsBayesianApplicable: false,
        checks: [{ name: "Ratio to percent", passed: true, detail: `${ans}%` }],
      };
    }

    // Telugu phrasing: "200 లో 15% ఎంత?"
    const teOf = text.match(/(\d+(?:\.\d+)?)\s*లో\s*(\d+(?:\.\d+)?)\s*(?:%|శాతం)/i);
    if (teOf) {
      const base = Number(teOf[1]);
      const p = Number(teOf[2]);
      const ans = roundTo((p / 100) * base, 4);
      return {
        adapterId: "basic_percentage",
        supported: true,
        validationStatus: "deterministically_verified",
        concept: "Basic Percentages",
        topic: "Percentages & Proportions",
        subject: "Mathematics",
        expectedAnswer: ans,
        expectedUnit: "",
        expectedDisplay: `${ans}`,
        solutionSteps: [`${p}% = ${p} ÷ 100`, `${roundTo(p / 100, 4)} × ${base} = ${ans}`],
        prerequisites: ["Division by 100"],
        numericalParameters: [
          { name: "base", value: base, unit: "" },
          { name: "percent", value: p, unit: "%" },
        ],
        physicsBayesianApplicable: false,
        checks: [{ name: "Telugu percentage form", passed: true, detail: `${ans}` }],
      };
    }

    return {
      adapterId: "basic_percentage",
      supported: true,
      validationStatus: "requires_review",
      concept: "Basic Percentages",
      topic: "Percentages & Proportions",
      subject: "Mathematics",
      solutionSteps: ["Please specify the percentage and the base value clearly."],
      prerequisites: ["Division by 100"],
      numericalParameters: nums.map((v, i) => ({ name: `val_${i + 1}`, value: v, unit: "" })),
      physicsBayesianApplicable: false,
      checks: [{ name: "Percentage pattern", passed: false, detail: "Ambiguous wording" }],
    };
  },
  checkVariantEquivalence: (base, variant) => {
    const ok = base.expectedAnswer !== undefined && variant.expectedAnswer !== undefined && Math.abs(base.expectedAnswer - variant.expectedAnswer) < 0.05;
    return { equivalent: ok, reason: ok ? "Equivalent percentage result." : "Mismatch." };
  },
  generateFreshPractice: () => ({
    promptEn: "What is 25% of 240?",
    promptTe: "240 లో 25% ఎంత?",
    expectedAnswer: 60,
    expectedUnit: "",
    params: [
      { name: "percent", value: 25, unit: "%" },
      { name: "base", value: 240, unit: "" },
    ],
  }),
};

export const SUBJECT_ADAPTERS: SubjectAdapter[] = [
  linearEquationAdapter,
  ohmsLawAdapter,
  speedDistanceTimeAdapter,
  percentageAdapter,
  newtonsSecondLawAdapter,
];

export const SUPPORTED_VALIDATOR_MATRIX = SUBJECT_ADAPTERS.map((a) => ({
  id: a.id,
  subject: a.subject,
  topic: a.topic,
  label: a.label,
  validation: "Deterministically verified",
  physicsBayesianApplicable: a.physicsBayesianApplicable,
}));

export function findSubjectAdapter(text: string, hintConcept?: string): SubjectAdapter | null {
  for (const adapter of SUBJECT_ADAPTERS) {
    if (adapter.matches(text, hintConcept)) return adapter;
  }
  return null;
}
