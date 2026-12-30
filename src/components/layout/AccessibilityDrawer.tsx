"use client";

import React, { useEffect, useRef } from "react";
import { Contrast, Eye, Type, Volume2, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { useSpeech } from "@/lib/speech/useSpeech";

export function AccessibilityDrawer() {
  const { a11yOpen, setA11yOpen, prefs, updatePrefs, systemStatus } = useApp();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const { hasTeluguVoice, hasEnglishVoice, hasStt } = useSpeech(prefs.ttsRate);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (a11yOpen && !dialog.open) {
      dialog.showModal();
    } else if (!a11yOpen && dialog.open) {
      dialog.close();
    }
  }, [a11yOpen]);

  return (
    <dialog
      ref={dialogRef}
      className="vb-dialog"
      aria-labelledby="a11y-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        setA11yOpen(false);
      }}
      onClick={(e) => {
        // Light-dismiss when clicking backdrop outside panel
        if (e.target === dialogRef.current) setA11yOpen(false);
      }}
    >
      <div className="p-6 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--vb-border)" }}>
          <div>
            <h2 id="a11y-dialog-title" className="text-xl font-semibold">
              Reading &amp; Accessibility Preferences
            </h2>
            <p className="text-sm mt-1" style={{ color: "var(--vb-ink-muted)" }}>
              Shortcut: <kbd className="px-1.5 py-0.5 rounded border text-xs font-mono-tech">Alt+A</kbd> · Saved locally &amp; works offline
            </p>
          </div>
          <button
            type="button"
            onClick={() => setA11yOpen(false)}
            className="p-2 rounded-lg border cursor-pointer"
            style={{ borderColor: "var(--vb-border-strong)" }}
            aria-label="Close accessibility preferences"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Font scale */}
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold flex items-center gap-2">
            <Type className="w-4 h-4" aria-hidden="true" />
            <span>Text Size up to 200% (Telugu line-height stays 1.8)</span>
          </legend>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {([100, 115, 130, 150, 175, 200] as const).map((scale) => (
              <button
                key={scale}
                type="button"
                aria-pressed={prefs.fontScale === scale}
                onClick={() => void updatePrefs({ fontScale: scale })}
                className="py-2 rounded-lg border text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    prefs.fontScale === scale ? "var(--vb-cobalt-action)" : "var(--vb-surface-muted)",
                  color: prefs.fontScale === scale ? "#FFFFFF" : "var(--vb-ink)",
                  borderColor:
                    prefs.fontScale === scale ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                }}
              >
                {scale}%
              </button>
            ))}
          </div>
        </fieldset>

        {/* Theme */}
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold flex items-center gap-2">
            <Contrast className="w-4 h-4" aria-hidden="true" />
            <span>Surface Theme</span>
          </legend>
          <div className="grid grid-cols-3 gap-2">
            {(["light", "dark", "system"] as const).map((theme) => (
              <button
                key={theme}
                type="button"
                aria-pressed={prefs.theme === theme}
                onClick={() => void updatePrefs({ theme })}
                className="py-2.5 rounded-lg border text-sm font-semibold capitalize cursor-pointer"
                style={{
                  backgroundColor:
                    prefs.theme === theme ? "var(--vb-cobalt-soft)" : "var(--vb-surface-muted)",
                  color: prefs.theme === theme ? "var(--vb-cobalt-action)" : "var(--vb-ink)",
                  borderColor:
                    prefs.theme === theme ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                }}
              >
                {theme === "light" ? "Paper Light" : theme === "dark" ? "Slate Dark" : "System"}
              </button>
            ))}
          </div>
        </fieldset>

        {/* Toggles */}
        <div className="space-y-3">
          <label className="flex items-center justify-between gap-3 cursor-pointer p-3 rounded-lg border" style={{ borderColor: "var(--vb-border)" }}>
            <span className="flex items-center gap-2 text-sm font-medium">
              <Eye className="w-4 h-4" aria-hidden="true" />
              High Contrast Mode (AAA-oriented borders)
            </span>
            <input
              type="checkbox"
              checked={prefs.highContrast}
              onChange={(e) => void updatePrefs({ highContrast: e.target.checked })}
              className="w-5 h-5"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer p-3 rounded-lg border" style={{ borderColor: "var(--vb-border)" }}>
            <span className="text-sm font-medium">Extra Letter &amp; Word Spacing</span>
            <input
              type="checkbox"
              checked={prefs.dyslexiaSpacing}
              onChange={(e) => void updatePrefs({ dyslexiaSpacing: e.target.checked })}
              className="w-5 h-5"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer p-3 rounded-lg border" style={{ borderColor: "var(--vb-border)" }}>
            <span className="text-sm font-medium">Reduce Motion &amp; Transitions</span>
            <input
              type="checkbox"
              checked={prefs.reducedMotion}
              onChange={(e) => void updatePrefs({ reducedMotion: e.target.checked })}
              className="w-5 h-5"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer p-3 rounded-lg border" style={{ borderColor: "var(--vb-border)" }}>
            <span className="text-sm font-medium">Show Bilingual Captions during Read-Aloud</span>
            <input
              type="checkbox"
              checked={prefs.captionsEnabled}
              onChange={(e) => void updatePrefs({ captionsEnabled: e.target.checked })}
              className="w-5 h-5"
            />
          </label>
        </div>

        {/* Audio rate & honest browser capability report */}
        <div className="vb-card-muted p-4 space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="tts-rate-range" className="font-semibold flex items-center gap-2">
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              Read-Aloud Speed
            </label>
            <span className="font-mono-tech tabular-nums">{prefs.ttsRate.toFixed(2)}×</span>
          </div>
          <input
            id="tts-rate-range"
            type="range"
            min={0.7}
            max={1.4}
            step={0.05}
            value={prefs.ttsRate}
            onChange={(e) => void updatePrefs({ ttsRate: Number(e.target.value) })}
            className="w-full"
          />
          <ul className="text-xs space-y-1 pt-1" style={{ color: "var(--vb-ink-muted)" }}>
            <li>Neural narration: Active (Indian English, Telugu &amp; mixed — works without OS Telugu voices)</li>
            <li>Device fallback voices: EN {hasEnglishVoice ? "ready" : "none"} · TE {hasTeluguVoice ? "ready" : "uses cloud/cached audio"}</li>
            <li>Speech-to-Text input: {hasStt ? "Supported in this browser" : "Not supported (type fallback active)"}</li>
          </ul>
          <a
            href="/audio-preview"
            className="inline-block text-xs font-heading font-semibold underline pt-1"
            style={{ color: "var(--vb-primary)" }}
          >
            Preview &amp; compare narrator voices →
          </a>
        </div>

        {systemStatus && (
          <div className="text-xs flex flex-wrap gap-x-4 gap-y-1" style={{ color: "var(--vb-ink-muted)" }}>
            <span>AI: {systemStatus.geminiConfigured ? `Gemini Live (${systemStatus.geminiModel})` : "Curated Verified Mode"}</span>
            <span>Storage: {systemStatus.storageMode}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button type="button" onClick={() => setA11yOpen(false)} className="vb-btn-primary">
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
