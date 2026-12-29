"use client";

import React from "react";
import { motion } from "framer-motion";

const STEPS = [
  {
    num: "01",
    title: "Find the barrier",
    desc: "We change one factor at a time — language, words, visuals, or concept — to spot what actually caused the slip.",
    bg: "var(--vb-lavender)",
    accent: "#5B4CF0",
    art: (
      <svg viewBox="0 0 120 84" className="w-28 h-20" aria-hidden="true">
        <rect x="14" y="18" width="44" height="50" rx="10" fill="#FFFFFF" stroke="#CFD3E7" strokeWidth="2" />
        <rect x="24" y="30" width="24" height="6" rx="3" fill="#EFEDFF" />
        <rect x="24" y="42" width="18" height="6" rx="3" fill="#EFEDFF" />
        <circle cx="72" cy="40" r="20" fill="#FFFFFF" stroke="#5B4CF0" strokeWidth="4" />
        <circle cx="72" cy="40" r="9" fill="#EFEDFF" />
        <line x1="87" y1="55" x2="102" y2="70" stroke="#5B4CF0" strokeWidth="5.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    num: "02",
    title: "Learn your way",
    desc: "Get bilingual terminology, interactive simulations, or visual force diagrams matched strictly to what you need.",
    bg: "var(--vb-peach)",
    accent: "#8B5CF6",
    art: (
      <svg viewBox="0 0 120 84" className="w-28 h-20" aria-hidden="true">
        <rect x="12" y="20" width="44" height="44" rx="12" fill="#FFFFFF" stroke="#8B5CF6" strokeWidth="2.5" />
        <text x="34" y="46" textAnchor="middle" fontSize="14" fontWeight="800" fill="#5B4CF0">EN</text>
        <rect x="64" y="20" width="44" height="44" rx="12" fill="#5B4CF0" />
        <text x="86" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="#FFFFFF">తె</text>
        <path d="M51 35 C58 28, 62 28, 69 35" stroke="#15172B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M69 50 C62 57, 58 57, 51 50" stroke="#15172B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      </svg>
    ),
  },
  {
    num: "03",
    title: "Try independently",
    desc: "Solve a fresh problem with new numbers and no hints to confirm genuine understanding that sticks.",
    bg: "var(--vb-mint)",
    accent: "#087F5B",
    art: (
      <svg viewBox="0 0 120 84" className="w-28 h-20" aria-hidden="true">
        <circle cx="60" cy="42" r="28" fill="#FFFFFF" stroke="#087F5B" strokeWidth="3.5" />
        <circle cx="60" cy="42" r="19" fill="#DDF8EF" />
        <path d="M50 42 L57 49 L71 34" stroke="#087F5B" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="96" cy="20" r="5" fill="#5B4CF0" />
        <circle cx="24" cy="64" r="4" fill="#8B5CF6" />
      </svg>
    ),
  },
];

export function HowItWorks() {
  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-20 lg:py-24"
    >
      <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
        <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
          How it works
        </p>
        <h2
          id="how-it-works-heading"
          className="font-heading font-extrabold text-[2.1rem] sm:text-[2.65rem] leading-[1.1]"
          style={{ color: "var(--vb-ink)" }}
        >
          Diagnose before teaching.
        </h2>
      </div>

      <div className="relative">
        {/* Curved dotted path connecting all 3 steps on desktop */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 120"
          fill="none"
          className="hidden md:block absolute top-14 left-0 w-full h-24 pointer-events-none"
        >
          <path
            d="M170 60 C 290 10, 380 110, 500 60 C 620 10, 710 110, 830 60"
            stroke="#C7C3F7"
            strokeWidth="3"
            strokeDasharray="7 8"
            strokeLinecap="round"
          />
        </svg>

        <div className="relative z-10 grid md:grid-cols-3 gap-8">
          {STEPS.map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.35, delay: i * 0.08 }}
              className="flex flex-col items-center text-center space-y-4"
            >
              <div
                className="w-40 h-28 rounded-[24px] flex items-center justify-center relative"
                style={{
                  backgroundColor: step.bg,
                  boxShadow: "0 10px 28px -16px rgba(21,23,43,0.16)",
                }}
              >
                <span
                  className="absolute -top-2.5 -left-2.5 w-8 h-8 rounded-full font-heading text-xs font-extrabold flex items-center justify-center text-white"
                  style={{ backgroundColor: step.accent }}
                >
                  {step.num}
                </span>
                {step.art}
              </div>
              <h3 className="font-heading font-bold text-xl" style={{ color: "var(--vb-ink)" }}>
                {step.title}
              </h3>
              <p className="text-[16px] leading-relaxed max-w-[30ch]" style={{ color: "var(--vb-ink-muted)" }}>
                {step.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
