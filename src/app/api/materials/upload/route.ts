import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { store } from "@/lib/db/store";
import { embedTextWithGemini, extractPdfWithGemini, isGeminiConfigured } from "@/lib/ai/gemini";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import { safeId } from "@/lib/utils";
import type { CourseMaterial, DocumentChunk, GlossaryTerm } from "@/types/domain";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.pdfUpload);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const form = await req.formData();
    const file = form.get("file");
    const learnerId = typeof form.get("learnerId") === "string" ? String(form.get("learnerId")) : undefined;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a PDF file." }, { status: 400 });
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json({ error: "Only PDF course materials are supported." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "PDF must be 10 MB or smaller for prototype ingestion." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const materialId = safeId("mat_pdf");
    const now = new Date().toISOString();

    let title = file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
    let pageCount = 1;
    let chunks: DocumentChunk[] = [];
    let suggestedGlossary: GlossaryTerm[] = [];
    let extractorUsed: "gemini_multimodal" | "unpdf_deterministic" = "unpdf_deterministic";

    // Attempt Gemini multimodal PDF ingestion first when configured
    if (isGeminiConfigured()) {
      const extracted = await extractPdfWithGemini(bytes, file.name);
      if (extracted && extracted.chunks.length > 0) {
        extractorUsed = "gemini_multimodal";
        title = extracted.title || title;
        pageCount = extracted.chunks.length;
        chunks = extracted.chunks.map((c, idx) => ({
          id: safeId(`chk_${idx + 1}`),
          materialId,
          chapter: c.chapter || "Uploaded",
          section: c.section || `§${idx + 1}`,
          pageLabel: c.pageLabel || `p. ${idx + 1}`,
          heading: c.heading || `Section ${idx + 1}`,
          contentEn: c.contentEn,
          contentLocalized: c.contentTe ? { te: c.contentTe } : ({} as Record<string, string>),
          conceptTags: c.conceptTags ?? [],
          tokenCount: Math.round(c.contentEn.split(/\s+/).length * 1.3),
        }));
        suggestedGlossary = extracted.suggestedGlossary.map((g) => ({
          id: safeId("glo_pdf"),
          subjectSlug: "physics",
          termEn: g.termEn,
          termTe: g.termTe,
          definitionEn: g.definitionEn,
          definitionTe: g.definitionTe,
          exampleEn: `Extracted from ${title}.`,
          exampleTe: `${title} నుండి వెలికితీయబడింది.`,
          sourceChunkId: chunks[0]?.id,
          reviewStatus: "ai_draft",
        }));
      }
    }

    // Deterministic fallback using unpdf (works offline / without GEMINI_API_KEY)
    if (chunks.length === 0) {
      const pdf = await getDocumentProxy(bytes);
      pageCount = Math.min(20, pdf.numPages);
      const { text } = await extractText(pdf, { mergePages: false });
      const pages = Array.isArray(text) ? text.slice(0, 20) : [String(text)];

      chunks = pages
        .map((pageText, idx) => ({ pageText: pageText.trim(), pageNo: idx + 1 }))
        .filter((p) => p.pageText.length > 40)
        .slice(0, 8)
        .map((p, idx) => ({
          id: safeId(`chk_${idx + 1}`),
          materialId,
          chapter: "Uploaded PDF",
          section: `Page ${p.pageNo}`,
          pageLabel: `p. ${p.pageNo}`,
          heading: `${title} — Page ${p.pageNo}`,
          contentEn: p.pageText.slice(0, 1400),
          contentLocalized: {},
          conceptTags: inferTags(p.pageText),
          tokenCount: Math.round(Math.min(1400, p.pageText.length) / 4),
        }));
    }

    if (chunks.length === 0) {
      return NextResponse.json(
        {
          error:
            "Could not extract readable text from this PDF. If it is a scanned image PDF, configure GEMINI_API_KEY for multimodal extraction.",
        },
        { status: 422 }
      );
    }

    const material: CourseMaterial = {
      id: materialId,
      subjectSlug: "physics",
      title,
      authorAttribution: "User Uploaded Course Material",
      license: "Private / User Provided",
      sourceType: "uploaded_pdf",
      fileName: file.name,
      pageCount,
      ingestionStatus: "ready",
      uploadedByLearnerId: learnerId,
      createdAt: now,
    };

    const embeddings: Array<number[] | null> = [];
    if (isGeminiConfigured()) {
      for (const c of chunks) {
        embeddings.push(await embedTextWithGemini(`${c.heading}\n${c.contentEn}`));
      }
    }

    await store.insertMaterial(material);
    await store.insertChunks(chunks, embeddings.length ? embeddings : undefined);
    for (const g of suggestedGlossary) {
      await store.upsertGlossaryTerm(g);
    }

    return NextResponse.json(
      {
        material,
        chunks,
        suggestedGlossaryCount: suggestedGlossary.length,
        extractorUsed,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process PDF" },
      { status: 500 }
    );
  }
}

function inferTags(text: string): string[] {
  const hay = text.toLowerCase();
  const candidates = [
    "force", "friction", "acceleration", "mass", "inertia", "velocity", "newton", "vector", "momentum", "energy", "gravity", "equilibrium",
  ];
  return candidates.filter((k) => hay.includes(k)).slice(0, 5);
}
