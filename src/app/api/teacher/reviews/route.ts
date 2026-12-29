import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";

export async function GET() {
  const [reviews, sessions, learners, lessons] = await Promise.all([
    store.listReviews(),
    store.listSessions(),
    store.listLearners(),
    store.listLessons(),
  ]);

  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const learnerMap = new Map(learners.map((l) => [l.id, l]));
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));

  const hydrated = reviews.map((r) => {
    const sess = r.sessionId ? sessionMap.get(r.sessionId) : undefined;
    const learner = sess ? learnerMap.get(sess.learnerId) : undefined;
    const lesson = sess ? lessonMap.get(sess.lessonId) : undefined;
    return {
      ...r,
      learnerName: learner?.displayName ?? "Unknown learner",
      dataOrigin: sess?.dataOrigin,
      lessonTitle: lesson?.titleEn,
      currentBarrier: sess?.primaryBarrier ?? null,
    };
  });

  return NextResponse.json({ reviews: hydrated });
}
