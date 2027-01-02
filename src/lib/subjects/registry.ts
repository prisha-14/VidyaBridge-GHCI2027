import { solveNetForceAccel, roundTo } from "@/lib/physics/verifier";
import { findSubjectAdapter, type AdapterValidationResult, type NumericParam, type ValidationStatus } from "./adapters";

/**
 * Extensible SubjectAdapter v2 Contract.
 *
 * STRICT SEPARATION between:
 * - Internal diagnostic metadata (never rendered as student-facing questions!)
 * - Student-facing solvable question payload (always a complete question with values/units/choices!)
 */
export interface ParsedQuestionPayload {
  rawText: string;
  matched: boolean;
  adapterId: string;
  numericalParameters: NumericParam[];
  missingQuantities: string[];
}

export interface ErrorClassification {
  signature: string | null;
  category:
    | "none"
    | "arithmetic"
    | "conceptual"
    | "formula_selection"
    | "unit_conversion"
    | "misinterpretation"
    | "sign_error"
    | "incomplete_step"
    | "unknown";
  explanationEn: string;
  suggestedHypothesis: "VOCAB" | "LANG" | "CONCEPT" | "MATH" | "Q_COMP" | "VISUAL" | "PREREQ" | null;
}

export interface AnswerValidationOutcome {
  isCorrect: boolean;
  expectedAnswer?: number | string;
  expectedUnit?: string;
  validationStatus: ValidationStatus;
  explanationEn: string;
}

export interface SupportingGlossaryEntry {
  termEn: string;
  termTe: string;
  meaningEn: string;
  meaningTe: string;
}

export interface DiagramRenderData {
  kind: "fbd" | "circuit" | "graph_linear" | "geometry_triangle";
  massKg?: number;
  pushN?: number;
  frictionN?: number;
  voltageV?: number;
  resistanceOhm?: number;
  currentA?: number;
  captionEn: string;
  captionTe: string;
}

export interface McqChoice {
  id: string;
  labelEn: string;
  labelTe?: string;
}

export interface CounterfactualVariantSpec {
  id: string;
  kind:
    | "telugu_equivalent"
    | "english_equivalent"
    | "simplified_wording"
    | "vocabulary_support"
    | "diagram_representation"
    | "math_prerequisite"
    | "concept_prerequisite"
    | "interpretation_check"
    | "fresh_transfer";

  // ── INTERNAL FIELDS (server / judge technical drawer only; NEVER shown as student prompt!) ──
  diagnosticObjective: string;
  targetHypothesis: "VOCAB" | "LANG" | "CONCEPT" | "MATH" | "Q_COMP" | "VISUAL" | "PREREQ";
  changedFactor: string;
  preservedFactors: string;
  validationStatus: ValidationStatus;
  expectedAnswer?: number;
  /** Back-compat alias kept equal to preservedFactors for older callers/tests. */
  keptConstant: string;

  // ── STUDENT-FACING FIELDS (always a REAL, complete, solvable question!) ──
  questionText: string;
  /** Back-compat alias kept equal to questionText. */
  prompt: string;
  language: "en" | "te" | "mixed";
  studentFriendlyInstruction: string;
  studentFriendlyInstructionTe: string;
  answerType: "numeric" | "mcq" | "text" | "derivation";
  options?: McqChoice[];
  expectedUnit?: string;
  supportingGlossary?: SupportingGlossaryEntry[];
  accessibleDescription?: string;
  diagramData?: DiagramRenderData;
  hint?: string;
  /** True when this step checks English comprehension directly (never auto-translated by UI lang toggle!). */
  lockTestedLanguage?: boolean;
}

/**
 * Guard guaranteeing internal diagnostic objective sentences never leak into student questions.
 */
const FORBIDDEN_INSTRUCTION_RE =
  /^(check whether|isolate the math step|picture the applied force|test if|verify whether|evaluate whether|determine if)/i;

export function isInstructionalNonQuestion(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (FORBIDDEN_INSTRUCTION_RE.test(t)) return true;
  return false;
}

export interface SubjectAdapterV2 {
  id: string;
  subject: string;
  topic: string;
  label: string;
  /** True ONLY for heuristic Bayesian priors (Newton's 2nd Law — still uncalibrated until pilot!). */
  hasCalibratedPriors: boolean;
  parseQuestion: (text: string) => ParsedQuestionPayload;
  identifyConcepts: (text: string) => { canonicalId: string; label: string; topic: string }[];
  identifyPrerequisites: () => string[];
  validateAnswer: (text: string, studentAnswer: string | number) => AnswerValidationOutcome;
  classifyError: (text: string, studentAnswer: string | number) => ErrorClassification;
  generateVariants: (
    text: string,
    detectedLang: "en" | "te" | "mixed" | "te_romanized"
  ) => CounterfactualVariantSpec[];
  verifyEquivalence: (
    base: AdapterValidationResult,
    variantAnswer: number | undefined
  ) => { equivalent: boolean; reason: string };
  generateReassessment: (text: string) => {
    promptEn: string;
    promptTe: string;
    expectedAnswer: number;
    expectedUnit: string;
    canonicalConceptId: string;
  } | null;
}

export function slugifyConceptId(subject: string, concept: string): string {
  const s = subject.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const c = concept.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return `${s || "general"}::${c || "concept"}`;
}

function parseNumericAnswer(val: string | number): number | null {
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  const m = String(val).replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** 6th required adapter: Basic Arithmetic (+, −, ×, ÷). */
function solveBasicArithmetic(text: string): {
  valid: boolean;
  answer?: number;
  op?: string;
  a?: number;
  b?: number;
  steps?: string[];
  warning?: string;
} {
  const sym = text.match(/(-?\d+(?:\.\d+)?)\s*([+\-−*×x÷/])\s*(-?\d+(?:\.\d+)?)/i);
  if (sym && !/x\s*[+-]|\b(kg|N|V|Ω|A|km|m|%|percent|శాతం)\b/i.test(text)) {
    const a = Number(sym[1]);
    const rawOp = sym[2];
    const b = Number(sym[3]);
    if (rawOp === "+") return { valid: true, a, b, op: "+", answer: roundTo(a + b, 4), steps: [`${a} + ${b} = ${roundTo(a + b, 4)}`] };
    if (rawOp === "-" || rawOp === "−") return { valid: true, a, b, op: "−", answer: roundTo(a - b, 4), steps: [`${a} − ${b} = ${roundTo(a - b, 4)}`] };
    if (rawOp === "*" || rawOp === "×" || rawOp.toLowerCase() === "x") return { valid: true, a, b, op: "×", answer: roundTo(a * b, 4), steps: [`${a} × ${b} = ${roundTo(a * b, 4)}`] };
    if (rawOp === "/" || rawOp === "÷") {
      if (b === 0) return { valid: false, warning: "Cannot divide by zero." };
      return { valid: true, a, b, op: "÷", answer: roundTo(a / b, 4), steps: [`${a} ÷ ${b} = ${roundTo(a / b, 4)}`] };
    }
  }

  const nums = (text.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (nums.length >= 2 && /sum|add|total|plus|మొత్తం|కలప/i.test(text)) {
    const ans = roundTo(nums[0] + nums[1], 4);
    return { valid: true, a: nums[0], b: nums[1], op: "+", answer: ans, steps: [`${nums[0]} + ${nums[1]} = ${ans}`] };
  }
  if (nums.length >= 2 && /divide|divided by|quotient|భాగించ|భాగాహార/i.test(text)) {
    if (nums[1] === 0) return { valid: false, warning: "Cannot divide by zero." };
    const ans = roundTo(nums[0] / nums[1], 4);
    return { valid: true, a: nums[0], b: nums[1], op: "÷", answer: ans, steps: [`${nums[0]} ÷ ${nums[1]} = ${ans}`] };
  }
  if (nums.length >= 2 && /multiply|product|times|గుణించ|గుణకార/i.test(text)) {
    const ans = roundTo(nums[0] * nums[1], 4);
    return { valid: true, a: nums[0], b: nums[1], op: "×", answer: ans, steps: [`${nums[0]} × ${nums[1]} = ${ans}`] };
  }
  if (nums.length >= 2 && /subtract|difference|minus|తీసివే/i.test(text)) {
    const ans = roundTo(nums[0] - nums[1], 4);
    return { valid: true, a: nums[0], b: nums[1], op: "−", answer: ans, steps: [`${nums[0]} − ${nums[1]} = ${ans}`] };
  }
  return { valid: false };
}

const basicArithmeticV2: SubjectAdapterV2 = {
  id: "basic_arithmetic",
  subject: "Mathematics",
  topic: "Foundational Arithmetic",
  label: "Basic Arithmetic (+, −, ×, ÷)",
  hasCalibratedPriors: false,
  parseQuestion: (text) => {
    const res = solveBasicArithmetic(text);
    return {
      rawText: text,
      matched: res.valid,
      adapterId: "basic_arithmetic",
      numericalParameters:
        res.a !== undefined && res.b !== undefined
          ? [
              { name: "operand_a", value: res.a, unit: "" },
              { name: "operand_b", value: res.b, unit: "" },
            ]
          : [],
      missingQuantities: res.valid ? [] : res.warning ? [res.warning] : ["Two operands and an operation"],
    };
  },
  identifyConcepts: () => [
    { canonicalId: "mathematics::basic_arithmetic", label: "Basic Arithmetic", topic: "Foundational Arithmetic" },
  ],
  identifyPrerequisites: () => ["Number sense", "Place value", "Basic operation symbols (+, −, ×, ÷)"],
  validateAnswer: (text, studentAnswer) => {
    const sol = solveBasicArithmetic(text);
    if (!sol.valid || sol.answer === undefined) {
      return { isCorrect: false, validationStatus: "requires_review", explanationEn: sol.warning ?? "Incomplete arithmetic expression." };
    }
    const given = parseNumericAnswer(studentAnswer);
    const ok = given !== null && Math.abs(given - sol.answer) < 0.01;
    return {
      isCorrect: ok,
      expectedAnswer: sol.answer,
      expectedUnit: "",
      validationStatus: "deterministically_verified",
      explanationEn: ok ? `Correct! ${sol.steps?.[0]}` : `Expected ${sol.answer}, received ${studentAnswer}.`,
    };
  },
  classifyError: (text, studentAnswer) => {
    const sol = solveBasicArithmetic(text);
    const given = parseNumericAnswer(studentAnswer);
    if (!sol.valid || sol.answer === undefined || given === null) {
      return { signature: null, category: "unknown", explanationEn: "Unable to compare numeric result.", suggestedHypothesis: "MATH" };
    }
    if (Math.abs(given - sol.answer) < 0.01) {
      return { signature: null, category: "none", explanationEn: "Matches expected arithmetic result.", suggestedHypothesis: null };
    }
    if (sol.a !== undefined && sol.b !== undefined) {
      if (sol.op === "−" && Math.abs(given - (sol.a + sol.b)) < 0.01) return { signature: "wrong_operation_added", category: "misinterpretation", explanationEn: "Added instead of subtracting.", suggestedHypothesis: "Q_COMP" };
      if (sol.op === "−" && Math.abs(given - (sol.b - sol.a)) < 0.01) return { signature: "reversed_subtraction", category: "sign_error", explanationEn: "Reversed subtraction order (b − a instead of a − b).", suggestedHypothesis: "MATH" };
      if (sol.op === "÷" && Math.abs(given - sol.a * sol.b) < 0.01) return { signature: "wrong_operation_multiplied", category: "misinterpretation", explanationEn: "Multiplied instead of dividing.", suggestedHypothesis: "MATH" };
      if (sol.op === "×" && Math.abs(given - (sol.a + sol.b)) < 0.01) return { signature: "added_instead_of_multiplying", category: "conceptual", explanationEn: "Added operands instead of multiplying.", suggestedHypothesis: "CONCEPT" };
    }
    return { signature: "arithmetic_slip", category: "arithmetic", explanationEn: "Result differs from expected value; double-check each arithmetic step.", suggestedHypothesis: "MATH" };
  },
  generateVariants: (text, lang) => {
    const sol = solveBasicArithmetic(text);
    if (!sol.valid || sol.a === undefined || sol.b === undefined || !sol.op) return [];
    const opWordEn = sol.op === "+" ? "plus" : sol.op === "−" ? "minus" : sol.op === "×" ? "multiplied by" : "divided by";
    const opWordTe = sol.op === "+" ? "కూడితే" : sol.op === "−" ? "తీసివేస్తే" : sol.op === "×" ? "గుణిస్తే" : "భాగిస్తే";
    const isTe = lang === "te" || lang === "te_romanized";
    const langQ = isTe
      ? `What is ${sol.a} ${opWordEn} ${sol.b}?`
      : `${sol.a} ను ${sol.b} తో ${opWordTe} ఎంత వస్తుంది?`;
    const kept = `Same numbers (${sol.a}, ${sol.b}) and operation (${sol.op}).`;

    return [
      {
        id: "var_arith_lang",
        kind: isTe ? "english_equivalent" : "telugu_equivalent",
        diagnosticObjective: "Separate language phrasing from arithmetic skill.",
        targetHypothesis: "LANG",
        changedFactor: isTe ? "Language → English" : "Language → Telugu",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: "deterministically_verified",
        expectedAnswer: sol.answer,
        questionText: langQ,
        prompt: langQ,
        language: isTe ? "en" : "te",
        studentFriendlyInstruction: isTe ? "Let’s try the same calculation in clear English." : "Let’s try the same question in Telugu.",
        studentFriendlyInstructionTe: isTe ? "ఇదే లెక్కను ఇంగ్లీష్‌లో ప్రయత్నిద్దాం." : "ఇదే ప్రశ్నను తెలుగులో ప్రయత్నిద్దాం.",
        answerType: "numeric",
        lockTestedLanguage: true,
      },
      {
        id: "var_arith_interp",
        kind: "interpretation_check",
        diagnosticObjective: "Verify the student recognises the operation symbol without word clutter.",
        targetHypothesis: "Q_COMP",
        changedFactor: "Wording → Direct expression",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: "deterministically_verified",
        expectedAnswer: sol.answer,
        questionText: `Compute: ${sol.a} ${sol.op} ${sol.b}`,
        prompt: `Compute: ${sol.a} ${sol.op} ${sol.b}`,
        language: "en",
        studentFriendlyInstruction: "Let’s try a small calculation.",
        studentFriendlyInstructionTe: "ఒక చిన్న లెక్క చేసి చూద్దాం.",
        answerType: "numeric",
      },
    ];
  },
  verifyEquivalence: (base, variantAnswer) => ({
    equivalent: base.expectedAnswer !== undefined && variantAnswer !== undefined && Math.abs(base.expectedAnswer - variantAnswer) < 0.01,
    reason: "Arithmetic value equivalence checked deterministically.",
  }),
  generateReassessment: (text) => {
    const sol = solveBasicArithmetic(text);
    const a = sol.a === 36 ? 42 : 36;
    const b = sol.op === "÷" ? 6 : sol.b === 9 ? 7 : 9;
    const op = sol.op ?? "+";
    const ans = op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : roundTo(a / b, 2);
    return {
      promptEn: `Calculate: ${a} ${op} ${b}`,
      promptTe: `లెక్కించండి: ${a} ${op} ${b}`,
      expectedAnswer: ans,
      expectedUnit: "",
      canonicalConceptId: "mathematics::basic_arithmetic",
    };
  },
};

function makeSolvableVariants(
  id: "newtons_second_law" | "ohms_law" | "linear_equations" | "speed_distance_time" | "basic_percentage",
  text: string,
  r: AdapterValidationResult,
  lang: "en" | "te" | "mixed" | "te_romanized"
): CounterfactualVariantSpec[] {
  const isTe = lang === "te" || lang === "te_romanized";
  const kept = r.numericalParameters.length
    ? `Same values (${r.numericalParameters.map((p) => `${p.value}${p.unit}`).join(", ")}) and same answer.`
    : "Core concept and reasoning kept identical.";

  if (id === "newtons_second_law") {
    const m = r.numericalParameters.find((p) => p.name === "mass")?.siValue ?? 5;
    const pF = r.numericalParameters.find((p) => p.name === "applied_force")?.siValue ?? 30;
    const fF = r.numericalParameters.find((p) => p.name === "opposing_force")?.siValue ?? 10;
    const qEn = `A ${m} kg box is pushed forward with ${pF} N. Friction pushes backward with ${fF} N. What is its acceleration?`;
    const qTe = `${m} కిలోగ్రాముల పెట్టెను ముందుకు ${pF} న్యూటన్ల బలంతో నెడుతున్నారు. వెనుకకు ${fF} న్యూటన్ల ఘర్షణ బలం పనిచేస్తోంది. పెట్టె త్వరణం ఎంత?`;
    const mathQ = `Calculate: (${pF} − ${fF}) ÷ ${m}`;
    const glossary: SupportingGlossaryEntry[] = [
      { termEn: "Force", termTe: "బలం", meaningEn: "A push or pull measured in newtons (N).", meaningTe: "నెట్టడం లేదా లాగడం (N లో కొలుస్తాం)." },
      { termEn: "Friction", termTe: "ఘర్షణ", meaningEn: "A force opposing the motion.", meaningTe: "కదలికను వ్యతిరేకించే బలం." },
      { termEn: "Acceleration", termTe: "త్వరణం", meaningEn: "How quickly velocity changes (m/s²).", meaningTe: "వేగం మారే రేటు (m/s²)." },
    ];
    return [
      {
        id: `var_${id}_lang`,
        kind: isTe ? "english_equivalent" : "telugu_equivalent",
        diagnosticObjective: "Separate language comprehension from Newton's Second Law physics reasoning.",
        targetHypothesis: "LANG",
        changedFactor: isTe ? "Language → English" : "Language → Telugu",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: isTe ? qEn : qTe,
        prompt: isTe ? qEn : qTe,
        language: isTe ? "en" : "te",
        studentFriendlyInstruction: isTe ? "Let’s try the same question in clear English." : "Let’s try the same question in Telugu.",
        studentFriendlyInstructionTe: isTe ? "ఇదే ప్రశ్నను సులభమైన ఇంగ్లీష్‌లో ప్రయత్నిద్దాం." : "ఇదే ప్రశ్నను తెలుగులో ప్రయత్నిద్దాం.",
        answerType: "numeric",
        expectedUnit: "m/s²",
        lockTestedLanguage: true,
      },
      {
        id: `var_${id}_vocab`,
        kind: "vocabulary_support",
        diagnosticObjective: "Isolate technical physics vocabulary familiarity while keeping exact wording.",
        targetHypothesis: "VOCAB",
        changedFactor: "Added word meanings",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: qEn,
        prompt: qEn,
        language: "mixed",
        studentFriendlyInstruction: "Some of these words can be confusing. Look at their meanings and try again.",
        studentFriendlyInstructionTe: "కొన్ని పదాలు గందరగోళంగా ఉండవచ్చు. వాటి అర్థాలు చూసి మళ్ళీ ప్రయత్నిద్దాం.",
        answerType: "numeric",
        expectedUnit: "m/s²",
        supportingGlossary: glossary,
        hint: "Force = బలం · Friction = ఘర్షణ · Acceleration = త్వరణం",
      },
      {
        id: `var_${id}_visual`,
        kind: "diagram_representation",
        diagnosticObjective: "Check whether visual force arrows unlock solving compared with text only.",
        targetHypothesis: "VISUAL",
        changedFactor: "Added force-arrow diagram",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: `Using the picture of the ${m} kg block below, what is its acceleration?`,
        prompt: `Using the picture of the ${m} kg block below, what is its acceleration?`,
        language: "en",
        studentFriendlyInstruction: "Let’s look at the picture together.",
        studentFriendlyInstructionTe: "ఈ చిత్రాన్ని కలిసి చూద్దాం.",
        answerType: "numeric",
        expectedUnit: "m/s²",
        accessibleDescription: `A ${m} kg block with a forward push arrow labeled ${pF} N to the right and an opposing friction arrow labeled ${fF} N to the left.`,
        diagramData: {
          kind: "fbd",
          massKg: m,
          pushN: pF,
          frictionN: fF,
          captionEn: `Force diagram for the ${m} kg block`,
          captionTe: `${m} kg పెట్టెకు బలాల రేఖాచిత్రం`,
        },
      },
      {
        id: `var_${id}_prereq`,
        kind: "math_prerequisite",
        diagnosticObjective: "Check underlying arithmetic calculation without physics wording.",
        targetHypothesis: "MATH",
        changedFactor: "Pure arithmetic step (no physics story)",
        preservedFactors: `Same arithmetic numbers (${pF}, ${fF}, ${m}).`,
        keptConstant: `Same arithmetic numbers (${pF}, ${fF}, ${m}).`,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: mathQ,
        prompt: mathQ,
        language: "en",
        studentFriendlyInstruction: "Let’s try a small calculation.",
        studentFriendlyInstructionTe: "ఒక చిన్న లెక్క చేసి చూద్దాం.",
        answerType: "numeric",
      },
    ];
  }

  if (id === "ohms_law") {
    const V = r.numericalParameters.find((p) => p.name === "voltage")?.siValue;
    const R = r.numericalParameters.find((p) => p.name === "resistance")?.siValue;
    const I = r.numericalParameters.find((p) => p.name === "current")?.siValue;

    const solvingFor = V !== undefined && R !== undefined ? "I" : I !== undefined && R !== undefined ? "V" : "R";
    const qEn =
      solvingFor === "I"
        ? `A ${V} V battery is connected to a ${R} Ω resistor. What is the electric current in the circuit?`
        : solvingFor === "V"
          ? `A current of ${I} A flows through a ${R} Ω resistor. What is the voltage across it?`
          : `A ${V} V supply drives a current of ${I} A. What is the resistance?`;
    const qTe =
      solvingFor === "I"
        ? `${V} V బ్యాటరీకి ${R} Ω నిరోధాన్ని కనెక్ట్ చేస్తే విద్యుత్ ప్రవాహం ఎంత?`
        : solvingFor === "V"
          ? `${R} Ω నిరోధం గుండా ${I} A విద్యుత్ ప్రవాహం వెళుతుంటే వోల్టేజ్ ఎంత?`
          : `${V} V బ్యాటరీ ${I} A విద్యుత్ ప్రవాహాన్ని ఇస్తే నిరోధం ఎంత?`;
    const mathQ =
      solvingFor === "I"
        ? `What is ${V} ÷ ${R}?`
        : solvingFor === "V"
          ? `What is ${I} × ${R}?`
          : `What is ${V} ÷ ${I}?`;
    const unit = solvingFor === "I" ? "A" : solvingFor === "V" ? "V" : "Ω";
    const glossary: SupportingGlossaryEntry[] = [
      { termEn: "Voltage (V)", termTe: "వోల్టేజ్", meaningEn: "The electrical push from a battery.", meaningTe: "బ్యాటరీ ఇచ్చే విద్యుత్ పీడనం." },
      { termEn: "Resistance (Ω)", termTe: "నిరోధం", meaningEn: "How strongly a component slows down current.", meaningTe: "విద్యుత్ ప్రవాహాన్ని అడ్డుకునే గుణం." },
      { termEn: "Current (A)", termTe: "విద్యుత్ ప్రవాహం", meaningEn: "The flow of electric charge in a circuit.", meaningTe: "సర్క్యూట్‌లో ఆవేశం ప్రవహించే వేగం." },
    ];

    return [
      {
        id: `var_${id}_lang`,
        kind: isTe ? "english_equivalent" : "telugu_equivalent",
        diagnosticObjective: "Separate language phrasing from Ohm's Law reasoning.",
        targetHypothesis: "LANG",
        changedFactor: isTe ? "Language → English" : "Language → Telugu",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: isTe ? qEn : qTe,
        prompt: isTe ? qEn : qTe,
        language: isTe ? "en" : "te",
        studentFriendlyInstruction: isTe ? "Let’s try the same question in clear English." : "Let’s try the same question in Telugu.",
        studentFriendlyInstructionTe: isTe ? "ఇదే ప్రశ్నను సులభమైన ఇంగ్లీష్‌లో ప్రయత్నిద్దాం." : "ఇదే ప్రశ్నను తెలుగులో ప్రయత్నిద్దాం.",
        answerType: "numeric",
        expectedUnit: unit,
        lockTestedLanguage: true,
      },
      {
        id: `var_${id}_vocab`,
        kind: "vocabulary_support",
        diagnosticObjective: "Isolate electrical terminology (voltage, resistance, current).",
        targetHypothesis: "VOCAB",
        changedFactor: "Added word meanings",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: qEn,
        prompt: qEn,
        language: "mixed",
        studentFriendlyInstruction: "Some of these words can be confusing. Look at their meanings and try again.",
        studentFriendlyInstructionTe: "కొన్ని పదాలు గందరగోళంగా ఉండవచ్చు. వాటి అర్థాలు చూసి మళ్ళీ ప్రయత్నిద్దాం.",
        answerType: "numeric",
        expectedUnit: unit,
        supportingGlossary: glossary,
        hint: "Voltage = వోల్టేజ్ · Resistance = నిరోధం · Current = విద్యుత్ ప్రవాహం",
      },
      {
        id: `var_${id}_visual`,
        kind: "diagram_representation",
        diagnosticObjective: "Check whether a simple circuit schematic makes the relationship clear.",
        targetHypothesis: "VISUAL",
        changedFactor: "Added circuit diagram",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText:
          solvingFor === "I"
            ? "Look at the circuit below. What is the current I?"
            : solvingFor === "V"
              ? "Look at the circuit below. What is the voltage V?"
              : "Look at the circuit below. What is the resistance R?",
        prompt:
          solvingFor === "I"
            ? "Look at the circuit below. What is the current I?"
            : solvingFor === "V"
              ? "Look at the circuit below. What is the voltage V?"
              : "Look at the circuit below. What is the resistance R?",
        language: "en",
        studentFriendlyInstruction: "Let’s look at the picture together.",
        studentFriendlyInstructionTe: "ఈ సర్క్యూట్ చిత్రాన్ని కలిసి చూద్దాం.",
        answerType: "numeric",
        expectedUnit: unit,
        accessibleDescription: `Simple DC circuit loop with battery ${V !== undefined ? `${V} V` : "V = ?"}, resistor ${R !== undefined ? `${R} Ω` : "R = ?"}, and current ${I !== undefined ? `${I} A` : "I = ?"}.`,
        diagramData: {
          kind: "circuit",
          voltageV: V,
          resistanceOhm: R,
          currentA: I,
          captionEn: "Simple series DC circuit",
          captionTe: "సరళమైన DC సర్క్యూట్ చిత్రం",
        },
      },
      {
        id: `var_${id}_prereq`,
        kind: "math_prerequisite",
        diagnosticObjective: "Verify underlying division/multiplication without circuit terminology.",
        targetHypothesis: "MATH",
        changedFactor: "Pure arithmetic step",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: mathQ,
        prompt: mathQ,
        language: "en",
        studentFriendlyInstruction: "Let’s try a small calculation.",
        studentFriendlyInstructionTe: "ఒక చిన్న లెక్క చేసి చూద్దాం.",
        answerType: "numeric",
      },
    ];
  }

  if (id === "linear_equations") {
    const a = r.numericalParameters.find((p) => p.name === "a")?.value ?? 1;
    const b = r.numericalParameters.find((p) => p.name === "b")?.value ?? 0;
    const c = r.numericalParameters.find((p) => p.name === "c")?.value ?? 0;
    const bSign = b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`;
    const qEn = `Find the value of x: ${a}x ${bSign} = ${c}`;
    const qTe = `x విలువను కనుగొనండి: ${a}x ${bSign} = ${c}`;
    const stepVal = roundTo(c - b, 4);
    const stepPrompt = b >= 0 ? `What is ${c} − ${b}?` : `What is ${c} + ${Math.abs(b)}?`;

    return [
      {
        id: `var_${id}_lang`,
        kind: isTe ? "english_equivalent" : "telugu_equivalent",
        diagnosticObjective: "Separate language phrasing from linear equation solving.",
        targetHypothesis: "LANG",
        changedFactor: isTe ? "Language → English" : "Language → Telugu",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: isTe ? qEn : qTe,
        prompt: isTe ? qEn : qTe,
        language: isTe ? "en" : "te",
        studentFriendlyInstruction: isTe ? "Let’s try the same question in clear English." : "Let’s try the same question in Telugu.",
        studentFriendlyInstructionTe: isTe ? "ఇదే ప్రశ్నను ఇంగ్లీష్‌లో ప్రయత్నిద్దాం." : "ఇదే ప్రశ్నను తెలుగులో ప్రయత్నిద్దాం.",
        answerType: "numeric",
        lockTestedLanguage: true,
      },
      {
        id: `var_${id}_vocab`,
        kind: "vocabulary_support",
        diagnosticObjective: "Check equation phrasing with clear term meanings.",
        targetHypothesis: "VOCAB",
        changedFactor: "Added word meanings",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: qEn,
        prompt: qEn,
        language: "mixed",
        studentFriendlyInstruction: "Some words can be confusing. Look at their meanings and try again.",
        studentFriendlyInstructionTe: "కొన్ని పదాల అర్థాలు చూసి మళ్ళీ ప్రయత్నిద్దాం.",
        answerType: "numeric",
        supportingGlossary: [
          { termEn: "Solve for x", termTe: "x విలువ కనుగొనండి", meaningEn: "Find the number that makes both sides equal.", meaningTe: "రెండు వైపులా సమానమయ్యే సంఖ్యను కనుగొనండి." },
          { termEn: "Inverse operation", termTe: "విలోమ ప్రక్రియ", meaningEn: "Undo + with −, and undo × with ÷.", meaningTe: "+ ను − తో, × ను ÷ తో తీసివేయండి." },
        ],
      },
      {
        id: `var_${id}_prereq`,
        kind: "math_prerequisite",
        diagnosticObjective: "Check whether the student flips the sign correctly when isolating the x term.",
        targetHypothesis: "MATH",
        changedFactor: "Isolated first algebra step",
        preservedFactors: `Uses the exact constant (${b}) and right-hand side (${c}).`,
        keptConstant: `Uses the exact constant (${b}) and right-hand side (${c}).`,
        validationStatus: r.validationStatus,
        expectedAnswer: stepVal,
        questionText: `If ${a}x ${bSign} = ${c}, first step: ${stepPrompt}`,
        prompt: `If ${a}x ${bSign} = ${c}, first step: ${stepPrompt}`,
        language: "en",
        studentFriendlyInstruction: "Let’s try the first small step.",
        studentFriendlyInstructionTe: "మొదటి చిన్న అడుగు చేసి చూద్దాం.",
        answerType: "numeric",
      },
    ];
  }

  if (id === "speed_distance_time") {
    const d = r.numericalParameters.find((p) => p.name === "distance")?.value;
    const t = r.numericalParameters.find((p) => p.name === "time")?.value;
    const v = r.numericalParameters.find((p) => p.name === "speed")?.value;
    const isSpeedQ = d !== undefined && t !== undefined;
    const isDistQ = v !== undefined && t !== undefined;
    if (!isSpeedQ && !isDistQ) {
      return [
        {
          id: `var_${id}_lang`,
          kind: isTe ? "english_equivalent" : "telugu_equivalent",
          diagnosticObjective: "Separate language phrasing from conceptual motion/graph reasoning.",
          targetHypothesis: "LANG",
          changedFactor: isTe ? "Language → English" : "Language → Telugu",
          preservedFactors: "Same conceptual speed/distance/time question.",
          keptConstant: "Same conceptual speed/distance/time question.",
          validationStatus: "requires_review",
          questionText: isTe
            ? `In your own words, what is this question asking: "${text}"?`
            : `సరళమైన తెలుగులో, ఈ ప్రశ్న ఏమి అడుగుతోంది? "${text}"`,
          prompt: isTe
            ? `In your own words, what is this question asking: "${text}"?`
            : `సరళమైన తెలుగులో, ఈ ప్రశ్న ఏమి అడుగుతోంది? "${text}"`,
          language: isTe ? "en" : "te",
          studentFriendlyInstruction: isTe
            ? "Tell me in simple English what this question means."
            : "ఈ ప్రశ్న ఏమి చెబుతుందో మీ సొంత మాటల్లో చెప్పండి.",
          studentFriendlyInstructionTe: "ఈ ప్రశ్న ఏమి చెబుతుందో మీ సొంత మాటల్లో చెప్పండి.",
          answerType: "text",
          lockTestedLanguage: isTe,
        },
        {
          id: `var_${id}_vocab`,
          kind: "vocabulary_support",
          diagnosticObjective: "Clarify motion terminology before asking the student to reason.",
          targetHypothesis: "VOCAB",
          changedFactor: "Added word meanings",
          preservedFactors: "Same conceptual question.",
          keptConstant: "Same conceptual question.",
          validationStatus: "requires_review",
          questionText: text,
          prompt: text,
          language: "mixed",
          studentFriendlyInstruction: "Look at these word meanings, then tell me what you think.",
          studentFriendlyInstructionTe: "ఈ పదాల అర్థాలు చూసి, మీ ఆలోచన చెప్పండి.",
          answerType: "text",
          supportingGlossary: [
            { termEn: "Speed", termTe: "వేగం", meaningEn: "How fast distance changes over time.", meaningTe: "సమయంతో దూరం ఎంత వేగంగా మారుతుంది." },
            { termEn: "Distance-time graph", termTe: "దూరం-సమయం గ్రాఫ్", meaningEn: "A graph with distance on the vertical axis and time on the horizontal axis.", meaningTe: "నిలువు అక్షంపై దూరం, అడ్డు అక్షంపై సమయం చూపే గ్రాఫ్." },
          ],
        },
      ];
    }
    const qEn = isSpeedQ
      ? `An object travels ${d} km in ${t} hours. What is its average speed?`
      : `An object moves at ${v} km/h for ${t} hours. How far does it travel?`;
    const qTe = isSpeedQ
      ? `ఒక వాహనం ${t} గంటలలో ${d} కి.మీ దూరం ప్రయాణిస్తుంది. దాని సగటు వేగం ఎంత?`
      : `ఒక వాహనం గంటకు ${v} కి.మీ వేగంతో ${t} గంటలు ప్రయాణిస్తుంది. అది వెళ్ళిన దూరం ఎంత?`;
    const mathQ = isSpeedQ ? `What is ${d} ÷ ${t}?` : `What is ${v} × ${t}?`;

    return [
      {
        id: `var_${id}_lang`,
        kind: isTe ? "english_equivalent" : "telugu_equivalent",
        diagnosticObjective: "Separate language phrasing from speed-distance-time reasoning.",
        targetHypothesis: "LANG",
        changedFactor: isTe ? "Language → English" : "Language → Telugu",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: isTe ? qEn : qTe,
        prompt: isTe ? qEn : qTe,
        language: isTe ? "en" : "te",
        studentFriendlyInstruction: isTe ? "Let’s try the same question in clear English." : "Let’s try the same question in Telugu.",
        studentFriendlyInstructionTe: isTe ? "ఇదే ప్రశ్నను ఇంగ్లీష్‌లో ప్రయత్నిద్దాం." : "ఇదే ప్రశ్నను తెలుగులో ప్రయత్నిద్దాం.",
        answerType: "numeric",
        expectedUnit: r.expectedUnit,
        lockTestedLanguage: true,
      },
      {
        id: `var_${id}_vocab`,
        kind: "vocabulary_support",
        diagnosticObjective: "Check familiarity with speed/distance/time terminology.",
        targetHypothesis: "VOCAB",
        changedFactor: "Added word meanings",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: qEn,
        prompt: qEn,
        language: "mixed",
        studentFriendlyInstruction: "Here are helpful word meanings. Try solving again.",
        studentFriendlyInstructionTe: "ఈ పదాల అర్థాలు చూసి మళ్ళీ ప్రయత్నిద్దాం.",
        answerType: "numeric",
        expectedUnit: r.expectedUnit,
        supportingGlossary: [
          { termEn: "Speed", termTe: "వేగం", meaningEn: "How far something moves each hour or second.", meaningTe: "ఒక గంట లేదా సెకనులో వెళ్ళే దూరం." },
          { termEn: "Distance", termTe: "దూరం", meaningEn: "Total path length travelled.", meaningTe: "ప్రయాణించిన మొత్తం పొడవు." },
        ],
      },
      {
        id: `var_${id}_prereq`,
        kind: "math_prerequisite",
        diagnosticObjective: "Check underlying division or multiplication cleanly.",
        targetHypothesis: "MATH",
        changedFactor: "Pure arithmetic step",
        preservedFactors: kept,
        keptConstant: kept,
        validationStatus: r.validationStatus,
        expectedAnswer: r.expectedAnswer,
        questionText: mathQ,
        prompt: mathQ,
        language: "en",
        studentFriendlyInstruction: "Let’s try a small calculation.",
        studentFriendlyInstructionTe: "ఒక చిన్న లెక్క చేసి చూద్దాం.",
        answerType: "numeric",
      },
    ];
  }

  // basic_percentage
  const p = r.numericalParameters.find((x) => x.name === "percent")?.value;
  const base = r.numericalParameters.find((x) => x.name === "base")?.value;
  const part = r.numericalParameters.find((x) => x.name === "part")?.value;
  const whole = r.numericalParameters.find((x) => x.name === "whole")?.value;
  const isOf = p !== undefined && base !== undefined;
  const qEn = isOf ? `Find ${p}% of ${base}.` : `What percentage is ${part} out of ${whole}?`;
  const qTe = isOf ? `${base} లో ${p} శాతం ఎంత?` : `${whole} లో ${part} ఎంత శాతం?`;
  const mathQ = isOf
    ? `Calculate (${p} ÷ 100) × ${base}`
    : `Calculate (${part} ÷ ${whole}) × 100`;

  return [
    {
      id: `var_${id}_lang`,
      kind: isTe ? "english_equivalent" : "telugu_equivalent",
      diagnosticObjective: "Separate language phrasing from percentage calculation.",
      targetHypothesis: "LANG",
      changedFactor: isTe ? "Language → English" : "Language → Telugu",
      preservedFactors: kept,
      keptConstant: kept,
      validationStatus: r.validationStatus,
      expectedAnswer: r.expectedAnswer,
      questionText: isTe ? qEn : qTe,
      prompt: isTe ? qEn : qTe,
      language: isTe ? "en" : "te",
      studentFriendlyInstruction: isTe ? "Let’s try the same question in clear English." : "Let’s try the same question in Telugu.",
      studentFriendlyInstructionTe: isTe ? "ఇదే ప్రశ్నను ఇంగ్లీష్‌లో ప్రయత్నిద్దాం." : "ఇదే ప్రశ్నను తెలుగులో ప్రయత్నిద్దాం.",
      answerType: "numeric",
      expectedUnit: r.expectedUnit,
      lockTestedLanguage: true,
    },
    {
      id: `var_${id}_vocab`,
      kind: "vocabulary_support",
      diagnosticObjective: "Check understanding of the word 'percent' (per hundred).",
      targetHypothesis: "VOCAB",
      changedFactor: "Added word meanings",
      preservedFactors: kept,
      keptConstant: kept,
      validationStatus: r.validationStatus,
      expectedAnswer: r.expectedAnswer,
      questionText: qEn,
      prompt: qEn,
      language: "mixed",
      studentFriendlyInstruction: "Let’s quickly check what ‘percent’ means, then solve.",
      studentFriendlyInstructionTe: "‘శాతం’ అర్థం చూసి మళ్ళీ ప్రయత్నిద్దాం.",
      answerType: "numeric",
      expectedUnit: r.expectedUnit,
      supportingGlossary: [
        { termEn: "Percent (%)", termTe: "శాతం (%)", meaningEn: "Means ‘out of 100’. Divide by 100 first.", meaningTe: "100 లో భాగం అని అర్థం. ముందుగా 100 తో భాగించాలి." },
      ],
    },
    {
      id: `var_${id}_prereq`,
      kind: "math_prerequisite",
      diagnosticObjective: "Check the divide-by-100 decimal conversion step.",
      targetHypothesis: "MATH",
      changedFactor: "Pure decimal arithmetic step",
      preservedFactors: kept,
      keptConstant: kept,
      validationStatus: r.validationStatus,
      expectedAnswer: r.expectedAnswer,
      questionText: mathQ,
      prompt: mathQ,
      language: "en",
      studentFriendlyInstruction: "Let’s try a small calculation.",
      studentFriendlyInstructionTe: "ఒక చిన్న లెక్క చేసి చూద్దాం.",
      answerType: "numeric",
    },
  ];
}

function wrapExistingAdapter(
  id: "newtons_second_law" | "ohms_law" | "linear_equations" | "speed_distance_time" | "basic_percentage"
): SubjectAdapterV2 {
  const sampleText =
    id === "newtons_second_law"
      ? "5 kg 30 N 10 N friction acceleration"
      : id === "ohms_law"
        ? "12 V 4 Ω resistor current"
        : id === "linear_equations"
          ? "3x + 5 = 20"
          : id === "speed_distance_time"
            ? "100 km in 2 hours speed"
            : "20% of 200";
  const legacy = findSubjectAdapter(sampleText)!;

  return {
    id: legacy.id,
    subject: legacy.subject,
    topic: legacy.topic,
    label: legacy.label,
    hasCalibratedPriors: id === "newtons_second_law",
    parseQuestion: (text) => {
      const r = legacy.validateAndSolve(text);
      return {
        rawText: text,
        matched: legacy.matches(text),
        adapterId: legacy.id,
        numericalParameters: r.numericalParameters,
        missingQuantities: r.validationStatus === "requires_review" ? [r.warning ?? "Missing required value"] : [],
      };
    },
    identifyConcepts: () => [
      { canonicalId: slugifyConceptId(legacy.subject, legacy.topic), label: legacy.label, topic: legacy.topic },
    ],
    identifyPrerequisites: () => legacy.prerequisites,
    validateAnswer: (text, studentAnswer) => {
      const r = legacy.validateAndSolve(text);
      if (r.validationStatus !== "deterministically_verified" || r.expectedAnswer === undefined) {
        return { isCorrect: false, validationStatus: r.validationStatus, explanationEn: r.warning ?? "Cannot verify deterministically without complete inputs." };
      }
      const given = parseNumericAnswer(studentAnswer);
      const ok = given !== null && Math.abs(given - r.expectedAnswer) < 0.05;
      return {
        isCorrect: ok,
        expectedAnswer: r.expectedAnswer,
        expectedUnit: r.expectedUnit,
        validationStatus: "deterministically_verified",
        explanationEn: ok ? `Verified correct: ${r.expectedDisplay}.` : `Expected ${r.expectedDisplay}, got ${studentAnswer}.`,
      };
    },
    classifyError: (text, studentAnswer) => {
      const r = legacy.validateAndSolve(text);
      const given = parseNumericAnswer(studentAnswer);
      if (r.expectedAnswer === undefined || given === null) {
        return { signature: null, category: "unknown", explanationEn: "Missing numeric value to classify.", suggestedHypothesis: "Q_COMP" };
      }
      if (Math.abs(given - r.expectedAnswer) < 0.05) {
        return { signature: null, category: "none", explanationEn: "Answer matches verified result.", suggestedHypothesis: null };
      }

      if (id === "newtons_second_law") {
        const m = r.numericalParameters.find((p) => p.name === "mass")?.siValue;
        const pF = r.numericalParameters.find((p) => p.name === "applied_force")?.siValue;
        const fF = r.numericalParameters.find((p) => p.name === "opposing_force")?.siValue ?? 0;
        if (m && pF !== undefined) {
          const sol = solveNetForceAccel({ massKg: m, pushForceN: pF, frictionForceN: fF });
          if (Math.abs(given - (pF + fF) / m) < 0.05) return { signature: "added_friction", category: "conceptual", explanationEn: "Added opposing friction instead of subtracting it.", suggestedHypothesis: "CONCEPT" };
          if (Math.abs(given - pF / m) < 0.05) return { signature: "ignored_friction", category: "misinterpretation", explanationEn: "Ignored the opposing friction force.", suggestedHypothesis: "VOCAB" };
          if (Math.abs(given - sol.netForceN) < 0.05) return { signature: "stopped_at_net_force", category: "incomplete_step", explanationEn: "Computed net force correctly but stopped before dividing by mass.", suggestedHypothesis: "Q_COMP" };
          if (sol.netForceN > 0 && Math.abs(given - m / sol.netForceN) < 0.05) return { signature: "inverted_ratio", category: "formula_selection", explanationEn: "Inverted the formula (used m / F_net instead of F_net / m).", suggestedHypothesis: "MATH" };
        }
      }
      if (id === "ohms_law") {
        const V = r.numericalParameters.find((p) => p.name === "voltage")?.siValue;
        const R = r.numericalParameters.find((p) => p.name === "resistance")?.siValue;
        const I = r.numericalParameters.find((p) => p.name === "current")?.siValue;
        if (V !== undefined && R !== undefined) {
          if (Math.abs(given - V * R) < 0.05) return { signature: "multiplied_v_and_r", category: "formula_selection", explanationEn: "Multiplied V × R instead of using I = V ÷ R.", suggestedHypothesis: "MATH" };
          if (Math.abs(given - R / V) < 0.05) return { signature: "inverted_ohms_ratio", category: "formula_selection", explanationEn: "Inverted ratio (R ÷ V instead of V ÷ R).", suggestedHypothesis: "MATH" };
        }
        if (I !== undefined && R !== undefined && Math.abs(given - R / I) < 0.05) return { signature: "divided_instead_of_multiplying_ir", category: "formula_selection", explanationEn: "Divided R ÷ I instead of multiplying V = I × R.", suggestedHypothesis: "CONCEPT" };
        if (V !== undefined && I !== undefined && Math.abs(given - V * I) < 0.05) return { signature: "computed_power_instead_of_resistance", category: "misinterpretation", explanationEn: "Computed V × I instead of V ÷ I.", suggestedHypothesis: "VOCAB" };
      }
      if (id === "linear_equations") {
        const a = r.numericalParameters.find((p) => p.name === "a")?.value;
        const b = r.numericalParameters.find((p) => p.name === "b")?.value;
        const c = r.numericalParameters.find((p) => p.name === "c")?.value;
        if (a && b !== undefined && c !== undefined) {
          if (Math.abs(given - (c + b) / a) < 0.05) return { signature: "sign_flip_error", category: "sign_error", explanationEn: "Moved constant across '=' without flipping its sign.", suggestedHypothesis: "MATH" };
          if (Math.abs(given - (c - b)) < 0.05) return { signature: "forgot_to_divide_coeff", category: "incomplete_step", explanationEn: "Isolated ax correctly but stopped before dividing by a.", suggestedHypothesis: "Q_COMP" };
        }
      }
      if (id === "speed_distance_time") {
        const d = r.numericalParameters.find((p) => p.name === "distance")?.value;
        const t = r.numericalParameters.find((p) => p.name === "time")?.value;
        if (d !== undefined && t !== undefined && Math.abs(given - d * t) < 0.05) return { signature: "multiplied_distance_time", category: "formula_selection", explanationEn: "Multiplied distance × time instead of dividing distance ÷ time.", suggestedHypothesis: "CONCEPT" };
        if (d !== undefined && t !== undefined && d > 0 && Math.abs(given - t / d) < 0.05) return { signature: "inverted_speed_ratio", category: "formula_selection", explanationEn: "Inverted ratio (time ÷ distance instead of distance ÷ time).", suggestedHypothesis: "MATH" };
      }
      if (id === "basic_percentage") {
        const p = r.numericalParameters.find((x) => x.name === "percent")?.value;
        const base = r.numericalParameters.find((x) => x.name === "base")?.value;
        if (p !== undefined && base !== undefined && Math.abs(given - p * base) < 0.05) return { signature: "forgot_divide_by_100", category: "unit_conversion", explanationEn: "Multiplied by percent number without dividing by 100.", suggestedHypothesis: "MATH" };
      }
      return { signature: "unclassified_numeric_error", category: "arithmetic", explanationEn: "Answer differs from the verified value — let’s take a closer look.", suggestedHypothesis: "MATH" };
    },
    generateVariants: (text, lang) => {
      const r = legacy.validateAndSolve(text);
      return makeSolvableVariants(id, text, r, lang);
    },
    verifyEquivalence: (base, variantAnswer) =>
      legacy.checkVariantEquivalence(base, { expectedAnswer: variantAnswer }),
    generateReassessment: (text) => {
      const r = legacy.validateAndSolve(text);
      const fresh = legacy.generateFreshPractice(r.numericalParameters);
      if (!fresh) return null;
      return { ...fresh, canonicalConceptId: slugifyConceptId(legacy.subject, legacy.topic) };
    },
  };
}

const ADAPTER_V2_REGISTRY: SubjectAdapterV2[] = [
  wrapExistingAdapter("linear_equations"),
  wrapExistingAdapter("ohms_law"),
  wrapExistingAdapter("speed_distance_time"),
  wrapExistingAdapter("basic_percentage"),
  wrapExistingAdapter("newtons_second_law"),
  basicArithmeticV2,
];

export function registerSubjectAdapter(adapter: SubjectAdapterV2): void {
  const idx = ADAPTER_V2_REGISTRY.findIndex((a) => a.id === adapter.id);
  if (idx >= 0) ADAPTER_V2_REGISTRY[idx] = adapter;
  else ADAPTER_V2_REGISTRY.push(adapter);
}

export function listSubjectAdaptersV2(): SubjectAdapterV2[] {
  return [...ADAPTER_V2_REGISTRY];
}

export function findSubjectAdapterV2(text: string): SubjectAdapterV2 | null {
  const legacyHit = findSubjectAdapter(text);
  if (legacyHit) {
    return ADAPTER_V2_REGISTRY.find((a) => a.id === legacyHit.id) ?? null;
  }
  const arithHit = ADAPTER_V2_REGISTRY.find((a) => a.id === "basic_arithmetic");
  if (arithHit && arithHit.parseQuestion(text).matched) return arithHit;
  return null;
}

export const FULL_SUBJECT_MATRIX = ADAPTER_V2_REGISTRY.map((a) => ({
  id: a.id,
  subject: a.subject,
  topic: a.topic,
  label: a.label,
  verified: "Deterministically verified",
  hasCalibratedPriors: a.hasCalibratedPriors,
}));
