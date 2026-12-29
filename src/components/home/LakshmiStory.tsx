"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, HelpCircle, Layers, Languages, ShieldCheck } from "lucide-react";

interface StoryStep {
  id: string;
  tag: string;
  titleEn: string;
  titleTe: string;
  captionEn: string;
  captionTe: string;
  color: string;
  bg: string;
  icon: typeof BookOpen;
  illustration: "telugu_school" | "english_college" | "wrong_answer" | "probe" | "intervention" | "reassess";
}

const STEPS: StoryStep[] = [
  {
    id: "school",
    tag: "01",
    titleEn: "School in Telugu",
    titleTe: "తెలుగు మాధ్యమంలో పాఠశాల విద్య",
    captionEn: "Lakshmi learns force, friction, and motion clearly in Telugu.",
    captionTe: "లక్ష్మి బలం, ఘర్షణ మరియు చలనాన్ని తెలుగులో స్పష్టంగా నేర్చుకుంటుంది.",
    color: "#BE5424",
    bg: "#FDF1EA",
    icon: BookOpen,
    illustration: "telugu_school",
  },
  {
    id: "college",
    tag: "02",
    titleEn: "Engineering in English",
    titleTe: "ఇంగ్లీష్ మాధ్యమంలో ఇంజనీరింగ్",
    captionEn: "Suddenly every textbook sentence and exam prompt shifts to dense English.",
    captionTe: "అకస్మాత్తుగా పాఠ్యపుస్తకాలు, పరీక్షా ప్రశ్నలు అన్నీ ఇంగ్లీష్‌లో కనిపిస్తాయి.",
    color: "#2453A6",
    bg: "#EAF0FB",
    icon: Layers,
    illustration: "english_college",
  },
  {
    id: "wrong",
    tag: "03",
    titleEn: "Incorrect Physics Answer",
    titleTe: "తప్పు భౌతికశాస్త్ర సమాధానం",
    captionEn: "She answers 8 m/s² on Newton’s 2nd Law — marked zero with no reason why.",
    captionTe: "న్యూటన్ 2వ నియమం ప్రశ్నకు 8 మీ/సె² అని రాస్తుంది — సున్నా మార్కులు.",
    color: "#B42318",
    bg: "#FEE4E2",
    icon: HelpCircle,
    illustration: "wrong_answer",
  },
  {
    id: "diagnose",
    tag: "04",
    titleEn: "Diagnostic Investigation",
    titleTe: "నిర్ధారణ తనిఖీలు",
    captionEn: "One controlled factor changes at a time: Telugu parallel, then glossary-only English.",
    captionTe: "ఒకేసారి ఒకే అంశాన్ని మార్చి పరీక్షిస్తాము: తెలుగు ప్రశ్న, తరువాత పదార్థాలు మాత్రమే.",
    color: "#15233B",
    bg: "#F2EFE9",
    icon: Languages,
    illustration: "probe",
  },
  {
    id: "support",
    tag: "05",
    titleEn: "Personalised Intervention",
    titleTe: "వ్యక్తిగత అభ్యాస సహాయం",
    captionEn: "VidyaBridge bridges just the terms she needs: net force ↔ ఫలిత బలం, friction ↔ ఘర్షణ.",
    captionTe: "ఆమెకు అవసరమైన పదాల వంతెన మాత్రమే అందిస్తాము: net force ↔ ఫలిత బలం.",
    color: "#BE5424",
    bg: "#FDF1EA",
    icon: CheckCircle2,
    illustration: "intervention",
  },
  {
    id: "reassess",
    tag: "06",
    titleEn: "Independent English Solve",
    titleTe: "స్వతంత్ర ఇంగ్లీష్ పరిష్కారం",
    captionEn: "Given fresh numbers in English with zero hints, Lakshmi solves it independently.",
    captionTe: "సూచనలు లేకుండా కొత్త సంఖ్యలతో ఇచ్చిన ఇంగ్లీష్ ప్రశ్నను స్వతంత్రంగా సాధిస్తుంది.",
    color: "#087F68",
    bg: "#E6F5F1",
    icon: ShieldCheck,
    illustration: "reassess",
  },
];

function StoryIllustration({ kind }: { kind: StoryStep["illustration"] }) {
  return (
    <svg
      viewBox="0 0 280 120"
      className="w-full max-w-[280px] h-auto mx-auto"
      aria-hidden="true"
    >
      {kind === "telugu_school" && (
        <g>
          <rect x="20" y="18" width="240" height="84" rx="14" fill="#FDF1EA" stroke="#BE5424" strokeWidth="2" />
          <rect x="44" y="34" width="84" height="52" rx="6" fill="#FFFFFF" stroke="#BE5424" strokeWidth="1.5" />
          <text x="86" y="56" textAnchor="middle" fontSize="13" fontWeight="700" fill="#BE5424">బలం</text>
          <text x="86" y="74" textAnchor="middle" fontSize="10" fill="#475569">ఘర్షణ · త్వరణం</text>
          <path d="M148 60h76" stroke="#087F68" strokeWidth="3" strokeDasharray="4 3" />
          <circle cx="186" cy="60" r="16" fill="#E6F5F1" stroke="#087F68" strokeWidth="2" />
          <text x="186" y="65" textAnchor="middle" fontSize="13" fontWeight="700" fill="#087F68">✓</text>
        </g>
      )}
      {kind === "english_college" && (
        <g>
          <rect x="20" y="18" width="240" height="84" rx="14" fill="#EAF0FB" stroke="#2453A6" strokeWidth="2" />
          <rect x="38" y="32" width="136" height="56" rx="6" fill="#FFFFFF" stroke="#2453A6" strokeWidth="1.5" />
          <text x="48" y="50" fontSize="10" fontWeight="700" fill="#15233B">“net external force”</text>
          <text x="48" y="64" fontSize="10" fill="#475569">“kinetic friction acts”</text>
          <text x="48" y="78" fontSize="10" fill="#475569">“opposite direction”</text>
          <circle cx="212" cy="60" r="18" fill="#FEF3C7" stroke="#9A5205" strokeWidth="2" />
          <text x="212" y="65" textAnchor="middle" fontSize="16" fontWeight="700" fill="#9A5205">?</text>
        </g>
      )}
      {kind === "wrong_answer" && (
        <g>
          <rect x="20" y="18" width="240" height="84" rx="14" fill="#FEE4E2" stroke="#B42318" strokeWidth="2" />
          <rect x="44" y="34" width="110" height="52" rx="8" fill="#FFFFFF" stroke="#B42318" strokeWidth="1.5" />
          <text x="99" y="58" textAnchor="middle" fontSize="16" fontWeight="700" fill="#B42318">8 m/s²</text>
          <text x="99" y="74" textAnchor="middle" fontSize="10" fill="#475569">(30 + 10) / 5</text>
          <rect x="170" y="42" width="70" height="36" rx="8" fill="#B42318" />
          <text x="205" y="64" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">0 / 1</text>
        </g>
      )}
      {kind === "probe" && (
        <g>
          <rect x="20" y="18" width="240" height="84" rx="14" fill="#F2EFE9" stroke="#15233B" strokeWidth="2" />
          <rect x="38" y="34" width="88" height="24" rx="6" fill="#FFFFFF" stroke="#BE5424" strokeWidth="1.5" />
          <text x="82" y="50" textAnchor="middle" fontSize="10" fontWeight="700" fill="#BE5424">EN → తెలుగు ✓</text>
          <rect x="150" y="34" width="90" height="24" rx="6" fill="#FFFFFF" stroke="#2453A6" strokeWidth="1.5" />
          <text x="195" y="50" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2453A6">Glossary only ✓</text>
          <path d="M126 46h24" stroke="#15233B" strokeWidth="2" />
          <text x="140" y="84" textAnchor="middle" fontSize="10" fontWeight="600" fill="#15233B">1 controlled change per check</text>
        </g>
      )}
      {kind === "intervention" && (
        <g>
          <rect x="20" y="18" width="240" height="84" rx="14" fill="#FDF1EA" stroke="#BE5424" strokeWidth="2" />
          <rect x="36" y="36" width="90" height="46" rx="8" fill="#FFFFFF" stroke="#2453A6" strokeWidth="1.5" />
          <text x="81" y="57" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2453A6">net force</text>
          <text x="81" y="72" textAnchor="middle" fontSize="10" fill="#475569">friction</text>
          <path d="M128 59h24" stroke="#BE5424" strokeWidth="2.5" />
          <rect x="154" y="36" width="90" height="46" rx="8" fill="#FFFFFF" stroke="#BE5424" strokeWidth="1.5" />
          <text x="199" y="57" textAnchor="middle" fontSize="11" fontWeight="700" fill="#BE5424">ఫలిత బలం</text>
          <text x="199" y="72" textAnchor="middle" fontSize="10" fill="#475569">ఘర్షణ</text>
        </g>
      )}
      {kind === "reassess" && (
        <g>
          <rect x="20" y="18" width="240" height="84" rx="14" fill="#E6F5F1" stroke="#087F68" strokeWidth="2" />
          <text x="140" y="45" textAnchor="middle" fontSize="10" fill="#15233B">Fresh English · 8 kg, 50 N, 18 N</text>
          <rect x="82" y="54" width="116" height="32" rx="8" fill="#087F68" />
          <text x="140" y="75" textAnchor="middle" fontSize="13" fontWeight="700" fill="#FFFFFF">4 m/s²  ✓  1 / 1</text>
        </g>
      )}
    </svg>
  );
}

export function LakshmiStory() {
  const [stepIdx, setStepIdx] = useState(0);
  const current = STEPS[stepIdx];

  return (
    <section
      aria-labelledby="lakshmi-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-[65ch]">
          <span
            className="vb-badge border"
            style={{
              backgroundColor: "var(--vb-terracotta-soft)",
              color: "var(--vb-terracotta)",
              borderColor: "color-mix(in srgb, var(--vb-terracotta) 35%, transparent)",
            }}
          >
            Illustrative Learner Scenario (Simulated)
          </span>
          <h2 id="lakshmi-heading" className="font-editorial text-3xl sm:text-4xl font-medium">
            Meet Lakshmi.
          </h2>
          <p className="text-sm sm:text-base" style={{ color: "var(--vb-ink-muted)" }}>
            Lakshmi studied in Telugu throughout school. Now she studies engineering physics in English.
            <span className="block font-telugu mt-0.5 text-sm" lang="te" style={{ color: "var(--vb-terracotta)" }}>
              లక్ష్మి పాఠశాల విద్య తెలుగులో పూర్తి చేసింది. ఇప్పుడు ఇంజనీరింగ్ భౌతికశాస్త్రం ఇంగ్లీష్‌లో చదువుతోంది.
            </span>
          </p>
        </div>

        <p
          className="font-editorial italic text-base sm:text-lg max-w-[34ch] vb-paper-margin"
          style={{ color: "var(--vb-ink)" }}
        >
          “Is Lakshmi struggling with physics, or with the language used to teach it?”
        </p>
      </div>

      {/* Horizontal clickable step bar */}
      <ol
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
        aria-label="Lakshmi's diagnostic journey steps"
      >
        {STEPS.map((st, idx) => {
          const active = idx === stepIdx;
          const past = idx < stepIdx;
          const Icon = st.icon;
          return (
            <li key={st.id}>
              <button
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-current={active ? "step" : undefined}
                className="w-full text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1 h-full"
                style={{
                  borderColor: active ? st.color : "var(--vb-border)",
                  backgroundColor: active ? st.bg : past ? "var(--vb-sage-soft)" : "var(--vb-surface)",
                }}
              >
                <div className="flex items-center justify-between text-[11px] font-mono-tech">
                  <span style={{ color: active ? st.color : "var(--vb-ink-muted)" }}>{st.tag}</span>
                  <Icon className="w-3.5 h-3.5" style={{ color: active ? st.color : past ? "var(--vb-sage)" : "var(--vb-ink-muted)" }} aria-hidden="true" />
                </div>
                <div className="text-xs font-semibold leading-snug" style={{ color: "#15233B" }}>
                  {st.titleEn}
                </div>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Active story panel */}
      <div className="vb-card p-6 sm:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="grid md:grid-cols-12 gap-6 items-center"
          >
            <div className="md:col-span-5">
              <StoryIllustration kind={current.illustration} />
            </div>
            <div className="md:col-span-7 space-y-3">
              <span className="font-mono-tech text-xs font-semibold" style={{ color: current.color }}>
                Step {stepIdx + 1} of {STEPS.length}
              </span>
              <h3 className="font-editorial text-2xl sm:text-3xl font-medium">
                {current.titleEn}
              </h3>
              <p className="font-telugu text-base font-medium" lang="te" style={{ color: "var(--vb-terracotta)" }}>
                {current.titleTe}
              </p>
              <p className="text-sm sm:text-base leading-relaxed">{current.captionEn}</p>
              <p className="font-telugu text-sm leading-relaxed" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                {current.captionTe}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={stepIdx === 0}
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="vb-btn-secondary text-sm disabled:opacity-40"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Previous
                </button>
                {stepIdx < STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
                    className="vb-btn-primary text-sm"
                  >
                    <span>Next Step</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <Link href="/compare?mode=guided" className="vb-btn-primary text-sm">
                    <span>Run Lakshmi’s Live Diagnosis</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
