import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { retrieveRelevantChunks } from "@/lib/rag/retriever";
import { answerTutorQuestionWithAI } from "@/lib/ai/gemini";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";

const AskSchema = z.object({
  question: z.string().min(2).max(500),
  language: z.enum(["en", "te", "bilingual"]).default("bilingual"),
});

/**
 * Source-grounded Q&A endpoint scoped strictly to a specific course material (including newly uploaded PDFs!).
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(req, RATE_LIMITS.ragAsk);
  if (!rl.allowed) return rateLimitResponse(rl);

  const { id } = await context.params;
  try {
    const body = AskSchema.parse(await req.json());
    const [materials, allChunks, glossary] = await Promise.all([
      store.listMaterials(),
      store.listChunks(id),
      store.listGlossary(),
    ]);

    const material = materials.find((m) => m.id === id);
    if (!material) {
      return NextResponse.json({ error: "Course material not found." }, { status: 404 });
    }

    const retrieved = await retrieveRelevantChunks({
      query: body.question,
      allChunks,
      materialId: id,
      limit: 3,
    });

    const reply = await answerTutorQuestionWithAI({
      question: body.question.trim(),
      language: body.language,
      barrier: null,
      chunks: retrieved,
      glossary,
    });

    return NextResponse.json({
      materialTitle: material.title,
      answer: reply.content,
      citationLabels: reply.citationLabels,
      generationOrigin: reply.generationOrigin,
      retrievedChunks: retrieved,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to query material." },
      { status: 400 }
    );
  }
}
