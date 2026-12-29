import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { SEED_DOUBTS } from "@/lib/data/doubts-seed";
import { safeId } from "@/lib/utils";
import type { DoubtItem } from "@/types/domain";

const CreateDoubtSchema = z.object({
  lessonId: z.string().default("lesson_newton_2nd"),
  topic: z.string().min(2).max(80),
  questionText: z.string().min(6).max(600),
  language: z.enum(["en", "te", "bilingual"]).default("bilingual"),
  authorLearnerId: z.string().optional(),
  anonymousToClassmates: z.boolean().default(true),
});

export async function GET() {
  try {
    let doubts = await store.listDoubts();
    if (doubts.length === 0) {
      for (const sd of SEED_DOUBTS) {
        await store.upsertDoubt(sd);
      }
      doubts = await store.listDoubts();
    }
    return NextResponse.json({ doubts });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load doubts" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = CreateDoubtSchema.parse(await req.json());
    const doubt: DoubtItem = {
      id: safeId("doubt"),
      lessonId: body.lessonId,
      topic: body.topic.trim(),
      authorLearnerId: body.authorLearnerId,
      anonymousToClassmates: body.anonymousToClassmates,
      questionText: body.questionText.trim(),
      language: body.language,
      sameDoubtCount: 1,
      sameDoubtVoterIds: body.authorLearnerId ? [body.authorLearnerId] : [],
      answers: [],
      status: "open",
      isSample: false,
      createdAt: new Date().toISOString(),
    };
    await store.upsertDoubt(doubt);
    return NextResponse.json({ doubt }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post doubt" },
      { status: 400 }
    );
  }
}
