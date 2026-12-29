import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await store.getSession(id);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const [learner, lesson, attempts, intervention, questions, tutorMessages, allReviews] =
    await Promise.all([
      store.getLearner(session.learnerId),
      store.getLesson(session.lessonId),
      store.listAttempts(session.id),
      store.getInterventionForSession(session.id),
      store.listQuestions(session.lessonId),
      store.listTutorMessages(session.id),
      store.listReviews(),
    ]);

  const baseQuestion = questions.find((q) => q.id === session.baseQuestionId) ?? null;
  const activeProbeQuestion = session.activeProbeQuestionId
    ? questions.find((q) => q.id === session.activeProbeQuestionId) ?? null
    : null;
  const reassessmentQuestion = session.reassessmentQuestionId
    ? questions.find((q) => q.id === session.reassessmentQuestionId) ?? null
    : null;
  const relatedReviews = allReviews.filter((r) => r.sessionId === session.id);

  return NextResponse.json({
    session,
    learner,
    lesson,
    baseQuestion,
    activeProbeQuestion,
    reassessmentQuestion,
    attempts,
    intervention,
    tutorMessages,
    reviews: relatedReviews,
  });
}
