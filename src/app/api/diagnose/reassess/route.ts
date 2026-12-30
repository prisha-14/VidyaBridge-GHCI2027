import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getDiagnoseSession,
  saveDiagnoseSession,
  upsertRevisionItems,
  type RevisionScheduleItem,
} from "@/lib/db/diagnose-store";
import { gradeNumericAnswer } from "@/lib/subjects/answer-grader";
import { computeDnaUpdates } from "@/lib/diagnostic/engine";
import { store } from "@/lib/db/store";
import { createClient } from "@supabase/supabase-js";
import { computeNextReadiness, type ReadinessLevel, type ReadinessState } from "@/lib/readiness/english-readiness";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import { safeId } from "@/lib/utils";
import { ALL_BARRIERS, type BarrierType } from "@/types/domain";

const ReassessSchema = z
  .object({
    sessionId: z.string().min(3).max(120),
    studentAnswer: z.string().min(1).max(400),
    confidence: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional().default(3),
    isGuessed: z.boolean().optional().default(false),
    reasoning: z.string().max(600).optional(),
  })
  .strict();

function getAdminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Server-Side Reassessment Endpoint (Issues 3, 5 & 6).
 * Grades independently with subject-specific tolerance + unit conversion,
 * updates Learning DNA & English Readiness ONLY on genuine non-guessed passes,
 * and schedules spaced revision checkpoints (1 day / 3 days / 7 days).
 */
export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.attempt);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = ReassessSchema.parse(await req.json());
    const session = await getDiagnoseSession(body.sessionId);
    if (!session) return NextResponse.json({ error: "Session not found." }, { status: 404 });
    if (!session.reassessment) {
      return NextResponse.json({ error: "No deterministic reassessment available for this topic." }, { status: 400 });
    }

    const graded = gradeNumericAnswer(body.studentAnswer, {
      expectedAnswer: session.reassessment.expectedAnswer,
      expectedUnit: session.reassessment.expectedUnit,
    });

    const now = new Date();
    const nowIso = now.toISOString();
    session.reassessmentAttempt = {
      submittedAnswer: body.studentAnswer.trim(),
      isCorrect: graded.isCorrect,
      gradeReason: graded.reason,
      unitConversionApplied: graded.unitConversionApplied,
      confidence: body.isGuessed ? 1 : body.confidence,
      isGuessed: body.isGuessed,
      reasoning: body.reasoning?.trim() || undefined,
      submittedAt: nowIso,
    };
    session.status = graded.isCorrect ? "completed" : "needs_teacher_review";
    session.updatedAt = nowIso;
    await saveDiagnoseSession(session);

    // Update Learning DNA & English Readiness ONLY for non-guessed genuine learner attempts!
    const genuineIndependentPass = graded.isCorrect && !body.isGuessed && body.confidence >= 2;
    const primaryH = session.outcome?.primaryHypothesis ?? null;
    const dnaBarrier: BarrierType | null =
      primaryH && (ALL_BARRIERS as string[]).includes(primaryH) ? (primaryH as BarrierType) : "CONCEPT";

    if (session.learnerId && session.learnerId !== "anonymous_guest") {
      const learnerRecord = await store.getLearner(session.learnerId);
      if (learnerRecord) {
        const curDna = await store.listDna(session.learnerId);
        const dnaUpdates = computeDnaUpdates(
          curDna,
          session.learnerId,
          session.id,
          dnaBarrier,
          graded.isCorrect && !body.isGuessed,
          false
        ).map((rec) =>
          // Preserve Postgres FK learning_dna.last_session_id -> diagnostic_sessions(id)
          rec.lastSessionId?.startsWith("dgs_") ? { ...rec, lastSessionId: undefined } : rec
        );
        await store.upsertDnaBatch(dnaUpdates);
      }

      const db = getAdminDb();
      if (db) {
        await db.from("concept_evidence").insert({
          id: safeId("cev"),
          learner_id: session.learnerId,
          canonical_concept_id: session.canonicalConceptId,
          subject_name: session.subjectName,
          dimension: dnaBarrier ?? "CONCEPT",
          outcome: body.isGuessed ? "uncertain" : graded.isCorrect ? "pass" : "fail",
          is_independent: true,
          evidence_note: graded.reason,
        });

        const { data: existingR } = await db
          .from("learner_readiness")
          .select("*")
          .eq("learner_id", session.learnerId)
          .maybeSingle();

        let state: ReadinessState = existingR
          ? {
              learnerId: existingR.learner_id,
              currentLevel: existingR.current_level as ReadinessLevel,
              recommendedLevel: existingR.recommended_level as ReadinessLevel,
              manualOverride: Boolean(existingR.manual_override),
              demonstratedStreak: Number(existingR.demonstrated_streak ?? 0),
              updatedAt: existingR.updated_at,
            }
          : {
              learnerId: session.learnerId,
              currentLevel: 2,
              recommendedLevel: 2,
              manualOverride: false,
              demonstratedStreak: 0,
              updatedAt: nowIso,
            };

        if (!body.isGuessed) {
          state = computeNextReadiness(state, {
            independentPass: genuineIndependentPass,
            languageBarrierDetected: !graded.isCorrect && primaryH === "LANG",
          });
          await db.from("learner_readiness").upsert(
            {
              learner_id: state.learnerId,
              current_level: state.currentLevel,
              recommended_level: state.recommendedLevel,
              manual_override: state.manualOverride,
              demonstrated_streak: state.demonstratedStreak,
              updated_at: state.updatedAt,
            },
            { onConflict: "learner_id" }
          );
        }
      }

      // Issue 6: Schedule spaced retention reviews after 1d, 3d, 7d!
      const mkDue = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
      const revisions: RevisionScheduleItem[] = (["1d", "3d", "7d"] as const).map((stage, i) => ({
        id: safeId(`rev_${stage}`),
        learnerId: session.learnerId,
        canonicalConceptId: session.canonicalConceptId,
        subjectName: session.subjectName,
        conceptLabel: session.understood.concept,
        sourceSessionId: session.id,
        stage,
        dueAt: mkDue(i === 0 ? 1 : i === 1 ? 3 : 7),
        status: "pending",
        promptEn: session.reassessment!.promptEn,
        promptTe: session.reassessment!.promptTe,
        expectedAnswer: String(session.reassessment!.expectedAnswer),
        expectedUnit: session.reassessment!.expectedUnit,
        createdAt: nowIso,
      }));
      await upsertRevisionItems(revisions);
    }

    return NextResponse.json({
      isCorrect: graded.isCorrect,
      gradeReason: graded.reason,
      unitConversionApplied: graded.unitConversionApplied,
      acceptedFormat: graded.acceptedFormat,
      genuineIndependentPass,
      expectedAnswer: graded.isCorrect ? session.reassessment.expectedAnswer : undefined,
      expectedUnit: session.reassessment.expectedUnit,
      spacedRevisionScheduled: session.learnerId !== "anonymous_guest" ? ["1d", "3d", "7d"] : [],
      note: body.isGuessed
        ? "Marked as a guess — mastery and English readiness were NOT incremented."
        : graded.isCorrect
          ? "Verified independent transfer recorded. Spaced reviews scheduled for 1 day, 3 days, and 7 days."
          : "Keep practising — try another fresh equivalent check when ready.",
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid reassessment payload." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not grade reassessment." }, { status: 500 });
  }
}
