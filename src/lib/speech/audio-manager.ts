"use client";

import type { NarrationLang } from "@/lib/speech/normalize";
import { DEFAULT_VOICE_ID, type NarrationMode, type PlaybackSpeed } from "@/lib/speech/voices";

export interface NarrationPrefs {
  language: NarrationLang;
  voiceId: string;
  speed: PlaybackSpeed;
  mode: NarrationMode;
  captionsEnabled: boolean;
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
 * Global singleton coordinator guaranteeing ZERO overlapping audio across the whole app.
 */
type StopCallback = () => void;
let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeStopCb: StopCallback | null = null;
let activeOwnerId: string | null = null;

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
