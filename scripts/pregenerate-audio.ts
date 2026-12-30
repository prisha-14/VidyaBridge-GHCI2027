import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { SEED_CHUNKS } from "../src/lib/data/seed";
import { normalizeForSpeech, type NarrationLang } from "../src/lib/speech/normalize";
import {
  buildTtsCacheKey,
  DEFAULT_VOICE_ID,
  NARRATION_STYLE_PROMPT,
  TTS_CONTENT_VERSION,
  TTS_FALLBACK_MODEL,
  TTS_PRIMARY_MODEL,
} from "../src/lib/speech/voices";

const require = createRequire(import.meta.url);
const { GoogleGenAI } = require("@google/genai");

function loadApiKey(): string {
  if (process.env.GEMINI_API_KEY?.trim()) return process.env.GEMINI_API_KEY.trim();
  const env = fs.readFileSync(path.join(process.cwd(), ".env.local"), "utf8");
  const m = env.match(/^GEMINI_API_KEY=(.+)$/m);
  if (!m) throw new Error("GEMINI_API_KEY missing in .env.local");
  return m[1].trim();
}

function wavDurationSec(buf: Buffer): number {
  if (buf.length < 44) return 0;
  const byteRate = buf.readUInt32LE(28);
  const dataSize = buf.readUInt32LE(40);
  return byteRate > 0 ? Number((dataSize / byteRate).toFixed(2)) : 0;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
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

function makeMixedText(en: string, te?: string): string {
  // Keep mixed narration natural and concise while preserving exact physics values.
  return te ? `${te} ${en}`.trim().slice(0, 900) : en;
}

interface ManifestEntry {
  cacheKey: string;
  chunkId: string;
  language: NarrationLang;
  voiceId: string;
  model: string;
  version: string;
  url: string;
  bytes: number;
  durationSec: number;
  generatedAt: string;
}

async function main() {
  const ai = new GoogleGenAI({ apiKey: loadApiKey(), httpOptions: { apiVersion: "v1beta" } });
  const outDir = path.join(process.cwd(), "public", "audio", "curated", TTS_CONTENT_VERSION);
  fs.mkdirSync(outDir, { recursive: true });

  const manifestPath = path.join(outDir, "manifest.json");
  let existing: Record<string, ManifestEntry> = {};
  if (fs.existsSync(manifestPath)) {
    try {
      existing = JSON.parse(fs.readFileSync(manifestPath, "utf8")).entries ?? {};
    } catch {
      existing = {};
    }
  }

  const nextEntries: Record<string, ManifestEntry> = {};
  const langs: NarrationLang[] = ["en-IN", "te-IN", "te-en"];
  let generated = 0;
  let reused = 0;

  for (const chunk of SEED_CHUNKS) {
    for (const lang of langs) {
      const raw =
        lang === "en-IN"
          ? chunk.contentEn
          : lang === "te-IN"
            ? chunk.contentLocalized.te ?? chunk.contentEn
            : makeMixedText(chunk.contentEn, chunk.contentLocalized.te);

      const normalized = normalizeForSpeech(raw, lang);
      const cacheKey = buildTtsCacheKey({
        text: normalized,
        language: lang,
        voiceId: DEFAULT_VOICE_ID,
        mode: "read_aloud",
        model: TTS_PRIMARY_MODEL,
        version: TTS_CONTENT_VERSION,
      });

      const fileName = `${chunk.id}-${lang}.wav`;
      const absPath = path.join(outDir, fileName);
      const url = `/audio/curated/${TTS_CONTENT_VERSION}/${fileName}`;

      // Skip regeneration when identical content hash + version already exists on disk
      if (existing[cacheKey] && fs.existsSync(absPath)) {
        nextEntries[cacheKey] = existing[cacheKey];
        reused++;
        console.log(`[SKIP] ${fileName} (unchanged hash ${cacheKey})`);
        continue;
      }

      const tagged = normalized.replace(/([.!?।])\s+/g, "$1 <short pause> ");
      let buf: Buffer | null = null;
      let usedModel = TTS_PRIMARY_MODEL;

      for (const model of [TTS_PRIMARY_MODEL, TTS_FALLBACK_MODEL]) {
        try {
          const res = await ai.models.generateContent({
            model,
            contents: [
              {
                role: "user",
                parts: [{ text: tagged, speechMetadata: { style: NARRATION_STYLE_PROMPT } }],
              },
            ],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: DEFAULT_VOICE_ID } },
              },
            },
          });
          const part = res.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { data?: string; mimeType?: string } }) => p.inlineData?.data);
          if (!part?.inlineData?.data) throw new Error("Empty audio");
          const rawBuf = Buffer.from(part.inlineData.data, "base64");
          const mime = part.inlineData.mimeType ?? "audio/wav";
          buf = /pcm|l16/i.test(mime) ? pcmToWavBuffer(rawBuf) : rawBuf;
          usedModel = model;
          break;
        } catch (err) {
          console.warn(`[WARN] ${fileName} with ${model}:`, err instanceof Error ? err.message.slice(0, 120) : err);
          await sleep(1500);
        }
      }

      if (!buf) {
        console.error(`[FAIL] ${fileName}`);
        continue;
      }

      fs.writeFileSync(absPath, buf);
      nextEntries[cacheKey] = {
        cacheKey,
        chunkId: chunk.id,
        language: lang,
        voiceId: DEFAULT_VOICE_ID,
        model: usedModel,
        version: TTS_CONTENT_VERSION,
        url,
        bytes: buf.byteLength,
        durationSec: wavDurationSec(buf),
        generatedAt: new Date().toISOString(),
      };
      generated++;
      console.log(`[GEN] ${fileName} (${buf.byteLength} B, ${wavDurationSec(buf)}s, ${usedModel})`);
      // Free-tier RPM pacing
      await sleep(12000);
    }
  }

  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ version: TTS_CONTENT_VERSION, voiceId: DEFAULT_VOICE_ID, entries: nextEntries }, null, 2)
  );
  console.log(`\nDone! generated=${generated}, reused=${reused}, total=${Object.keys(nextEntries).length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
