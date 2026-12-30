import { NextResponse } from "next/server";
import { z } from "zod";
import { listRevisionItems, upsertRevisionItems } from "@/lib/db/diagnose-store";
import { gradeNumericAnswer } from "@/lib/subjects/answer-grader";

const RetentionCheckSchema = z
  .object({
    learnerId: z.string().min(1),
    revisionId: z.string().min(1),
    studentAnswer: z.string().min(1).max(300),
  })
  .strict();

/**
 * Long-term Retention Check (strictly separated from immediate reassessment!).
 * Zero hints, zero translation reveal, server-side graded.
 */
export async function POST(req: Request) {
  try {
    const body = RetentionCheckSchema.parse(await req.json());
    const items = await listRevisionItems(body.learnerId);
    const target = items.find((i) => i.id === body.revisionId);
    if (!target) return NextResponse.json({ error: "Revision item not found." }, { status: 404 });

    const expNum = Number(target.expectedAnswer);
    const graded = gradeNumericAnswer(body.studentAnswer, {
      expectedAnswer: expNum,
      expectedUnit: target.expectedUnit || undefined,
    });

    target.status = graded.isCorrect ? "completed_retained" : "needs_review";
    target.lastSubmittedAnswer = body.studentAnswer.trim();
    target.completedAt = new Date().toISOString();
    await upsertRevisionItems([target]);

    return NextResponse.json({
      revisionId: target.id,
      stage: target.stage,
      retained: graded.isCorrect,
      gradeReason: graded.reason,
      status: target.status,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid check." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not grade retention check." }, { status: 500 });
  }
}
