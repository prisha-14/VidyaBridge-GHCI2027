import type { DocumentChunk } from "@/types/domain";
import { embedTextWithGemini } from "@/lib/ai/gemini";
import { isSupabaseConfigured, supabaseVectorMatch } from "@/lib/db/supabase-store";

/**
 * Hybrid Source-Grounded RAG Retriever.
 * 1) When Supabase + Gemini embeddings are configured, uses pgvector cosine RPC.
 * 2) Otherwise runs deterministic weighted lexical + concept-tag retrieval so
 *    citations remain accurate locally and offline.
 */
export async function retrieveRelevantChunks(params: {
  query: string;
  allChunks: DocumentChunk[];
  materialId?: string;
  limit?: number;
}): Promise<DocumentChunk[]> {
  const limit = params.limit ?? 3;

  if (isSupabaseConfigured()) {
    const embedding = await embedTextWithGemini(params.query);
    if (embedding) {
      const vecMatches = await supabaseVectorMatch(
        embedding,
        limit,
        params.materialId
      );
      if (vecMatches && vecMatches.length > 0) {
        return vecMatches;
      }
    }
  }

  // Deterministic lexical + concept-tag scoring (works offline & without API key)
  const pool = params.materialId
    ? params.allChunks.filter((c) => c.materialId === params.materialId)
    : params.allChunks;

  const qTokens = tokenize(params.query);
  if (qTokens.length === 0) return pool.slice(0, limit);

  const scored = pool.map((chunk) => {
    const hay = `${chunk.heading} ${chunk.contentEn} ${chunk.contentLocalized.te ?? ""} ${chunk.conceptTags.join(" ")}`.toLowerCase();
    const hayTokens = new Set(tokenize(hay));
    let score = 0;

    for (const t of qTokens) {
      if (chunk.conceptTags.some((tag) => tag.replace(/_/g, " ").includes(t))) {
        score += 3.0;
      }
      if (chunk.heading.toLowerCase().includes(t)) {
        score += 2.2;
      }
      if (hayTokens.has(t)) {
        score += 1.0;
      } else if (t.length >= 4 && hay.includes(t)) {
        score += 0.6;
      }
    }
    return { chunk: { ...chunk, similarity: Math.min(0.99, score / Math.max(1, qTokens.length * 3)) }, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.chunk);
}

function tokenize(input: string): string[] {
  const stop = new Set([
    "the", "and", "for", "with", "what", "how", "why", "that", "this", "from", "are", "was", "were", "does", "can", "you", "about", "into",
  ]);
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w));
}
