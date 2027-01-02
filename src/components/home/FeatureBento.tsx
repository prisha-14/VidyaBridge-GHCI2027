"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Mic } from "lucide-react";

export function FeatureBento() {
  return (
    <section
      aria-labelledby="tools-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24 space-y-12"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-3 max-w-xl">
          <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
            Explore your learning tools
          </p>
          <h2
            id="tools-heading"
            className="font-heading font-extrabold text-[2.1rem] sm:text-[2.65rem] leading-[1.1]"
            style={{ color: "var(--vb-ink)" }}
          >
            Built for how students actually think.
          </h2>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link href="/ask" className="vb-btn-primary">
            Try Your Own Question
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link href="/learn" className="vb-btn-ghost">
            Open Learning Hub
          </Link>
        </div>
      </div>

      {/* Asymmetric Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* 1. Learning DNA — Large Tile (7 cols) with Radar preview */}
        <Link
          href="/profile"
          className="group md:col-span-7 rounded-[26px] p-7 flex flex-col sm:flex-row gap-6 items-center justify-between transition-transform duration-200 hover:-translate-y-1"
          style={{
            backgroundColor: "var(--vb-surface)",
            boxShadow: "var(--vb-shadow)",
          }}
        >
          <div className="space-y-3 max-w-xs">
            <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
              Learning DNA
            </span>
            <h3 className="font-heading font-bold text-2xl" style={{ color: "var(--vb-ink)" }}>
              Your strengths, clearly mapped.
            </h3>
            <p className="text-[15px] leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
              Track vocabulary, language, maths, diagrams, and independent solving separately.
            </p>
            <span className="inline-flex items-center gap-1 text-sm font-heading font-semibold pt-1" style={{ color: "var(--vb-primary)" }}>
              View profile <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </span>
          </div>

          <div
            className="w-full sm:w-56 aspect-square rounded-2xl p-3 flex items-center justify-center shrink-0"
            style={{ backgroundColor: "var(--vb-lavender)" }}
          >
            <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
              {/* Concentric polygons */}
              {[72, 50, 28].map((r) => (
                <polygon
                  key={r}
                  points={[0, 1, 2, 3, 4, 5]
                    .map((i) => {
                      const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
                      return `${100 + r * Math.cos(a)},${100 + r * Math.sin(a)}`;
                    })
                    .join(" ")}
                  fill="none"
                  stroke="#C7C3F7"
                  strokeWidth="1.5"
                />
              ))}
              {/* Sample shape preview */}
              <polygon
                points="100,38 152,70 144,132 100,148 48,128 60,68"
                fill="#5B4CF0"
                fillOpacity="0.28"
                stroke="#5B4CF0"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              {[
                [100, 38], [152, 70], [144, 132], [100, 148], [48, 128], [60, 68],
              ].map(([cx, cy], i) => (
                <circle key={i} cx={cx} cy={cy} r="5" fill="#5B4CF0" stroke="#FFFFFF" strokeWidth="2" />
              ))}
            </svg>
          </div>
        </Link>

        {/* 2. Bilingual Learning (5 cols) */}
        <Link
          href="/learn?tab=glossary"
          className="group md:col-span-5 rounded-[26px] p-7 flex flex-col justify-between gap-6 transition-transform duration-200 hover:-translate-y-1"
          style={{ backgroundColor: "var(--vb-peach)" }}
        >
          <div className="space-y-2.5">
            <span className="vb-badge" style={{ backgroundColor: "var(--vb-surface)", color: "var(--vb-ink)" }}>
              Bilingual
            </span>
            <h3 className="font-heading font-bold text-2xl" style={{ color: "var(--vb-peach-ink)" }}>
              English meets తెలుగు.
            </h3>
            <p className="text-[15px]" style={{ color: "var(--vb-peach-muted)" }}>
              Tap any term to hear it, read it, and save it for later.
            </p>
          </div>

          <div className="space-y-2.5">
            {[
              { en: "Friction", te: "ఘర్షణ" },
              { en: "Net Force", te: "ఫలిత బలం" },
            ].map((w, idx) => (
              <div
                key={w.en}
                className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white shadow-sm"
                style={{ transform: idx === 1 ? "translateX(8px)" : undefined }}
              >
                <span className="font-heading font-bold text-sm text-[#15172B]">{w.en}</span>
                <span className="font-telugu font-semibold text-sm text-[#5B4CF0]" lang="te">{w.te}</span>
              </div>
            ))}
          </div>
        </Link>

        {/* 3. Physics Playground (5 cols) */}
        <Link
          href="/playground"
          className="group md:col-span-5 rounded-[26px] p-7 flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-1"
          style={{ backgroundColor: "var(--vb-mint)" }}
        >
          <div className="space-y-2.5">
            <span className="vb-badge" style={{ backgroundColor: "var(--vb-surface)", color: "var(--vb-success)" }}>
              Playground
            </span>
            <h3 className="font-heading font-bold text-2xl" style={{ color: "var(--vb-mint-ink)" }}>
              Predict, push, see.
            </h3>
            <p className="text-[15px]" style={{ color: "var(--vb-mint-muted)" }}>
              Drive a model autorickshaw or cart with real opposing forces.
            </p>
          </div>

          <div className="rounded-2xl bg-white/90 p-3.5 shadow-sm overflow-hidden">
            <svg viewBox="0 0 280 76" className="w-full h-auto" aria-hidden="true">
              <line x1="8" y1="64" x2="272" y2="64" stroke="#B7E4D4" strokeWidth="3" strokeDasharray="6 5" />
              <motion.g
                animate={{ x: [0, 38, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
              >
                <line x1="118" y1="36" x2="178" y2="36" stroke="#087F5B" strokeWidth="4" strokeLinecap="round" />
                <polygon points="178,36 168,30 168,42" fill="#087F5B" />
                <rect x="46" y="18" width="68" height="34" rx="10" fill="#5B4CF0" />
                <circle cx="62" cy="56" r="6.5" fill="#15172B" />
                <circle cx="98" cy="56" r="6.5" fill="#15172B" />
              </motion.g>
            </svg>
          </div>
        </Link>

        {/* 4. Knowledge Map (4 cols) */}
        <Link
          href="/learn?tab=graph"
          className="group md:col-span-4 rounded-[26px] p-7 flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-1"
          style={{ backgroundColor: "var(--vb-surface)", boxShadow: "var(--vb-shadow)" }}
        >
          <div className="space-y-2">
            <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
              Knowledge Map
            </span>
            <h3 className="font-heading font-bold text-xl" style={{ color: "var(--vb-ink)" }}>
              See every prerequisite.
            </h3>
          </div>
          <svg viewBox="0 0 220 90" className="w-full h-auto" aria-hidden="true">
            <path d="M36 45 L100 22 L176 45" stroke="#C7C3F7" strokeWidth="3" fill="none" />
            <path d="M36 45 L100 68 L176 45" stroke="#C7C3F7" strokeWidth="3" fill="none" />
            <circle cx="36" cy="45" r="14" fill="#DDF8EF" stroke="#087F5B" strokeWidth="3" />
            <circle cx="100" cy="22" r="14" fill="#EFEDFF" stroke="#5B4CF0" strokeWidth="3" />
            <circle cx="100" cy="68" r="14" fill="#FFF0E5" stroke="#D97706" strokeWidth="3" />
            <circle cx="176" cy="45" r="16" fill="#5B4CF0" />
            <circle cx="176" cy="45" r="5" fill="#FFFFFF" />
          </svg>
        </Link>

        {/* 5. Teach It Back (3 cols) */}
        <Link
          href="/learn/lesson_newton_2nd"
          className="group md:col-span-3 rounded-[26px] p-7 flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-1"
          style={{ backgroundColor: "#15172B", color: "#FFFFFF" }}
        >
          <div className="space-y-2">
            <span className="w-10 h-10 rounded-xl bg-white/10 inline-flex items-center justify-center">
              <Mic className="w-5 h-5 text-[#A5B4FC]" aria-hidden="true" />
            </span>
            <h3 className="font-heading font-bold text-xl">Teach It Back</h3>
            <p className="text-sm text-[#B8BCD6]">
              Explain in English, Telugu, or both — never graded on accent.
            </p>
          </div>
          {/* Subtle animated voice waveform */}
          <div className="flex items-center gap-1.5 h-10" aria-hidden="true">
            {[16, 28, 38, 22, 34, 18, 26, 14].map((h, i) => (
              <motion.span
                key={i}
                className="w-1.5 rounded-full bg-[#8B5CF6]"
                animate={{ height: [h * 0.55, h, h * 0.55] }}
                transition={{ duration: 1.5, delay: i * 0.12, repeat: Infinity, ease: "easeInOut" }}
              />
            ))}
          </div>
        </Link>
      </div>
    </section>
  );
}
