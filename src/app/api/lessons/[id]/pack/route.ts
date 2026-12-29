import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";
import { CURATED_INTERVENTIONS } from "@/lib/data/interventions";
import type { OfflineLessonPack } from "@/types/domain";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const lesson = await store.getLesson(id);
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  const [materials, allChunks, questions, glossary] = await Promise.all([
    store.listMaterials(),
    store.listChunks(lesson.materialId),
    store.listQuestions(lesson.id),
    store.listGlossary(),
  ]);
  const material = materials.find((m) => m.id === lesson.materialId);
  if (!material) return NextResponse.json({ error: "Material not found" }, { status: 404 });

  const chunks = lesson.sourceChunkIds.length
    ? allChunks.filter((c) => lesson.sourceChunkIds.includes(c.id))
    : allChunks;

  const pack: OfflineLessonPack = {
    packVersion: lesson.offlinePackVersion,
    downloadedAt: new Date().toISOString(),
    lesson,
    material,
    chunks,
    glossary,
    questions,
    curatedInterventions: CURATED_INTERVENTIONS,
  };

  return NextResponse.json(pack);
}
