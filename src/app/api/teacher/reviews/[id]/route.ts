import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { CURATED_INTERVENTIONS } from "@/lib/data/interventions";
import { requireTeacherForRealData } from "@/lib/security/teacher-auth";
import { safeId } from "@/lib/utils";

const ResolveReviewSchema = z.object({
  overrideBarrier: z.enum(["VOCAB", "LANG", "CONCEPT", "MATH", "Q_COMP", "VISUAL"]),
  teacherNote: z.string().min(3).max(500),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const reviews = await store.listReviews();
  const target = reviews.find((r) => r.id === id);
  if (!target) return NextResponse.json({ error: "Review item not found" }, { status: 404 });

  const sess = target.sessionId ? await store.getSession(target.sessionId) : null;
  const authErr = requireTeacherForRealData(req, sess?.dataOrigin ?? target.dataOrigin);
  if (authErr) return authErr;

  try {
    const body = ResolveReviewSchema.parse(await req.json());
    const now = new Date().toISOString();
    const updatedReview = {
      ...target,
      status: "resolved" as const,
      overrideBarrier: body.overrideBarrier,
      teacherNote: body.teacherNote.trim(),
      reviewedAt: now,
    };
    await store.upsertReview(updatedReview);

    if (target.sessionId) {
      const session = await store.getSession(target.sessionId);
      if (session) {
        const updatedSession = {
          ...session,
          primaryBarrier: body.overrideBarrier,
          diagnosisStatus: "probable" as const,
          interventionType: body.overrideBarrier,
          status: session.reassessmentCorrect ? ("completed" as const) : ("intervention" as const),
          evidenceSummary: [
            ...session.evidenceSummary,
            {
              id: safeId("ev"),
              source: "probe" as const,
              summaryEn: `Teacher override applied → ${body.overrideBarrier}.`,
              quote: body.teacherNote.trim(),
              effect: "Human educator judgment superseded automated diagnosis.",
            },
          ],
        };
        await store.upsertSession(updatedSession);
        await store.upsertIntervention({
          id: safeId("int"),
          sessionId: session.id,
          barrierType: body.overrideBarrier,
          content: CURATED_INTERVENTIONS[body.overrideBarrier],
          citedChunkIds: [],
          generationOrigin: "curated",
        });
      }
    }

    return NextResponse.json({ review: updatedReview });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid override payload" },
      { status: 400 }
    );
  }
}
