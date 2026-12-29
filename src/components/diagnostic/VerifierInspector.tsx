"use client";

import React, { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, ShieldCheck, XCircle } from "lucide-react";
import type { GenerationOrigin, VerifierCheck, VerifierStatus } from "@/types/domain";

export function VerifierInspector({
  status,
  log,
  origin,
}: {
  status: VerifierStatus;
  log: VerifierCheck[];
  origin: GenerationOrigin;
}) {
  const [open, setOpen] = useState(false);

  const originText =
    origin === "gemini_live"
      ? "Gemini Live + Verified"
      : origin === "offline_cache"
        ? "Offline Pack (Verified)"
        : "Curated OpenStax (Verified)";

  return (
    <div className="rounded-lg border text-xs" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 cursor-pointer text-left"
      >
        <span className="flex items-center gap-2 font-semibold">
          <ShieldCheck
            className="w-3.5 h-3.5"
            style={{ color: status === "passed" ? "var(--vb-sage)" : "var(--vb-crimson)" }}
            aria-hidden="true"
          />
          <span>
            Physics Verifier: {status === "passed" ? `${log.length}/${log.length} invariants passed` : status}
          </span>
        </span>
        <span className="flex items-center gap-1.5" style={{ color: "var(--vb-ink-muted)" }}>
          <span>{originText}</span>
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </span>
      </button>

      {open && (
        <ul className="px-3 pb-3 pt-1 border-t space-y-1.5" style={{ borderColor: "var(--vb-border)" }}>
          {log.map((c, idx) => (
            <li key={idx} className="flex items-start gap-2">
              {c.passed ? (
                <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: "var(--vb-sage)" }} aria-hidden="true" />
              ) : (
                <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: "var(--vb-crimson)" }} aria-hidden="true" />
              )}
              <div>
                <span className="font-medium">{c.name}</span>
                {c.expected && (
                  <span className="block font-mono-tech text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                    expected: {c.expected} · actual: {c.actual ?? "ok"}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
