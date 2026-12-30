import { GoogleGenAI } from "@google/genai";
import { normalizeForSpeech, type NarrationLang } from "@/lib/speech/normalize";
import {
  buildTtsCacheKey,
  DEFAULT_VOICE_ID,
  isVoiceValid,
  NARRATION_STYLE_PROMPT,
  TTS_CONTENT_VERSION,
  TTS_FALLBACK_MODEL,
  TTS_PRIMARY_MODEL,
  type NarrationMode,
} from "@/lib/speech/voices";

interface CachedClip {
  buffer: Buffer;
  mimeType: string;
  model: string;
  scriptUsed: string;
  createdAt: number;
}

const MAX_CACHE_ENTRIES = 32;
const MAX_CACHE_BYTES = 28 * 1024 * 1024;
const serverAudioCache = new Map<string, CachedClip>();
let serverCacheBytes = 0;

function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");
  return new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
}

function getFromCache(key: string): CachedClip | null {
  const hit = serverAudioCache.get(key);
  if (!hit) return null;
  // Refresh LRU order
  serverAudioCache.delete(key);
  serverAudioCache.set(key, hit);
  return hit;
}

function putInCache(key: string, clip: CachedClip): void {
  if (clip.buffer.byteLength > 8 * 1024 * 1024) return;
  while (
    (serverAudioCache.size >= MAX_CACHE_ENTRIES ||
      serverCacheBytes + clip.buffer.byteLength > MAX_CACHE_BYTES) &&
    serverAudioCache.size > 0
  ) {
    const oldestKey = serverAudioCache.keys().next().value;
    if (!oldestKey) break;
    const removed = serverAudioCache.get(oldestKey);
    if (removed) serverCacheBytes -= removed.buffer.byteLength;
    serverAudioCache.delete(oldestKey);
  }
  serverAudioCache.set(key, clip);
  serverCacheBytes += clip.buffer.byteLength;
}

function withTimeout<T>(promise: Promise<T>, ms = 25000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`TTS timeout after ${ms}ms`)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function pcmToWavBuffer(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function rewriteAsNaturalExplanation(params: {
  text: string;
  language: NarrationLang;
  allowHints: boolean;
}): Promise<string> {
  // Never rewrite diagnostic items with hints disabled unless strictly faithful
  if (!params.allowHints) return params.text;
  try {
    const ai = getTtsClient();
    const langGuide =
      params.language === "te-IN"
        ? "Convert into warm, natural contemporary spoken Telugu suitable for a first-year engineering student. Keep all numbers and units exact."
        : params.language === "te-en"
          ? "Convert into warm, natural spoken Telugu blended naturally with English physics technical terms (like force, friction, net force, acceleration, mass). Keep all numbers and units exact."
          : "Convert into warm, conversational Indian English as if a friendly young physics teacher is explaining beside the student. Use one short everyday analogy only if helpful.";

    const res = await withTimeout(
      ai.models.generateContent({
        model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
        contents: `${langGuide}
Rules:
- Keep it concise (2 to 4 short natural sentences).
- Preserve scientific accuracy and EVERY numerical value verbatim.
- Do NOT invent new facts.
- Do NOT reveal any quiz/assessment answer.
- Return ONLY the spoken narration script with no Markdown or bullet points.

Source text:
${params.text.slice(0, 900)}`,
        config: { temperature: 0.35 },
      }),
      10000
    );
    const rewritten = res.text?.trim();
    return rewritten && rewritten.length > 10 ? rewritten.slice(0, 1200) : params.text;
  } catch {
    return params.text;
  }
}

export async function synthesizeSpeech(params: {
  rawText: string;
  language: NarrationLang;
  voiceId?: string;
  mode: NarrationMode;
  allowHints?: boolean;
}): Promise<{
  buffer: Buffer;
  mimeType: string;
  cacheKey: string;
  cacheHit: boolean;
  model: string;
  voiceId: string;
  scriptUsed: string;
}> {
  const voiceId = params.voiceId && isVoiceValid(params.voiceId) ? params.voiceId : DEFAULT_VOICE_ID;
  const normalizedBase = normalizeForSpeech(params.rawText, params.language);
  const cacheKey = buildTtsCacheKey({
    text: normalizedBase,
    language: params.language,
    voiceId,
    mode: params.mode,
    model: TTS_PRIMARY_MODEL,
    version: TTS_CONTENT_VERSION,
  });

  const cached = getFromCache(cacheKey);
  if (cached) {
    return {
      buffer: cached.buffer,
      mimeType: cached.mimeType,
      cacheKey,
      cacheHit: true,
      model: cached.model,
      voiceId,
      scriptUsed: cached.scriptUsed,
    };
  }

  let scriptForTts = normalizedBase;
  if (params.mode === "explain_naturally" && params.allowHints !== false) {
    const natural = await rewriteAsNaturalExplanation({
      text: normalizedBase,
      language: params.language,
      allowHints: true,
    });
    scriptForTts = normalizeForSpeech(natural, params.language);
  }

  // Insert gentle natural pause markers between sentences (Gemini 3.8 TTS supports <short pause>)
  const taggedScript = scriptForTts.replace(/([.!?।])\s+/g, "$1 <short pause> ");

  const ai = getTtsClient();
  const modelsToTry = [TTS_PRIMARY_MODEL, TTS_FALLBACK_MODEL];
  let lastErr: unknown = null;

  for (const model of modelsToTry) {
    try {
      const res = await withTimeout(
        ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: taggedScript,
                  speechMetadata: { style: NARRATION_STYLE_PROMPT },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: voiceId },
              },
            },
          },
        } as Parameters<typeof ai.models.generateContent>[0]),
        28000
      );

      const part = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!part?.inlineData?.data) {
        throw new Error(`No audio data returned by ${model}`);
      }

      const rawBytes = Buffer.from(part.inlineData.data, "base64");
      const rawMime = part.inlineData.mimeType ?? "audio/wav";
      const isPcm = rawMime.toLowerCase().includes("l16") || rawMime.toLowerCase().includes("pcm");
      const buffer = isPcm ? pcmToWavBuffer(rawBytes) : rawBytes;
      const mimeType = isPcm ? "audio/wav" : rawMime;

      putInCache(cacheKey, {
        buffer,
        mimeType,
        model,
        scriptUsed: scriptForTts,
        createdAt: Date.now(),
      });

      return {
        buffer,
        mimeType,
        cacheKey,
        cacheHit: false,
        model,
        voiceId,
        scriptUsed: scriptForTts,
      };
    } catch (err) {
      lastErr = err;
      console.warn(`[VidyaBridge TTS] ${model} failed:`, err instanceof Error ? err.message : err);
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("Cloud narration is temporarily unavailable.");
}
