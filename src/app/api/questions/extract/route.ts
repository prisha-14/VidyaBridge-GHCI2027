import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { extractText } from "unpdf";
import { getGeminiModelName, isGeminiConfigured } from "@/lib/ai/gemini";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";

export const maxDuration = 45;

const MultimodalExtractSchema = z.object({
  extractedText: z.string(),
  imageKind: z.enum([
    "circuit_diagram",
    "physics_diagram",
    "graph",
    "geometry_figure",
    "handwritten_solution",
    "text_question",
    "other",
  ]),
  accessibleDescription: z.string(),
  detectedValues: z.array(z.string()),
  ocrUncertaintyNote: z.string().optional(),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.pdfUpload);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const fd = await req.formData();
    const file = fd.get("file");
    const purpose = String(fd.get("purpose") ?? "question"); // "question" | "solution"
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach an image (PNG, JPEG, WebP) or PDF file." }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "That file is a bit too large (10 MB limit)." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = /^image\/(png|jpeg|jpg|webp)$/i.test(file.type);

    if (!isPdf && !isImage) {
      return NextResponse.json({ error: "Please choose a PNG, JPEG, WebP image or a PDF." }, { status: 400 });
    }

    if (isImage) {
      const mimeType = file.type === "image/jpg" ? "image/jpeg" : file.type;
      const base64 = Buffer.from(bytes).toString("base64");
      const previewDataUrl =
        file.size <= 2.5 * 1024 * 1024 ? `data:${mimeType};base64,${base64}` : null;

      if (!isGeminiConfigured()) {
        return NextResponse.json(
          {
            extractedText: "",
            imageKind: purpose === "solution" ? "handwritten_solution" : "other",
            accessibleDescription: `Uploaded image (${file.name}). Please type the question or steps shown in the picture so we can solve it together.`,
            detectedValues: [],
            ocrUncertaintyNote: "Automatic image reading is temporarily unavailable — please type what you see beside the picture.",
            previewDataUrl,
            method: "manual_with_preview",
            fileName: file.name,
          },
          { status: 200 }
        );
      }

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
      const res = await ai.models.generateContent({
        model: getGeminiModelName(),
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType, data: base64 } },
              {
                text:
                  purpose === "solution"
                    ? `Transcribe every handwritten step visible in this student solution image (preserve math symbols, units, Telugu and English accurately). Do NOT grade or solve it. Mention any unclear digits in ocrUncertaintyNote.`
                    : `Read this educational image carefully. Preserve Telugu script, English text, numbers, equations, circuit labels, graph axes/coordinates, and geometry angles/side lengths accurately.
Return:
- extractedText: exact solvable question text (including values read from the diagram if not written in text!)
- imageKind: circuit_diagram, physics_diagram, graph, geometry_figure, handwritten_solution, text_question, or other
- accessibleDescription: clear screen-reader description of the figure (all arrows, labels, axes, shapes, nodes, values)
- detectedValues: short list of labeled values seen (e.g. ["V = 12 V", "R = 4 Ω"])
- ocrUncertaintyNote: note any blurry/ambiguous symbols (empty if clear).`,
              },
            ],
          },
        ],
        config: {
          temperature: 0.0,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              extractedText: { type: Type.STRING },
              imageKind: {
                type: Type.STRING,
                enum: [
                  "circuit_diagram",
                  "physics_diagram",
                  "graph",
                  "geometry_figure",
                  "handwritten_solution",
                  "text_question",
                  "other",
                ],
              },
              accessibleDescription: { type: Type.STRING },
              detectedValues: { type: Type.ARRAY, items: { type: Type.STRING } },
              ocrUncertaintyNote: { type: Type.STRING },
            },
            required: ["extractedText", "imageKind", "accessibleDescription", "detectedValues"],
          },
        },
      });

      const parsed = MultimodalExtractSchema.parse(JSON.parse(res.text ?? "{}"));
      return NextResponse.json({
        ...parsed,
        previewDataUrl,
        method: "gemini_multimodal_vision",
        fileName: file.name,
      });
    }

    // PDF question extraction via unpdf (fast deterministic)
    const { text } = await extractText(bytes, { mergePages: true });
    const clean = (Array.isArray(text) ? text.join("\n") : String(text)).trim();
    return NextResponse.json({
      extractedText: clean.slice(0, 1800),
      imageKind: "text_question",
      accessibleDescription: `Text extracted from PDF file ${file.name}.`,
      detectedValues: [],
      method: "unpdf_text_extraction",
      fileName: file.name,
    });
  } catch (err) {
    console.warn("[VidyaBridge Question Extract]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "We couldn’t read that file clearly. You can still type the question directly!" },
      { status: 500 }
    );
  }
}