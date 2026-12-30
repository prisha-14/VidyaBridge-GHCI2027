import { NextResponse } from "next/server";
import { z } from "zod";
import { runGenericDiagnosis } from "@/lib/diagnostic/generic-engine";
import { findSubjectAdapterV2 } from "@/lib/subjects/registry";
import { gradeNumericAnswer } from "@/lib/subjects/answer-grader";
import {
  getDiagnoseSession,
  sanitizeProbeForClient,
  sanitizeReassessmentForClient,
  saveDiagnoseSession,
  type AuthoritativeProbeAttempt,
} from "@/lib/db/diagnose-store";
import { store } from "@/lib/db/store";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import { safeId } from "@/lib/utils";

/**
 * STRICT Server-Side Graded Diagnostic Step (Issues 1, 2 & 7).
 *
 * `.strict()` explicitly rejects client-spoofed fields such as `isCorrect`,
 * `errorSignature`, `primaryHypothesis`, or `probes`.
 * Correctness is computed SOLELY on the server from authoritative session state.
 */
const StrictStepSchema = z
  .object({
    sessionId: z.string().min(3).max(120),
    variantId: z.string().min(1).max(120),
    studentAnswer: z.string().max(400).optional().default(""),
    skipped: z.boolean().optional().default(false),
    confidence: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional().default(3),
    isGuessed: z.boolean().optional().default(false),
    perceivedClarity: z.enum(["clear", "still_unclear"]).optional(),
    reasoning: z.string().max(600).optional(),
  })
  .strict();

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.attempt);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = StrictStepSchema.parse(await req.json());
    const session = await getDiagnoseSession(body.sessionId);
    if (!session) {
      return NextResponse.json({ error: "Diagnostic session not found." }, { status: 404 });
    }

    const variant = session.variants.find((v) => v.id === body.variantId);
    if (!variant) {
      return NextResponse.json({ error: "Variant not found in session." }, { status: 404 });
    }

    // Require an actual answer unless the student explicitly skipped / said they are stuck
    if (!body.skipped && body.studentAnswer.trim().length === 0) {
      return NextResponse.json(
        { error: "Please submit an actual answer, or choose 'Skip / I am stuck' explicitly." },
        { status: 400 }
      );
    }

    const adapter = findSubjectAdapterV2(session.questionText);
    let isCorrect = false;
    let gradeReason = "Student explicitly skipped / reported being stuck.";
    let unitConversionApplied = false;
    let errClass = null;

    if (!body.skipped) {
      if (typeof variant.expectedAnswer === "number") {
        // Authoritative deterministic numeric + unit + format grading!
        const graded = gradeNumericAnswer(body.studentAnswer, {
          expectedAnswer: variant.expectedAnswer,
          expectedUnit: variant.expectedUnit ?? session.understood.expectedUnit,
        });
        isCorrect = graded.isCorrect;
        gradeReason = graded.reason;
        unitConversionApplied = graded.unitConversionApplied;
        if (!isCorrect && adapter) {
          errClass = adapter.classifyError(session.questionText, graded.normalizedValue ?? body.studentAnswer);
        }
      } else {
        // Open-ended / conceptual probe — NEVER accept self-reported clarity as proof of correctness!
        isCorrect = false;
        gradeReason =
          "Open-ended / non-numeric response recorded as qualitative evidence awaiting rubric or teacher review (never auto-marked correct from perceived clarity).";
      }
    }

    // NOTE: perceivedClarity is stored strictly as low-weight feedback metadata — NEVER overrides isCorrect!
    const attempt: AuthoritativeProbeAttempt = {
      variantId: variant.id,
      targetHypothesis: variant.targetHypothesis,
      changedFactor: variant.changedFactor,
      submittedAnswer: body.studentAnswer.trim(),
      skipped: body.skipped,
      isCorrect,
      gradeReason,
      unitConversionApplied,
      confidence: body.isGuessed ? 1 : body.confidence,
      isGuessed: body.isGuessed,
      perceivedClarity: body.perceivedClarity,
      reasoning: body.reasoning?.trim() || undefined,
      errorClassification: errClass,
      createdAt: new Date().toISOString(),
    };

    const nextAttempts = [...session.probeAttempts.filter((a) => a.variantId !== variant.id), attempt];

    const outcome = runGenericDiagnosis({
      understood: session.understood,
      studentAttempt: session.baselineAttempt?.submittedAnswer,
      studentReasoning: session.baselineAttempt?.reasoning,
      baselineConfidence: session.baselineAttempt?.confidence ?? 3,
      isGuessed: session.baselineAttempt?.isGuessed ?? false,
      probes: nextAttempts.map((a) => ({
        variantId: a.variantId,
        targetHypothesis: a.targetHypothesis,
        changedFactor: a.changedFactor,
        isCorrect: a.isCorrect,
        confidence: a.confidence,
        isGuessed: a.isGuessed,
        studentNote: a.perceivedClarity ? `[clarity=${a.perceivedClarity}] ${a.reasoning ?? ""}`.trim() : a.reasoning,
      })),
      solutionErrorHint: errClass ?? session.solutionSignal,
    });

    // Issue 7: Actually persist a REAL TeacherReview record when teacher escalation is triggered!
    let teacherReviewId = session.teacherReviewId ?? null;
    if (outcome.needsTeacherReview && !teacherReviewId) {
      teacherReviewId = safeId("rev_dyn");
      await store.upsertReview({
        id: teacherReviewId,
        // Leave legacy diagnostic_sessions / question_templates FKs null for dynamic /diagnose sessions;
        // full session metadata, attempts, evidence & provenance live inside studentNote JSON below.
        triggerReason: "ambiguous_evidence",
        studentNote: JSON.stringify({
          source: "diagnose_my_doubt",
          dynamicSessionId: session.id,
          dataOrigin: session.dataOrigin,
          subject: session.subjectName,
          concept: session.topic,
          originalQuestion: session.questionText,
          studentReasoning: session.baselineAttempt?.reasoning ?? "",
          submittedAttempts: nextAttempts.map((a) => ({
            changedFactor: a.changedFactor,
            submittedAnswer: a.submittedAnswer,
            skipped: a.skipped,
            serverGradedCorrect: a.isCorrect,
            perceivedClarity: a.perceivedClarity,
          })),
          evidenceSummary: outcome.evidenceSummary,
          uncertaintyNote: outcome.uncertaintyNote,
          aiRecommendation: outcome.intervention.title,
        }),
        status: "pending",
        createdAt: new Date().toISOString(),
        dataOrigin: session.dataOrigin,
        lessonTitle: `${session.subjectName} — ${session.topic}`,
        learnerName: session.dataOrigin === "demo_persona" ? "Demo Scenario" : "Anonymized Learner",
      });
    }

    session.probeAttempts = nextAttempts;
    session.evidenceHistory = outcome.evidenceSummary;
    session.outcome = outcome;
    session.teacherReviewId = teacherReviewId;
    session.status = outcome.needsTeacherReview
      ? "needs_teacher_review"
      : outcome.intervention.reassessmentReady
        ? "reassessing"
        : "active";
    session.updatedAt = new Date().toISOString();

    await saveDiagnoseSession(session);

    return NextResponse.json({
      attemptGraded: {
        variantId: attempt.variantId,
        isCorrect: attempt.isCorrect,
        gradeReason: attempt.gradeReason,
        unitConversionApplied: attempt.unitConversionApplied,
        perceivedClarityRecorded: attempt.perceivedClarity ?? null,
      },
      sessionStatus: session.status,
      teacherReviewId,
      outcome: {
        ...outcome,
        nextRecommendedProbe: sanitizeProbeForClient(outcome.nextRecommendedProbe),
        reassessment: sanitizeReassessmentForClient(session.reassessment),
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: `Invalid or disallowed payload fields: ${err.issues[0]?.message ?? "strict validation failed"}` },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Could not evaluate diagnostic step." }, { status: 500 });
  }
}
