import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { retrieveRelevantChunks } from "@/lib/rag/retriever";
import { answerTutorQuestionWithAI } from "@/lib/ai/gemini";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import { safeId } from "@/lib/utils";
import type { TutorMessage } from "@/types/domain";

const TutorSchema = z.object({
  sessionId: z.string().min(1),
  question: z.string().min(2).max(500),
  language: z.enum(["en", "te", "bilingual"]).default("bilingual"),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.tutor);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = TutorSchema.parse(await req.json());
    const session = await store.getSession(body.sessionId);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    const [lesson, allChunks, glossary] = await Promise.all([
      store.getLesson(session.lessonId),
      store.listChunks(),
      store.listGlossary(),
    ]);

    const retrieved = await retrieveRelevantChunks({
      query: body.question,
      allChunks,
      materialId: lesson?.materialId,
      limit: 3,
    });

    const userMsg: TutorMessage = {
      id: safeId("tmsg"),
      sessionId: session.id,
      role: "user",
      content: body.question.trim(),
      language: body.language,
      citedChunkIds: [],
      generationOrigin: "curated",
      createdAt: new Date().toISOString(),
    };
    await store.insertTutorMessage(userMsg);

    const reply = await answerTutorQuestionWithAI({
      question: body.question.trim(),
      language: body.language,
      barrier: session.primaryBarrier,
      chunks: retrieved,
      glossary,
    });

    const assistantMsg: TutorMessage = {
      id: safeId("tmsg"),
      sessionId: session.id,
      role: "assistant",
      content: reply.content,
      language: body.language,
      citedChunkIds: reply.citedChunkIds,
      citationLabels: reply.citationLabels,
      generationOrigin: reply.generationOrigin,
      createdAt: new Date().toISOString(),
    };
    await store.insertTutorMessage(assistantMsg);

    return NextResponse.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      retrievedChunks: retrieved,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Tutor request failed" },
      { status: 400 }
    );
  }
}
