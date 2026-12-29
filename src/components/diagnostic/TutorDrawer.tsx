"use client";

import React, { useEffect, useRef, useState } from "react";
import { BookOpen, Send, X } from "lucide-react";
import type { LanguageCode, TutorMessage } from "@/types/domain";

export function TutorDrawer({
  open,
  onClose,
  sessionId,
  initialMessages,
}: {
  open: boolean;
  onClose: () => void;
  sessionId: string;
  initialMessages: TutorMessage[];
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [lang, setLang] = useState<LanguageCode>("bilingual");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, question: input.trim(), language: lang }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          userMessage: TutorMessage;
          assistantMessage: TutorMessage;
        };
        setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
        setInput("");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="vb-dialog"
      aria-labelledby="tutor-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="flex flex-col max-h-[82vh]">
        <div className="p-4 border-b flex items-center justify-between gap-3" style={{ borderColor: "var(--vb-border)" }}>
          <div>
            <h2 id="tutor-title" className="font-semibold text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4" style={{ color: "var(--vb-cobalt-action)" }} aria-hidden="true" />
              Source-Grounded Physics Tutor
            </h2>
            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
              Answers cite exact textbook passages &amp; decline off-topic questions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border cursor-pointer"
            style={{ borderColor: "var(--vb-border-strong)" }}
            aria-label="Close tutor drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-56">
          {messages.length === 0 && (
            <div className="vb-card-muted p-4 text-sm space-y-2" style={{ color: "var(--vb-ink-muted)" }}>
              <p className="font-medium" style={{ color: "var(--vb-ink)" }}>
                Try asking about this chapter:
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  "What does net force mean in Telugu?",
                  "Why do we subtract friction?",
                  "Why does a heavier cart accelerate slower?",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInput(prompt)}
                    className="text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer"
                    style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)", color: "var(--vb-ink)" }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className="p-3 rounded-xl text-sm space-y-1.5 whitespace-pre-wrap"
              style={{
                backgroundColor: m.role === "user" ? "var(--vb-cobalt-soft)" : "var(--vb-surface-muted)",
                marginInlineStart: m.role === "user" ? "2rem" : 0,
                marginInlineEnd: m.role === "assistant" ? "1.5rem" : 0,
              }}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
                {m.role === "user"
                  ? "You"
                  : m.generationOrigin === "gemini_live"
                    ? "Tutor · Gemini Live"
                    : "Tutor · Direct Passage Excerpt"}
              </div>
              <p className={m.language === "te" ? "font-telugu" : ""}>{m.content}</p>
              {m.citationLabels && m.citationLabels.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {m.citationLabels.map((c) => (
                    <span
                      key={c}
                      className="text-[11px] font-mono-tech px-2 py-0.5 rounded border"
                      style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSend}
          className="p-4 border-t space-y-2"
          style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}
        >
          <div className="flex items-center gap-2 text-xs">
            <span>Reply in:</span>
            {(["bilingual", "en", "te"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className="px-2.5 py-1 rounded border font-medium cursor-pointer"
                style={{
                  backgroundColor: lang === code ? "var(--vb-cobalt-action)" : "transparent",
                  color: lang === code ? "#FFFFFF" : "var(--vb-ink-muted)",
                  borderColor: lang === code ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                }}
              >
                {code === "bilingual" ? "EN + తెలుగు" : code === "en" ? "English" : "తెలుగు"}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <label htmlFor="tutor-input" className="visually-hidden">
              Ask a question about this textbook passage
            </label>
            <input
              id="tutor-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about net force, friction, diagrams..."
              className="flex-1 rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
            />
            <button type="submit" disabled={busy || !input.trim()} className="vb-btn-primary">
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="sr-only">Send</span>
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
