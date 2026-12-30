import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { isGeminiConfigured, getGeminiModelName } from "@/lib/ai/gemini";
import { detectQuestionLanguage, type DetectedLang } from "@/lib/questions/pipeline";
import { findSubjectAdapterV2, slugifyConceptId } from "@/lib/subjects/registry";
import type { ValidationStatus } from "@/lib/subjects/adapters";

export type QuestionKind =
  | "numerical"
  | "conceptual"
  | "descriptive"
  | "derivation"
  | "diagram_based"
  | "reasoning";

export interface UnderstoodQuestion {
  originalQuestion: string;
  originalLanguage: DetectedLang;
  subject: string;
  topic: string;
  concept: string;
  canonicalConceptId: string;
  academicLevel: "school" | "intermediate" | "undergraduate_y1" | "undergraduate" | "general";
  questionType: QuestionKind;
  requiredReasoningSteps: string[];
  numericalQuantities: Array<{ name: string; value: number; unit: string }>;
  units: string[];
  technicalVocabulary: Array<{ termEn: string; termTe: string; meaningEn: string }>;
  prerequisiteConcepts: string[];
  expectedAnswer?: number | string;
  expectedUnit?: string;
  possibleMisconceptions: string[];
  missingInformation: string[];
  ambiguities: string[];
  clarificationQuestions: string[];
  adapterId: string | null;
  validationStatus: ValidationStatus;
  hasCalibratedPriors: boolean;
  generationOrigin: "deterministic_plus_gemini" | "deterministic_only" | "gemini_draft" | "heuristic_fallback";
}

const UnderstandingAiSchema = z.object({
  subject: z.string(),
  topic: z.string(),
  concept: z.string(),
  academicLevel: z.enum(["school", "intermediate", "undergraduate_y1", "undergraduate", "general"]),
  questionType: z.enum(["numerical", "conceptual", "descriptive", "derivation", "diagram_based", "reasoning"]),
  requiredReasoningSteps: z.array(z.string()),
  technicalVocabulary: z.array(
    z.object({
      termEn: z.string(),
      termTe: z.string(),
      meaningEn: z.string(),
    })
  ),
  prerequisiteConcepts: z.array(z.string()),
  expectedAnswerText: z.string().optional(),
  possibleMisconceptions: z.array(z.string()),
  missingInformation: z.array(z.string()),
  ambiguities: z.array(z.string()),
  clarificationQuestions: z.array(z.string()),
});

function inferQuestionTypeHeuristic(text: string): QuestionKind {
  if (/diagram|figure|graph|fbd|పటం|రేఖాచిత్రం/i.test(text)) return "diagram_based";
  if (/derive|prove|show that|నిరూపించండి/i.test(text)) return "derivation";
  if (/describe|define|compare|difference between|తేడా|వివరించండి|నిర్వచించండి/i.test(text)) return "descriptive";
  if (/why|explain|reason|ఎందుకు|కారణం/i.test(text) && !/\d+\s*(kg|N|V|Ω|A|km|m|%)/i.test(text)) return "conceptual";
  if (/\d/.test(text)) return "numerical";
  return "reasoning";
}

/**
 * Phase 2 — QuestionUnderstandingEngine.
 * Uses Gemini structured outputs + Zod validation when available, paired with
 * deterministic SubjectAdapterV2 parsing so numerical verification is never fabricated.
 */
export async function understandQuestion(params: {
  questionText: string;
  sourceMaterial?: string;
  useAi?: boolean;
}): Promise<UnderstoodQuestion> {
  const originalQuestion = params.questionText.trim();
  const originalLanguage = detectQuestionLanguage(originalQuestion);
  const adapter = findSubjectAdapterV2(originalQuestion);
  const parsed = adapter?.parseQuestion(originalQuestion) ?? null;

  let ai: z.infer<typeof UnderstandingAiSchema> | null = null;
  if (params.useAi !== false && isGeminiConfigured()) {
    try {
      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const client = new GoogleGenAI({ apiKey });
      const res = await client.models.generateContent({
        model: getGeminiModelName(),
        contents: `Extract structured academic understanding for this student question (language: ${originalLanguage}).
Support numerical, conceptual, descriptive, derivation, diagram-based, and reasoning questions.
List missingInformation and ambiguities honestly if the question cannot be solved uniquely without clarification.
${params.sourceMaterial ? `Optional source context:\n${params.sourceMaterial.slice(0, 1500)}\n` : ""}
Question:
"${originalQuestion}"`,
        config: {
          temperature: 0.15,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              topic: { type: Type.STRING },
              concept: { type: Type.STRING },
              academicLevel: { type: Type.STRING, enum: ["school", "intermediate", "undergraduate_y1", "undergraduate", "general"] },
              questionType: { type: Type.STRING, enum: ["numerical", "conceptual", "descriptive", "derivation", "diagram_based", "reasoning"] },
              requiredReasoningSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              technicalVocabulary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    termEn: { type: Type.STRING },
                    termTe: { type: Type.STRING },
                    meaningEn: { type: Type.STRING },
                  },
                  required: ["termEn", "termTe", "meaningEn"],
                },
              },
              prerequisiteConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
              expectedAnswerText: { type: Type.STRING },
              possibleMisconceptions: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
              ambiguities: { type: Type.ARRAY, items: { type: Type.STRING } },
              clarificationQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              "subject",
              "topic",
              "concept",
              "academicLevel",
              "questionType",
              "requiredReasoningSteps",
              "technicalVocabulary",
              "prerequisiteConcepts",
              "possibleMisconceptions",
              "missingInformation",
              "ambiguities",
              "clarificationQuestions",
            ],
          },
        },
      });
      ai = UnderstandingAiSchema.parse(JSON.parse(res.text ?? "{}"));
    } catch (err) {
      console.warn("[QuestionUnderstandingEngine] Fallback:", err instanceof Error ? err.message : err);
    }
  }

  const subject = adapter?.subject ?? ai?.subject ?? "General STEM";
  const topic = adapter?.topic ?? ai?.topic ?? "General Concept";
  const concept = adapter?.label ?? ai?.concept ?? "Open Academic Question";
  const canonicalConceptId = slugifyConceptId(subject, adapter?.topic ?? ai?.concept ?? topic);

  const missingInformation = [
    ...(parsed?.missingQuantities ?? []),
    ...(ai?.missingInformation ?? []),
  ].filter(Boolean);

  const ambiguities = [...(ai?.ambiguities ?? [])];
  const clarificationQuestions = [...(ai?.clarificationQuestions ?? [])];
  if (missingInformation.length > 0 && clarificationQuestions.length === 0) {
    clarificationQuestions.push(`Please clarify the missing detail: ${missingInformation[0]}.`);
  }

  const validationOutcome = adapter ? adapter.validateAnswer(originalQuestion, "__probe__") : null;
  const validationStatus: ValidationStatus = adapter
    ? missingInformation.length > 0
      ? "requires_review"
      : validationOutcome?.validationStatus ?? "requires_review"
    : ai
      ? "ai_draft"
      : "explanation_only";

  const expectedAnswer =
    validationOutcome?.validationStatus === "deterministically_verified"
      ? validationOutcome.expectedAnswer
      : !adapter && ai?.expectedAnswerText
        ? ai.expectedAnswerText
        : undefined;

  return {
    originalQuestion,
    originalLanguage,
    subject,
    topic,
    concept,
    canonicalConceptId,
    academicLevel: ai?.academicLevel ?? "undergraduate_y1",
    questionType: ai?.questionType ?? inferQuestionTypeHeuristic(originalQuestion),
    requiredReasoningSteps: ai?.requiredReasoningSteps ?? [
      "Identify the given quantities or core claim.",
      "Recall the underlying relationship or concept.",
      "Apply it step-by-step and check units / reasoning.",
    ],
    numericalQuantities: parsed?.numericalParameters.map((p) => ({ name: p.name, value: p.value, unit: p.unit })) ?? [],
    units: Array.from(new Set((parsed?.numericalParameters ?? []).map((p) => p.unit).filter(Boolean))),
    technicalVocabulary: ai?.technicalVocabulary ?? [],
    prerequisiteConcepts: adapter?.identifyPrerequisites() ?? ai?.prerequisiteConcepts ?? ["Reading comprehension"],
    expectedAnswer,
    expectedUnit: validationOutcome?.expectedUnit,
    possibleMisconceptions: ai?.possibleMisconceptions ?? [],
    missingInformation,
    ambiguities,
    clarificationQuestions,
    adapterId: adapter?.id ?? null,
    validationStatus,
    hasCalibratedPriors: adapter?.hasCalibratedPriors ?? false,
    generationOrigin:
      adapter && ai
        ? "deterministic_plus_gemini"
        : adapter
          ? "deterministic_only"
          : ai
            ? "gemini_draft"
            : "heuristic_fallback",
  };
}
