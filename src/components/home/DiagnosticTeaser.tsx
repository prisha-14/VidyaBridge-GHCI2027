"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, HelpCircle, ShieldCheck } from "lucide-react";

const AVATARS = [
  { name: "Lakshmi", initial: "L", bg: "#FDF1EA", ring: "#BE5424", ink: "#7C2D12", note: "Telugu medium" },
  { name: "Rahul", initial: "R", bg: "#EAF0FB", ring: "#2453A6", ink: "#15233B", note: "English medium" },
  { name: "Priya", initial: "P", bg: "#E6F5F1", ring: "#087F68", ink: "#064E3B", note: "Bilingual" },
  { name: "Ananya", initial: "A", bg: "#F2EFE9", ring: "#475569", ink: "#15233B", note: "Mixed signals" },
];

/**
 * Interactive landing-page preview.
 * Deliberately hides ALL diagnoses initially and NEVER hardcodes confidence percentages.
 */
export function DiagnosticTeaser() {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <article className="vb-card min-w-0 p-6 sm:p-7 space-y-5">
      <div
        className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tech"
        style={{ color: "var(--vb-ink-muted)" }}
      >
        <span>OpenStax Ch. 5 · §5.3 · p. 201</span>
        <span className="inline-flex items-center gap-1" style={{ color: "var(--vb-sage)" }}>
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          Correct: 4 m/s²
        </span>
      </div>

      <blockquote className="vb-paper-margin font-editorial text-lg sm:text-[1.22rem] leading-snug">
        “A 5 kg cart is pushed with 30 N to the right. Friction acts with 10 N to the left. What is the cart’s acceleration?”
      </blockquote>

      {/* Four student avatars — diagnoses intentionally HIDDEN */}
      <div className="vb-avatar-grid grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t" style={{ borderColor: "var(--vb-border)" }}>
        {AVATARS.map((s) => {
          const active = selected === s.name;
          return (
            <button
              key={s.name}
              type="button"
              onClick={() => setSelected(active ? null : s.name)}
              aria-pressed={active}
              className="p-3 rounded-xl border text-center space-y-1.5 transition-transform cursor-pointer hover:-translate-y-0.5"
              style={{
                borderColor: active ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                backgroundColor: active ? "var(--vb-cobalt-soft)" : "var(--vb-surface-muted)",
              }}
            >
              <span
                className="w-10 h-10 mx-auto rounded-full flex items-center justify-center font-editorial font-semibold text-base border-2"
                style={{ backgroundColor: s.bg, borderColor: s.ring, color: s.ink }}
                aria-hidden="true"
              >
                {s.initial}
              </span>
              <div className="text-xs font-semibold leading-tight" style={{ color: "var(--vb-ink)" }}>
                {s.name}
              </div>
              <div
                className="font-mono-tech text-[11px] font-bold px-1.5 py-0.5 rounded inline-block"
                style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}
              >
                8 m/s²
              </div>
              <div className="text-[11px] flex items-center justify-center gap-1" style={{ color: "var(--vb-ink-muted)" }}>
                <HelpCircle className="w-3 h-3" aria-hidden="true" />
                <span>Cause hidden</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Animated prompt */}
      <motion.div
        initial={{ opacity: 0.65, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="p-3.5 rounded-xl border space-y-1 text-center"
        style={{
          backgroundColor: "var(--vb-terracotta-soft)",
          borderColor: "color-mix(in srgb, var(--vb-terracotta) 35%, transparent)",
        }}
      >
        <p className="font-editorial text-base sm:text-lg font-medium" style={{ color: "var(--vb-ink)" }}>
          Same answer. But did they make the same mistake?
        </p>
        <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
          {selected
            ? `${selected} answered 8 m/s² — run the live controlled probes to test why (no premature guesses).`
            : "No diagnoses revealed yet — run the real engine to test one factor at a time."}
        </p>
      </motion.div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <Link href="/compare?mode=guided" className="vb-btn-primary flex-1">
          <span>Investigate Why</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
        <Link href="/compare?mode=guided&autoplay=1" className="vb-btn-secondary">
          <span>90s Guided Demo</span>
        </Link>
      </div>
    </article>
  );
}
