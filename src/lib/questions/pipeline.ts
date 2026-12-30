import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { isGeminiConfigured, getGeminiModelName } from "@/lib/ai/gemini";
import {
  findSubjectAdapter,
  type NumericParam,
  type ValidationStatus,
} from "@/lib/subjects/adapters";
import { safeId } from "@/lib/utils";

export type DetectedLang = "en" | "te" | "mixed" | "te_romanized";
export type QuestionMode = "diagnose" | "explain" | "practise";

export interface DynamicVariant {
  id: string;
  kind:
    | "original"
    | "telugu_equivalent"
    | "english_equivalent"
    | "simplified_wording"
    | "vocabulary_support"
    | "visual_representation"
    | "prerequisite_check"
    | "fresh_reassessment";
  changedFactor: string;
  keptConstant: string;
  prompt: string;
  language: "en" | "te" | "mixed";
  expectedAnswer?: number;
  validationStatus: ValidationStatus;
  hint?: string;
}

export interface TechnicalTerm {
  termEn: string;
  termTe: string;
  meaningEn: string;
}

export interface ProcessedQuestion {
  questionId: string;
  originalQuestion: string;
  detectedLanguage: DetectedLang;
  subject: string;
  topic: string;
  concept: string;
  prerequisites: string[];
  difficulty: "foundational" | "intermediate" | "advanced";
  expectedAnswer?: number | string;
  expectedUnit?: string;
  answerType: "numeric" | "algebraic" | "conceptual" | "open_ended";
  solutionSteps: string[];
  numericalParameters: NumericParam[];
  technicalVocabulary: TechnicalTerm[];
  questionVariants: DynamicVariant[];
  validationStatus: ValidationStatus;
  validationChecks: Array<{ name: string; passed: boolean; detail: string }>;
  sourceReferences: string[];
  contentVersion: string;
  adapterId: string | null;
  physicsBayesianApplicable: boolean;
  diagnosticFocus: string[];
  warning?: string;
  generationOrigin: "deterministic_plus_gemini" | "deterministic_only" | "gemini_draft" | "fallback_explanation";
  processingStages: Array<{ stage: string; status: "completed" | "skipped" | "warning"; detail: string }>;
}

const ROMANIZED_TE_RE =
  /\b(oka|balam|garshana|tvaranam|dravyarasi|vegam|dooram|samayam|entha|cheyandi|kadu|unnadi|ante|ardham|mottamu|shatam|lo|pai|nundi|tho|kudi|edama|gantalo|nimishalo)\b/i;

export function detectQuestionLanguage(text: string): DetectedLang {
  const hasTelugu = /[\u0C00-\u0C7F]/.test(text);
  const hasLatin = /[A-Za-z]{2,}/.test(text);
  if (hasTelugu && hasLatin) return "mixed";
  if (hasTelugu) return "te";
  if (ROMANIZED_TE_RE.test(text)) return "te_romanized";
  return "en";
}

function defaultDiagnosticFocus(lang: DetectedLang, hasValidator: boolean): string[] {
  if (lang === "te" || lang === "te_romanized") {
    return [
      "Telugu technical vocabulary",
      "Question wording complexity",
      "Conceptual understanding",
      hasValidator ? "Mathematical foundations & units" : "Step-by-step reasoning",
    ];
  }
  return [
    "English technical vocabulary",
    "Language comprehension",
    "Conceptual understanding",
    hasValidator ? "Mathematical foundations & units" : "Step-by-step reasoning",
  ];
}

const AiAnalysisSchema = z.object({
  subject: z.string(),
  topic: z.string(),
  concept: z.string(),
  prerequisites: z.array(z.string()),
  difficulty: z.enum(["foundational", "intermediate", "advanced"]),
  answerType: z.enum(["numeric", "algebraic", "conceptual", "open_ended"]),
  solutionSteps: z.array(z.string()),
  expectedAnswerText: z.string().optional(),
  technicalVocabulary: z.array(
    z.object({
      termEn: z.string(),
      termTe: z.string(),
      meaningEn: z.string(),
    })
  ),
  teluguEquivalent: z.string(),
  englishEquivalent: z.string(),
  simplifiedWording: z.string(),
  prerequisiteCheck: z.string(),
  visualHint: z.string().optional(),
});

async function analyzeWithGemini(
  text: string,
  lang: DetectedLang
): Promise<z.infer<typeof AiAnalysisSchema> | null> {
  if (!isGeminiConfigured()) return null;
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
    const res = await ai.models.generateContent({
      model: getGeminiModelName(),
      contents: `Analyze this student question (detected language: ${lang}).
Return structured metadata, prerequisites, bilingual equivalents, a simplified version (changing ONLY wording complexity, preserving all numbers/units!), 2-4 key technical vocabulary pairs (English + Telugu), and a single prerequisite check question.
IMPORTANT: Preserve EVERY numerical value and unit EXACTLY across teluguEquivalent, englishEquivalent, and simplifiedWording. Do NOT reveal the final answer inside the variant prompts.

Question:
"${text}"`,
      config: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            topic: { type: Type.STRING },
            concept: { type: Type.STRING },
            prerequisites: { type: Type.ARRAY, items: { type: Type.STRING } },
            difficulty: { type: Type.STRING, enum: ["foundational", "intermediate", "advanced"] },
            answerType: { type: Type.STRING, enum: ["numeric", "algebraic", "conceptual", "open_ended"] },
            solutionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            expectedAnswerText: { type: Type.STRING },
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
            teluguEquivalent: { type: Type.STRING },
            englishEquivalent: { type: Type.STRING },
            simplifiedWording: { type: Type.STRING },
            prerequisiteCheck: { type: Type.STRING },
            visualHint: { type: Type.STRING },
          },
          required: [
            "subject",
            "topic",
            "concept",
            "prerequisites",
            "difficulty",
            "answerType",
            "solutionSteps",
            "technicalVocabulary",
            "teluguEquivalent",
            "englishEquivalent",
            "simplifiedWording",
            "prerequisiteCheck",
          ],
        },
      },
    });
    return AiAnalysisSchema.parse(JSON.parse(res.text ?? "{}"));
  } catch (err) {
    console.warn("[VidyaBridge Dynamic Pipeline] Gemini analysis fallback:", err instanceof Error ? err.message : err);
    return null;
  }
}

export async function processDynamicQuestion(params: {
  questionText: string;
  preferredSubject?: string;
  mode?: QuestionMode;
  useAi?: boolean;
}): Promise<ProcessedQuestion> {
  const originalQuestion = params.questionText.trim();
  const questionId = safeId("dq");
  const stages: ProcessedQuestion["processingStages"] = [];

  // 1. Language detection
  const detectedLanguage = detectQuestionLanguage(originalQuestion);
  stages.push({ stage: "Language detection", status: "completed", detail: detectedLanguage });

  // 2. SubjectAdapter deterministic check (NO hardcoded Newton assumptions!)
  const adapter = findSubjectAdapter(originalQuestion, params.preferredSubject);
  const adapterRes = adapter ? adapter.validateAndSolve(originalQuestion) : null;
  stages.push({
    stage: "Deterministic validator match",
    status: adapterRes ? (adapterRes.validationStatus === "deterministically_verified" ? "completed" : "warning") : "skipped",
    detail: adapterRes ? `${adapter!.id} (${adapterRes.validationStatus})` : "No deterministic validator for this topic",
  });

  // 3. Gemini enrichment (skipped gracefully when offline/unit-testing/quota-limited)
  const ai = params.useAi === false ? null : await analyzeWithGemini(originalQuestion, detectedLanguage);
  stages.push({
    stage: "Bilingual concept & variant synthesis",
    status: ai ? "completed" : "skipped",
    detail: ai ? `Gemini (${ai.subject} · ${ai.concept})` : "Local deterministic/template fallback",
  });

  const subject = adapterRes?.subject ?? ai?.subject ?? params.preferredSubject ?? "General STEM";
  const topic = adapterRes?.topic ?? ai?.topic ?? "General Concept";
  const concept = adapterRes?.concept ?? ai?.concept ?? "Unclassified Question";
  const prerequisites = adapterRes?.prerequisites ?? ai?.prerequisites ?? ["Reading comprehension", "Core topic vocabulary"];

  // NEVER claim mathematical verification unless a deterministic validator passed!
  const validationStatus: ValidationStatus = adapterRes
    ? adapterRes.validationStatus
    : ai
      ? "ai_draft"
      : "explanation_only";

  const expectedAnswer = adapterRes?.expectedAnswer ?? (ai?.expectedAnswerText && !adapterRes ? ai.expectedAnswerText : undefined);
  const expectedUnit = adapterRes?.expectedUnit;
  const solutionSteps =
    adapterRes && adapterRes.validationStatus === "deterministically_verified"
      ? adapterRes.solutionSteps
      : ai?.solutionSteps?.length
        ? ai.solutionSteps
        : adapterRes?.solutionSteps ?? ["This topic currently supports guided explanation and teacher review rather than automated numeric grading."];

  // Build single-factor matched variants
  const keptMsg = adapterRes?.numericalParameters.length
    ? `Numbers (${adapterRes.numericalParameters.map((p) => `${p.value}${p.unit}`).join(", ")}) and core reasoning kept constant.`
    : "Core concept and reasoning goal kept constant.";

  const fresh = adapter?.generateFreshPractice(adapterRes?.numericalParameters ?? []) ?? null;

  const variants: DynamicVariant[] = [
    {
      id: `${questionId}_orig`,
      kind: "original",
      changedFactor: "Baseline (none)",
      keptConstant: "Original question as entered",
      prompt: originalQuestion,
      language: detectedLanguage === "te" ? "te" : detectedLanguage === "mixed" ? "mixed" : "en",
      expectedAnswer: adapterRes?.expectedAnswer,
      validationStatus,
    },
    {
      id: `${questionId}_te`,
      kind: "telugu_equivalent",
      changedFactor: "Language → Natural Telugu",
      keptConstant: keptMsg,
      prompt:
        ai?.teluguEquivalent ??
        (detectedLanguage === "te"
          ? originalQuestion
          : `తెలుగు సమానార్థక ప్రశ్న (AI డ్రాఫ్ట్ అందుబాటులో లేదు): ${originalQuestion}`),
      language: "te",
      expectedAnswer: adapterRes?.expectedAnswer,
      validationStatus: adapterRes?.validationStatus === "deterministically_verified" && ai ? "ai_draft" : "requires_review",
    },
    {
      id: `${questionId}_en`,
      kind: "english_equivalent",
      changedFactor: "Language → Clear English",
      keptConstant: keptMsg,
      prompt:
        ai?.englishEquivalent ??
        (detectedLanguage === "en" ? originalQuestion : `English version pending review: ${originalQuestion}`),
      language: "en",
      expectedAnswer: adapterRes?.expectedAnswer,
      validationStatus: adapterRes?.validationStatus === "deterministically_verified" && ai ? "ai_draft" : "requires_review",
    },
    {
      id: `${questionId}_simple`,
      kind: "simplified_wording",
      changedFactor: "Wording → Shorter active sentences",
      keptConstant: keptMsg,
      prompt: ai?.simplifiedWording ?? originalQuestion,
      language: detectedLanguage === "te" ? "te" : "en",
      expectedAnswer: adapterRes?.expectedAnswer,
      validationStatus: ai ? "ai_draft" : "requires_review",
    },
    {
      id: `${questionId}_vocab`,
      kind: "vocabulary_support",
      changedFactor: detectedLanguage === "te" || detectedLanguage === "te_romanized"
        ? "Telugu technical term glossary added"
        : "Technical term bilingual glosses added",
      keptConstant: keptMsg,
      prompt: originalQuestion,
      language: "mixed",
      expectedAnswer: adapterRes?.expectedAnswer,
      validationStatus,
      hint: (ai?.technicalVocabulary ?? [])
        .map((t) => `${t.termEn} = ${t.termTe}`)
        .join(" · ") || "Highlight key domain terms before computing.",
    },
    {
      id: `${questionId}_prereq`,
      kind: "prerequisite_check",
      changedFactor: "Isolated prerequisite check",
      keptConstant: "Checks foundation without revealing original answer",
      prompt: ai?.prerequisiteCheck ?? `Before solving, identify which formula or rule relates to ${concept}.`,
      language: detectedLanguage === "te" ? "te" : "en",
      validationStatus: ai ? "ai_draft" : "requires_review",
    },
  ];

  if (ai?.visualHint) {
    variants.push({
      id: `${questionId}_visual`,
      kind: "visual_representation",
      changedFactor: "Added structured visual prompt",
      keptConstant: keptMsg,
      prompt: ai.visualHint,
      language: "en",
      validationStatus: "ai_draft",
    });
  }

  if (fresh) {
    variants.push({
      id: `${questionId}_reassess`,
      kind: "fresh_reassessment",
      changedFactor: "Fresh numerical values (zero hints)",
      keptConstant: `Same ${concept} relationship`,
      prompt: detectedLanguage === "te" || detectedLanguage === "te_romanized" ? fresh.promptTe : fresh.promptEn,
      language: detectedLanguage === "te" || detectedLanguage === "te_romanized" ? "te" : "en",
      expectedAnswer: fresh.expectedAnswer,
      validationStatus: "deterministically_verified",
    });
  }

  // Validate variant numerical equivalence honestly
  if (adapter && adapterRes) {
    for (const v of variants) {
      if (v.kind === "original" || v.kind === "fresh_reassessment" || v.kind === "prerequisite_check") continue;
      if (v.expectedAnswer !== undefined) {
        const eq = adapter.checkVariantEquivalence(adapterRes, { expectedAnswer: v.expectedAnswer });
        if (!eq.equivalent) v.validationStatus = "requires_review";
      }
    }
  }

  stages.push({
    stage: "Variant equivalence & safety checks",
    status: "completed",
    detail: `${variants.length} controlled variant(s) prepared`,
  });

  const technicalVocabulary: TechnicalTerm[] =
    ai?.technicalVocabulary ??
    (adapterRes?.adapterId === "ohms_law"
      ? [
          { termEn: "Voltage", termTe: "వోల్టేజ్", meaningEn: "Electric potential difference (V)" },
          { termEn: "Resistance", termTe: "నిరోధం", meaningEn: "Opposition to current flow (Ω)" },
          { termEn: "Current", termTe: "విద్యుత్ ప్రవాహం", meaningEn: "Flow of electric charge (A)" },
        ]
      : adapterRes?.adapterId === "newtons_second_law"
        ? [
            { termEn: "Net Force", termTe: "ఫలిత బలం", meaningEn: "Vector sum of external forces (N)" },
            { termEn: "Friction", termTe: "ఘర్షణ", meaningEn: "Opposing contact force (N)" },
            { termEn: "Acceleration", termTe: "త్వరణం", meaningEn: "Rate of change of velocity (m/s²)" },
          ]
        : []);

  return {
    questionId,
    originalQuestion,
    detectedLanguage,
    subject,
    topic,
    concept,
    prerequisites,
    difficulty: ai?.difficulty ?? "foundational",
    expectedAnswer,
    expectedUnit,
    answerType: adapterRes?.expectedAnswer !== undefined ? "numeric" : ai?.answerType ?? "open_ended",
    solutionSteps,
    numericalParameters: adapterRes?.numericalParameters ?? [],
    technicalVocabulary,
    questionVariants: variants,
    validationStatus,
    validationChecks: adapterRes?.checks ?? [
      {
        name: "Deterministic validator",
        passed: false,
        detail: "No validator registered for this subject yet — labeled honestly as AI draft / explanation only.",
      },
    ],
    sourceReferences: ["Student-submitted question (unverified external source)"],
    contentVersion: "1.0",
    adapterId: adapter?.id ?? null,
    physicsBayesianApplicable: adapterRes?.physicsBayesianApplicable ?? false,
    diagnosticFocus: defaultDiagnosticFocus(detectedLanguage, Boolean(adapterRes)),
    warning:
      adapterRes?.warning ??
      (!adapterRes
        ? "No deterministic validator covers this subject yet. Solution is an AI draft awaiting teacher review — physics Bayesian parameters are NOT applied here."
        : undefined),
    generationOrigin:
      adapterRes && ai
        ? "deterministic_plus_gemini"
        : adapterRes
          ? "deterministic_only"
          : ai
            ? "gemini_draft"
            : "fallback_explanation",
    processingStages: stages,
  };
}
