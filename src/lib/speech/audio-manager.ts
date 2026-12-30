"use client";

import type { NarrationLang } from "@/lib/speech/normalize";
import { DEFAULT_VOICE_ID, TTS_CONTENT_VERSION, type NarrationMode, type PlaybackSpeed } from "@/lib/speech/voices";

export interface NarrationPrefs {
  language: NarrationLang;
  voiceId: string;
  speed: PlaybackSpeed;
  mode: NarrationMode;
  captionsEnabled: boolean;
}

export interface CuratedManifestEntry {
  cacheKey: string;
  chunkId: string;
  language: NarrationLang;
  voiceId: string;
  model: string;
  version: string;
  url: string;
  bytes: number;
  durationSec: number;
}

const PREFS_STORAGE_KEY = "vidyabridge_narration_prefs_v1";

export const DEFAULT_NARRATION_PREFS: NarrationPrefs = {
  language: "te-en",
  voiceId: DEFAULT_VOICE_ID,
  speed: 1,
  mode: "read_aloud",
  captionsEnabled: true,
};

export function loadNarrationPrefs(): NarrationPrefs {
  if (typeof window === "undefined") return DEFAULT_NARRATION_PREFS;
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_NARRATION_PREFS;
    return { ...DEFAULT_NARRATION_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_NARRATION_PREFS;
  }
}

export function saveNarrationPrefs(prefs: NarrationPrefs): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

/**
 * Loads the versioned public curated audio manifest once per session (zero cost).
 * Never stores or serves private uploaded material.
 */
let manifestPromise: Promise<Record<string, CuratedManifestEntry>> | null = null;

export function getCuratedManifest(): Promise<Record<string, CuratedManifestEntry>> {
  if (typeof window === "undefined") return Promise.resolve({});
  if (!manifestPromise) {
    manifestPromise = fetch(`/audio/curated/${TTS_CONTENT_VERSION}/manifest.json`, {
      cache: "force-cache",
    })
      .then((r) => (r.ok ? r.json() : { entries: {} }))
      .then((d: { entries?: Record<string, CuratedManifestEntry> }) => d.entries ?? {})
      .catch(() => ({}));
  }
  return manifestPromise;
}

export async function lookupCuratedAudio(
  cacheKey: string,
  chunkId?: string,
  language?: NarrationLang
): Promise<CuratedManifestEntry | null> {
  const entries = await getCuratedManifest();
  if (entries[cacheKey]) return entries[cacheKey];
  if (chunkId && language) {
    const match = Object.values(entries).find(
      (e) => e.chunkId === chunkId && e.language === language
    );
    if (match) return match;
  }
  return null;
}

/**
 * Global in-flight fetch deduplication map:
 * Prevents duplicate /api/tts generation calls when multiple clicks or players ask for the same clip.
 */
const inFlightRequests = new Map<string, Promise<{ buf: ArrayBuffer; mimeType: string; scriptUsed?: string }>>();

export function fetchTtsDeduplicated(params: {
  dedupeKey: string;
  text: string;
  language: NarrationLang;
  voiceId: string;
  mode: NarrationMode;
  allowHints: boolean;
  isPrivateContent: boolean;
  consentToProcess: boolean;
  signal?: AbortSignal;
}): Promise<{ buf: ArrayBuffer; mimeType: string; scriptUsed?: string }> {
  // Never share in-flight cache entries for private uploaded material
  if (!params.isPrivateContent) {
    const existing = inFlightRequests.get(params.dedupeKey);
    if (existing) return existing;
  }

  const reqPromise = fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: params.signal,
    body: JSON.stringify({
      text: params.text,
      language: params.language,
      voiceId: params.voiceId,
      mode: params.mode,
      allowHints: params.allowHints,
      isPrivateContent: params.isPrivateContent,
      consentToProcess: params.consentToProcess,
    }),
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`tts_http_${res.status}`);
      const scriptHdr = res.headers.get("X-TTS-Script");
      let scriptUsed: string | undefined;
      if (scriptHdr) {
        try {
          scriptUsed = decodeURIComponent(scriptHdr);
        } catch {
          // ignore malformed header
        }
      }
      const mimeType = res.headers.get("content-type") ?? "audio/wav";
      const buf = await res.arrayBuffer();
      return { buf, mimeType, scriptUsed };
    })
    .finally(() => {
      if (!params.isPrivateContent) {
        inFlightRequests.delete(params.dedupeKey);
      }
    });

  if (!params.isPrivateContent) {
    inFlightRequests.set(params.dedupeKey, reqPromise);
  }
  return reqPromise;
}

/**
 * Global singleton coordinator guaranteeing ZERO overlapping audio across the whole app.
 */
type StopCallback = () => void;
let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeStopCb: StopCallback | null = null;
let activeOwnerId: string | null = null;
let activeAbortCtrl: AbortController | null = null;

export function createActiveAbortController(): AbortController {
  if (activeAbortCtrl) {
    try {
      activeAbortCtrl.abort();
    } catch {
      // ignore
    }
  }
  activeAbortCtrl = new AbortController();
  return activeAbortCtrl;
}

export function registerActivePlayer(ownerId: string, onStop: StopCallback): void {
  if (activeOwnerId && activeOwnerId !== ownerId) {
    stopAllNarration();
  }
  activeOwnerId = ownerId;
  activeStopCb = onStop;
}

export function setActiveAudioElement(el: HTMLAudioElement | null, objectUrl?: string | null): void {
  if (activeAudioEl && activeAudioEl !== el) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (activeObjectUrl && activeObjectUrl !== objectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore
    }
  }
  activeAudioEl = el;
  activeObjectUrl = objectUrl ?? null;
}

export function stopAllNarration(): void {
  if (activeAbortCtrl) {
    try {
      activeAbortCtrl.abort();
    } catch {
      // ignore
    }
    activeAbortCtrl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore
    }
    activeObjectUrl = null;
  }
  const cb = activeStopCb;
  activeStopCb = null;
  activeOwnerId = null;
  cb?.();
}

export function clearIfOwner(ownerId: string): void {
  if (activeOwnerId === ownerId) {
    activeOwnerId = null;
    activeStopCb = null;
  }
}
