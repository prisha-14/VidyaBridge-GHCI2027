"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { getCachedAudio, saveCachedAudio } from "@/lib/offline/db";
import { normalizeForSpeech, type NarrationLang } from "@/lib/speech/normalize";
import {
  clearIfOwner,
  loadNarrationPrefs,
  registerActivePlayer,
  setActiveAudioElement,
  stopAllNarration,
} from "@/lib/speech/audio-manager";
import { buildTtsCacheKey, DEFAULT_VOICE_ID, TTS_CONTENT_VERSION, TTS_PRIMARY_MODEL } from "@/lib/speech/voices";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export type AudioSourceUsed = "cache" | "cloud_neural" | "browser_native" | "captions_only";

function findMatchingBrowserVoice(
  voices: SpeechSynthesisVoice[],
  lang: NarrationLang
): SpeechSynthesisVoice | null {
  const prefix = lang === "en-IN" ? "en-in" : "te";
  const exact = voices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(prefix));
  if (exact) return exact;
  if (lang === "en-IN") {
    return voices.find((v) => v.lang.toLowerCase().startsWith("en")) ?? null;
  }
  // Strict Telugu guard: NEVER return an English-only voice for Telugu or Telugu-mixed text!
  return voices.find((v) => v.lang.toLowerCase().startsWith("te")) ?? null;
}

export function useSpeech(rate = 0.95) {
  const [mounted, setMounted] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [listening, setListening] = useState(false);
  const [captionText, setCaptionText] = useState<string>("");
  const [lastSource, setLastSource] = useState<AudioSourceUsed | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const ownerId = useId();
  const ownerIdRef = useRef(ownerId);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return () => cancelAnimationFrame(id);
    }
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
    loadVoices();
    // Retry async voice discovery once for browsers that populate getVoices lazily
    const retry = setTimeout(loadVoices, 450);
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(retry);
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  const hasTts = true; // Cloud neural TTS + offline cache always supported
  const hasTeluguVoice = mounted && voices.some((v) => v.lang.toLowerCase().startsWith("te"));
  const hasEnglishVoice = mounted && voices.some((v) => v.lang.toLowerCase().startsWith("en"));

  const hasStt =
    mounted &&
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const stop = useCallback(() => {
    stopAllNarration();
    setSpeaking(false);
    setLoadingAudio(false);
  }, []);

  const playBlob = useCallback(
    (buf: ArrayBuffer, mimeType: string, source: AudioSourceUsed, playbackRate: number) => {
      const ownerId = ownerIdRef.current;
      const blob = new Blob([buf], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.playbackRate = playbackRate;
      registerActivePlayer(ownerId, () => {
        setSpeaking(false);
        setLoadingAudio(false);
      });
      setActiveAudioElement(audio, url);
      setLastSource(source);
      setLoadingAudio(false);
      audio.onplay = () => setSpeaking(true);
      audio.onended = () => {
        setSpeaking(false);
        clearIfOwner(ownerId);
      };
      audio.onerror = () => {
        setSpeaking(false);
        clearIfOwner(ownerId);
      };
      void audio.play().catch(() => {
        setSpeaking(false);
      });
    },
    []
  );

  /**
   * Upgraded speak():
   * Priority 1: IndexedDB cached neural audio
   * Priority 2: Gemini 3.8 Flash TTS (POST /api/tts) — zero OS Telugu voice needed!
   * Priority 3: Compatible browser-native voice (NEVER reads Telugu with an English-only voice)
   * Priority 4: Accessible captions
   */
  const speak = useCallback(
    (
      text: string,
      lang: NarrationLang = "en-IN",
      options?: { voiceId?: string; mode?: "read_aloud" | "explain_naturally"; staticUrl?: string }
    ): { played: boolean; note?: string } => {
      const prefs = loadNarrationPrefs();
      const voiceId = options?.voiceId ?? prefs.voiceId ?? DEFAULT_VOICE_ID;
      const mode = options?.mode ?? "read_aloud";
      const speed = prefs.speed || rate || 1;
      const spokenText = normalizeForSpeech(text, lang);
      setCaptionText(text);

      stopAllNarration();
      setLoadingAudio(true);

      void (async () => {
        // Priority 1a: optional static pre-generated clip
        if (options?.staticUrl) {
          try {
            const sRes = await fetch(options.staticUrl);
            if (sRes.ok) {
              const arr = await sRes.arrayBuffer();
              playBlob(arr, sRes.headers.get("content-type") ?? "audio/wav", "cache", speed);
              return;
            }
          } catch {
            // continue to cache/cloud
          }
        }

        // Priority 1b: IndexedDB neural audio cache
        const cacheKey = buildTtsCacheKey({
          text: spokenText,
          language: lang,
          voiceId,
          mode,
          model: TTS_PRIMARY_MODEL,
          version: TTS_CONTENT_VERSION,
        });
        const cached = await getCachedAudio(cacheKey);
        if (cached) {
          playBlob(cached.audioData, cached.mimeType, "cache", speed);
          return;
        }

        // Priority 2: Cloud neural TTS (works even with ZERO OS Telugu voices!)
        if (typeof navigator === "undefined" || navigator.onLine) {
          try {
            const res = await fetch("/api/tts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                text,
                language: lang,
                voiceId,
                mode,
              }),
            });
            if (res.ok) {
              const arr = await res.arrayBuffer();
              const mimeType = res.headers.get("content-type") ?? "audio/wav";
              await saveCachedAudio({
                cacheKey,
                mimeType,
                audioData: arr,
                bytes: arr.byteLength,
                language: lang,
                voiceId,
                mode,
                text,
                createdAt: new Date().toISOString(),
              }).catch(() => {});
              playBlob(arr, mimeType, "cloud_neural", speed);
              return;
            }
          } catch {
            // fall through to browser-native fallback
          }
        }

        // Priority 3: Compatible browser-native voice (strictly matching language)
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          const freshVoices = window.speechSynthesis.getVoices();
          const match = findMatchingBrowserVoice(freshVoices.length ? freshVoices : voices, lang);
          if (match) {
            const utter = new SpeechSynthesisUtterance(spokenText);
            utter.lang = lang === "te-en" ? "te-IN" : lang;
            utter.voice = match;
            utter.rate = speed;
            registerActivePlayer(ownerIdRef.current, () => setSpeaking(false));
            setLastSource("browser_native");
            setLoadingAudio(false);
            utter.onstart = () => setSpeaking(true);
            utter.onend = () => {
              setSpeaking(false);
              clearIfOwner(ownerIdRef.current);
            };
            utter.onerror = () => {
              setSpeaking(false);
              clearIfOwner(ownerIdRef.current);
            };
            window.speechSynthesis.speak(utter);
            return;
          }
        }

        // Priority 4: Accessible captions only (calm, non-alarming copy)
        setLoadingAudio(false);
        setSpeaking(false);
        setLastSource("captions_only");
      })();

      return { played: true };
    },
    [playBlob, rate, voices]
  );

  // Separate Speech-to-Text (preserved cleanly)
  const startListening = useCallback(
    (lang: "en-IN" | "te-IN", onTranscript: (text: string) => void) => {
      if (typeof window === "undefined") return;
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Ctor) return;

      const rec = new Ctor();
      rec.lang = lang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? "";
        if (transcript) onTranscript(transcript);
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    },
    []
  );

  const stopListening = useCallback(() => {
    recRef.current?.stop();
    setListening(false);
  }, []);

  return {
    hasTts,
    hasTeluguVoice,
    hasEnglishVoice,
    hasStt,
    speaking,
    loadingAudio,
    listening,
    captionText,
    lastSource,
    speak,
    stop,
    startListening,
    stopListening,
  };
}
