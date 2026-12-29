import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import {
  applyBaselineAttempt,
  applyProbeOutcome,
  computeDnaUpdates,
  decayBarrierAfterFailedReassessment,
  evaluateDiagnosis,
  extractDeterministicCues,
  rankBarriers,
  selectNextProbe,
} from "@/lib/diagnostic/engine";
import {
  buildNetForceOptions,
  classifyErrorSignature,
  generateFreshNetForceParams,
  verifyQuestionVariant,
} from "@/lib/physics/verifier";
import {
  extractReasoningCuesWithAI,
  generateInterventionCopyWithAI,
  generateVerifiedVariantWithAI,
} from "@/lib/ai/gemini";
import { retrieveRelevantChunks } from "@/lib/rag/retriever";
import { CURATED_INTERVENTIONS } from "@/lib/data/interventions";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import { safeId } from "@/lib/utils";
import type {
  AttemptEvent,
  BarrierType,
  DiagnosticSession,
  InterventionRecord,
  QuestionTemplate,
  TeacherReview,
  VariantType,
} from "@/types/domain";

const AttemptSchema = z.object({
  idempotencyKey: z.string().min(4).max(120).optional(),
  questionId: z.string().min(1),
  stage: z.enum(["baseline", "probe", "reassessment"]),
  selectedOptionId: z.string().min(1),
  numericInput: z.number().optional(),
  confidenceRating: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]).default(3),
  reasoningText: z.string().max(600).optional(),
  reasoningLang: z.enum(["en", "te", "mixed"]).default("en"),
  timeSpentMs: z.number().min(0).max(3600000).default(0),
  inputMode: z.enum(["pointer", "keyboard", "voice"]).default("pointer"),
  servedOffline: z.boolean().default(false),
  useLiveAiVariants: z.boolean().default(true),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(req, RATE_LIMITS.attempt);
  if (!rl.allowed) return rateLimitResponse(rl);

  const { id } = await context.params;
  const session = await store.getSession(id);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  try {
    const body = AttemptSchema.parse(await req.json());
    const [learner, lesson, questions, glossary, allChunks] = await Promise.all([
      store.getLearner(session.learnerId),
      store.getLesson(session.lessonId),
      store.listQuestions(session.lessonId),
      store.listGlossary(),
      store.listChunks(),
    ]);

    if (!learner || !lesson) {
      return NextResponse.json({ error: "Session context missing" }, { status: 404 });
    }

    const question = questions.find((q) => q.id === body.questionId);
    if (!question) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    // Deterministic grading & error-signature classification
    const selectedOpt = question.options.find((o) => o.id === body.selectedOptionId);
    const isCorrect = body.selectedOptionId === question.correctOptionId;
    const errorSignature = isCorrect
      ? null
      : classifyErrorSignature(question.params, selectedOpt, body.numericInput);

    // Deterministic + optional Gemini cue extraction on student reasoning
    let extractedCues =
      body.reasoningText && body.reasoningText.trim().length > 0
        ? extractDeterministicCues(body.reasoningText)
        : [];
    if (
      extractedCues.length === 0 &&
      body.useLiveAiVariants &&
      body.reasoningText &&
      body.reasoningText.trim().length >= 8 &&
      body.stage === "baseline" &&
      !isCorrect
    ) {
      const aiCues = await extractReasoningCuesWithAI(body.reasoningText, question.stemEn);
      if (aiCues && aiCues.length > 0) extractedCues = aiCues;
    }

    const priorBelief = session.beliefState.current;
    let nextBelief = session.beliefState;
    const nextEvidence = [...session.evidenceSummary];
    let nextStatus: DiagnosticSession["status"] = session.status;
    let nextProbe: QuestionTemplate | null = null;
    let interventionRecord: InterventionRecord | null = null;
    let reassessmentQuestion: QuestionTemplate | null = null;
    let createdReview: TeacherReview | null = null;
    let updatedSession: DiagnosticSession = { ...session };

    const now = new Date().toISOString();

    if (body.stage === "baseline") {
      nextBelief = applyBaselineAttempt(session.beliefState, errorSignature, extractedCues, isCorrect);
      updatedSession.baselineCorrect = isCorrect;

      if (isCorrect) {
        nextEvidence.push({
          id: safeId("ev"),
          source: "baseline",
          summaryEn: `Solved baseline English item (${selectedOpt?.labelEn ?? body.selectedOptionId}) correctly without hints.`,
          effect: "No diagnostic barrier flagged.",
        });
        updatedSession.diagnosisStatus = "no_barrier";
        updatedSession.diagnosisConfidence = 1;
        nextStatus = "completed";
        updatedSession.completedAt = now;

        const curDna = await store.listDna(learner.id);
        await store.upsertDnaBatch(
          computeDnaUpdates(curDna, learner.id, session.id, null, null, true)
        );
      } else {
        nextEvidence.push({
          id: safeId("ev"),
          source: "baseline",
          summaryEn: `Missed baseline English item (answered ${selectedOpt?.labelEn ?? body.selectedOptionId}${errorSignature ? ` · pattern: ${errorSignature.replace(/_/g, " ")}` : ""}).`,
          quote: body.reasoningText?.trim() || undefined,
          effect:
            extractedCues.length > 0
              ? `Weak signal only (no diagnosis yet): ${extractedCues[0].barrier} ×${extractedCues[0].weightMultiplier.toFixed(1)}`
              : "No barrier diagnosed from a single attempt. Starting controlled probes.",
        });

        const probePool = questions.filter((q) => q.role === "counterfactual_probe");
        const availableVariants = Array.from(
          new Set(probePool.map((q) => q.variantType))
        );
        const pickedVariant = selectNextProbe(
          nextBelief,
          availableVariants,
          learner.priorSchoolLang
        );
        if (pickedVariant) {
          nextProbe = await resolveVerifiedProbe(
            question,
            pickedVariant,
            probePool,
            glossary,
            allChunks,
            body.useLiveAiVariants && session.mode !== "demo_walkthrough"
          );
          updatedSession.activeProbeQuestionId = nextProbe?.id;
        }
        updatedSession.diagnosisStatus = "insufficient";
        nextStatus = "probing";
      }
    } else if (body.stage === "probe") {
      if (question.variantType !== "base_en") {
        nextBelief = applyProbeOutcome(
          session.beliefState,
          question.variantType,
          isCorrect,
          `Probe ${session.beliefState.probesCompleted + 1}`
        );
      }

      nextEvidence.push({
        id: safeId("ev"),
        source: "probe",
        summaryEn: `${question.variantType.replace(/_/g, " ")} → ${isCorrect ? "Solved correctly" : "Still missed"} (${selectedOpt?.labelEn ?? body.selectedOptionId}).`,
        quote: body.reasoningText?.trim() || undefined,
        effect: nextBelief.history[nextBelief.history.length - 1]?.deltaNote ?? "",
      });

      const evalResult = evaluateDiagnosis(nextBelief, session.baselineCorrect);
      updatedSession.diagnosisStatus = evalResult.status;
      updatedSession.primaryBarrier = evalResult.primaryBarrier;
      updatedSession.secondaryBarrier = evalResult.secondaryBarrier;
      updatedSession.diagnosisConfidence = evalResult.confidence;
      updatedSession.activeProbeQuestionId = undefined;

      if (evalResult.shouldContinueProbing) {
        const probePool = questions.filter((q) => q.role === "counterfactual_probe");
        const baseQ = questions.find((q) => q.id === session.baseQuestionId) ?? question;
        const availableVariants = Array.from(
          new Set(probePool.map((q) => q.variantType))
        );
        const pickedVariant = selectNextProbe(
          nextBelief,
          availableVariants,
          learner.priorSchoolLang
        );
        if (pickedVariant) {
          nextProbe = await resolveVerifiedProbe(
            baseQ,
            pickedVariant,
            probePool,
            glossary,
            allChunks,
            body.useLiveAiVariants && session.mode !== "demo_walkthrough"
          );
          updatedSession.activeProbeQuestionId = nextProbe?.id;
          nextStatus = "probing";
        } else {
          // Ran out of probes — escalate cleanly rather than crashing
          nextStatus = "needs_teacher_review";
          updatedSession.diagnosisStatus = "ambiguous";
        }
      } else if (evalResult.needsTeacherReview) {
        nextStatus = "needs_teacher_review";
        createdReview = {
          id: safeId("rev"),
          sessionId: session.id,
          questionId: session.baseQuestionId,
          triggerReason: "ambiguous_evidence",
          studentNote: evalResult.reasonEn,
          status: "pending",
          createdAt: now,
        };
        await store.upsertReview(createdReview);
      } else if (evalResult.primaryBarrier) {
        // Build source-grounded tailored intervention + prepare fresh reassessment item
        const baseInt = CURATED_INTERVENTIONS[evalResult.primaryBarrier];
        const relevantChunks = await retrieveRelevantChunks({
          query: `${lesson.titleEn} ${evalResult.primaryBarrier} net force friction`,
          allChunks,
          materialId: lesson.materialId,
          limit: 2,
        });
        const personalized = body.useLiveAiVariants
          ? await generateInterventionCopyWithAI({
              barrier: evalResult.primaryBarrier,
              baseIntervention: baseInt,
              chunks: relevantChunks,
              glossary,
              studentReasoning: body.reasoningText,
            })
          : baseInt;

        interventionRecord = {
          id: safeId("int"),
          sessionId: session.id,
          barrierType: evalResult.primaryBarrier,
          content: personalized,
          citedChunkIds: relevantChunks.map((c) => c.id),
          generationOrigin: personalized.generationOrigin,
        };
        await store.upsertIntervention(interventionRecord);

        reassessmentQuestion = await resolveFreshReassessment(lesson.id, questions, session.baseQuestionId);
        updatedSession.interventionType = evalResult.primaryBarrier;
        updatedSession.reassessmentQuestionId = reassessmentQuestion.id;
        nextStatus = "intervention";
      }
    } else if (body.stage === "reassessment") {
      updatedSession.reassessmentCorrect = isCorrect;
      nextEvidence.push({
        id: safeId("ev"),
        source: "reassessment",
        summaryEn: isCorrect
          ? `Solved fresh unhinted English problem (${selectedOpt?.labelEn ?? body.selectedOptionId}) independently.`
          : `Missed fresh unhinted English problem (${selectedOpt?.labelEn ?? body.selectedOptionId}).`,
        quote: body.reasoningText?.trim() || undefined,
        effect: isCorrect
          ? "Independent transfer verified for this concept."
          : "Re-opening diagnosis — lowering confidence in previous barrier hypothesis.",
      });

      const curDna = await store.listDna(learner.id);
      await store.upsertDnaBatch(
        computeDnaUpdates(
          curDna,
          learner.id,
          session.id,
          session.primaryBarrier,
          isCorrect,
          false
        )
      );

      if (isCorrect) {
        nextStatus = "completed";
        updatedSession.completedAt = now;
      } else if (session.retryCycle < 1 && session.primaryBarrier) {
        // Honest failure loop: lower confidence in failed hypothesis & pivot to secondary barrier!
        nextBelief = decayBarrierAfterFailedReassessment(
          session.beliefState,
          session.primaryBarrier
        );
        const topAfterDecay = rankBarriers(nextBelief.current)[0];
        const nextBarrier: BarrierType = topAfterDecay.barrier;
        updatedSession.retryCycle = session.retryCycle + 1;
        updatedSession.primaryBarrier = nextBarrier;
        updatedSession.diagnosisStatus = "tentative";
        updatedSession.diagnosisConfidence = topAfterDecay.prob;
        updatedSession.interventionType = nextBarrier;

        const baseInt = CURATED_INTERVENTIONS[nextBarrier];
        const relevantChunks = await retrieveRelevantChunks({
          query: `${lesson.titleEn} ${nextBarrier}`,
          allChunks,
          materialId: lesson.materialId,
          limit: 2,
        });
        interventionRecord = {
          id: safeId("int"),
          sessionId: session.id,
          barrierType: nextBarrier,
          content: {
            ...baseInt,
            whySelectedEn: `The fresh reassessment item was missed after ${session.primaryBarrier} support. Rather than repeating the same explanation, VidyaBridge lowered confidence in ${session.primaryBarrier} and pivoted to ${nextBarrier} (prerequisite / alternate angle).`,
          },
          citedChunkIds: relevantChunks.map((c) => c.id),
          generationOrigin: "curated",
        };
        await store.upsertIntervention(interventionRecord);

        reassessmentQuestion = await resolveFreshReassessment(lesson.id, questions, session.reassessmentQuestionId);
        updatedSession.reassessmentQuestionId = reassessmentQuestion.id;
        nextStatus = "intervention";
      } else {
        // Repeated miss → escalate honestly to Teacher Review
        nextStatus = "needs_teacher_review";
        updatedSession.diagnosisStatus = "ambiguous";
        createdReview = {
          id: safeId("rev"),
          sessionId: session.id,
          questionId: session.reassessmentQuestionId,
          triggerReason: "reassessment_failed",
          studentNote: "Missed fresh equivalent English problem even after alternate intervention. Human review requested.",
          status: "pending",
          createdAt: now,
        };
        await store.upsertReview(createdReview);
      }
    }

    updatedSession = {
      ...updatedSession,
      beliefState: nextBelief,
      evidenceSummary: nextEvidence,
      status: nextStatus,
    };

    const attempt: AttemptEvent = {
      id: safeId("att"),
      idempotencyKey: body.idempotencyKey ?? safeId("idem"),
      sessionId: session.id,
      questionId: question.id,
      stage: body.stage,
      probeNumber: body.stage === "probe" ? nextBelief.probesCompleted : undefined,
      variantType: question.variantType,
      selectedOptionId: body.selectedOptionId,
      numericInput: body.numericInput,
      isCorrect,
      errorSignature,
      confidenceRating: body.confidenceRating,
      reasoningText: body.reasoningText?.trim() || undefined,
      reasoningLang: body.reasoningLang,
      extractedCues,
      timeSpentMs: body.timeSpentMs,
      inputMode: body.inputMode,
      servedOffline: body.servedOffline,
      priorBelief,
      posteriorBelief: nextBelief.current,
      createdAt: now,
    };

    await store.insertAttempt(attempt);
    await store.upsertSession(updatedSession);

    const updatedDna = await store.listDna(learner.id);

    return NextResponse.json({
      attempt,
      session: updatedSession,
      nextProbe,
      intervention: interventionRecord,
      reassessmentQuestion,
      reviewCreated: createdReview,
      learningDna: updatedDna,
      evaluation: evaluateDiagnosis(updatedSession.beliefState, updatedSession.baselineCorrect),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record attempt" },
      { status: 400 }
    );
  }
}

async function resolveVerifiedProbe(
  baseQ: QuestionTemplate,
  targetVariant: Exclude<VariantType, "base_en">,
  probePool: QuestionTemplate[],
  glossary: Awaited<ReturnType<typeof store.listGlossary>>,
  chunks: Awaited<ReturnType<typeof store.listChunks>>,
  allowLiveAi: boolean
): Promise<QuestionTemplate | null> {
  const curated = probePool.find((q) => q.variantType === targetVariant) ?? null;

  if (allowLiveAi) {
    const generated = await generateVerifiedVariantWithAI(baseQ, targetVariant, glossary, chunks);
    if (generated) {
      await store.upsertQuestion(generated);
      return generated;
    }
  }
  return curated;
}

async function resolveFreshReassessment(
  lessonId: string,
  questions: QuestionTemplate[],
  excludeQuestionId?: string
): Promise<QuestionTemplate> {
  const existing = questions.find(
    (q) => q.role === "reassessment" && q.id !== excludeQuestionId
  );
  if (existing && lessonId !== "lesson_newton_2nd") {
    return existing;
  }

  // Deterministic fresh numbers for Newton's 2nd Law so learners never memorize 8kg/50N/18N
  if (lessonId === "lesson_newton_2nd" && excludeQuestionId) {
    const prevQ = questions.find((q) => q.id === excludeQuestionId);
    const fresh = generateFreshNetForceParams({
      massKg: prevQ?.params.massKg,
      pushForceN: prevQ?.params.pushForceN,
      frictionForceN: prevQ?.params.frictionForceN,
    });
    const { options, correctOptionId } = buildNetForceOptions(fresh);
    const oppDir = fresh.pushDirection === "right" ? "left" : "right";
    const freshQ: QuestionTemplate = {
      id: safeId("q_reassess"),
      lessonId,
      conceptKey: "net_force_accel",
      questionFamily: "net_force_accel",
      role: "reassessment",
      variantType: "base_en",
      params: {
        family: "net_force_accel",
        massKg: fresh.massKg,
        pushForceN: fresh.pushForceN,
        frictionForceN: fresh.frictionForceN,
        pushDirection: fresh.pushDirection,
        expectedNetForceN: fresh.netForceN,
        expectedAccelMs2: fresh.accelMs2,
      },
      stemEn: `A ${fresh.massKg} kg crate is pushed with a force of ${fresh.pushForceN} N to the ${fresh.pushDirection}. Kinetic friction opposes it with ${fresh.frictionForceN} N to the ${oppDir}. What is the crate’s acceleration?`,
      stemLocalized: {
        te: `${fresh.massKg} kg పెట్టెను ${fresh.pushDirection === "right" ? "కుడివైపుకు" : "ఎడమవైపుకు"} ${fresh.pushForceN} N బలంతో నెట్టారు. గతిక ఘర్షణ వ్యతిరేక దిశలో ${fresh.frictionForceN} N బలంతో పనిచేస్తోంది. పెట్టె త్వరణం ఎంత?`,
      },
      glossaryGlosses: [],
      options,
      correctOptionId,
      numericAnswer: fresh.accelMs2,
      unit: "m/s²",
      verifierStatus: "passed",
      verifierLog: [],
      teacherReviewStatus: "unreviewed",
      sourceChunkId: "chk_5_3_second_law",
      generationOrigin: "curated",
      createdAt: new Date().toISOString(),
    };
    const verified = verifyQuestionVariant(freshQ);
    freshQ.verifierStatus = verified.status;
    freshQ.verifierLog = verified.log;
    await store.upsertQuestion(freshQ);
    return freshQ;
  }

  return existing ?? questions.find((q) => q.role === "baseline")!;
}
