import { NextResponse } from "next/server";
import { z } from "zod";
import { isGeminiConfigured } from "@/lib/ai/gemini";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import { synthesizeSpeech } from "@/lib/speech/server-tts";
import { ALLOWED_VOICE_IDS, DEFAULT_VOICE_ID } from "@/lib/speech/voices";

export const maxDuration = 60;

const TtsRequestSchema = z.object({
  text: z.string().min(1, "Text is required").max(1200, "Maximum 1,200 characters per narration clip"),
  language: z.enum(["en-IN", "te-IN", "te-en"]).default("te-en"),
  voiceId: z.string().optional(),
  mode: z.enum(["read_aloud", "explain_naturally"]).default("read_aloud"),
  allowHints: z.boolean().optional().default(true),
  isPrivateContent: z.boolean().optional().default(false),
  consentToProcess: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.tts);
  if (!rl.allowed) return rateLimitResponse(rl);

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      { error: "Cloud narration is not configured on this server.", fallback: "browser_or_captions" },
      { status: 503 }
    );
  }

  try {
    const parsed = TtsRequestSchema.parse(await req.json());

    if (parsed.isPrivateContent && !parsed.consentToProcess) {
      return NextResponse.json(
        { error: "Consent is required before sending private student content to cloud speech." },
        { status: 403 }
      );
    }

    const voiceId =
      parsed.voiceId && ALLOWED_VOICE_IDS.has(parsed.voiceId)
        ? parsed.voiceId
        : DEFAULT_VOICE_ID;

    const result = await synthesizeSpeech({
      rawText: parsed.text,
      language: parsed.language,
      voiceId,
      mode: parsed.mode,
      allowHints: parsed.allowHints,
    });

    const scriptHeader = encodeURIComponent(result.scriptUsed.slice(0, 600));
    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.mimeType,
        "Content-Length": String(result.buffer.byteLength),
        "Cache-Control": parsed.isPrivateContent
          ? "private, no-store"
          : "public, max-age=86400, stale-while-revalidate=604800",
        "X-TTS-Cache": result.cacheHit ? "HIT" : "MISS",
        "X-TTS-Cache-Key": result.cacheKey,
        "X-TTS-Model": result.model,
        "X-TTS-Voice": result.voiceId,
        "X-TTS-Script": scriptHeader,
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid request." }, { status: 400 });
    }
    const msg = err instanceof Error ? err.message : "TTS generation failed.";
    const status = /429|quota|rate/i.test(msg) ? 429 : 502;
    return NextResponse.json(
      { error: "Audio is temporarily unavailable. You can continue with captions or try again.", detail: status === 429 ? "rate_limit" : "upstream" },
      { status }
    );
  }
}
