"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { DEMO_PERSONAS } from "@/lib/data/seed";
import { BARRIER_META, VARIANT_LABELS } from "@/lib/constants/barriers";
import { formatPct } from "@/lib/utils";
import type { AttemptEvent, DiagnosticSession, QuestionTemplate } from "@/types/domain";
import { StudentAvatar } from "@/components/brand/StudentAvatar";
import { BeliefStateBars, BarrierIcon } from "@/components/diagnostic/BeliefStateBars";
import { WhyThisDiagnosis } from "@/components/diagnostic/WhyThisDiagnosis";
import { WhatIfLab } from "@/components/diagnostic/WhatIfLab";

interface ProbeDetail {
  variantType: string;
  label: string;
  changed: string;
  constant: string;
  promptPreview?: string;
  response: string;
  passed: boolean;
  evidenceNote: string;
}

interface RunResult {
  personaName: string;
  roleSummaryEn: string;
  roleSummaryTe: string;
  reassessmentQuestion?: QuestionTemplate | null;
  reassessmentDone?: boolean;
  session: DiagnosticSession;
  attempts: AttemptEvent[];
  probesUsed: ProbeDetail[];
}

const STEPS = [
  { num: 1, title: "Question" },
  { num: 2, title: "Investigation" },
  { num: 3, title: "Discovery" },
  { num: 4, title: "Personalised Help" },
  { num: 5, title: "Reassessment" },
];

const PLAIN_OUTCOMES: Record<string, string> = {
  Lakshmi: "Lakshmi understands the physics. Some English technical terms may be getting in her way.",
  Rahul: "Rahul read the question clearly. His idea of opposing forces needs a quick visual reset.",
  Priya: "Priya grasps the physics concepts. Turning the words into a free-body diagram unlocks the answer.",
  Ananya: "Ananya’s responses point in different directions — so we pause and invite a teacher to review instead of guessing.",
};

const INTERVENTIONS: Record<string, { title: string; desc: string; cta: string; href: string; bg: string }> = {
  Lakshmi: {
    title: "Bilingual Term Bridge",
    desc: "Quick EN ↔ తెలుగు flashcards for just the missing words: net force (ఫలిత బలం) and friction (ఘర్షణ).",
    cta: "Open Glossary",
    href: "/learn?tab=glossary",
    bg: "var(--vb-lavender)",
  },
  Rahul: {
    title: "Interactive Force Playground",
    desc: "Push an autorickshaw with opposing friction so subtracting forces becomes intuitive.",
    cta: "Open Playground",
    href: "/playground",
    bg: "var(--vb-mint)",
  },
  Priya: {
    title: "Visual Free-Body Builder",
    desc: "Convert word problems directly into left and right force arrows before calculating.",
    cta: "Open Playground",
    href: "/playground",
    bg: "var(--vb-lavender)",
  },
  Ananya: {
    title: "Teacher Review Escalation",
    desc: "We share her responses and uncertainty note with a teacher rather than forcing a guess.",
    cta: "Open Teacher View",
    href: "/teacher",
    bg: "var(--vb-peach)",
  },
};

function CompareDemoInner() {
  const searchParams = useSearchParams();
  const paramMode = searchParams.get("mode");
  const paramFocus = searchParams.get("focus");
  const initialMode =
    paramMode === "explore"
      ? "explore"
      : paramMode === "whatif"
        ? "whatif"
        : "guided";

  const [mode, setMode] = useState<"guided" | "explore" | "whatif">(initialMode);
  const [step, setStep] = useState<number>(1);
  const [autoplay, setAutoplay] = useState<boolean>(searchParams.get("autoplay") === "1");
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<RunResult[]>([]);
  const [selectedName, setSelectedName] = useState<string>(
    DEMO_PERSONAS.find((p) => p.displayName.toLowerCase().includes((paramFocus ?? "").toLowerCase()))?.displayName ??
      DEMO_PERSONAS[0].displayName
  );
  const [activeProbeIdx, setActiveProbeIdx] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const runPersonaThroughLiveEngine = useCallback(
    async (persona: (typeof DEMO_PERSONAS)[number]): Promise<RunResult> => {
      const startRes = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learnerId: persona.learnerId,
          lessonId: "lesson_newton_2nd",
          mode: "demo_walkthrough",
        }),
      });
      if (!startRes.ok) throw new Error(`Could not start diagnostic session for ${persona.displayName}`);
      const started = (await startRes.json()) as {
        session: DiagnosticSession;
        baseQuestion: QuestionTemplate;
      };

      let currentSession = started.session;
      let currentQ: QuestionTemplate | null = started.baseQuestion;
      const collectedAttempts: AttemptEvent[] = [];
      const probesUsed: ProbeDetail[] = [];

      const baseRes = await fetch(`/api/sessions/${currentSession.id}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: currentQ.id,
          stage: "baseline",
          selectedOptionId: persona.baselineOptionId,
          confidenceRating: persona.baselineConfidence,
          reasoningText: persona.baselineReasoning,
          reasoningLang: persona.baselineReasoningLang,
          useLiveAiVariants: false,
        }),
      });
      const baseData = (await baseRes.json()) as {
        attempt: AttemptEvent;
        session: DiagnosticSession;
        nextProbe: QuestionTemplate | null;
      };
      collectedAttempts.push(baseData.attempt);
      currentSession = baseData.session;
      currentQ = baseData.nextProbe;

      let guard = 0;
      let reassessmentQuestion: QuestionTemplate | null = null;
      while (currentSession.status === "probing" && currentQ && guard < 4) {
        guard++;
        const scripted = persona.probeResponses[currentQ.variantType] ?? {
          optionId: "opt_b",
          reasoning: "Unsure on this version.",
          reasoningLang: "en" as const,
          confidence: 2 as const,
        };
        const probeRes = await fetch(`/api/sessions/${currentSession.id}/attempt`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId: currentQ.id,
            stage: "probe",
            selectedOptionId: scripted.optionId,
            confidenceRating: scripted.confidence,
            reasoningText: scripted.reasoning,
            reasoningLang: scripted.reasoningLang,
            useLiveAiVariants: false,
          }),
        });
        const probeData = (await probeRes.json()) as {
          attempt: AttemptEvent;
          session: DiagnosticSession;
          nextProbe: QuestionTemplate | null;
          reassessmentQuestion: QuestionTemplate | null;
        };
        collectedAttempts.push(probeData.attempt);
        const latestHistory = probeData.session.beliefState.history.at(-1);
        probesUsed.push({
          variantType: currentQ.variantType,
          label: VARIANT_LABELS[currentQ.variantType]?.labelEn ?? currentQ.variantType,
          changed: VARIANT_LABELS[currentQ.variantType]?.singleChange ?? currentQ.variantType,
          constant: "Same 5 kg cart, 30 N right, 10 N left, correct answer 4 m/s².",
          promptPreview: currentQ.stemEn,
          response: scripted.reasoning,
          passed: probeData.attempt.isCorrect,
          evidenceNote: latestHistory?.deltaNote ?? "",
        });
        currentSession = probeData.session;
        currentQ = probeData.nextProbe;
        if (probeData.reassessmentQuestion) {
          reassessmentQuestion = probeData.reassessmentQuestion;
        }
      }

      return {
        personaName: persona.displayName,
        roleSummaryEn: persona.roleSummaryEn,
        roleSummaryTe: persona.roleSummaryTe,
        reassessmentQuestion,
        session: currentSession,
        attempts: collectedAttempts,
        probesUsed,
      };
    },
    []
  );

  const handleRunAll = async () => {
    setRunning(true);
    setError(null);
    setResults([]);
    setActiveProbeIdx(0);
    try {
      const next: RunResult[] = [];
      for (const p of DEMO_PERSONAS) {
        const res = await runPersonaThroughLiveEngine(p);
        next.push(res);
        setResults([...next]);
      }
      setStep((s) => (s === 1 ? 2 : s));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run the demo right now.");
    } finally {
      setRunning(false);
    }
  };

  const handleRunAllRef = useRef(handleRunAll);
  useEffect(() => {
    handleRunAllRef.current = handleRunAll;
  });

  const handleRunOne = async (persona: (typeof DEMO_PERSONAS)[number]) => {
    setSelectedName(persona.displayName);
    setActiveProbeIdx(0);
    setRunning(true);
    setError(null);
    try {
      const res = await runPersonaThroughLiveEngine(persona);
      setResults((prev) => {
        const filtered = prev.filter((r) => r.personaName !== res.personaName);
        return [...filtered, res];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run scenario.");
    } finally {
      setRunning(false);
    }
  };

  const handleReassess = async (personaName: string) => {
    const idx = results.findIndex((r) => r.personaName === personaName);
    const item = results[idx];
    const reQ = item?.reassessmentQuestion;
    if (!item || !reQ || item.reassessmentDone) return;
    const res = await fetch(`/api/sessions/${item.session.id}/attempt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: reQ.id,
        stage: "reassessment",
        selectedOptionId: reQ.correctOptionId,
        confidenceRating: 5,
        reasoningText: "Simulated independent English solve after matched support.",
        reasoningLang: "en",
        useLiveAiVariants: false,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { session: DiagnosticSession };
      setResults((prev) =>
        prev.map((r, i) => (i === idx ? { ...r, session: data.session, reassessmentDone: true } : r))
      );
    }
  };

  useEffect(() => {
    if (!autoplay || mode !== "guided") return;
    if (step === 1 && results.length === 0 && !running) {
      const t = setTimeout(() => {
        void handleRunAllRef.current();
      }, 0);
      return () => clearTimeout(t);
    }
    if (step >= 5) {
      const t = setTimeout(() => setAutoplay(false), 0);
      return () => clearTimeout(t);
    }
    const timer = setTimeout(() => {
      setStep((s) => Math.min(5, s + 1));
    }, 4500);
    return () => clearTimeout(timer);
  }, [autoplay, mode, results.length, running, step]);

  const activePersona = DEMO_PERSONAS.find((p) => p.displayName === selectedName) ?? DEMO_PERSONAS[0];
  const activeResult = results.find((r) => r.personaName === selectedName) ?? null;
  const activeKey = activePersona.displayName.split(" ")[0];
  const progressPct = (step / STEPS.length) * 100;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="space-y-2 max-w-xl">
          <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
            Interactive diagnostic walkthrough
          </p>
          <h1
            id="main-heading"
            tabIndex={-1}
            className="font-heading font-extrabold text-[2.1rem] sm:text-[2.75rem] leading-[1.08]"
            style={{ color: "var(--vb-ink)" }}
          >
            Let’s find out why.
          </h1>
          <p className="text-[16px]" style={{ color: "var(--vb-ink-muted)" }}>
            Four simulated student journeys evaluated live by our adaptive questioning model.
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-heading font-semibold pt-0.5">
            <Link href="/ask" className="inline-flex items-center gap-1 underline" style={{ color: "var(--vb-primary)" }}>
              Try Your Own Question <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <Link href="/ask?demo=live" className="inline-flex items-center gap-1 underline" style={{ color: "var(--vb-ink-muted)" }}>
              Build a Lesson Live <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Clean 3-mode segmented switcher */}
        <div
          className="inline-flex flex-wrap p-1.5 rounded-2xl max-w-full self-start md:self-auto"
          style={{ backgroundColor: "var(--vb-surface-muted)" }}
          role="group"
          aria-label="Diagnostic mode"
        >
          {(
            [
              ["guided", "Guided Demo"],
              ["explore", "Explore"],
              ["whatif", "What If Lab"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
              className="px-4 py-2 rounded-xl text-sm font-heading font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: mode === id ? "var(--vb-surface)" : "transparent",
                color: mode === id ? "var(--vb-primary)" : "var(--vb-ink-muted)",
                boxShadow: mode === id ? "0 2px 8px rgba(21,23,43,0.08)" : "none",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl p-4 text-sm font-medium" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
          {error}
        </div>
      )}

      {/* WHAT IF LAB */}
      {mode === "whatif" && <WhatIfLab />}

      {/* GUIDED DEMO */}
      {mode === "guided" && (
        <div className="space-y-7">
          {/* Sleek 5-step progress indicator */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm font-heading font-semibold">
                {STEPS.map((st) => {
                  const active = step === st.num;
                  const done = step > st.num;
                  return (
                    <li key={st.num}>
                      <button
                        type="button"
                        onClick={() => setStep(st.num)}
                        aria-current={active ? "step" : undefined}
                        className="inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        style={{
                          color: active
                            ? "var(--vb-primary)"
                            : done
                              ? "var(--vb-success)"
                              : "var(--vb-ink-muted)",
                        }}
                      >
                        <span
                          className="w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center"
                          style={{
                            backgroundColor: active
                              ? "var(--vb-primary)"
                              : done
                                ? "var(--vb-mint)"
                                : "var(--vb-surface-muted)",
                            color: active
                              ? "#FFFFFF"
                              : done
                                ? "var(--vb-success)"
                                : "var(--vb-ink-muted)",
                          }}
                        >
                          {done ? "✓" : st.num}
                        </span>
                        <span>{st.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoplay((v) => !v)}
                  className="vb-btn-secondary min-h-9 py-1.5 px-3 text-xs"
                >
                  {autoplay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {autoplay ? "Pause" : "Auto-play"}
                </button>
                <button
                  type="button"
                  onClick={() => { setAutoplay(false); setResults([]); setStep(1); }}
                  className="vb-btn-secondary min-h-9 py-1.5 px-3 text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
              <motion.div
                className="h-full rounded-full"
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.3 }}
                style={{ backgroundColor: "var(--vb-primary)" }}
              />
            </div>
          </div>

          {/* 4 Illustrated Selectable Student Profiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" role="group" aria-label="Choose a student journey">
            {DEMO_PERSONAS.map((p) => {
              const isSelected = selectedName === p.displayName;
              const res = results.find((r) => r.personaName === p.displayName);
              const first = p.displayName.split(" ")[0];
              const badge = res
                ? res.session.diagnosisStatus === "ambiguous"
                  ? "Teacher review"
                  : res.session.primaryBarrier
                    ? BARRIER_META[res.session.primaryBarrier].shortLabel
                    : "Checked"
                : "Answered 8 m/s²";

              return (
                <button
                  key={p.learnerId}
                  type="button"
                  onClick={() => { setSelectedName(p.displayName); setActiveProbeIdx(0); }}
                  aria-pressed={isSelected}
                  className="rounded-2xl p-3.5 sm:p-4 flex items-center gap-3 text-left transition-all cursor-pointer"
                  style={{
                    backgroundColor: "var(--vb-surface)",
                    boxShadow: isSelected
                      ? "0 0 0 2.5px var(--vb-primary), 0 12px 24px -12px rgba(91,76,240,0.28)"
                      : "var(--vb-shadow-xs)",
                  }}
                >
                  <StudentAvatar name={first} size={50} />
                  <div className="min-w-0">
                    <div className="font-heading font-bold text-sm truncate" style={{ color: "var(--vb-ink)" }}>
                      {first}
                    </div>
                    <div
                      className="text-xs truncate mt-0.5 font-medium"
                      style={{ color: res ? "var(--vb-primary)" : "var(--vb-ink-muted)" }}
                    >
                      {step >= 3 && res ? badge : "8 m/s²"}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Focused Central Activity Stage — ONE main activity at a time */}
          <div className="vb-card p-6 sm:p-9 space-y-6">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="text-center max-w-2xl mx-auto space-y-3">
                    <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                      Shared physics question
                    </span>
                    <h2 className="font-heading font-bold text-2xl sm:text-3xl leading-snug" style={{ color: "var(--vb-ink)" }}>
                      “A 5 kg cart is pushed with 30 N to the right. Friction acts with 10 N to the left. What is the cart’s acceleration?”
                    </h2>
                    <p className="text-[16px]" style={{ color: "var(--vb-ink-muted)" }}>
                      All four students answered <strong style={{ color: "var(--vb-crimson)" }}>8 m/s²</strong> (the correct answer is 4 m/s²).
                    </p>
                  </div>

                  <div className="rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-4 max-w-2xl mx-auto" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                    <StudentAvatar name={activeKey} size={56} />
                    <div className="text-center sm:text-left space-y-1">
                      <p className="font-heading font-bold text-base" style={{ color: "var(--vb-ink)" }}>
                        {activeKey}’s note
                      </p>
                      <p className="text-sm leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
                        “{activePersona.baselineReasoning}”
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-3 pt-2">
                    <button
                      type="button"
                      disabled={running}
                      onClick={() => void handleRunAll()}
                      className="vb-btn-primary text-[16px] px-7 min-h-[52px]"
                    >
                      <Play className="w-4 h-4" />
                      {running ? "Investigating all 4…" : "Run investigation for all 4"}
                    </button>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  {!activeResult ? (
                    <div className="text-center py-8 space-y-4">
                      <p className="text-[16px]" style={{ color: "var(--vb-ink-muted)" }}>
                        Run the live investigation first to watch each check unfold step by step.
                      </p>
                      <button type="button" disabled={running} onClick={() => void handleRunAll()} className="vb-btn-primary">
                        {running ? "Running…" : "Start investigation"}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <StudentAvatar name={activeKey} size={46} />
                          <div>
                            <h2 className="font-heading font-bold text-xl" style={{ color: "var(--vb-ink)" }}>
                              Checking what changed for {activeKey}
                            </h2>
                            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                              Only one factor changes at a time. Numbers stay identical.
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {activeResult.probesUsed.map((pr, idx) => (
                            <button
                              key={pr.variantType}
                              type="button"
                              onClick={() => setActiveProbeIdx(idx)}
                              aria-pressed={activeProbeIdx === idx}
                              className="px-3 py-1.5 rounded-xl text-xs font-heading font-semibold cursor-pointer"
                              style={{
                                backgroundColor: activeProbeIdx === idx ? "var(--vb-primary)" : "var(--vb-surface-muted)",
                                color: activeProbeIdx === idx ? "#FFFFFF" : "var(--vb-ink-muted)",
                              }}
                            >
                              Check {idx + 1}
                            </button>
                          ))}
                        </div>
                      </div>

                      {activeResult.probesUsed[activeProbeIdx] && (() => {
                        const pr = activeResult.probesUsed[activeProbeIdx];
                        return (
                          <div className="grid lg:grid-cols-12 gap-6 items-start">
                            <div className="lg:col-span-7 space-y-4">
                              <div className="rounded-2xl p-5 space-y-3" style={{ backgroundColor: "var(--vb-lavender)" }}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="vb-badge bg-white text-[#5B4CF0]">
                                    Changed: {pr.label}
                                  </span>
                                  <span
                                    className="vb-badge"
                                    style={{
                                      backgroundColor: pr.passed ? "var(--vb-mint)" : "var(--vb-crimson-soft)",
                                      color: pr.passed ? "var(--vb-success)" : "var(--vb-crimson)",
                                    }}
                                  >
                                    {pr.passed ? "Solved ✓" : "Still stuck"}
                                  </span>
                                </div>
                                <p className="text-[16px] font-medium leading-relaxed" style={{ color: "var(--vb-ink)" }}>
                                  {pr.promptPreview ?? pr.changed}
                                </p>
                                <p className="text-xs font-medium" style={{ color: "var(--vb-ink-muted)" }}>
                                  Stayed identical: {pr.constant}
                                </p>
                              </div>

                              <div className="rounded-2xl p-4 text-sm" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                                <strong>{activeKey}’s response:</strong> “{pr.response}”
                              </div>
                            </div>

                            <div className="lg:col-span-5">
                              <BeliefStateBars
                                belief={activeResult.session.beliefState.current}
                                diagnosisStatus={activeResult.session.diagnosisStatus}
                                primaryBarrier={activeResult.session.primaryBarrier}
                                probesCompleted={activeResult.probesUsed.length}
                              />
                            </div>
                          </div>
                        );
                      })()}
                    </>
                  )}
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  {!activeResult ? (
                    <div className="text-center py-8 space-y-4">
                      <p style={{ color: "var(--vb-ink-muted)" }}>Run the investigation to see what VidyaBridge discovered.</p>
                      <button type="button" onClick={() => void handleRunAll()} className="vb-btn-primary">Run investigation</button>
                    </div>
                  ) : (
                    <div className="grid lg:grid-cols-12 gap-7 items-start">
                      <div className="lg:col-span-6 space-y-4">
                        <div className="flex items-center gap-4">
                          <StudentAvatar name={activeKey} size={74} ring />
                          <div>
                            <span
                              className="vb-badge mb-1.5"
                              style={{
                                backgroundColor: activeResult.session.diagnosisStatus === "ambiguous" ? "var(--vb-peach)" : "var(--vb-mint)",
                                color: activeResult.session.diagnosisStatus === "ambiguous" ? "var(--vb-amber)" : "var(--vb-success)",
                              }}
                            >
                              {activeResult.session.diagnosisStatus === "ambiguous"
                                ? "Needs teacher review"
                                : activeResult.session.primaryBarrier
                                  ? BARRIER_META[activeResult.session.primaryBarrier].shortLabel
                                  : "Discovery"}
                            </span>
                            <h2 className="font-heading font-bold text-2xl" style={{ color: "var(--vb-ink)" }}>
                              What we found for {activeKey}
                            </h2>
                          </div>
                        </div>

                        <p className="text-[18px] leading-relaxed font-medium" style={{ color: "var(--vb-ink)" }}>
                          {PLAIN_OUTCOMES[activeKey] ?? activeResult.roleSummaryEn}
                        </p>

                        <WhyThisDiagnosis session={activeResult.session} attempts={activeResult.attempts} />
                      </div>

                      <div className="lg:col-span-6 rounded-2xl p-5" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                        <BeliefStateBars
                          belief={activeResult.session.beliefState.current}
                          diagnosisStatus={activeResult.session.diagnosisStatus}
                          primaryBarrier={activeResult.session.primaryBarrier}
                          probesCompleted={activeResult.probesUsed.length}
                        />
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {step === 4 && (
                <motion.div
                  key="step4"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="text-center max-w-xl mx-auto space-y-2">
                    <h2 className="font-heading font-bold text-2xl sm:text-3xl" style={{ color: "var(--vb-ink)" }}>
                      Four students. Four different bridges.
                    </h2>
                    <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
                      Instead of repeating the same explanation, each learner gets help matched to what held them back.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    {DEMO_PERSONAS.map((p) => {
                      const first = p.displayName.split(" ")[0];
                      const plan = INTERVENTIONS[first];
                      return (
                        <div key={p.learnerId} className="rounded-2xl p-5 space-y-3" style={{ backgroundColor: plan.bg }}>
                          <div className="flex items-center gap-3">
                            <StudentAvatar name={first} size={48} />
                            <div>
                              <h3 className="font-heading font-bold text-base" style={{ color: "var(--vb-ink)" }}>{first}</h3>
                              <p className="text-xs font-semibold" style={{ color: "var(--vb-primary)" }}>{plan.title}</p>
                            </div>
                          </div>
                          <p className="text-sm leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>{plan.desc}</p>
                          <Link href={plan.href} className="inline-flex items-center gap-1 text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
                            {plan.cta} <ArrowRight className="w-4 h-4" />
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {step === 5 && (
                <motion.div
                  key="step5"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="font-heading font-bold text-2xl" style={{ color: "var(--vb-ink)" }}>
                        Fresh problem, zero hints.
                      </h2>
                      <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
                        Can each student solve an equivalent question independently after support?
                      </p>
                    </div>
                  </div>

                  {results.length === 0 ? (
                    <button type="button" onClick={() => void handleRunAll()} className="vb-btn-primary">
                      Run all 4 scenarios first
                    </button>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-4">
                      {results.map((r) => {
                        const first = r.personaName.split(" ")[0];
                        const isAmbig = r.session.diagnosisStatus === "ambiguous";
                        return (
                          <div key={r.personaName} className="rounded-2xl p-5 space-y-3" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <StudentAvatar name={first} size={46} />
                                <div>
                                  <div className="font-heading font-bold text-base">{first}</div>
                                  <div className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                                    {isAmbig ? "Escalated to teacher" : r.session.primaryBarrier ? BARRIER_META[r.session.primaryBarrier].shortLabel : "Checked"}
                                  </div>
                                </div>
                              </div>
                              {isAmbig ? (
                                <ShieldAlert className="w-5 h-5" style={{ color: "var(--vb-amber)" }} />
                              ) : r.reassessmentDone ? (
                                <span className="vb-badge" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>
                                  <CheckCircle2 className="w-3.5 h-3.5" /> 0/1 → 1/1
                                </span>
                              ) : null}
                            </div>

                            {!isAmbig && r.reassessmentQuestion && !r.reassessmentDone && (
                              <button
                                type="button"
                                onClick={() => void handleReassess(r.personaName)}
                                className="vb-btn-secondary w-full text-sm"
                              >
                                Try fresh problem (simulated solve)
                              </button>
                            )}
                            {isAmbig && (
                              <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                                Sent to the teacher review queue so a human decides the next step.
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Step footer controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t" style={{ borderColor: "var(--vb-border)" }}>
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="vb-btn-secondary"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                disabled={step === 5}
                onClick={() => setStep((s) => Math.min(5, s + 1))}
                className="vb-btn-primary"
              >
                {step === 4 ? "Try Reassessment" : "Next"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPLORE INDEPENDENTLY */}
      {mode === "explore" && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {DEMO_PERSONAS.map((p) => {
              const first = p.displayName.split(" ")[0];
              const res = results.find((r) => r.personaName === p.displayName);
              return (
                <div key={p.learnerId} className="vb-card p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <StudentAvatar name={first} size={52} />
                      <div>
                        <h2 className="font-heading font-bold text-base">{first}</h2>
                        <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>Answered 8 m/s²</p>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
                      {p.roleSummaryEn}
                    </p>
                  </div>

                  {res ? (
                    <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: "var(--vb-border)" }}>
                      <div className="flex items-center gap-1.5 text-xs font-heading font-bold" style={{ color: "var(--vb-primary)" }}>
                        {res.session.primaryBarrier && <BarrierIcon barrier={res.session.primaryBarrier} className="w-3.5 h-3.5" />}
                        <span>
                          {res.session.diagnosisStatus === "ambiguous"
                            ? "Mixed signals"
                            : `${BARRIER_META[res.session.primaryBarrier!].shortLabel} (${formatPct(res.session.beliefState.current[res.session.primaryBarrier!])})`}
                        </span>
                      </div>
                      <WhyThisDiagnosis session={res.session} attempts={res.attempts} />
                    </div>
                  ) : (
                    <button type="button" disabled={running} onClick={() => void handleRunOne(p)} className="vb-btn-primary text-sm w-full">
                      Investigate {first}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <main className="max-w-6xl mx-auto px-4 py-12 text-sm" style={{ color: "var(--vb-ink-muted)" }}>
          Loading diagnostic walkthrough…
        </main>
      }
    >
      <CompareDemoInner />
    </Suspense>
  );
}
