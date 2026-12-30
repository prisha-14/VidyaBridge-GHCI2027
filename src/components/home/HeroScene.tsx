"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";
import { STUDENT_ART, type StudentName } from "@/components/brand/StudentAvatar";

interface HeroStudent {
  name: StudentName;
  tagline: string;
  reasoning: string;
  reasoningTe?: string;
  posClass: string;
  delay: string;
  href: string;
}

const HERO_STUDENTS: HeroStudent[] = [
  {
    name: "Lakshmi",
    tagline: "Telugu-medium schooling",
    reasoning: "“I wasn’t sure what ‘net force’ and ‘friction’ meant in English, so I added both numbers.”",
    reasoningTe: "“‘net force’, ‘friction’ అర్థం కాలేదు, అందుకే రెండూ కలిపాను.”",
    posClass: "top-0 left-0",
    delay: "0s",
    href: "/compare?mode=guided&focus=lakshmi",
  },
  {
    name: "Rahul",
    tagline: "English-medium schooling",
    reasoning: "“I added 30 + 10 = 40 and divided by 5 kg to get 8 m/s².”",
    posClass: "top-0 right-0",
    delay: "0.9s",
    href: "/compare?mode=guided&focus=rahul",
  },
  {
    name: "Priya",
    tagline: "Bilingual schooling",
    reasoning: "“It’s hard to picture which direction each force pulls just from the paragraph.”",
    posClass: "bottom-0 left-0",
    delay: "1.6s",
    href: "/compare?mode=guided&focus=priya",
  },
  {
    name: "Ananya",
    tagline: "Mixed classroom cues",
    reasoning: "“I narrowed it down and guessed between 6 and 8 m/s².”",
    posClass: "bottom-0 right-0",
    delay: "0.5s",
    href: "/compare?mode=guided&focus=ananya",
  },
];

export function HeroScene() {
  const [selected, setSelected] = useState<StudentName | null>(null);
  const activeStudent = HERO_STUDENTS.find((s) => s.name === selected) ?? null;

  return (
    <div
      className="relative rounded-[28px] p-5 sm:p-7 overflow-hidden"
      style={{
        backgroundColor: "var(--vb-lavender)",
        boxShadow: "0 18px 48px -20px rgba(91, 76, 240, 0.22)",
      }}
    >
      {/* Subtle geometric grid texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in srgb, var(--vb-primary) 22%, transparent) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />

      <div className="relative z-10 flex flex-col gap-5">
        {/* Top row: Lakshmi & Rahul */}
        <div className="grid grid-cols-2 gap-3 sm:gap-5 items-end">
          {HERO_STUDENTS.slice(0, 2).map((s) => {
            const art = STUDENT_ART[s.name];
            const isActive = selected === s.name;
            return (
              <motion.button
                key={s.name}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelected(isActive ? null : s.name)}
                aria-pressed={isActive}
                className="group relative flex flex-col items-center cursor-pointer focus-visible:rounded-2xl"
              >
                {/* Floating speech bubble */}
                <span
                  className="vb-float mb-2 inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs sm:text-sm font-heading font-bold shadow-sm"
                  style={{
                    animationDelay: s.delay,
                    backgroundColor: "var(--vb-surface)",
                    color: "var(--vb-crimson)",
                    boxShadow: "0 6px 16px -6px rgba(21,23,43,0.16)",
                  }}
                >
                  8 m/s²
                </span>
                <div
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden transition-shadow"
                  style={{
                    backgroundColor: art.bg,
                    boxShadow: isActive
                      ? `0 0 0 3px ${art.ring}, 0 12px 24px -8px rgba(21,23,43,0.2)`
                      : "0 10px 24px -10px rgba(21,23,43,0.18)",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={art.src}
                    alt={art.label}
                    className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <span
                  className="mt-2 font-heading font-bold text-sm"
                  style={{ color: "var(--vb-ink)" }}
                >
                  {s.name}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Center: Illustrated Physics Cart with Opposing Force Arrows */}
        <div
          className="rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col items-center gap-1"
          style={{
            backgroundColor: "var(--vb-surface)",
            boxShadow: "0 10px 28px -12px rgba(21,23,43,0.14)",
          }}
        >
          <svg
            viewBox="0 0 420 96"
            className="w-full h-auto max-w-[420px]"
            role="img"
            aria-label="A 5 kg cart pushed with 30 N right and opposed by 10 N friction left"
          >
            {/* Track line */}
            <line x1="20" y1="82" x2="400" y2="82" stroke="#CFD3E7" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 6" />

            {/* Left friction arrow (10 N) */}
            <motion.g
              animate={{ x: [0, -3, 0] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
            >
              <line x1="164" y1="48" x2="96" y2="48" stroke="var(--vb-crimson)" strokeWidth="4.5" strokeLinecap="round" />
              <polygon points="96,48 110,40 110,56" fill="var(--vb-crimson)" />
              <text x="128" y="34" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--vb-crimson)">
                10 N friction
              </text>
            </motion.g>

            {/* Right push arrow (30 N) */}
            <motion.g
              animate={{ x: [0, 4, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            >
              <line x1="256" y1="48" x2="356" y2="48" stroke="var(--vb-sage)" strokeWidth="4.5" strokeLinecap="round" />
              <polygon points="356,48 342,40 342,56" fill="var(--vb-sage)" />
              <text x="308" y="34" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--vb-sage)">
                30 N push
              </text>
            </motion.g>

            {/* Cart */}
            <rect x="166" y="24" width="88" height="44" rx="12" fill="#5B4CF0" />
            <rect x="174" y="30" width="72" height="10" rx="4" fill="#8B5CF6" opacity="0.55" />
            <text x="210" y="55" textAnchor="middle" fontSize="16" fontWeight="800" fill="#FFFFFF">
              5 kg
            </text>
            <circle cx="184" cy="73" r="8" fill="#15172B" />
            <circle cx="184" cy="73" r="3" fill="#EFEDFF" />
            <circle cx="236" cy="73" r="8" fill="#15172B" />
            <circle cx="236" cy="73" r="3" fill="#EFEDFF" />
          </svg>
          <p className="text-xs font-medium text-center" style={{ color: "var(--vb-ink-muted)" }}>
            Same physics question. Click any student to see their reasoning.
          </p>
        </div>

        {/* Bottom row: Priya & Ananya */}
        <div className="grid grid-cols-2 gap-3 sm:gap-5 items-start">
          {HERO_STUDENTS.slice(2, 4).map((s) => {
            const art = STUDENT_ART[s.name];
            const isActive = selected === s.name;
            return (
              <motion.button
                key={s.name}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelected(isActive ? null : s.name)}
                aria-pressed={isActive}
                className="group relative flex flex-col items-center cursor-pointer focus-visible:rounded-2xl"
              >
                <div
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden transition-shadow"
                  style={{
                    backgroundColor: art.bg,
                    boxShadow: isActive
                      ? `0 0 0 3px ${art.ring}, 0 12px 24px -8px rgba(21,23,43,0.2)`
                      : "0 10px 24px -10px rgba(21,23,43,0.18)",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={art.src}
                    alt={art.label}
                    className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <span
                  className="mt-2 font-heading font-bold text-sm"
                  style={{ color: "var(--vb-ink)" }}
                >
                  {s.name}
                </span>
                <span
                  className="vb-float mt-1 inline-flex items-center px-3 py-1 rounded-full text-xs sm:text-sm font-heading font-bold"
                  style={{
                    animationDelay: s.delay,
                    backgroundColor: "var(--vb-surface)",
                    color: "var(--vb-crimson)",
                    boxShadow: "0 6px 16px -6px rgba(21,23,43,0.16)",
                  }}
                >
                  8 m/s²
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Interactive student reasoning drawer inside hero */}
        <AnimatePresence mode="wait">
          {activeStudent && (
            <motion.div
              key={activeStudent.name}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl p-4 sm:p-5 space-y-2.5"
              style={{
                backgroundColor: "var(--vb-surface)",
                boxShadow: "var(--vb-shadow-lg)",
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-heading font-bold text-base" style={{ color: "var(--vb-ink)" }}>
                    {activeStudent.name}
                  </p>
                  <p className="text-xs font-medium" style={{ color: "var(--vb-ink-muted)" }}>
                    {activeStudent.tagline}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-1.5 rounded-lg cursor-pointer"
                  style={{ color: "var(--vb-ink-muted)", backgroundColor: "var(--vb-surface-muted)" }}
                  aria-label="Close reasoning preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: "var(--vb-ink)" }}>
                {activeStudent.reasoning}
              </p>
              {activeStudent.reasoningTe && (
                <p className="font-telugu text-sm" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                  {activeStudent.reasoningTe}
                </p>
              )}
              <Link
                href={activeStudent.href}
                className="inline-flex items-center gap-1.5 text-sm font-heading font-semibold pt-1"
                style={{ color: "var(--vb-primary)" }}
              >
                <span>Follow {activeStudent.name}’s diagnosis</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
