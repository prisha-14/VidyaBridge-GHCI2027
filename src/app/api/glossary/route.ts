import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const terms = await store.listGlossary();
  const filtered = q
    ? terms.filter(
        (t) =>
          t.termEn.toLowerCase().includes(q) ||
          t.termTe.toLowerCase().includes(q) ||
          t.definitionEn.toLowerCase().includes(q) ||
          (t.transliterationTe ?? "").toLowerCase().includes(q)
      )
    : terms;
  return NextResponse.json({ terms: filtered });
}
