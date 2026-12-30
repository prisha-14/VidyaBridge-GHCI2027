import { NextResponse } from "next/server";
import { z } from "zod";
import { understandQuestion } from "@/lib/diagnostic/question-understanding";
import { runGenericDiagnosis } from "@/lib/diagnostic/generic-engine";
import { findSubjectAdapterV2 } from "@/lib/subjects/registry";
import { gradeNumericAnswer } from "@/lib/subjects/answer-grader";
import { store } from "@/lib/db/store";
import {
  sanitizeProbeForClient,
  sanitizeReassessmentForClient,
  sanitizeUnderstoodForClient,
  saveDiagnoseSession,
  type ServerDiagnoseSession,
} from "@/lib/db/diagnose-store";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import { safeId } from "@/lib/utils";

const UnderstandSchema = z.object({
  learnerId: z.string().min(1).max(120).optional().default("anonymous_guest"),
  mode: z.enum(["diagnose", "explain", "practise"]).optional().default("diagnose"),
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
    const learner = body.learnerId !== "anonymous_guest" ? await store.getLearner(body.learnerId) : null;
    const dataOrigin = learner?.dataOrigin ?? "real_learner";

    const understood = await understandQuestion({
      questionText: body.questionText,
      sourceMaterial: body.sourceMaterial,
      useAi: body.useAi,
    });

    const adapter = findSubjectAdapterV2(body.questionText);
    const probesAvailable = adapter
      ? adapter.generateVariants(body.questionText, understood.originalLanguage)
      : [
          {
            id: "var_gen_lang",
            kind: understood.originalLanguage === "te" ? ("english_equivalent" as const) : ("telugu_equivalent" as const),
            changedFactor: understood.originalLanguage === "te" ? "Language → English" : "Language → Telugu",
            keptConstant: "Same core reasoning goal",
            prompt: `Explain in your own words what this question is asking (${understood.originalLanguage === "te" ? "in plain English" : "in natural Telugu"}).`,
            language: understood.originalLanguage === "te" ? ("en" as const) : ("te" as const),
            validationStatus: "ai_draft" as const,
            targetHypothesis: "LANG" as const,
          },
          {
            id: "var_gen_vocab",
            kind: "vocabulary_support" as const,
            changedFactor: "Key technical term glosses added",
            keptConstant: "Same core question",
            prompt: `With these key terms clarified (${understood.technicalVocabulary.map((t) => `${t.termEn}=${t.termTe}`).join(", ") || understood.concept}), what concept or formula applies here?`,
            language: "mixed" as const,
            validationStatus: "ai_draft" as const,
            targetHypothesis: "VOCAB" as const,
          },
        ];

    // Server-side grading of initial baseline attempt (units + tolerance + fractions + equations!)
    let baselineIsCorrect: boolean | null = null;
    let baselineReason = "No initial answer submitted.";
    let baselineError = null;
    if (body.studentAttempt && body.studentAttempt.trim().length > 0 && adapter && typeof understood.expectedAnswer === "number") {
      const graded = gradeNumericAnswer(body.studentAttempt, {
        expectedAnswer: understood.expectedAnswer,
        expectedUnit: understood.expectedUnit,
      });
      baselineIsCorrect = graded.isCorrect;
      baselineReason = graded.reason;
      baselineError = adapter.classifyError(body.questionText, graded.normalizedValue ?? body.studentAttempt);
    }

    const initialDiagnosis = runGenericDiagnosis({
      understood,
      studentAttempt: body.studentAttempt,
      studentReasoning: body.studentReasoning,
      baselineConfidence: body.confidence,
      isGuessed: body.isGuessed,
      probes: [],
      solutionErrorHint: baselineError,
    });

    const reassessRaw = adapter?.generateReassessment(body.questionText) ?? null;
    const reassessmentSpec = reassessRaw
      ? {
          id: safeId("ra"),
          ...reassessRaw,
        }
      : null;

    const now = new Date().toISOString();
    const sessionId = safeId("dgs");
    const serverSession: ServerDiagnoseSession = {
      id: sessionId,
      learnerId: body.learnerId,
      dataOrigin,
      mode: body.mode,
      status: baselineIsCorrect === true && body.mode === "diagnose" ? "reassessing" : "active",
      questionText: understood.originalQuestion,
      subjectName: understood.subject,
      topic: understood.topic,
      canonicalConceptId: understood.canonicalConceptId,
      adapterId: understood.adapterId,
      understood,
      variants: probesAvailable,
      reassessment: reassessmentSpec,
      baselineAttempt: body.studentAttempt?.trim()
        ? {
            submittedAnswer: body.studentAttempt.trim(),
            isCorrect: baselineIsCorrect,
            gradeReason: baselineReason,
            confidence: body.confidence,
            isGuessed: body.isGuessed,
            reasoning: body.studentReasoning?.trim() || undefined,
            errorClassification: baselineError,
          }
        : null,
      probeAttempts: [],
      reassessmentAttempt: null,
      solutionSignal: baselineError,
      evidenceHistory: initialDiagnosis.evidenceSummary,
      outcome: initialDiagnosis,
      createdAt: now,
      updatedAt: now,
    };

    await saveDiagnoseSession(serverSession);

    const revealSolution = body.mode === "explain";
    return NextResponse.json({
      sessionId,
      understood: sanitizeUnderstoodForClient(understood, revealSolution),
      nextProbe: revealSolution ? null : sanitizeProbeForClient(initialDiagnosis.nextRecommendedProbe ?? probesAvailable[0] ?? null),
      initialDiagnosis: {
        ...initialDiagnosis,
        nextRecommendedProbe: revealSolution ? null : sanitizeProbeForClient(initialDiagnosis.nextRecommendedProbe ?? probesAvailable[0] ?? null),
        reassessment: sanitizeReassessmentForClient(reassessmentSpec),
      },
      baselineGraded: serverSession.baselineAttempt
        ? {
            isCorrect: serverSession.baselineAttempt.isCorrect,
            reason: serverSession.baselineAttempt.gradeReason,
          }
        : null,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid question input." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not understand question right now." }, { status: 500 });
  }
}
