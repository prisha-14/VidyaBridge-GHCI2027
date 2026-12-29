import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const lesson = await store.getLesson(id);
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  const [allMaterials, allChunks, questions, glossary] = await Promise.all([
    store.listMaterials(),
    store.listChunks(lesson.materialId),
    store.listQuestions(lesson.id),
    store.listGlossary(),
  ]);
  const material = allMaterials.find((m) => m.id === lesson.materialId) ?? null;
  const chunks = lesson.sourceChunkIds.length
    ? allChunks.filter((c) => lesson.sourceChunkIds.includes(c.id))
    : allChunks;

  return NextResponse.json({
    lesson,
    material,
    chunks,
    questions,
    glossary,
  });
}
