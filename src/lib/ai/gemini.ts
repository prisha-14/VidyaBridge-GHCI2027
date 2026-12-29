import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type {
  BarrierType,
  DocumentChunk,
  ExtractedCue,
  GlossaryTerm,
  InterventionContent,
  LanguageCode,
  QuestionTemplate,
  VariantType,
} from "@/types/domain";
import { verifyQuestionVariant } from "@/lib/physics/verifier";
import { safeId } from "@/lib/utils";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
}

export function getEmbeddingModelName(): string {
  return process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  return new GoogleGenAI({ apiKey });
}

function withTimeout<T>(promise: Promise<T>, ms = 12000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Gemini timeout after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function formatGlossaryConstraint(glossary: GlossaryTerm[]): string {
  return glossary
    .slice(0, 12)
    .map((g) => `- ${g.termEn} = ${g.termTe}${g.symbol ? ` (${g.symbol})` : ""}`)
    .join("\n");
}

function formatChunksForPrompt(chunks: DocumentChunk[]): string {
  return chunks
    .map(
      (c) =>
        `[${c.chapter} · ${c.section} · ${c.pageLabel}] ${c.heading}\n${c.contentEn}`
    )
    .join("\n\n");
}

export async function embedTextWithGemini(text: string): Promise<number[] | null> {
  if (!isGeminiConfigured()) return null;
  try {
    const ai = getClient();
    const res = await withTimeout(
      ai.models.embedContent({
        model: getEmbeddingModelName(),
        contents: text.slice(0, 4000),
        config: {
          outputDimensionality: 768,
        },
      }),
      10000
    );
    const values = res.embeddings?.[0]?.values;
    if (!values || values.length === 0) return null;
    const vec = values.length === 768 ? values : values.slice(0, 768);
    // L2-normalize for optimal cosine similarity with pgvector
    const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
    return norm > 0 ? vec.map((v) => v / norm) : vec;
  } catch (err) {
    console.warn("[VidyaBridge Gemini Embed] Fallback to lexical RAG:", err instanceof Error ? err.message : err);
    return null;
  }
}

const CueResponseSchema = z.object({
  cues: z.array(
    z.object({
      kind: z.enum([
        "explicit_term_confusion",
        "syntax_confusion",
        "misconception_statement",
        "math_difficulty",
        "visual_difficulty",
        "goal_confusion",
      ]),
      phrase: z.string().min(1).max(160),
      barrier: z.enum(["VOCAB", "LANG", "CONCEPT", "MATH", "Q_COMP", "VISUAL"]),
      weightMultiplier: z.number().min(1).max(1.4),
    })
  ),
});

export async function extractReasoningCuesWithAI(
  reasoningText: string,
  questionStem: string
): Promise<ExtractedCue[] | null> {
  if (!isGeminiConfigured() || reasoningText.trim().length < 5) return null;
  try {
    const ai = getClient();
    const res = await withTimeout(
      ai.models.generateContent({
        model: getGeminiModelName(),
        contents: `You are analyzing a first-year engineering student's short written/spoken reasoning in English or Telugu.
Question: ${questionStem}
Student reasoning: "${reasoningText}"

Extract AT MOST 1 observable cue ONLY if the student explicitly mentions confusion or a specific misconception. Quote their exact phrase. Do NOT guess hidden motives. Weight multiplier must be <= 1.4. Return empty array if unclear.`,
        config: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cues: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kind: {
                      type: Type.STRING,
                      enum: [
                        "explicit_term_confusion",
                        "syntax_confusion",
                        "misconception_statement",
                        "math_difficulty",
                        "visual_difficulty",
                        "goal_confusion",
                      ],
                    },
                    phrase: { type: Type.STRING },
                    barrier: {
                      type: Type.STRING,
                      enum: ["VOCAB", "LANG", "CONCEPT", "MATH", "Q_COMP", "VISUAL"],
                    },
                    weightMultiplier: { type: Type.NUMBER },
                  },
                  required: ["kind", "phrase", "barrier", "weightMultiplier"],
                },
              },
            },
            required: ["cues"],
          },
        },
      }),
      8000
    );

    const parsed = CueResponseSchema.parse(JSON.parse(res.text ?? '{"cues":[]}'));
    return parsed.cues.slice(0, 1).map((c) => ({
      ...c,
      weightMultiplier: Math.min(1.4, Math.max(1.0, c.weightMultiplier)),
      origin: "gemini_live" as const,
    }));
  } catch (err) {
    console.warn("[VidyaBridge Cue AI] Falling back to deterministic cues:", err instanceof Error ? err.message : err);
    return null;
  }
}

const VariantRewriteSchema = z.object({
  stemEn: z.string().min(10),
  stemTe: z.string().min(10),
  numericAnswer: z.number(),
  glossaryGlosses: z
    .array(
      z.object({
        termEn: z.string(),
        termTe: z.string(),
        shortHintTe: z.string().optional(),
      })
    )
    .optional(),
});

/**
 * Generates a single-factor counterfactual rewrite using Gemini,
 * then strictly enforces deterministic Physics Verifier invariance (max 2 retries).
 */
export async function generateVerifiedVariantWithAI(
  base: QuestionTemplate,
  targetVariant: Exclude<VariantType, "base_en">,
  glossary: GlossaryTerm[],
  chunks: DocumentChunk[]
): Promise<QuestionTemplate | null> {
  if (!isGeminiConfigured()) return null;
  if (targetVariant === "concept_contrast" || targetVariant === "visual_fbd" || targetVariant === "math_isolated") {
    // Structure-critical probes rely on exact verified templates/diagrams
    return null;
  }

  const ai = getClient();
  const instructionMap: Record<string, string> = {
    telugu_parallel:
      "Rewrite the question accurately in natural AP/TS Intermediate-level Telugu. Keep ALL numbers, SI units, vector directions, and physics reasoning 100% identical. Do NOT add hints.",
    glossary_scaffold:
      "Keep stemEn EXACTLY unchanged word-for-word. Provide 2-3 concise inline Telugu glosses for technical terms only (e.g., net force, friction, acceleration). No solution steps.",
    simplified_en:
      "Rewrite stemEn into 3-4 short active-voice plain English sentences keeping technical terms, ALL numbers, SI units, and directions 100% identical.",
    step_decomposed:
      "Keep the exact same givens, numbers, and answer. Make stemEn crisp and direct without revealing the formula or answer.",
  };

  let lastFeedback = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await withTimeout(
        ai.models.generateContent({
          model: getGeminiModelName(),
          contents: `Create a single-factor counterfactual physics question variant.
Change required: ${instructionMap[targetVariant] ?? instructionMap.telugu_parallel}
Mandatory Telugu glossary terminology:
${formatGlossaryConstraint(glossary)}

Source textbook excerpt:
${formatChunksForPrompt(chunks.slice(0, 2))}

Original question (MUST preserve exact numbers, units, and answer=${base.numericAnswer} ${base.unit ?? ""}):
"${base.stemEn}"
${lastFeedback ? `\nPREVIOUS ATTEMPT FAILED VERIFICATION: ${lastFeedback}. Fix strictly.` : ""}`,
          config: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                stemEn: { type: Type.STRING },
                stemTe: { type: Type.STRING },
                numericAnswer: { type: Type.NUMBER },
                glossaryGlosses: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      termEn: { type: Type.STRING },
                      termTe: { type: Type.STRING },
                      shortHintTe: { type: Type.STRING },
                    },
                    required: ["termEn", "termTe"],
                  },
                },
              },
              required: ["stemEn", "stemTe", "numericAnswer"],
            },
          },
        }),
        12000
      );

      const parsed = VariantRewriteSchema.parse(JSON.parse(res.text ?? "{}"));
      const candidate: QuestionTemplate = {
        ...base,
        id: safeId(`q_ai_${targetVariant}`),
        role: "counterfactual_probe",
        variantType: targetVariant,
        parentTemplateId: base.id,
        stemEn: targetVariant === "glossary_scaffold" ? base.stemEn : parsed.stemEn,
        stemLocalized: { te: parsed.stemTe },
        glossaryGlosses: parsed.glossaryGlosses ?? base.glossaryGlosses,
        numericAnswer: parsed.numericAnswer,
        teacherReviewStatus: "unreviewed",
        generationOrigin: "gemini_live",
        createdAt: new Date().toISOString(),
      };

      const check = verifyQuestionVariant(candidate, base);
      if (check.status === "passed") {
        return { ...candidate, verifierStatus: "passed", verifierLog: check.log };
      }

      lastFeedback = check.log
        .filter((c) => !c.passed)
        .map((c) => `${c.name}: expected ${c.expected}, got ${c.actual}`)
        .join("; ");
    } catch (err) {
      console.warn(`[VidyaBridge Variant AI] attempt ${attempt} failed:`, err instanceof Error ? err.message : err);
      return null;
    }
  }
  return null;
}

const TutorAnswerSchema = z.object({
  answer: z.string().min(5),
  citationsUsed: z.array(z.string()),
  outOfScope: z.boolean(),
});

export async function answerTutorQuestionWithAI(params: {
  question: string;
  language: LanguageCode;
  barrier: BarrierType | null;
  chunks: DocumentChunk[];
  glossary: GlossaryTerm[];
}): Promise<{
  content: string;
  citedChunkIds: string[];
  citationLabels: string[];
  generationOrigin: "gemini_live" | "curated";
}> {
  const topChunks = params.chunks.slice(0, 3);
  const labels = topChunks.map((c) => `${c.chapter} · ${c.section} · ${c.pageLabel}`);

  if (!isGeminiConfigured()) {
    // Honest grounded retrieval fallback (no fake LLM claim)
    const best = topChunks[0];
    const body = best
      ? params.language === "te" && best.contentLocalized.te
        ? `${best.contentLocalized.te}\n\n(మూలం: ${best.chapter} · ${best.section} · ${best.pageLabel})`
        : params.language === "en"
          ? `${best.contentEn}\n\n(Source: ${best.chapter} · ${best.section} · ${best.pageLabel})`
          : `${best.contentEn}\n\n${best.contentLocalized.te ?? ""}\n\n(Source: ${best.chapter} · ${best.section} · ${best.pageLabel})`
      : "No matching textbook passage was found for this question.";
    return {
      content: `${body}\n\n— Shown directly from your course passage (add GEMINI_API_KEY in .env.local for live conversational synthesis).`,
      citedChunkIds: best ? [best.id] : [],
      citationLabels: best ? [`${best.chapter} · ${best.section} · ${best.pageLabel}`] : [],
      generationOrigin: "curated",
    };
  }

  try {
    const ai = getClient();
    const langInstruction =
      params.language === "te"
        ? "Answer primarily in clear AP/TS-style Telugu while retaining SI units and English technical terms in parentheses."
        : params.language === "en"
          ? "Answer in clear, plain English suitable for a first-year engineering student."
          : "Answer concisely in English followed by a parallel Telugu explanation using the glossary below.";

    const res = await withTimeout(
      ai.models.generateContent({
        model: getGeminiModelName(),
        contents: `You are VidyaBridge's source-grounded Physics tutor.
ONLY answer using the course passages below. If the question is unrelated to the passages, set outOfScope=true and politely explain you can only help with this course material.
Always cite the exact bracketed passage reference (e.g., [Ch. 5 · §5.3 · p. 201]).
Learner's currently observed barrier: ${params.barrier ?? "not yet determined"}.
Language instruction: ${langInstruction}

Glossary:
${formatGlossaryConstraint(params.glossary)}

Course Passages:
${formatChunksForPrompt(topChunks)}

Student question: "${params.question}"`,
        config: {
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              citationsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
              outOfScope: { type: Type.BOOLEAN },
            },
            required: ["answer", "citationsUsed", "outOfScope"],
          },
        },
      }),
      12000
    );

    const parsed = TutorAnswerSchema.parse(JSON.parse(res.text ?? "{}"));
    return {
      content: parsed.answer,
      citedChunkIds: parsed.outOfScope ? [] : topChunks.map((c) => c.id),
      citationLabels: parsed.outOfScope ? [] : parsed.citationsUsed.length ? parsed.citationsUsed : labels,
      generationOrigin: "gemini_live",
    };
  } catch (err) {
    console.warn("[VidyaBridge Tutor AI] Fallback:", err instanceof Error ? err.message : err);
    const best = topChunks[0];
    return {
      content: best
        ? `${best.contentEn}\n\n(Live AI temporarily unavailable — direct excerpt from ${best.chapter} · ${best.section} · ${best.pageLabel}.)`
        : "Live AI is temporarily unavailable. Please check the textbook passage on the left.",
      citedChunkIds: best ? [best.id] : [],
      citationLabels: best ? [`${best.chapter} · ${best.section} · ${best.pageLabel}`] : [],
      generationOrigin: "curated",
    };
  }
}

export async function generateInterventionCopyWithAI(params: {
  barrier: BarrierType;
  baseIntervention: InterventionContent;
  chunks: DocumentChunk[];
  glossary: GlossaryTerm[];
  studentReasoning?: string;
}): Promise<InterventionContent> {
  if (!isGeminiConfigured()) {
    return params.baseIntervention;
  }

  try {
    const ai = getClient();
    const res = await withTimeout(
      ai.models.generateContent({
        model: getGeminiModelName(),
        contents: `Personalize the concise learning explanation for a first-year engineering student whose probable barrier is ${params.barrier}.
Base explanation (preserve pedagogical structure and physics accuracy):
${params.baseIntervention.explanationEn}

Optional student reasoning quote: "${params.studentReasoning ?? ""}"
Mandatory Telugu glossary:
${formatGlossaryConstraint(params.glossary)}

Source textbook passages:
${formatChunksForPrompt(params.chunks.slice(0, 2))}

Return concise, empathetic, jargon-free whySelectedEn, explanationEn, and explanationTe grounded in the passages. Never reveal hidden chain-of-thought; cite observable evidence only.`,
        config: {
          temperature: 0.3,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              whySelectedEn: { type: Type.STRING },
              explanationEn: { type: Type.STRING },
              explanationTe: { type: Type.STRING },
            },
            required: ["whySelectedEn", "explanationEn", "explanationTe"],
          },
        },
      }),
      10000
    );

    const parsed = z
      .object({
        whySelectedEn: z.string().min(10),
        explanationEn: z.string().min(10),
        explanationTe: z.string().min(10),
      })
      .parse(JSON.parse(res.text ?? "{}"));

    return {
      ...params.baseIntervention,
      ...parsed,
      generationOrigin: "gemini_live",
    };
  } catch {
    return params.baseIntervention;
  }
}

const PdfExtractionSchema = z.object({
  title: z.string().min(2),
  chunks: z.array(
    z.object({
      chapter: z.string(),
      section: z.string(),
      pageLabel: z.string(),
      heading: z.string(),
      contentEn: z.string().min(20),
      contentTe: z.string().optional(),
      conceptTags: z.array(z.string()),
    })
  ),
  suggestedGlossary: z.array(
    z.object({
      termEn: z.string(),
      termTe: z.string(),
      definitionEn: z.string(),
      definitionTe: z.string(),
    })
  ),
});

export async function extractPdfWithGemini(
  pdfBytes: Uint8Array,
  fileName: string
): Promise<z.infer<typeof PdfExtractionSchema> | null> {
  if (!isGeminiConfigured()) return null;
  try {
    const ai = getClient();
    const base64 = Buffer.from(pdfBytes).toString("base64");
    const res = await withTimeout(
      ai.models.generateContent({
        model: getGeminiModelName(),
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: "application/pdf",
                  data: base64,
                },
              },
              {
                text: `Extract structured educational sections from "${fileName}" for a Telugu-medium to English-medium engineering learner.
Return up to 6 clean, self-contained chunks with chapter/section/pageLabel (estimate "p. N" accurately), heading, contentEn, concise natural Telugu summary contentTe, and conceptTags. Also extract up to 5 key technical terms into suggestedGlossary (with Telugu translations).`,
              },
            ],
          },
        ],
        config: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              chunks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    chapter: { type: Type.STRING },
                    section: { type: Type.STRING },
                    pageLabel: { type: Type.STRING },
                    heading: { type: Type.STRING },
                    contentEn: { type: Type.STRING },
                    contentTe: { type: Type.STRING },
                    conceptTags: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["chapter", "section", "pageLabel", "heading", "contentEn", "conceptTags"],
                },
              },
              suggestedGlossary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    termEn: { type: Type.STRING },
                    termTe: { type: Type.STRING },
                    definitionEn: { type: Type.STRING },
                    definitionTe: { type: Type.STRING },
                  },
                  required: ["termEn", "termTe", "definitionEn", "definitionTe"],
                },
              },
            },
            required: ["title", "chunks", "suggestedGlossary"],
          },
        },
      }),
      25000
    );

    return PdfExtractionSchema.parse(JSON.parse(res.text ?? "{}"));
  } catch (err) {
    console.warn("[VidyaBridge PDF Multimodal] Fallback to unpdf:", err instanceof Error ? err.message : err);
    return null;
  }
}

export async function generateClassroomActionWithAI(
  barrierCounts: Record<BarrierType, number>,
  originLabel: string
): Promise<{ suggestion: string; generationOrigin: "gemini_live" | "curated" }> {
  const entries = Object.entries(barrierCounts).sort((a, b) => b[1] - a[1]);
  const [topBarrier, topCount] = entries[0] ?? ["VOCAB", 0];

  const deterministicMap: Record<BarrierType, string> = {
    VOCAB:
      "Start the next lecture with a 5-minute bilingual anchor: write “net force (ఫలిత బలం)” and “friction (ఘర్షణ బలం)” next to opposing arrows before solving any problem.",
    LANG:
      "Model how to break a 3-sentence English word problem into Given → Direction → Unknown rows on the board before translating.",
    CONCEPT:
      "Run a quick live push demo comparing an empty cart vs. a loaded cart (same push, different mass) to confront the “heavier accelerates faster” misconception.",
    MATH:
      "Spend 4 minutes isolating “a” from F_net = m·a and verifying SI unit cancellation (N ÷ kg = m/s²) before moving to multi-step exercises.",
    Q_COMP:
      "Ask students to circle the asked quantity and its unit BEFORE touching numbers on the next two warm-up problems.",
    VISUAL:
      "Require students to sketch horizontal force arrows on the board for 60 seconds before computing F_net.",
  };

  if (topCount === 0) {
    return {
      suggestion: "No sessions recorded in this filter yet. Run a learning session or switch filter to inspect demo walkthrough patterns.",
      generationOrigin: "curated",
    };
  }

  if (!isGeminiConfigured()) {
    return {
      suggestion: `(${originLabel}: ${topCount} learner session(s) flagged ${topBarrier}) ${deterministicMap[topBarrier as BarrierType]}`,
      generationOrigin: "curated",
    };
  }

  try {
    const ai = getClient();
    const res = await withTimeout(
      ai.models.generateContent({
        model: getGeminiModelName(),
        contents: `You are advising a college physics lecturer. Based ONLY on these anonymized barrier counts (${originLabel}): ${JSON.stringify(barrierCounts)}, write ONE concrete, practical 2-sentence classroom action for the next 5 minutes of class. No fabricated numbers.`,
        config: { temperature: 0.3 },
      }),
      8000
    );
    return {
      suggestion: res.text?.trim() || deterministicMap[topBarrier as BarrierType],
      generationOrigin: "gemini_live",
    };
  } catch {
    return {
      suggestion: deterministicMap[topBarrier as BarrierType],
      generationOrigin: "curated",
    };
  }
}
