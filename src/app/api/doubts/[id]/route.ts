import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { answerTutorQuestionWithAI } from "@/lib/ai/gemini";
import { retrieveRelevantChunks } from "@/lib/rag/retriever";
import { requireTeacherForRealData } from "@/lib/security/teacher-auth";
import { safeId } from "@/lib/utils";

const PatchDoubtSchema = z.object({
  action: z.enum(["upvote", "answer", "ai_draft", "verify", "merge", "hide", "restore"]),
  voterId: z.string().optional(),
  content: z.string().max(1000).optional(),
  language: z.enum(["en", "te", "bilingual"]).optional(),
  role: z.enum(["student", "teacher"]).optional(),
  authorLabel: z.string().max(80).optional(),
  answerId: z.string().optional(),
  mergedIntoId: z.string().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = PatchDoubtSchema.parse(await req.json());
    if (
      body.action === "verify" ||
      body.action === "merge" ||
      body.action === "hide" ||
      body.action === "restore" ||
      (body.action === "answer" && body.role === "teacher")
    ) {
      const authErr = requireTeacherForRealData(req, "real_learner");
      if (authErr) return authErr;
    }
    const all = await store.listDoubts();
    const doubt = all.find((d) => d.id === id);
    if (!doubt) return NextResponse.json({ error: "Doubt not found" }, { status: 404 });

    const updated = { ...doubt };
    const now = new Date().toISOString();

    if (body.action === "upvote") {
      const voter = body.voterId || "anon_voter";
      if (!updated.sameDoubtVoterIds.includes(voter)) {
        updated.sameDoubtVoterIds = [...updated.sameDoubtVoterIds, voter];
        updated.sameDoubtCount = updated.sameDoubtCount + 1;
      }
    } else if (body.action === "answer" && body.content?.trim()) {
      const role = body.role ?? "student";
      updated.answers = [
        ...updated.answers,
        {
          id: safeId("ans"),
          authorLabel: body.authorLabel?.trim() || (role === "teacher" ? "Instructor" : "Classmate"),
          role,
          labelKind: role === "teacher" ? "teacher_verified" : "community_answer",
          content: body.content.trim(),
          language: body.language ?? doubt.language,
          verifiedBy: role === "teacher" ? body.authorLabel?.trim() || "Instructor" : undefined,
          createdAt: now,
        },
      ];
      if (role === "teacher") updated.status = "verified";
    } else if (body.action === "ai_draft") {
      const [allChunks, glossary] = await Promise.all([store.listChunks(), store.listGlossary()]);
      const chunks = await retrieveRelevantChunks({ query: doubt.questionText, allChunks, limit: 3 });
      const reply = await answerTutorQuestionWithAI({
        question: doubt.questionText,
        language: body.language ?? doubt.language,
        barrier: null,
        chunks,
        glossary,
      });
      updated.answers = [
        ...updated.answers,
        {
          id: safeId("ans_ai"),
          authorLabel:
            reply.generationOrigin === "gemini_live"
              ? "VidyaBridge AI (Gemini Live · Source-grounded)"
              : "VidyaBridge Curated Excerpt",
          role: "ai",
          labelKind: "ai_generated",
          content: reply.content,
          language: body.language ?? doubt.language,
          createdAt: now,
        },
      ];
    } else if (body.action === "verify") {
      updated.status = "verified";
      updated.answers = updated.answers.map((a) =>
        !body.answerId || a.id === body.answerId
          ? { ...a, labelKind: "teacher_verified", verifiedBy: body.authorLabel?.trim() || "Instructor" }
          : a
      );
    } else if (body.action === "merge" && body.mergedIntoId) {
      updated.status = "merged";
      updated.mergedIntoId = body.mergedIntoId;
    } else if (body.action === "hide") {
      updated.status = "hidden";
    } else if (body.action === "restore") {
      updated.status = "open";
    }

    await store.upsertDoubt(updated);
    return NextResponse.json({ doubt: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update doubt" },
      { status: 400 }
    );
  }
}
