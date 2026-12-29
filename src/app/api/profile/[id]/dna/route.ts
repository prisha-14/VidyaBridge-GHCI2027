import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const learner = await store.getLearner(id);
  if (!learner) return NextResponse.json({ error: "Learner not found" }, { status: 404 });

  const [dna, sessions, lessons] = await Promise.all([
    store.listDna(id),
    store.listSessions({ learnerId: id }),
    store.listLessons(),
  ]);

  const lessonMap = new Map(lessons.map((l) => [l.id, l]));

  return NextResponse.json({
    learner,
    dna,
    sessions: sessions.map((s) => ({
      ...s,
      lessonTitle: lessonMap.get(s.lessonId)?.titleEn ?? s.lessonId,
    })),
  });
}
