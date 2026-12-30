import { NextResponse } from "next/server";
import { z } from "zod";
import { understandQuestion } from "@/lib/diagnostic/question-understanding";
import { runGenericDiagnosis } from "@/lib/diagnostic/generic-engine";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";

const StepSchema = z.object({
  questionText: z.string().min(3).max(2500),
  studentAttempt: z.string().max(400).optional(),
  studentReasoning: z.string().max(1000).optional(),
  confidence: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).default(3),
  isGuessed: z.boolean().default(false),
  probes: z.array(
    z.object({
      variantId: z.string(),
      targetHypothesis: z.enum(["VOCAB", "LANG", "CONCEPT", "MATH", "Q_COMP", "VISUAL", "PREREQ"]),
      changedFactor: z.string(),
      isCorrect: z.boolean(),
      confidence: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).default(3),
      isGuessed: z.boolean().optional(),
      studentNote: z.string().max(300).optional(),
    })
  ),
  solutionErrorHint: z
    .object({
      signature: z.string().nullable(),
      category: z.enum([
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
      explanationEn: z.string(),
      suggestedHypothesis: z.enum(["VOCAB", "LANG", "CONCEPT", "MATH", "Q_COMP", "VISUAL", "PREREQ"]).nullable(),
    })
    .nullable()
    .optional(),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.attempt);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = StepSchema.parse(await req.json());
    const understood = await understandQuestion({
      questionText: body.questionText,
      useAi: false, // Fast deterministic check on probe steps
    });

    const outcome = runGenericDiagnosis({
      understood,
      studentAttempt: body.studentAttempt,
      studentReasoning: body.studentReasoning,
      baselineConfidence: body.confidence,
      isGuessed: body.isGuessed,
      probes: body.probes,
      solutionErrorHint: body.solutionErrorHint ?? null,
    });

    return NextResponse.json({ outcome });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid diagnostic step." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not evaluate diagnostic step." }, { status: 500 });
  }
}
