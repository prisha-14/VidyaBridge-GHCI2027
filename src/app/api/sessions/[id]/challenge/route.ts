import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { safeId } from "@/lib/utils";
import type { TeacherReview } from "@/types/domain";

const ChallengeSchema = z.object({
  studentNote: z.string().min(4).max(500),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await store.getSession(id);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  try {
    const body = ChallengeSchema.parse(await req.json());
    const review: TeacherReview = {
      id: safeId("rev"),
      sessionId: session.id,
      questionId: session.baseQuestionId,
      triggerReason: "student_challenge",
      studentNote: body.studentNote.trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    await store.upsertReview(review);
    await store.upsertSession({
      ...session,
      status: "needs_teacher_review",
    });
    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid challenge note" },
      { status: 400 }
    );
  }
}
