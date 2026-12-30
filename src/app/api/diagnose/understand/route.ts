import { NextResponse } from "next/server";
import { z } from "zod";
import { understandQuestion } from "@/lib/diagnostic/question-understanding";
import { runGenericDiagnosis } from "@/lib/diagnostic/generic-engine";
import { findSubjectAdapterV2 } from "@/lib/subjects/registry";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";

const UnderstandSchema = z.object({
  questionText: z.string().min(3).max(2500),
  sourceMaterial: z.string().max(4000).optional(),
  studentAttempt: z.string().max(400).optional(),
  studentReasoning: z.string().max(1000).optional(),
  confidence: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional().default(3),
  isGuessed: z.boolean().optional().default(false),
  useAi: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.attempt);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = UnderstandSchema.parse(await req.json());
    const understood = await understandQuestion({
      questionText: body.questionText,
      sourceMaterial: body.sourceMaterial,
      useAi: body.useAi,
    });

    const adapter = findSubjectAdapterV2(body.questionText);
    const probesAvailable = adapter
      ? adapter.generateVariants(body.questionText, understood.originalLanguage)
      : runGenericDiagnosis({
          understood,
          probes: [],
        }).nextRecommendedProbe
        ? [
            {
              id: "var_gen_lang",
              kind: understood.originalLanguage === "te" ? "english_equivalent" : "telugu_equivalent",
              changedFactor: understood.originalLanguage === "te" ? "Language → English" : "Language → Telugu",
              keptConstant: "Same core reasoning goal",
              prompt: `Re-read the question in ${understood.originalLanguage === "te" ? "clear English" : "natural Telugu"}.`,
              language: understood.originalLanguage === "te" ? "en" : "te",
              validationStatus: "ai_draft",
              targetHypothesis: "LANG",
            },
            {
              id: "var_gen_vocab",
              kind: "vocabulary_support",
              changedFactor: "Key technical term glosses added",
              keptConstant: "Same core question",
              prompt: "Do bilingual definitions clarify what is being asked?",
              language: "mixed",
              validationStatus: "ai_draft",
              targetHypothesis: "VOCAB",
            },
          ]
        : [];

    const initialDiagnosis = runGenericDiagnosis({
      understood,
      studentAttempt: body.studentAttempt,
      studentReasoning: body.studentReasoning,
      baselineConfidence: body.confidence,
      isGuessed: body.isGuessed,
      probes: [],
    });

    // Hide expectedAnswer during diagnose flow by default — UI only displays it on explain mode!
    return NextResponse.json({
      understood,
      probesAvailable,
      initialDiagnosis,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid question input." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not understand question right now." }, { status: 500 });
  }
}
