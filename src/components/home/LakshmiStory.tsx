"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AudioPlayer } from "@/components/speech/AudioPlayer";

const STORY_STEPS = [
  {
    titleEn: "School in Telugu",
    titleTe: "తెలుగు మాధ్యమంలో పాఠశాల",
    copyEn: "Lakshmi grows up understanding force, friction, and motion effortlessly in Telugu.",
    copyTe: "లక్ష్మి బలం, ఘర్షణ మరియు చలనాన్ని తెలుగులో సులభంగా అర్థం చేసుకుంది.",
    accent: "#5B4CF0",
  },
  {
    titleEn: "Engineering in English",
    titleTe: "ఇంగ్లీష్‌లో ఇంజనీరింగ్",
    copyEn: "First semester arrives — every textbook problem suddenly shifts to dense English phrases.",
    copyTe: "మొదటి సెమిస్టర్‌లో పాఠ్యపుస్తక ప్రశ్నలు అన్నీ సంక్లిష్ట ఇంగ్లీష్‌లో కనిపిస్తాయి.",
    accent: "#8B5CF6",
  },
  {
    titleEn: "One wrong answer",
    titleTe: "ఒక తప్పు సమాధానం",
    copyEn: "She answers 8 m/s² on Newton’s 2nd Law. Traditional tests mark zero and move on.",
    copyTe: "ఆమె 8 మీ/సె² అని రాస్తుంది. సాధారణ పరీక్ష సున్నా మార్కులు ఇచ్చి ఆగిపోతుంది.",
    accent: "var(--vb-crimson)",
  },
  {
    titleEn: "Controlled check",
    titleTe: "నియంత్రిత తనిఖీ",
    copyEn: "We change one factor at a time — first Telugu, then English with a tiny term glossary.",
    copyTe: "ఒకేసారి ఒకే అంశాన్ని మారుస్తాము — ముందు తెలుగు, తరువాత పదార్థాలు మాత్రమే.",
    accent: "#4338CA",
  },
  {
    titleEn: "Right-sized bridge",
    titleTe: "అవసరమైన వంతెన మాత్రమే",
    copyEn: "She didn’t need re-teaching — just two words bridged: net force (ఫలిత బలం), friction (ఘర్షణ).",
    copyTe: "మళ్లీ పాఠం అవసరం లేదు — కేవలం రెండు పదాల వంతెన సరిపోయింది.",
    accent: "#5B4CF0",
  },
  {
    titleEn: "Independent solve",
    titleTe: "స్వతంత్ర పరిష్కారం",
    copyEn: "With new numbers in English and zero hints, Lakshmi solves it confidently on her own.",
    copyTe: "సూచనలు లేకుండా కొత్త ఇంగ్లీష్ ప్రశ్నను లక్ష్మి స్వయంగా సాధిస్తుంది.",
    accent: "var(--vb-sage)",
  },
];

export function LakshmiStory() {
  const [stepIdx, setStepIdx] = useState(0);
  const current = STORY_STEPS[stepIdx];
  const pct = ((stepIdx + 1) / STORY_STEPS.length) * 100;

  return (
    <section
      aria-labelledby="lakshmi-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24"
    >
      <div
        className="rounded-[32px] p-6 sm:p-10 lg:p-14 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center"
        style={{
          backgroundColor: "var(--vb-surface)",
          boxShadow: "var(--vb-shadow)",
        }}
      >
        {/* Left: Large editorial Lakshmi character illustration */}
        <div className="lg:col-span-5">
          <div
            className="rounded-[26px] overflow-hidden aspect-[4/4.6] relative"
            style={{ backgroundColor: "#EFEDFF" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/illustrations/lakshmi-story.jpg"
              alt="Lakshmi smiling warmly while holding her engineering notebook and pencil"
              className="w-full h-full object-cover object-top"
            />
          </div>
        </div>

        {/* Right: Progressive story + sleek progress bar + Prev / Next */}
        <div className="lg:col-span-7 space-y-7">
          <div className="space-y-3">
            <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
              Meet Lakshmi
            </p>
            <h2
              id="lakshmi-heading"
              className="font-heading font-extrabold text-[2rem] sm:text-[2.6rem] leading-[1.12]"
              style={{ color: "var(--vb-ink)" }}
            >
              Is she struggling with physics — or the language?
            </h2>
          </div>

          {/* Clean progress indicator (replaces 6 rectangular buttons) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-heading font-semibold" style={{ color: "var(--vb-ink-muted)" }}>
              <span>Chapter {stepIdx + 1} of {STORY_STEPS.length}</span>
              <div className="flex items-center gap-2" role="tablist" aria-label="Story chapters">
                {STORY_STEPS.map((st, idx) => (
                  <button
                    key={st.titleEn}
                    type="button"
                    role="tab"
                    aria-selected={idx === stepIdx}
                    aria-label={`Step ${idx + 1}: ${st.titleEn}`}
                    onClick={() => setStepIdx(idx)}
                    className="h-2.5 rounded-full transition-all cursor-pointer"
                    style={{
                      width: idx === stepIdx ? "28px" : "10px",
                      backgroundColor: idx <= stepIdx ? current.accent : "var(--vb-border-strong)",
                    }}
                  />
                ))}
              </div>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
              <motion.div
                className="h-full rounded-full"
                animate={{ width: `${pct}%`, backgroundColor: current.accent }}
                transition={{ duration: 0.28 }}
              />
            </div>
          </div>

          <div className="min-h-[150px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={stepIdx}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <h3 className="font-heading font-bold text-2xl sm:text-3xl" style={{ color: "var(--vb-ink)" }}>
                  {current.titleEn}
                </h3>
                <p className="font-telugu text-base font-semibold" lang="te" style={{ color: "var(--vb-primary)" }}>
                  {current.titleTe}
                </p>
                <p className="text-[17px] leading-relaxed max-w-[50ch]" style={{ color: "var(--vb-ink)" }}>
                  {current.copyEn}
                </p>
                <p className="font-telugu text-[15px] leading-relaxed max-w-[52ch]" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                  {current.copyTe}
                </p>
                <div className="pt-1 max-w-lg">
                  <AudioPlayer
                    compact
                    label={`Chapter ${stepIdx + 1}`}
                    textEn={`${current.titleEn}. ${current.copyEn}`}
                    textTe={`${current.titleTe}. ${current.copyTe}`}
                    textMixed={`${current.copyTe} ${current.copyEn}`}
                    allowExplainMode={false}
                  />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="vb-btn-secondary"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Previous
            </button>
            {stepIdx < STORY_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(STORY_STEPS.length - 1, i + 1))}
                className="vb-btn-primary"
              >
                Next
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <Link href="/compare?mode=guided&focus=lakshmi" className="vb-btn-primary">
                Try Lakshmi’s diagnosis
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
