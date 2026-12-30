"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Subtitles,
  Volume2,
} from "lucide-react";
import { getCachedAudio, saveCachedAudio } from "@/lib/offline/db";
import {
  clearIfOwner,
  loadNarrationPrefs,
  registerActivePlayer,
  saveNarrationPrefs,
  setActiveAudioElement,
  stopAllNarration,
} from "@/lib/speech/audio-manager";
import { normalizeForSpeech, splitIntoSentences, type NarrationLang } from "@/lib/speech/normalize";
import {
  buildTtsCacheKey,
  DEFAULT_VOICE_ID,
  NARRATOR_VOICES,
  PLAYBACK_SPEEDS,
  TTS_CONTENT_VERSION,
  TTS_PRIMARY_MODEL,
  type NarrationMode,
  type PlaybackSpeed,
} from "@/lib/speech/voices";

export interface AudioPlayerProps {
  /** Text mapped by language; falls back gracefully to whichever text is provided. */
  textEn?: string;
  textTe?: string;
  textMixed?: string;
  label?: string;
  defaultLanguage?: NarrationLang;
  allowExplainMode?: boolean;
  allowHints?: boolean;
  isPrivateContent?: boolean;
  consentToProcess?: boolean;
  /** Optional pre-generated static audio URL per language for zero-latency playback. */
  staticUrls?: Partial<Record<NarrationLang, string>>;
  compact?: boolean;
}

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function AudioPlayer({
  textEn,
  textTe,
  textMixed,
  label = "Listen",
  defaultLanguage,
  allowExplainMode = true,
  allowHints = true,
  isPrivateContent = false,
  consentToProcess = true,
  staticUrls,
  compact = false,
}: AudioPlayerProps) {
  const ownerId = useId();
  const ownerIdRef = useRef(ownerId);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [language, setLanguage] = useState<NarrationLang>(defaultLanguage ?? "te-en");
  const [voiceId, setVoiceId] = useState<string>(DEFAULT_VOICE_ID);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [mode, setMode] = useState<NarrationMode>("read_aloud");
  const [captionsOn, setCaptionsOn] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [status, setStatus] = useState<"idle" | "loading" | "playing" | "paused" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sourceTag, setSourceTag] = useState<"saved" | "neural" | "device" | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isOfflineSaved, setIsOfflineSaved] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [scriptText, setScriptText] = useState<string | null>(null);
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null);

  useEffect(() => {
    const p = loadNarrationPrefs();
    queueMicrotask(() => {
      setVoiceId(p.voiceId);
      setSpeed(p.speed);
      setMode(allowExplainMode && allowHints ? p.mode : "read_aloud");
      setCaptionsOn(p.captionsEnabled);
      if (!defaultLanguage) setLanguage(p.language);
      setPrefsLoaded(true);
    });
  }, [allowExplainMode, allowHints, defaultLanguage]);

  const persist = (patch: Partial<{ language: NarrationLang; voiceId: string; speed: PlaybackSpeed; mode: NarrationMode; captionsEnabled: boolean }>) => {
    const next = {
      language: patch.language ?? language,
      voiceId: patch.voiceId ?? voiceId,
      speed: patch.speed ?? speed,
      mode: patch.mode ?? mode,
      captionsEnabled: patch.captionsEnabled ?? captionsOn,
    };
    saveNarrationPrefs(next);
  };

  const activeRawText = useMemo(() => {
    if (language === "te-IN") return textTe || textMixed || textEn || "";
    if (language === "te-en") return textMixed || textTe || textEn || "";
    return textEn || textMixed || textTe || "";
  }, [language, textEn, textMixed, textTe]);

  const spokenText = useMemo(
    () => normalizeForSpeech(activeRawText, language),
    [activeRawText, language]
  );

  const cacheKey = useMemo(
    () =>
      buildTtsCacheKey({
        text: spokenText,
        language,
        voiceId,
        mode,
        model: TTS_PRIMARY_MODEL,
        version: TTS_CONTENT_VERSION,
      }),
    [language, mode, spokenText, voiceId]
  );

  useEffect(() => {
    if (!prefsLoaded) return;
    let cancelled = false;
    void getCachedAudio(cacheKey).then((hit) => {
      if (!cancelled) setIsOfflineSaved(Boolean(hit));
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, prefsLoaded]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const resetPlaybackUi = useCallback(() => {
    setStatus("idle");
    setCurrentTime(0);
    setPreviewingVoice(null);
  }, []);

  const attachAndPlay = useCallback(
    (buf: ArrayBuffer, mimeType: string, src: "saved" | "neural", startPlaying = true) => {
      const ownerId = ownerIdRef.current;
      registerActivePlayer(ownerId, resetPlaybackUi);
      const blob = new Blob([buf], { type: mimeType });
      const url = URL.createObjectURL(blob);
      urlRef.current = url;

      const audio = new Audio(url);
      audio.playbackRate = speed;
      audioRef.current = audio;
      setActiveAudioElement(audio, url);
      setSourceTag(src);

      audio.onloadedmetadata = () => setDuration(audio.duration || 0);
      audio.ontimeupdate = () => setCurrentTime(audio.currentTime || 0);
      audio.onplay = () => setStatus("playing");
      audio.onpause = () => {
        if (!audio.ended && audioRef.current === audio) setStatus("paused");
      };
      audio.onended = () => {
        setStatus("idle");
        setCurrentTime(audio.duration || 0);
        clearIfOwner(ownerId);
      };
      audio.onerror = () => {
        setStatus("error");
        setErrorMsg("Audio is temporarily unavailable. You can continue with captions or try again.");
      };

      if (startPlaying) {
        void audio.play().catch(() => {
          setStatus("paused");
        });
      }
    },
    [resetPlaybackUi, speed]
  );

  const fetchAudioBuffer = useCallback(async (): Promise<{ buf: ArrayBuffer; mimeType: string; from: "saved" | "neural" } | null> => {
    // Priority 1a: Static pre-generated audio
    const staticUrl = staticUrls?.[language];
    if (staticUrl && mode === "read_aloud" && voiceId === DEFAULT_VOICE_ID) {
      try {
        const sRes = await fetch(staticUrl);
        if (sRes.ok) {
          return {
            buf: await sRes.arrayBuffer(),
            mimeType: sRes.headers.get("content-type") ?? "audio/wav",
            from: "saved",
          };
        }
      } catch {
        // continue
      }
    }

    // Priority 1b: IndexedDB cache
    const cached = await getCachedAudio(cacheKey);
    if (cached) {
      setIsOfflineSaved(true);
      setScriptText(cached.text);
      return { buf: cached.audioData, mimeType: cached.mimeType, from: "saved" };
    }

    // Priority 2: Cloud neural TTS
    if (typeof navigator === "undefined" || navigator.onLine) {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: activeRawText,
          language,
          voiceId,
          mode,
          allowHints,
          isPrivateContent,
          consentToProcess,
        }),
      });
      if (!res.ok) {
        throw new Error("cloud_unavailable");
      }
      const scriptHdr = res.headers.get("X-TTS-Script");
      if (scriptHdr) {
        try {
          setScriptText(decodeURIComponent(scriptHdr));
        } catch {
          // ignore
        }
      }
      const mimeType = res.headers.get("content-type") ?? "audio/wav";
      const buf = await res.arrayBuffer();
      await saveCachedAudio({
        cacheKey,
        mimeType,
        audioData: buf,
        bytes: buf.byteLength,
        language,
        voiceId,
        mode,
        label,
        text: activeRawText,
        createdAt: new Date().toISOString(),
      }).catch(() => {});
      setIsOfflineSaved(true);
      return { buf, mimeType, from: "neural" };
    }

    return null;
  }, [activeRawText, allowHints, cacheKey, consentToProcess, isPrivateContent, label, language, mode, staticUrls, voiceId]);

  const tryBrowserFallback = useCallback((): boolean => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const voices = window.speechSynthesis.getVoices();
    // Strict guard: NEVER read Telugu with an English-only voice!
    const match =
      language === "en-IN"
        ? voices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith("en-in")) ??
          voices.find((v) => v.lang.toLowerCase().startsWith("en"))
        : voices.find((v) => v.lang.toLowerCase().startsWith("te"));
    if (!match) return false;

    registerActivePlayer(ownerIdRef.current, resetPlaybackUi);
    const utter = new SpeechSynthesisUtterance(spokenText);
    utter.lang = language === "te-en" ? "te-IN" : language;
    utter.voice = match;
    utter.rate = speed;
    setSourceTag("device");
    utter.onstart = () => setStatus("playing");
    utter.onend = () => {
      setStatus("idle");
      clearIfOwner(ownerIdRef.current);
    };
    utter.onerror = () => {
      setStatus("error");
      setErrorMsg("Audio is temporarily unavailable. You can continue with captions or try again.");
    };
    window.speechSynthesis.speak(utter);
    return true;
  }, [language, resetPlaybackUi, speed, spokenText]);

  const handlePlayPause = async () => {
    setErrorMsg(null);
    if (status === "playing" && audioRef.current) {
      audioRef.current.pause();
      return;
    }
    if (status === "paused" && audioRef.current && urlRef.current) {
      registerActivePlayer(ownerIdRef.current, resetPlaybackUi);
      setActiveAudioElement(audioRef.current, urlRef.current);
      await audioRef.current.play().catch(() => {});
      return;
    }
    if (status === "playing" && sourceTag === "device") {
      stopAllNarration();
      setStatus("idle");
      return;
    }

    stopAllNarration();
    setStatus("loading");
    try {
      const result = await fetchAudioBuffer();
      if (result) {
        attachAndPlay(result.buf, result.mimeType, result.from, true);
        return;
      }
      if (tryBrowserFallback()) return;
      setStatus("error");
      setErrorMsg("Audio is temporarily unavailable. You can continue with captions or try again.");
    } catch {
      if (tryBrowserFallback()) return;
      setStatus("error");
      setErrorMsg("Audio is temporarily unavailable. You can continue with captions or try again.");
    }
  };

  const handleRestart = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      if (status !== "playing") {
        void audioRef.current.play().catch(() => {});
      }
    } else {
      void handlePlayPause();
    }
  };

  const handleSeek = (val: number) => {
    if (!audioRef.current || duration <= 0) return;
    audioRef.current.currentTime = val;
    setCurrentTime(val);
  };

  const handleDownloadOffline = async () => {
    setDownloading(true);
    setErrorMsg(null);
    try {
      const result = await fetchAudioBuffer();
      if (!result) {
        setErrorMsg("Audio is temporarily unavailable. You can continue with captions or try again.");
      }
    } catch {
      setErrorMsg("Audio is temporarily unavailable. You can continue with captions or try again.");
    } finally {
      setDownloading(false);
    }
  };

  const handlePreviewVoice = async (previewUrl: string, id: string) => {
    stopAllNarration();
    setPreviewingVoice(id);
    try {
      const res = await fetch(previewUrl);
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      attachAndPlay(buf, res.headers.get("content-type") ?? "audio/wav", "saved", true);
    } finally {
      setTimeout(() => setPreviewingVoice(null), 500);
    }
  };

  const sentences = useMemo(
    () => splitIntoSentences(scriptText ?? activeRawText),
    [activeRawText, scriptText]
  );

  // Proportional sentence highlighting during playback
  const activeSentenceIdx = useMemo(() => {
    if (status !== "playing" && status !== "paused") return -1;
    if (!duration || sentences.length === 0) return 0;
    const ratio = Math.min(0.999, Math.max(0, currentTime / duration));
    return Math.floor(ratio * sentences.length);
  }, [currentTime, duration, sentences.length, status]);

  const activeVoice = NARRATOR_VOICES.find((v) => v.id === voiceId) ?? NARRATOR_VOICES[0];

  return (
    <div
      className={`rounded-2xl space-y-3 ${compact ? "p-3" : "p-4 sm:p-5"}`}
      style={{
        backgroundColor: "var(--vb-lavender)",
        border: "1px solid color-mix(in srgb, var(--vb-primary) 18%, transparent)",
      }}
    >
      {/* Top control strip */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => void handlePlayPause()}
          aria-label={status === "playing" ? `Pause ${label}` : `Play ${label}`}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full text-white shrink-0 cursor-pointer transition-transform hover:scale-105 active:scale-95"
          style={{
            backgroundColor: "var(--vb-primary)",
            boxShadow: "0 4px 12px -4px rgba(91, 76, 240, 0.5)",
          }}
        >
          {status === "loading" ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : status === "playing" ? (
            <Pause className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={handleRestart}
          aria-label="Restart narration"
          className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
          style={{ backgroundColor: "var(--vb-surface)", color: "var(--vb-ink)" }}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        {/* Seek bar + time */}
        <div className="flex-1 min-w-[140px] flex items-center gap-2.5">
          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            step={0.1}
            value={Math.min(currentTime, Math.max(1, duration))}
            onChange={(e) => handleSeek(Number(e.target.value))}
            disabled={duration <= 0}
            aria-label="Seek audio position"
            className="vb-slider flex-1"
          />
          <span className="font-mono-tech text-[11px] tabular-nums shrink-0" style={{ color: "var(--vb-ink-muted)" }}>
            {fmtTime(currentTime)} / {fmtTime(duration)}
          </span>
        </div>

        {/* Utility icons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !captionsOn;
              setCaptionsOn(next);
              persist({ captionsEnabled: next });
            }}
            aria-pressed={captionsOn}
            aria-label="Toggle captions"
            className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: captionsOn ? "var(--vb-primary)" : "var(--vb-surface)",
              color: captionsOn ? "#FFFFFF" : "var(--vb-ink-muted)",
            }}
          >
            <Subtitles className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadOffline()}
            disabled={downloading}
            aria-label={isOfflineSaved ? "Saved for offline listening" : "Download narration for offline listening"}
            title={isOfflineSaved ? "Saved offline" : "Download for offline"}
            className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: isOfflineSaved ? "var(--vb-mint)" : "var(--vb-surface)",
              color: isOfflineSaved ? "var(--vb-success)" : "var(--vb-ink-muted)",
            }}
          >
            {downloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : isOfflineSaved ? (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-expanded={settingsOpen}
            aria-label="Voice, language, and speed settings"
            className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: settingsOpen ? "var(--vb-primary)" : "var(--vb-surface)",
              color: settingsOpen ? "#FFFFFF" : "var(--vb-ink-muted)",
            }}
          >
            <Settings2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Inline quick language & status row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Narration language">
          {(
            [
              ["en-IN", "Indian EN"],
              ["te-IN", "తెలుగు"],
              ["te-en", "తెలుగు + EN"],
            ] as const
          ).map(([code, lbl]) => (
            <button
              key={code}
              type="button"
              aria-pressed={language === code}
              onClick={() => {
                stopAllNarration();
                setStatus("idle");
                setCurrentTime(0);
                setDuration(0);
                setLanguage(code);
                persist({ language: code });
              }}
              className="px-2.5 py-1 rounded-lg font-heading font-semibold cursor-pointer"
              style={{
                backgroundColor: language === code ? "var(--vb-surface)" : "transparent",
                color: language === code ? "var(--vb-primary)" : "var(--vb-ink-muted)",
                boxShadow: language === code ? "0 1px 4px rgba(21,23,43,0.08)" : "none",
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: "var(--vb-ink-muted)" }}>
          <Volume2 className="w-3.5 h-3.5" style={{ color: "var(--vb-primary)" }} aria-hidden="true" />
          {activeVoice.label.split(" ")[0]} · {speed}x
          {sourceTag === "saved" && " · Offline ready"}
          {sourceTag === "neural" && " · Neural HD"}
          {sourceTag === "device" && " · Device voice"}
        </span>
      </div>

      {/* Expanded Voice, Speed & Mode Drawer */}
      {settingsOpen && (
        <div className="rounded-xl p-3.5 space-y-3 text-xs" style={{ backgroundColor: "var(--vb-surface)" }}>
          {allowExplainMode && allowHints && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-heading font-semibold" style={{ color: "var(--vb-ink)" }}>Style</span>
              <div className="flex gap-1">
                {(
                  [
                    ["read_aloud", "Read Aloud"],
                    ["explain_naturally", "Explain Naturally"],
                  ] as const
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => {
                      stopAllNarration();
                      setMode(m);
                      persist({ mode: m });
                    }}
                    className="px-2.5 py-1 rounded-lg font-semibold cursor-pointer"
                    style={{
                      backgroundColor: mode === m ? "var(--vb-primary)" : "var(--vb-surface-muted)",
                      color: mode === m ? "#FFFFFF" : "var(--vb-ink-muted)",
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-heading font-semibold" style={{ color: "var(--vb-ink)" }}>Speed</span>
            <div className="flex flex-wrap gap-1">
              {PLAYBACK_SPEEDS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={speed === sp}
                  onClick={() => {
                    setSpeed(sp);
                    persist({ speed: sp });
                  }}
                  className="px-2 py-1 rounded-lg font-mono-tech font-semibold cursor-pointer"
                  style={{
                    backgroundColor: speed === sp ? "var(--vb-primary)" : "var(--vb-surface-muted)",
                    color: speed === sp ? "#FFFFFF" : "var(--vb-ink-muted)",
                  }}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="font-heading font-semibold block" style={{ color: "var(--vb-ink)" }}>Narrator</span>
            <div className="grid sm:grid-cols-2 gap-1.5">
              {NARRATOR_VOICES.map((v) => {
                const selected = voiceId === v.id;
                return (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl"
                    style={{
                      backgroundColor: selected ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                      boxShadow: selected ? "0 0 0 1.5px var(--vb-primary)" : "none",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        stopAllNarration();
                        setVoiceId(v.id);
                        persist({ voiceId: v.id });
                      }}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="font-heading font-bold truncate" style={{ color: "var(--vb-ink)" }}>
                        {v.label}
                      </div>
                      <div className="text-[10px] truncate" style={{ color: "var(--vb-ink-muted)" }}>
                        {v.role}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePreviewVoice(v.previewUrl, v.id)}
                      aria-label={`Preview ${v.label}`}
                      className="px-2 py-1 rounded-lg text-[10px] font-heading font-semibold cursor-pointer shrink-0"
                      style={{ backgroundColor: "var(--vb-surface)", color: "var(--vb-primary)" }}
                    >
                      {previewingVoice === v.id ? "Playing…" : "Preview"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Error fallback (calm, non-alarming + Retry button) */}
      {status === "error" && errorMsg && (
        <div
          role="status"
          className="rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ backgroundColor: "var(--vb-surface)", color: "var(--vb-ink)" }}
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void handlePlayPause()}
            className="font-heading font-semibold underline cursor-pointer"
            style={{ color: "var(--vb-primary)" }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Captions with sentence highlight (estimated timing) */}
      {captionsOn && !compact && sentences.length > 0 && (
        <div
          className="rounded-xl px-3.5 py-2.5 text-xs leading-relaxed"
          style={{ backgroundColor: "var(--vb-surface)", color: "var(--vb-ink-muted)" }}
        >
          <p className={language !== "en-IN" ? "font-telugu" : ""} lang={language === "te-IN" ? "te" : undefined}>
            {sentences.map((sen, idx) => (
              <span
                key={idx}
                className="rounded px-0.5 transition-colors"
                style={{
                  backgroundColor: idx === activeSentenceIdx ? "var(--vb-lavender)" : "transparent",
                  color: idx === activeSentenceIdx ? "var(--vb-ink)" : undefined,
                  fontWeight: idx === activeSentenceIdx ? 600 : undefined,
                }}
              >
                {sen}{" "}
              </span>
            ))}
          </p>
        </div>
      )}
    </div>
  );
}
