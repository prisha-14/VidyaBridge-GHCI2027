import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import type {
  AttemptEvent,
  DiagnosticSession,
  InterventionRecord,
  LearningDnaRecord,
  TeacherReview,
} from "@/types/domain";

const BarrierEnum = z.enum(["VOCAB", "LANG", "CONCEPT", "MATH", "Q_COMP", "VISUAL"]);

const SessionSyncItemSchema = z
  .object({
    id: z.string().min(1).max(120),
    learnerId: z.string().min(1).max(120),
    lessonId: z.string().min(1).max(120),
    mode: z.enum(["practice", "pre_test", "post_test", "demo_walkthrough"]),
    status: z.enum([
      "baseline",
      "probing",
      "intervention",
      "reassessing",
      "completed",
      "needs_teacher_review",
    ]),
    baseQuestionId: z.string().min(1).max(120),
    diagnosisStatus: z.enum([
      "insufficient",
      "tentative",
      "probable",
      "ambiguous",
      "no_barrier",
    ]),
    startedAt: z.string().min(1),
  })
  .passthrough();

const AttemptSyncItemSchema = z
  .object({
    id: z.string().min(1).max(120),
    idempotencyKey: z.string().min(4).max(120),
    sessionId: z.string().min(1).max(120),
    questionId: z.string().min(1).max(120),
    stage: z.enum(["baseline", "probe", "intervention_check", "reassessment"]),
    selectedOptionId: z.string().min(1).max(120),
    isCorrect: z.boolean(),
    createdAt: z.string().min(1),
  })
  .passthrough();

const InterventionSyncItemSchema = z
  .object({
    id: z.string().min(1).max(120),
    sessionId: z.string().min(1).max(120),
    barrierType: BarrierEnum,
    content: z.record(z.string(), z.unknown()),
    citedChunkIds: z.array(z.string()).default([]),
    generationOrigin: z.enum(["curated", "gemini_live", "offline_cache"]),
  })
  .passthrough();

const DnaSyncItemSchema = z.object({
  learnerId: z.string().min(1).max(120),
  dimension: BarrierEnum,
  masteryScore: z.number().min(0).max(100),
  evidenceCount: z.number().int().min(0),
  lastSessionId: z.string().optional(),
  updatedAt: z.string().min(1),
});

const ReviewSyncItemSchema = z
  .object({
    id: z.string().min(1).max(120),
    sessionId: z.string().optional(),
    questionId: z.string().optional(),
    glossaryTermId: z.string().optional(),
    triggerReason: z.enum([
      "ambiguous_evidence",
      "student_challenge",
      "reassessment_failed",
      "variant_check",
      "glossary_check",
    ]),
    studentNote: z.string().max(600).optional(),
    status: z.enum(["pending", "resolved"]),
    createdAt: z.string().min(1),
  })
  .passthrough();

const SyncSchema = z.object({
  sessions: z.array(SessionSyncItemSchema).max(50).optional().default([]),
  attempts: z.array(AttemptSyncItemSchema).max(100).optional().default([]),
  interventions: z.array(InterventionSyncItemSchema).max(50).optional().default([]),
  dna: z.array(DnaSyncItemSchema).max(120).optional().default([]),
  reviews: z.array(ReviewSyncItemSchema).max(50).optional().default([]),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.offlineSync);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = SyncSchema.parse(await req.json());
    const counts = {
      sessions: 0,
      attempts: 0,
      interventions: 0,
      dna: 0,
      reviews: 0,
    };
    let skipped = 0;

    // 1. Sync sessions first (FK parent for attempts, interventions, reviews)
    for (const rawSess of body.sessions) {
      const s = rawSess as unknown as DiagnosticSession;
      const [learner, lesson, baseQ] = await Promise.all([
        store.getLearner(s.learnerId),
        store.getLesson(s.lessonId),
        store.getQuestion(s.baseQuestionId),
      ]);
      if (!learner || !lesson || !baseQ) {
        skipped++;
        continue;
      }

      const existing = await store.getSession(s.id);
      if (existing && (existing.status === "completed" || existing.evidenceSummary.length > (s.evidenceSummary?.length ?? 0))) {
        skipped++;
        continue;
      }

      // Enforce server-side provenance: offline clients cannot spoof demo_persona as real_learner
      await store.upsertSession({
        ...s,
        dataOrigin: learner.dataOrigin,
      });
      counts.sessions++;
    }

    // 2. Sync attempts idempotently (deduplicated by idempotencyKey)
    for (const rawAtt of body.attempts) {
      const a = rawAtt as unknown as AttemptEvent;
      const session = await store.getSession(a.sessionId);
      if (!session) {
        skipped++;
        continue;
      }
      const existingAttempts = await store.listAttempts(a.sessionId);
      if (existingAttempts.some((x) => x.idempotencyKey === a.idempotencyKey)) {
        skipped++;
        continue;
      }
      await store.insertAttempt({ ...a, servedOffline: true });
      counts.attempts++;
    }

    // 3. Sync interventions
    for (const rawInt of body.interventions) {
      const rec = rawInt as unknown as InterventionRecord;
      const session = await store.getSession(rec.sessionId);
      if (!session) {
        skipped++;
        continue;
      }
      await store.upsertIntervention(rec);
      counts.interventions++;
    }

    // 4. Sync Learning DNA monotonically (never regress newer evidenceCount)
    if (body.dna.length > 0) {
      const byLearner = new Map<string, LearningDnaRecord[]>();
      for (const rec of body.dna) {
        const list = byLearner.get(rec.learnerId) ?? [];
        list.push(rec);
        byLearner.set(rec.learnerId, list);
      }

      for (const [learnerId, incoming] of byLearner.entries()) {
        const learner = await store.getLearner(learnerId);
        if (!learner) {
          skipped += incoming.length;
          continue;
        }
        const current = await store.listDna(learnerId);
        const curMap = new Map(current.map((d) => [d.dimension, d]));
        const toUpsert: LearningDnaRecord[] = [];

        for (const rec of incoming) {
          const prev = curMap.get(rec.dimension);
          const isNewer =
            !prev ||
            rec.evidenceCount > prev.evidenceCount ||
            (rec.evidenceCount === prev.evidenceCount && rec.updatedAt > prev.updatedAt);
          if (isNewer) {
            toUpsert.push(rec);
          } else {
            skipped++;
          }
        }
        if (toUpsert.length > 0) {
          await store.upsertDnaBatch(toUpsert);
          counts.dna += toUpsert.length;
        }
      }
    }

    // 5. Sync teacher reviews / challenges idempotently
    const existingReviews = body.reviews.length > 0 ? await store.listReviews() : [];
    const existingReviewIds = new Set(existingReviews.map((r) => r.id));
    for (const rawRev of body.reviews) {
      const rev = rawRev as unknown as TeacherReview;
      if (existingReviewIds.has(rev.id)) {
        skipped++;
        continue;
      }
      if (rev.sessionId) {
        const sess = await store.getSession(rev.sessionId);
        if (!sess) {
          skipped++;
          continue;
        }
      }
      await store.upsertReview(rev);
      counts.reviews++;
    }

    const synced =
      counts.sessions + counts.attempts + counts.interventions + counts.dna + counts.reviews;
    return NextResponse.json({ synced, counts, skipped });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 400 }
    );
  }
}
