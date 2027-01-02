import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { requireTeacherForRealData } from "@/lib/security/teacher-auth";

const ReviewGlossarySchema = z.object({
  reviewStatus: z.enum(["ai_draft", "native_reviewed", "teacher_verified"]),
  reviewedBy: z.string().min(1).max(60),
  termTe: z.string().min(1).max(120).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authErr = requireTeacherForRealData(req, "real_learner");
  if (authErr) return authErr;
  const { id } = await context.params;
  const terms = await store.listGlossary();
  const target = terms.find((t) => t.id === id);
  if (!target) return NextResponse.json({ error: "Glossary term not found" }, { status: 404 });
  try {
    const body = ReviewGlossarySchema.parse(await req.json());
    const updated = {
      ...target,
      reviewStatus: body.reviewStatus,
      reviewedBy: body.reviewedBy.trim(),
      reviewedAt: new Date().toISOString(),
      termTe: body.termTe?.trim() || target.termTe,
    };
    await store.upsertGlossaryTerm(updated);
    return NextResponse.json({ term: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid review payload" },
      { status: 400 }
    );
  }
}
