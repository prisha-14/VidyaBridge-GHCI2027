import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { isGeminiConfigured, getGeminiModelName } from "@/lib/ai/gemini";
import { findSubjectAdapterV2, type ErrorClassification } from "@/lib/subjects/registry";

export interface SolutionStep {
  stepNumber: number;
  text: string;
  isCorrect: boolean | null;
  feedback: string;
}

export interface SolutionAnalysisResult {
  structuredSteps: SolutionStep[];
  firstIncorrectStep: number | null;
  correctReasoningDemonstrated: string[];
  errorCategory: ErrorClassification["category"];
  errorSummary: string;
  alternativeValidMethodRecognised: boolean;
  ocrUncertaintyNote: string | null;
  fluencyNotice: string;
  diagnosticSignal: ErrorClassification | null;
  generationOrigin: "deterministic_plus_gemini" | "deterministic_only" | "gemini_draft";
}

const AiSolutionSchema = z.object({
  steps: z.array(
    z.object({
      stepNumber: z.number(),
      text: z.string(),
      isCorrect: z.boolean().nullable(),
      feedback: z.string(),
    })
  ),
  firstIncorrectStep: z.number().nullable(),
  correctReasoningDemonstrated: z.array(z.string()),
  errorCategory: z.enum([
    "none",
    "arithmetic",
    "conceptual",
    "formula_selection",
    "unit_conversion",
    "misinterpretation",
    "sign_error",
    "incomplete_step",
    "unknown",
  ]),
  errorSummary: z.string(),
  alternativeValidMethodRecognised: z.boolean(),
});

/**
 * Phase 5 — Analyse My Solution.
 * Compares typed or OCR-extracted handwritten working steps against valid methods.
 * NEVER penalises English grammar or handwriting quality; keeps OCR uncertainty separate.
 */
export async function analyseStudentSolution(params: {
  questionText: string;
  workingStepsText: string;
  fromOcr?: boolean;
  useAi?: boolean;
}): Promise<SolutionAnalysisResult> {
  const rawLines = params.workingStepsText
    .split(/\r?\n|;\s*/)
    .map((l) => l.trim())
    .filter(Boolean);

  const adapter = findSubjectAdapterV2(params.questionText);
  const ocrUncertaintyNote = params.fromOcr
    ? "OCR-extracted handwriting may contain misread digits or symbols (e.g., 5 vs S, + vs t). Verify every step before treating a discrepancy as a math error."
    : null;
  const fluencyNotice = "Evaluated strictly on mathematical/conceptual reasoning — grammar, spelling, and handwriting quality are never penalised.";

  // Extract last numeric value in the student's steps to run adapter error classification deterministically
  const lastNums = params.workingStepsText.match(/-?\d+(?:\.\d+)?/g);
  const finalGuess = lastNums ? lastNums[lastNums.length - 1] : null;
  const detErr = adapter && finalGuess !== null ? adapter.classifyError(params.questionText, finalGuess) : null;

  if (params.useAi !== false && isGeminiConfigured() && rawLines.length > 0) {
    try {
      const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
      const res = await client.models.generateContent({
        model: getGeminiModelName(),
        contents: `Analyze this student's step-by-step working solution carefully.
Recognize alternative valid solution approaches! Do NOT penalize grammar, spelling, Telugu/English mixing, or OCR quirks.
Question: "${params.questionText}"
Student working steps:
${rawLines.map((l, i) => `${i + 1}. ${l}`).join("\n")}

Identify the firstIncorrectStep (1-indexed, or null if all correct), correctReasoningDemonstrated, errorCategory, errorSummary, and whether an alternativeValidMethodRecognised.`,
        config: {
          temperature: 0.15,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stepNumber: { type: Type.NUMBER },
                    text: { type: Type.STRING },
                    isCorrect: { type: Type.BOOLEAN, nullable: true },
                    feedback: { type: Type.STRING },
                  },
                  required: ["stepNumber", "text", "isCorrect", "feedback"],
                },
              },
              firstIncorrectStep: { type: Type.NUMBER, nullable: true },
              correctReasoningDemonstrated: { type: Type.ARRAY, items: { type: Type.STRING } },
              errorCategory: {
                type: Type.STRING,
                enum: [
                  "none",
                  "arithmetic",
                  "conceptual",
                  "formula_selection",
                  "unit_conversion",
                  "misinterpretation",
                  "sign_error",
                  "incomplete_step",
                  "unknown",
                ],
              },
              errorSummary: { type: Type.STRING },
              alternativeValidMethodRecognised: { type: Type.BOOLEAN },
            },
            required: [
              "steps",
              "firstIncorrectStep",
              "correctReasoningDemonstrated",
              "errorCategory",
              "errorSummary",
              "alternativeValidMethodRecognised",
            ],
          },
        },
      });
      const parsed = AiSolutionSchema.parse(JSON.parse(res.text ?? "{}"));
      return {
        structuredSteps: parsed.steps,
        firstIncorrectStep: parsed.firstIncorrectStep,
        correctReasoningDemonstrated: parsed.correctReasoningDemonstrated,
        errorCategory: detErr && detErr.category !== "none" && detErr.category !== "unknown" ? detErr.category : parsed.errorCategory,
        errorSummary: parsed.errorSummary,
        alternativeValidMethodRecognised: parsed.alternativeValidMethodRecognised,
        ocrUncertaintyNote,
        fluencyNotice,
        diagnosticSignal:
          detErr && detErr.category !== "none"
            ? detErr
            : {
                signature: parsed.errorCategory === "none" ? null : `solution_${parsed.errorCategory}`,
                category: parsed.errorCategory,
                explanationEn: parsed.errorSummary,
                suggestedHypothesis:
                  parsed.errorCategory === "conceptual"
                    ? "CONCEPT"
                    : parsed.errorCategory === "unit_conversion" || parsed.errorCategory === "misinterpretation"
                      ? "Q_COMP"
                      : parsed.errorCategory === "none"
                        ? null
                        : "MATH",
              },
        generationOrigin: adapter ? "deterministic_plus_gemini" : "gemini_draft",
      };
    } catch (err) {
      console.warn("[SolutionAnalyser] Deterministic fallback:", err instanceof Error ? err.message : err);
    }
  }

  // Deterministic step fallback (works offline and in unit tests!)
  const structuredSteps: SolutionStep[] = rawLines.map((line, i) => ({
    stepNumber: i + 1,
    text: line,
    isCorrect:
      i === rawLines.length - 1 && detErr
        ? detErr.category === "none"
        : null,
    feedback:
      i === rawLines.length - 1 && detErr
        ? detErr.explanationEn
        : "Captured for review.",
  }));

  const firstWrong =
    detErr && detErr.category !== "none" && detErr.category !== "unknown"
      ? structuredSteps.length
      : null;

  return {
    structuredSteps,
    firstIncorrectStep: firstWrong,
    correctReasoningDemonstrated:
      rawLines.length > 1 && firstWrong === rawLines.length
        ? ["Set up intermediate working steps clearly before the final calculation."]
        : detErr?.category === "none"
          ? ["Reached the verified final answer accurately."]
          : [],
    errorCategory: detErr?.category ?? "unknown",
    errorSummary: detErr?.explanationEn ?? "Working steps recorded. Add more intermediate steps or verify units for deeper step-level checks.",
    alternativeValidMethodRecognised: false,
    ocrUncertaintyNote,
    fluencyNotice,
    diagnosticSignal: detErr,
    generationOrigin: "deterministic_only",
  };
}
