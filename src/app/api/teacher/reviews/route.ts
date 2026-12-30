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

  const parseDynMeta = (note?: string): { source?: string; dataOrigin?: "demo_persona" | "real_learner"; subject?: string; concept?: string } | null => {
    if (!note || !note.startsWith("{")) return null;
    try { return JSON.parse(note); } catch { return null; }
  };

  const hydrated = reviews
    .filter((r) => {
      const sess = r.sessionId ? sessionMap.get(r.sessionId) : undefined;
      const dyn = parseDynMeta(r.studentNote);
      const origin = sess?.dataOrigin ?? dyn?.dataOrigin ?? r.dataOrigin ?? "real_learner";
      return origin === "demo_persona" || canViewReal;
    })
    .map((r) => {
      const sess = r.sessionId ? sessionMap.get(r.sessionId) : undefined;
      const learner = sess ? learnerMap.get(sess.learnerId) : undefined;
      const lesson = sess ? lessonMap.get(sess.lessonId) : undefined;
      const dyn = parseDynMeta(r.studentNote);
      const origin = sess?.dataOrigin ?? dyn?.dataOrigin ?? r.dataOrigin ?? "real_learner";
      return {
        ...r,
        learnerName:
          learner?.displayName ??
          (origin === "demo_persona" ? "Demo Scenario" : r.learnerName ?? "Anonymized learner"),
        dataOrigin: origin,
        lessonTitle:
          lesson?.titleEn ??
          (dyn?.subject && dyn?.concept ? `${dyn.subject} — ${dyn.concept}` : r.lessonTitle),
        currentBarrier: sess?.primaryBarrier ?? r.currentBarrier ?? null,
      };
    });

  return NextResponse.json({
    reviews: hydrated,
    privateReviewsFiltered: !canViewReal,
  });
}
