import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { extractText } from "unpdf";
import { getGeminiModelName, isGeminiConfigured } from "@/lib/ai/gemini";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";

export const maxDuration = 45;

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.pdfUpload);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const fd = await req.formData();
    const file = fd.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach an image (PNG/JPEG/WebP) or PDF file." }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "File exceeds 10 MB limit." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = /^image\/(png|jpeg|jpg|webp)$/i.test(file.type);

    if (!isPdf && !isImage) {
      return NextResponse.json({ error: "Unsupported file type. Upload PNG, JPEG, WebP, or PDF." }, { status: 400 });
    }

    if (isImage) {
      if (!isGeminiConfigured()) {
        return NextResponse.json(
          { error: "Image OCR requires Gemini live configuration. Please type or paste the question instead." },
          { status: 503 }
        );
      }
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
      const res = await ai.models.generateContent({
        model: getGeminiModelName(),
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType: file.type, data: Buffer.from(bytes).toString("base64") } },
              {
                text: "Extract the exact educational question text visible in this image (preserve Telugu script, English text, numbers, equations, and units accurately). Return ONLY the question text, no extra commentary.",
              },
            ],
          },
        ],
        config: { temperature: 0.0 },
      });
      const extracted = res.text?.trim() ?? "";
      return NextResponse.json({
        extractedText: extracted,
        method: "gemini_image_ocr",
        fileName: file.name,
      });
    }

    // PDF question extraction via unpdf (fast deterministic)
    const { text } = await extractText(bytes, { mergePages: true });
    const clean = (Array.isArray(text) ? text.join("\n") : String(text)).trim();
    return NextResponse.json({
      extractedText: clean.slice(0, 1800),
      method: "unpdf_text_extraction",
      fileName: file.name,
    });
  } catch (err) {
    console.warn("[VidyaBridge Question Extract]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not extract text from this file. Please try typing it directly." }, { status: 500 });
  }
}
