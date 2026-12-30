import type { NarrationLang } from "@/lib/speech/normalize";

export type NarrationMode = "read_aloud" | "explain_naturally";

export interface VoiceOption {
  id: string;
  label: string;
  role: string;
  accent: string;
  recommendedFor: NarrationLang[];
  previewUrl: string;
}

export const TTS_CONTENT_VERSION = "v1";
export const TTS_PRIMARY_MODEL = "gemini-3.8-flash-tts";
export const TTS_FALLBACK_MODEL = "gemini-3.8-flash-lite-tts";

export const DEFAULT_VOICE_ID = "te-in-tutor-1";

export const NARRATOR_VOICES: VoiceOption[] = [
  {
    id: "te-in-tutor-1",
    label: "Ananya (Telugu & English)",
    role: "Warm professor, Andhra Pradesh · Female",
    accent: "Indian English & native Telugu",
    recommendedFor: ["te-IN", "te-en", "en-IN"],
    previewUrl: "/audio/samples/sample-3-te-en-mixed.wav",
  },
  {
    id: "te-in-training-1",
    label: "Kavya (Youthful Educator)",
    role: "Confident instructional host · Female",
    accent: "Native Telugu & mixed English",
    recommendedFor: ["te-IN", "te-en"],
    previewUrl: "/audio/samples/preview-te-training-1.wav",
  },
  {
    id: "en-in-tutor-7",
    label: "Divya (Indian English)",
    role: "Calm one-on-one teacher · Female",
    accent: "Natural Indian English",
    recommendedFor: ["en-IN"],
    previewUrl: "/audio/samples/preview-en-tutor-7.wav",
  },
  {
    id: "te-in-training-6",
    label: "Meera (Warm & Calm)",
    role: "Warm instructional host · Female",
    accent: "Telugu & English terms",
    recommendedFor: ["te-IN", "te-en", "en-IN"],
    previewUrl: "/audio/samples/sample-2-te-in.wav",
  },
  {
    id: "en-in-storyteller-5",
    label: "Riya (Clear & Friendly)",
    role: "Young adult narrator · Female",
    accent: "Natural Indian English",
    recommendedFor: ["en-IN"],
    previewUrl: "/audio/samples/sample-1-en-in.wav",
  },
];

export const ALLOWED_VOICE_IDS = new Set(NARRATOR_VOICES.map((v) => v.id));

export const NARRATION_STYLE_PROMPT =
  "You are a warm, approachable Indian physics educator helping a first-year engineering student understand a difficult concept. " +
  "Speak as if you are sitting beside the student and explaining the concept personally. " +
  "Use natural conversational rhythm, gentle emphasis, and meaningful pauses. " +
  "Sound genuinely interested in helping the learner. Speak with clarity and warmth. Maintain an authentic Indian accent without exaggeration. " +
  "When speaking Telugu, use natural contemporary spoken Telugu suitable for engineering students. " +
  "Pronounce English technical terms naturally within Telugu sentences without abruptly changing the voice, accent or speaking style. " +
  "Slow down slightly when introducing an unfamiliar term, equation or numerical relationship. " +
  "Maintain consistent voice identity throughout the lesson. " +
  "Read the supplied narration faithfully. Do not invent additional facts, alter numerical values or reveal assessment answers.";

export function isVoiceValid(id: string): boolean {
  return ALLOWED_VOICE_IDS.has(id);
}

/**
 * Deterministic lightweight FNV-1a 64-bit-ish cache key (browser & Node safe, zero Node crypto import).
 */
export function buildTtsCacheKey(params: {
  text: string;
  language: NarrationLang;
  voiceId: string;
  mode: NarrationMode;
  model?: string;
  version?: string;
}): string {
  const raw = [
    params.version ?? TTS_CONTENT_VERSION,
    params.model ?? TTS_PRIMARY_MODEL,
    params.language,
    params.voiceId,
    params.mode,
    params.text.trim(),
  ].join("|");
  let h1 = 0xdeadbeef ^ raw.length;
  let h2 = 0x41c6ce57 ^ raw.length;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `tts_${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0).toString(16).padStart(8, "0")}`;
}

export const PLAYBACK_SPEEDS = [0.75, 0.9, 1, 1.25, 1.5] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];
