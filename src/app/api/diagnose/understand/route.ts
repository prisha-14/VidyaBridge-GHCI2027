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
            diagnosticObjective: "Separate language phrasing from core conceptual reasoning on open-ended questions.",
            targetHypothesis: "LANG" as const,
            changedFactor: understood.originalLanguage === "te" ? "Language → English" : "Language → Telugu",
            preservedFactors: "Same conceptual reasoning goal.",
            keptConstant: "Same conceptual reasoning goal.",
            validationStatus: "ai_draft" as const,
            questionText:
              understood.originalLanguage === "te"
                ? `In simple English, what is the main idea behind: "${understood.originalQuestion}"?`
                : `సరళమైన తెలుగులో, ఈ ప్రశ్న ఏ ముఖ్య భావాన్ని అడుగుతోంది? "${understood.originalQuestion}"`,
            prompt:
              understood.originalLanguage === "te"
                ? `In simple English, what is the main idea behind: "${understood.originalQuestion}"?`
                : `సరళమైన తెలుగులో, ఈ ప్రశ్న ఏ ముఖ్య భావాన్ని అడుగుతోంది? "${understood.originalQuestion}"`,
            language: understood.originalLanguage === "te" ? ("en" as const) : ("te" as const),
            studentFriendlyInstruction:
              understood.originalLanguage === "te"
                ? "Let’s explain what this question asks in your own words."
                : "ఈ ప్రశ్న ఏమి అడుగుతుందో మీ సొంత మాటల్లో చెప్పండి.",
            studentFriendlyInstructionTe: "ఈ ప్రశ్న ఏమి అడుగుతుందో మీ సొంత మాటల్లో చెప్పండి.",
            answerType: "text" as const,
            lockTestedLanguage: understood.originalLanguage === "te",
          },
          {
            id: "var_gen_vocab",
            kind: "vocabulary_support" as const,
            diagnosticObjective: "Check whether bilingual term definitions unlock understanding of the concept.",
            targetHypothesis: "VOCAB" as const,
            changedFactor: "Added word meanings",
            preservedFactors: "Same open-ended question.",
            keptConstant: "Same open-ended question.",
            validationStatus: "ai_draft" as const,
            questionText: understood.originalQuestion,
            prompt: understood.originalQuestion,
            language: "mixed" as const,
            studentFriendlyInstruction: "Some words can be confusing. Look at their meanings, then tell me what you think.",
            studentFriendlyInstructionTe: "కొన్ని పదాల అర్థాలు చూసి, మీ ఆలోచన చెప్పండి.",
            answerType: "text" as const,
            supportingGlossary: understood.technicalVocabulary.map((t) => ({
              termEn: t.termEn,
              termTe: t.termTe,
              meaningEn: t.meaningEn,
              meaningTe: t.meaningEn,
            })),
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
