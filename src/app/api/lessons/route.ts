import { NextResponse } from "next/server";
import { store, getSystemStatus } from "@/lib/db/store";

export async function GET() {
  const [lessons, materials, chunks] = await Promise.all([
    store.listLessons(),
    store.listMaterials(),
    store.listChunks(),
  ]);
  return NextResponse.json({
    lessons,
    materials,
    chunkCount: chunks.length,
    systemStatus: getSystemStatus(),
  });
}
