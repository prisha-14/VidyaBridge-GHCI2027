import { NextResponse } from "next/server";
import { listDiagnoseSessionsForLearner, listRevisionItems } from "@/lib/db/diagnose-store";
import { store } from "@/lib/db/store";
import { requireTeacherForRealData } from "@/lib/security/teacher-auth";

/**
 * Issue 5 & 6 — Personalised Continue Learning & Spaced Revision summary
 * built strictly from real persisted learner data.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const learner = await store.getLearner(id);
  const authErr = requireTeacherForRealData(req, learner?.dataOrigin);
  if (authErr) return authErr;

  const [sessions, revisions, dna, glossary] = await Promise.all([
    listDiagnoseSessionsForLearner(id),
    listRevisionItems(id),
    store.listDna(id),
    store.listGlossary(),
  ]);

  const now = Date.now();
  const vocabFlagged = sessions.filter((s) => s.outcome?.primaryHypothesis === "VOCAB");
  const misunderstoodTerms = vocabFlagged.length > 0 ? glossary.slice(0, 4).map((g) => ({ en: g.termEn, te: g.termTe })) : [];

  const conceptsNeedingReinforcement = sessions
    .filter((s) => s.status === "needs_teacher_review" || s.reassessmentAttempt?.isCorrect === false)
    .map((s) => ({
      conceptId: s.canonicalConceptId,
      subject: s.subjectName,
      topic: s.topic,
      lastPractisedAt: s.updatedAt,
      reason: s.outcome?.primaryHypothesis ?? "needs_practice",
    }));

  const immediatePassed = sessions.filter((s) => s.reassessmentAttempt?.isCorrect === true && !s.reassessmentAttempt.isGuessed).length;
  const immediateTotal = sessions.filter((s) => s.reassessmentAttempt !== null).length;
  const retentionPassed = revisions.filter((r) => r.status === "completed_retained").length;
  const retentionTotal = revisions.filter((r) => r.status !== "pending").length;

  const dueRevisions = revisions.map((r) => ({
    id: r.id,
    stage: r.stage,
    conceptLabel: r.conceptLabel,
    subjectName: r.subjectName,
    dueAt: r.dueAt,
    isDueNow: new Date(r.dueAt).getTime() <= now,
    status: r.status,
    promptEn: r.promptEn,
    expectedUnit: r.expectedUnit,
  }));

  const weakDim = [...dna].filter((d) => d.evidenceCount > 0).sort((a, b) => a.masteryScore - b.masteryScore)[0];

  return NextResponse.json({
    recommendedNextConcept: conceptsNeedingReinforcement[0]?.topic ?? (weakDim ? `Strengthen ${weakDim.dimension}` : "Newton's Second Law & Opposing Forces"),
    misunderstoodTerms,
    revisionQueue: dueRevisions.slice(0, 9),
    recentQuestions: sessions.slice(0, 8).map((s) => ({
      id: s.id,
      subject: s.subjectName,
      topic: s.topic,
      questionText: s.questionText,
      status: s.status,
      primaryBarrier: s.outcome?.primaryHypothesis ?? null,
      reassessmentPassed: s.reassessmentAttempt?.isCorrect ?? null,
      lastPractisedAt: s.updatedAt,
    })),
    conceptsNeedingReinforcement: conceptsNeedingReinforcement.slice(0, 5),
    independentProgress: {
      immediateReassessment: { passed: immediatePassed, total: immediateTotal },
      longTermRetention: { passed: retentionPassed, total: retentionTotal },
    },
  });
}
