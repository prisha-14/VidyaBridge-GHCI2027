import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";
import { isTeacherKeyConfigured, verifyTeacherKeyHeader } from "@/lib/security/teacher-auth";

export async function GET(req: Request) {
  const [reviews, sessions, learners, lessons] = await Promise.all([
    store.listReviews(),
    store.listSessions(),
    store.listLearners(),
    store.listLessons(),
  ]);

  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const learnerMap = new Map(learners.map((l) => [l.id, l]));
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const canViewReal = !isTeacherKeyConfigured() || verifyTeacherKeyHeader(req);

  const hydrated = reviews
    .filter((r) => {
      const sess = r.sessionId ? sessionMap.get(r.sessionId) : undefined;
      const origin = sess?.dataOrigin ?? r.dataOrigin ?? "real_learner";
      return origin === "demo_persona" || canViewReal;
    })
    .map((r) => {
      const sess = r.sessionId ? sessionMap.get(r.sessionId) : undefined;
      const learner = sess ? learnerMap.get(sess.learnerId) : undefined;
      const lesson = sess ? lessonMap.get(sess.lessonId) : undefined;
      return {
        ...r,
        learnerName: learner?.displayName ?? r.learnerName ?? "Anonymized learner",
        dataOrigin: sess?.dataOrigin ?? r.dataOrigin ?? "real_learner",
        lessonTitle: lesson?.titleEn ?? r.lessonTitle,
        currentBarrier: sess?.primaryBarrier ?? r.currentBarrier ?? null,
      };
    });

  return NextResponse.json({
    reviews: hydrated,
    privateReviewsFiltered: !canViewReal,
  });
}
