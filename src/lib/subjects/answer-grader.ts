/**
 * Subject-specific server-side answer grader (Issues 2 & 3).
 *
 * Handles:
 * - Numeric precision with combined absolute + relative tolerance
 * - Equivalent SI & non-SI units (g↔kg, mA↔A, kΩ↔Ω, m↔km, cm/s²↔m/s², km/h↔m/s, etc.)
 * - Accepted formats: fractions (10/2), equations (x = 5), trailing words (amps, newtons, తెలుగు)
 * - Safe rejection of non-numeric / missing / absurd guesses
 *
 * NEVER trusts client-provided correctness booleans!
 */

export interface GraderSpec {
  expectedAnswer: number;
  expectedUnit?: string;
  absTol?: number;
  relTol?: number;
  allowAlgebraicVar?: string;
}

export interface GradeResult {
  isCorrect: boolean;
  parsedValue: number | null;
  parsedUnit: string | null;
  normalizedValue: number | null;
  reason: string;
  unitConversionApplied: boolean;
  acceptedFormat: string;
}

const UNIT_CONVERSIONS: Record<string, { base: string; factor: number }> = {
  // Mass
  kg: { base: "kg", factor: 1 },
  kilogram: { base: "kg", factor: 1 },
  kilograms: { base: "kg", factor: 1 },
  "కిలో": { base: "kg", factor: 1 },
  "కిలోగ్రాములు": { base: "kg", factor: 1 },
  g: { base: "kg", factor: 0.001 },
  gram: { base: "kg", factor: 0.001 },
  grams: { base: "kg", factor: 0.001 },
  // Acceleration
  "m/s²": { base: "m/s²", factor: 1 },
  "m/s^2": { base: "m/s²", factor: 1 },
  "m/s2": { base: "m/s²", factor: 1 },
  "ms-2": { base: "m/s²", factor: 1 },
  "మీ/సె²": { base: "m/s²", factor: 1 },
  "cm/s²": { base: "m/s²", factor: 0.01 },
  "cm/s2": { base: "m/s²", factor: 0.01 },
  // Force
  n: { base: "N", factor: 1 },
  newton: { base: "N", factor: 1 },
  newtons: { base: "N", factor: 1 },
  "న్యూటన్లు": { base: "N", factor: 1 },
  kn: { base: "N", factor: 1000 },
  // Electrical
  a: { base: "A", factor: 1 },
  amp: { base: "A", factor: 1 },
  amps: { base: "A", factor: 1 },
  ampere: { base: "A", factor: 1 },
  amperes: { base: "A", factor: 1 },
  "ఆంపియర్లు": { base: "A", factor: 1 },
  ma: { base: "A", factor: 0.001 },
  v: { base: "V", factor: 1 },
  volt: { base: "V", factor: 1 },
  volts: { base: "V", factor: 1 },
  mv: { base: "V", factor: 0.001 },
  kv: { base: "V", factor: 1000 },
  "ω": { base: "Ω", factor: 1 },
  ohm: { base: "Ω", factor: 1 },
  ohms: { base: "Ω", factor: 1 },
  "ఓమ్లు": { base: "Ω", factor: 1 },
  "kω": { base: "Ω", factor: 1000 },
  kohm: { base: "Ω", factor: 1000 },
  kohms: { base: "Ω", factor: 1000 },
  // Speed & distance
  "km/h": { base: "km/h", factor: 1 },
  kmph: { base: "km/h", factor: 1 },
  kph: { base: "km/h", factor: 1 },
  "m/s": { base: "m/s", factor: 1 },
  km: { base: "km", factor: 1 },
  kilometer: { base: "km", factor: 1 },
  kilometers: { base: "km", factor: 1 },
  kilometre: { base: "km", factor: 1 },
  kilometres: { base: "km", factor: 1 },
  m: { base: "m", factor: 1 },
  meter: { base: "m", factor: 1 },
  meters: { base: "m", factor: 1 },
  metre: { base: "m", factor: 1 },
  metres: { base: "m", factor: 1 },
  // Percentage
  "%": { base: "%", factor: 1 },
  percent: { base: "%", factor: 1 },
  "శాతం": { base: "%", factor: 1 },
};

function canonicalizeUnit(raw: string | null): { base: string; factor: number } | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, "").replace(/\^2/g, "²");
  return UNIT_CONVERSIONS[cleaned] ?? null;
}

/** Parse numeric, fraction (e.g., "10/2"), or simple algebraic answer ("x = 5", "a=4 m/s²"). */
export function parseStudentAnswerExpression(rawInput: string): {
  value: number | null;
  unit: string | null;
  format: string;
} {
  let s = rawInput.trim();
  if (!s) return { value: null, unit: null, format: "empty" };

  // Strip leading variable assignment like "x = 5" or "I = 4 A" or "a = 4 m/s²"
  let format = "plain_number";
  const assignMatch = s.match(/^[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*(.+)$/);
  if (assignMatch) {
    s = assignMatch[1].trim();
    format = "equation_assignment";
  }

  // Handle fraction like "20/4" or "15 / 3 m/s²"
  const fracMatch = s.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)(?:\s*(.+))?$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && Math.abs(den) > 1e-12) {
      return {
        value: num / den,
        unit: fracMatch[3]?.trim() || null,
        format: "fraction",
      };
    }
  }

  // Standard number + optional unit (e.g. "4000 mA", "4 m/s^2", "75%", "4.0")
  const numMatch = s.replace(/,/g, "").match(/^(-?\d+(?:\.\d+)?)\s*(.*)$/);
  if (!numMatch) return { value: null, unit: null, format: "non_numeric" };
  const val = Number(numMatch[1]);
  if (!Number.isFinite(val)) return { value: null, unit: null, format: "non_numeric" };
  const unit = numMatch[2]?.trim() || null;
  return {
    value: val,
    unit,
    format: unit ? `${format}_with_unit` : format,
  };
}

export function gradeNumericAnswer(rawInput: string, spec: GraderSpec): GradeResult {
  const parsed = parseStudentAnswerExpression(rawInput);
  if (parsed.value === null) {
    return {
      isCorrect: false,
      parsedValue: null,
      parsedUnit: null,
      normalizedValue: null,
      reason: "Could not read a valid numeric, fraction, or equation value from your submitted answer.",
      unitConversionApplied: false,
      acceptedFormat: parsed.format,
    };
  }

  const expectedCanon = canonicalizeUnit(spec.expectedUnit ?? null);
  const studentCanon = canonicalizeUnit(parsed.unit);
  let normalizedVal = parsed.value;
  let unitConversionApplied = false;

  if (expectedCanon && studentCanon) {
    if (expectedCanon.base === studentCanon.base) {
      normalizedVal = (parsed.value * studentCanon.factor) / expectedCanon.factor;
      unitConversionApplied = studentCanon.factor !== expectedCanon.factor;
    } else if (expectedCanon.base === "km/h" && studentCanon.base === "m/s") {
      normalizedVal = parsed.value * 3.6;
      unitConversionApplied = true;
    } else if (expectedCanon.base === "m/s" && studentCanon.base === "km/h") {
      normalizedVal = parsed.value / 3.6;
      unitConversionApplied = true;
    } else if (expectedCanon.base === "km" && studentCanon.base === "m") {
      normalizedVal = parsed.value / 1000;
      unitConversionApplied = true;
    } else if (expectedCanon.base === "m" && studentCanon.base === "km") {
      normalizedVal = parsed.value * 1000;
      unitConversionApplied = true;
    } else {
      return {
        isCorrect: false,
        parsedValue: parsed.value,
        parsedUnit: parsed.unit,
        normalizedValue: null,
        reason: `Incompatible unit (${parsed.unit}) — expected ${spec.expectedUnit}.`,
        unitConversionApplied: false,
        acceptedFormat: parsed.format,
      };
    }
  } else if (parsed.unit && expectedCanon && !studentCanon) {
    // Reject clearly wrong garbage unit like "4 elephants"
    return {
      isCorrect: false,
      parsedValue: parsed.value,
      parsedUnit: parsed.unit,
      normalizedValue: null,
      reason: `Unrecognised unit (${parsed.unit}). Submit numeric value or equivalent SI unit (${spec.expectedUnit}).`,
      unitConversionApplied: false,
      acceptedFormat: parsed.format,
    };
  }

  const absTol = spec.absTol ?? 0.02;
  const relTol = spec.relTol ?? 0.01;
  const tol = Math.max(absTol, relTol * Math.abs(spec.expectedAnswer));
  const diff = Math.abs(normalizedVal - spec.expectedAnswer);
  const ok = diff <= tol;

  return {
    isCorrect: ok,
    parsedValue: parsed.value,
    parsedUnit: parsed.unit,
    normalizedValue: Number(normalizedVal.toFixed(6)),
    reason: ok
      ? unitConversionApplied
        ? `Accepted equivalent unit (${parsed.value} ${parsed.unit} converted to ${spec.expectedUnit}).`
        : "Submitted value matches authoritative solution within tolerance."
      : `Submitted value differs from authoritative result (tolerance ±${tol.toFixed(3)}).`,
    unitConversionApplied,
    acceptedFormat: parsed.format,
  };
}
