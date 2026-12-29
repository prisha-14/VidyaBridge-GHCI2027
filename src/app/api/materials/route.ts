import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";

export async function GET() {
  const [materials, chunks] = await Promise.all([
    store.listMaterials(),
    store.listChunks(),
  ]);
  const counts: Record<string, number> = {};
  for (const c of chunks) {
    counts[c.materialId] = (counts[c.materialId] ?? 0) + 1;
  }
  return NextResponse.json({
    materials: materials.map((m) => ({ ...m, chunkCount: counts[m.id] ?? 0 })),
  });
}
