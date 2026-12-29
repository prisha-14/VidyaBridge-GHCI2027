"use client";

import React, { useMemo, useRef, useState } from "react";
import { Bookmark, Check, Volume2, X } from "lucide-react";
import type { GlossaryTerm } from "@/types/domain";
import { useApp } from "@/components/providers/AppProvider";
import { useSpeech } from "@/lib/speech/useSpeech";

const SAVED_TERMS_KEY = "vidyabridge_saved_glossary_ids";

const FORMULA_HINTS: Record<string, string> = {
  glo_net_force: "F_net = ΣF (e.g., 30 N − 10 N = 20 N)",
  glo_acceleration: "a = F_net / m (m/s²)",
  glo_mass: "m = F_net / a (kg)",
  glo_friction: "f_k opposes motion along surface (N)",
  glo_equilibrium: "ΣF = 0 ⇒ a = 0",
};

export function ClickableBilingualText({
  text,
  glossary,
}: {
  text: string;
  glossary: GlossaryTerm[];
}) {
  const { prefs, announce } = useApp();
  const speech = useSpeech(prefs.ttsRate);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [activeTerm, setActiveTerm] = useState<GlossaryTerm | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem(SAVED_TERMS_KEY) ?? "[]");
    } catch {
      return [];
    }
  });
  const [ttsNote, setTtsNote] = useState<string | null>(null);

  // Match glossary terms (longest first to avoid partial matches)
  const sortedTerms = useMemo(
    () =>
      [...glossary]
        .filter((g) => g.termEn.split(" ")[0].length >= 4)
        .sort((a, b) => b.termEn.length - a.termEn.length),
    [glossary]
  );

  const openTerm = (term: GlossaryTerm) => {
    setActiveTerm(term);
    setTtsNote(null);
    dialogRef.current?.showModal();
  };

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(SAVED_TERMS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      announce(next.includes(id) ? "Saved term to your personal glossary." : "Removed term from saved glossary.");
      return next;
    });
  };

  // Split text once around clickable terms
  const nodes = useMemo(() => {
    if (sortedTerms.length === 0) return [text];
    const pattern = sortedTerms
      .map((g) => g.termEn.replace(/\s*\(.*?\)/g, "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .filter((p) => p.length >= 4)
      .join("|");
    if (!pattern) return [text];
    const re = new RegExp(`\\b(${pattern})\\b`, "gi");
    const parts = text.split(re);
    return parts.map((part, idx) => {
      const matched = sortedTerms.find(
        (g) => g.termEn.replace(/\s*\(.*?\)/g, "").trim().toLowerCase() === part.toLowerCase()
      );
      if (!matched) return <React.Fragment key={idx}>{part}</React.Fragment>;
      return (
        <button
          key={idx}
          type="button"
          onClick={() => openTerm(matched)}
          className="underline decoration-dotted font-semibold cursor-pointer px-0.5 rounded"
          style={{
            textDecorationColor: "var(--vb-terracotta)",
            color: "var(--vb-cobalt-action)",
          }}
        >
          {part}
        </button>
      );
    });
  }, [sortedTerms, text]);

  const isSaved = activeTerm ? savedIds.includes(activeTerm.id) : false;

  return (
    <>
      <span>{nodes}</span>

      <dialog
        ref={dialogRef}
        className="vb-dialog"
        aria-labelledby="term-dialog-title"
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
      >
        {activeTerm && (
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--vb-border)" }}>
              <div>
                <h2 id="term-dialog-title" className="font-editorial text-2xl font-semibold">
                  {activeTerm.termEn}
                </h2>
                <p className="font-telugu text-lg font-semibold" lang="te" style={{ color: "var(--vb-terracotta)" }}>
                  {activeTerm.termTe}
                </p>
                {activeTerm.transliterationTe && (
                  <p className="text-xs italic" style={{ color: "var(--vb-ink-muted)" }}>
                    Pronunciation: {activeTerm.transliterationTe}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="p-2 rounded-lg border cursor-pointer"
                style={{ borderColor: "var(--vb-border-strong)" }}
                aria-label="Close term definition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <span
                className="vb-badge"
                style={{
                  backgroundColor: activeTerm.reviewStatus === "ai_draft" ? "var(--vb-amber-soft)" : "var(--vb-sage-soft)",
                  color: activeTerm.reviewStatus === "ai_draft" ? "var(--vb-amber)" : "var(--vb-sage)",
                }}
              >
                {activeTerm.reviewStatus === "ai_draft" ? "AI Draft · Unreviewed" : `Verified (${activeTerm.reviewedBy ?? "Reviewer"})`}
              </span>
              {FORMULA_HINTS[activeTerm.id] && (
                <code className="font-mono-tech px-2 py-0.5 rounded border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}>
                  {FORMULA_HINTS[activeTerm.id]}
                </code>
              )}
            </div>

            <div className="space-y-2 text-sm">
              <p><strong>English definition:</strong> {activeTerm.definitionEn}</p>
              <p className="font-telugu" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                {activeTerm.definitionTe}
              </p>
              <p className="text-xs italic p-3 rounded-lg" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                <strong>Example:</strong> {activeTerm.exampleEn}
                <span className="block font-telugu mt-1 not-italic" lang="te">{activeTerm.exampleTe}</span>
              </p>
            </div>

            {ttsNote && (
              <p className="text-xs p-2 rounded border" style={{ backgroundColor: "var(--vb-amber-soft)", color: "#78350F", borderColor: "var(--vb-amber)" }}>
                {ttsNote}
              </p>
            )}

            <div className="flex flex-wrap gap-2 justify-between pt-2 border-t" style={{ borderColor: "var(--vb-border)" }}>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const res = speech.speak(`${activeTerm.termEn}. ${activeTerm.definitionEn}`, "en-IN");
                    setTtsNote(res.note ?? null);
                  }}
                  className="vb-btn-secondary text-xs min-h-9 py-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5" /> EN Audio
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = speech.speak(activeTerm.termTe, "te-IN");
                    setTtsNote(res.note ?? null);
                  }}
                  className="vb-btn-secondary text-xs min-h-9 py-1.5 font-telugu"
                >
                  తె Audio
                </button>
              </div>
              <button
                type="button"
                onClick={() => toggleSave(activeTerm.id)}
                className={isSaved ? "vb-btn-secondary text-xs min-h-9 py-1.5" : "vb-btn-primary text-xs min-h-9 py-1.5"}
              >
                {isSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                <span>{isSaved ? "Saved to Glossary" : "Save to Glossary"}</span>
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
