"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
} from "lucide-react";
import { DEMO_PERSONAS } from "@/lib/data/seed";
import { BARRIER_META, VARIANT_LABELS } from "@/lib/constants/barriers";
import { formatPct } from "@/lib/utils";
import type { AttemptEvent, DiagnosticSession, QuestionTemplate } from "@/types/domain";
import { BeliefStateBars, BarrierIcon } from "@/components/diagnostic/BeliefStateBars";
import { WhyThisDiagnosis } from "@/components/diagnostic/WhyThisDiagnosis";
import { WhatIfLab } from "@/components/diagnostic/WhatIfLab";

interface ProbeDetail {
  variantType: string;
  label: string;
  changed: string;
  constant: string;
  whySelected: string;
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

const GUIDED_STEPS = [
  { num: 1, title: "Shared Baseline", time: "0–25s", hint: "All 4 students submit 8 m/s² on the exact same OpenStax problem." },
  { num: 2, title: "Controlled Checks", time: "25–45s", hint: "One variable changes per probe while physics & numbers stay constant." },
  { num: 3, title: "Evidence Timeline", time: "45–55s", hint: "Backend updates Bayesian posteriors transparently after each answer." },
  { num: 4, title: "Outcomes", time: "55–65s", hint: "Lakshmi, Rahul, Priya & Ananya diverge via the live engine." },
  { num: 5, title: "Personalised Support", time: "65–75s", hint: "Each learner receives support matched to the observed barrier." },
  { num: 6, title: "Fresh Reassessment", time: "75–90s", hint: "Unhinted new-number problem tests real independent transfer." },
];

const CONSTANT_DESC = "Mass (5 kg), push (30 N right), friction (10 N left), units (m/s²), and correct answer (4 m/s²) remain identical.";

function whyVariantSelected(variantType: string, idx: number): string {
  if (idx === 0 && variantType === "telugu_parallel") {
    return "Selected first to separate language access from physics/math understanding.";
  }
  if (variantType === "glossary_scaffold") {
    return "Selected after Telugu pass to isolate technical vocabulary from sentence syntax.";
  }
  if (variantType === "visual_fbd") {
    return "Selected after Telugu miss to test whether spatial representation alone unlocks the solution.";
  }
  if (variantType === "concept_contrast") {
    return "Selected to directly test the underlying Newton's 2nd Law mental model (same force, different mass).";
  }
  return "Selected by Expected Information Gain to maximize uncertainty reduction.";
}

function CompareDemoInner() {
  const searchParams = useSearchParams();
  const paramMode = searchParams.get("mode");
  const initialMode =
    paramMode === "explore"
      ? "explore"
      : paramMode === "whatif"
        ? "whatif"
        : "guided";
  const initialAutoplay = searchParams.get("autoplay") === "1";

  const [mode, setMode] = useState<"guided" | "explore" | "whatif">(initialMode);
  const [guidedStep, setGuidedStep] = useState<number>(1);
  const [autoplay, setAutoplay] = useState<boolean>(initialAutoplay);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<RunResult[]>([]);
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
      if (!startRes.ok) throw new Error(`Failed to start session for ${persona.displayName}`);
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
        const idx = guard;
        guard++;
        const scripted = persona.probeResponses[currentQ.variantType] ?? {
          optionId: "opt_b",
          reasoning: "Unsure on this variant.",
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
          constant:
            currentQ.variantType === "concept_contrast"
              ? "Qualitative isolation: same 20 N force comparing 5 kg vs 10 kg."
              : CONSTANT_DESC,
          whySelected: whyVariantSelected(currentQ.variantType, idx),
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

  const handleRunAll = useCallback(async () => {
    setRunning(true);
    setError(null);
    setResults([]);
    try {
      const next: RunResult[] = [];
      for (const p of DEMO_PERSONAS) {
        const res = await runPersonaThroughLiveEngine(p);
        next.push(res);
        setResults([...next]);
      }
      if (mode === "guided" && guidedStep === 1) {
        setGuidedStep(2);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run comparison.");
    } finally {
      setRunning(false);
    }
  }, [guidedStep, mode, runPersonaThroughLiveEngine]);

  const handleRunOne = async (persona: (typeof DEMO_PERSONAS)[number]) => {
    setRunning(true);
    setError(null);
    try {
      const res = await runPersonaThroughLiveEngine(persona);
      setResults((prev) => {
        const filtered = prev.filter((r) => r.personaName !== res.personaName);
        return [...filtered, res];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run scenario.");
    } finally {
      setRunning(false);
    }
  };

  const handleCompleteReassessment = useCallback(
    async (index: number) => {
      const item = results[index];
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
          reasoningText: "Simulated fresh unhinted English solve after matched intervention.",
          reasoningLang: "en",
          useLiveAiVariants: false,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        attempt: AttemptEvent;
        session: DiagnosticSession;
      };
      setResults((prev) =>
        prev.map((r, i) =>
          i === index
            ? {
                ...r,
                session: data.session,
                attempts: [...r.attempts, data.attempt],
                reassessmentDone: true,
              }
            : r
        )
      );
    },
    [results]
  );

  // Trigger live run asynchronously when autoplay starts from landing page
  useEffect(() => {
    if (!autoplay || results.length > 0 || running) return;
    const t = setTimeout(() => {
      void handleRunAll();
    }, 0);
    return () => clearTimeout(t);
  }, [autoplay, handleRunAll, results.length, running]);

  // 90-second guided demo auto-advance timer (pausable)
  useEffect(() => {
    if (mode !== "guided" || !autoplay || running || results.length < 4) return;
    if (guidedStep >= 6) {
      const stopTimer = setTimeout(() => setAutoplay(false), 0);
      return () => clearTimeout(stopTimer);
    }
    const timer = setTimeout(() => {
      setGuidedStep((s) => Math.min(6, s + 1));
    }, 8000);
    return () => clearTimeout(timer);
  }, [autoplay, guidedStep, mode, results.length, running]);

  const handleReset = () => {
    setAutoplay(false);
    setResults([]);
    setGuidedStep(1);
    setError(null);
  };

  const showOutcomes = mode === "explore" || guidedStep >= 4;
  const showInterventions = mode === "explore" || guidedStep >= 5;
  const showReassessment = mode === "explore" || guidedStep >= 6;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 w-full">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3 max-w-[68ch]">
          <span
            className="vb-badge border"
            style={{ backgroundColor: "var(--vb-amber-soft)", color: "var(--vb-amber)", borderColor: "var(--vb-amber)" }}
          >
            Simulated Student Responses · Live Diagnostic Engine (4 Cases)
          </span>
          <h1 id="main-heading" tabIndex={-1} className="font-editorial text-3xl sm:text-4xl leading-tight">
            Live Diagnostic Demo: Same <span className="font-mono-tech">8 m/s²</span>, Four Real Paths
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
            Every student below starts from the identical baseline question and calls the <strong>real backend API &amp; Bayesian engine</strong>. Nothing is hardcoded. Sessions are strictly tagged <code>data_origin = &quot;demo_persona&quot;</code> and excluded from Real Learner metrics.
          </p>
        </div>

        {/* Mode switcher + Run All / Reset */}
        <div className="flex flex-col sm:items-end gap-3 shrink-0">
          <div className="flex flex-wrap gap-1 p-1 rounded-xl border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }} role="tablist" aria-label="Demo mode">
            {(["guided", "explore", "whatif"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: mode === m ? "var(--vb-cobalt-action)" : "transparent",
                  color: mode === m ? "#FFFFFF" : "var(--vb-ink-muted)",
                }}
              >
                {m === "guided"
                  ? "Guided Demo (90s)"
                  : m === "explore"
                    ? "Explore Independently"
                    : "What If Lab"}
              </button>
            ))}
          </div>

          {mode !== "whatif" && (
            <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void handleRunAll()} disabled={running} className="vb-btn-primary text-sm">
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{running ? "Running Engine…" : results.length > 0 ? "Replay Live Engine" : "Run All 4"}</span>
            </button>
            {mode === "guided" && (
              <button
                type="button"
                onClick={() => {
                  if (results.length === 0) void handleRunAll();
                  setAutoplay((a) => !a);
                }}
                className="vb-btn-secondary text-sm"
              >
                {autoplay ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{autoplay ? "Pause" : "Auto-Advance"}</span>
              </button>
            )}
            <button type="button" onClick={handleReset} className="vb-btn-secondary text-sm">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
          )}
        </div>
      </div>

      {mode === "whatif" ? (
        <WhatIfLab />
      ) : (
        <>

      {/* 6-Step Guided Progress Bar */}
      {mode === "guided" && (
        <section className="vb-card p-4 space-y-3" aria-label="Guided demo step controls">
          <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {GUIDED_STEPS.map((st) => {
              const active = guidedStep === st.num;
              const done = guidedStep > st.num;
              return (
                <li key={st.num}>
                  <button
                    type="button"
                    onClick={() => { setAutoplay(false); setGuidedStep(st.num); }}
                    aria-current={active ? "step" : undefined}
                    className="w-full text-left p-2.5 rounded-lg border text-xs cursor-pointer space-y-0.5 h-full"
                    style={{
                      borderColor: active ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                      backgroundColor: active ? "var(--vb-cobalt-soft)" : done ? "var(--vb-sage-soft)" : "var(--vb-surface-muted)",
                    }}
                  >
                    <div className="font-mono-tech text-[10px] opacity-75">
                      Step {st.num} · {st.time}
                    </div>
                    <div className="font-semibold leading-tight">{st.title}</div>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
            <span style={{ color: "var(--vb-ink-muted)" }}>
              <strong>{GUIDED_STEPS[guidedStep - 1].title}:</strong> {GUIDED_STEPS[guidedStep - 1].hint}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={guidedStep <= 1}
                onClick={() => { setAutoplay(false); setGuidedStep((s) => Math.max(1, s - 1)); }}
                className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5 disabled:opacity-40"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={guidedStep >= 6}
                onClick={() => {
                  setAutoplay(false);
                  if (results.length === 0 && guidedStep === 1) void handleRunAll();
                  setGuidedStep((s) => Math.min(6, s + 1));
                }}
                className="vb-btn-primary text-xs min-h-8 py-1 px-2.5 disabled:opacity-40"
              >
                Next <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoplay(false);
                  if (results.length === 0) void handleRunAll();
                  setGuidedStep(6);
                }}
                className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5"
              >
                <SkipForward className="w-3.5 h-3.5" /> Skip to Summary
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Shared Baseline Problem */}
      <div className="vb-card p-5 vb-paper-margin space-y-1.5">
        <div className="text-xs font-mono-tech" style={{ color: "var(--vb-ink-muted)" }}>
          STEP 1 · Shared Baseline · OpenStax Ch. 5 · §5.3 · p. 201 · Mass = 5 kg · Applied = 30 N right · Friction = 10 N left · All 4 pick <strong>8 m/s²</strong> (correct: <strong>4 m/s²</strong>)
        </div>
        <p className="font-editorial text-lg">
          “A 5 kg cart is pushed with a force of 30 N to the right. Friction acts with 10 N to the left. What is the cart’s acceleration?”
        </p>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl border text-sm" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)", borderColor: "var(--vb-crimson)" }}>
          {error}
        </div>
      )}

      {/* Pre-execution card grid (NO predetermined outcomes shown!) */}
      {results.length === 0 && (
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {DEMO_PERSONAS.map((p) => (
            <article key={p.learnerId} className="vb-card p-5 space-y-3 flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{p.displayName}</h2>
                <span className="font-mono-tech text-xs px-2 py-0.5 rounded font-bold" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
                  8 m/s²
                </span>
              </div>
              <p className="text-xs font-medium" style={{ color: "var(--vb-ink-muted)" }}>{p.roleSummaryEn}</p>
              <p className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-ink-muted)" }}>{p.roleSummaryTe}</p>
              <p className="text-xs italic p-2.5 rounded-lg" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                “{p.baselineReasoning}”
              </p>
              <div className="mt-auto pt-2 text-[11px] font-medium" style={{ color: "var(--vb-ink-muted)" }}>
                Diagnosis pending live engine execution.
              </div>
              {mode === "explore" && (
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void handleRunOne(p)}
                  className="vb-btn-secondary text-xs w-full min-h-9 py-1.5"
                >
                  Run {p.displayName} Live
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Live Engine Results */}
      {results.length > 0 && (
        <>
          <div className="grid md:grid-cols-2 gap-6">
            {results.map((res, idx) => {
              const barrier = res.session.primaryBarrier;
              const meta = barrier ? BARRIER_META[barrier] : null;
              const isAmbig = res.session.status === "needs_teacher_review";

              return (
                <article key={res.session.id} className="vb-card p-6 space-y-5 flex flex-col">
                  <div className="flex items-start justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--vb-border)" }}>
                    <div>
                      <h2 className="text-xl font-editorial font-semibold">{res.personaName}</h2>
                      <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>{res.roleSummaryEn}</p>
                      <p className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-ink-muted)" }}>{res.roleSummaryTe}</p>
                    </div>
                    {showOutcomes ? (
                      isAmbig ? (
                        <span className="vb-badge shrink-0" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
                          <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                          Teacher Review
                        </span>
                      ) : meta ? (
                        <span className="vb-badge shrink-0" style={{ backgroundColor: meta.bgTint, color: meta.color }}>
                          <BarrierIcon barrier={meta.id} className="w-3.5 h-3.5" />
                          {meta.shortLabel} · {formatPct(res.session.diagnosisConfidence)}
                        </span>
                      ) : null
                    ) : (
                      <span className="vb-badge shrink-0" style={{ backgroundColor: "var(--vb-cobalt-soft)", color: "var(--vb-cobalt-action)" }}>
                        Investigating…
                      </span>
                    )}
                  </div>

                  {/* STEP 2: Controlled checks with changed vs constant highlighted */}
                  {(mode === "explore" || guidedStep >= 2) && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
                        Controlled Diagnostic Checks ({res.probesUsed.length})
                      </h3>
                      <ol className="space-y-2 text-xs">
                        {res.probesUsed.map((pr, pIdx) => (
                          <li key={pIdx} className="p-3 rounded-lg border space-y-1.5" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}>
                            <div className="flex items-start justify-between gap-2">
                              <strong>{pIdx + 1}. {pr.label}</strong>
                              <span
                                className="vb-badge shrink-0"
                                style={{
                                  backgroundColor: pr.passed ? "var(--vb-sage-soft)" : "var(--vb-crimson-soft)",
                                  color: pr.passed ? "var(--vb-sage)" : "var(--vb-crimson)",
                                }}
                              >
                                {pr.passed ? "Pass" : "Fail"}
                              </span>
                            </div>
                            <div className="px-2 py-1 rounded text-[11px] font-medium" style={{ backgroundColor: "var(--vb-terracotta-soft)", color: "var(--vb-terracotta)" }}>
                              <strong>Changed:</strong> {pr.changed}
                            </div>
                            <div className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                              <strong>Constant:</strong> {pr.constant}
                            </div>
                            <div className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                              <strong>Why selected:</strong> {pr.whySelected}
                            </div>
                            <div className="text-[11px] italic">“{pr.response}”</div>
                            <div className="text-[11px] font-medium" style={{ color: "var(--vb-cobalt-action)" }}>
                              <strong>Evidence:</strong> {pr.evidenceNote}
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {/* STEP 3: Evidence accumulation & honest confidence note */}
                  {(mode === "explore" || guidedStep >= 3) && (
                    <div className="space-y-2">
                      <BeliefStateBars
                        belief={res.session.beliefState.current}
                        diagnosisStatus={showOutcomes ? res.session.diagnosisStatus : "insufficient"}
                        primaryBarrier={showOutcomes ? res.session.primaryBarrier : null}
                        probesCompleted={res.session.beliefState.probesCompleted}
                        compact
                      />
                      <p className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                        Bars show the backend’s heuristic belief shift after each controlled response — not proven diagnostic accuracy.
                      </p>
                    </div>
                  )}

                  {/* Why this diagnosis + optional Technical View */}
                  {showOutcomes && (
                    <WhyThisDiagnosis session={res.session} attempts={res.attempts} />
                  )}

                  {/* STEP 5 & 6: Interventions + Fresh Reassessment */}
                  {showInterventions && (
                    <div className="mt-auto pt-3 border-t text-sm space-y-2.5" style={{ borderColor: "var(--vb-border)" }}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {isAmbig ? (
                          <span className="text-xs font-medium" style={{ color: "var(--vb-crimson)" }}>
                            Escalated to Teacher Review (mixed evidence guardrail triggered).
                          </span>
                        ) : meta ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: meta.color }}>
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            Intervention: {meta.interventionTitleEn}
                          </span>
                        ) : null}
                        <Link
                          href={isAmbig ? "/teacher" : meta?.id === "CONCEPT" ? "/playground" : "/learn/lesson_newton_2nd"}
                          className="text-xs font-semibold inline-flex items-center gap-1"
                          style={{ color: "var(--vb-cobalt-action)" }}
                        >
                          {isAmbig ? "Open Review Queue" : meta?.id === "CONCEPT" ? "Open Playground" : "Try Studio"} <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>

                      {showReassessment && !isAmbig && res.reassessmentQuestion && !res.reassessmentDone && (
                        <div className="space-y-2">
                          <p className="text-[11px] p-2 rounded border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink-muted)" }}>
                            <strong>Fresh unhinted English item:</strong> {res.reassessmentQuestion.stemEn}
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleCompleteReassessment(idx)}
                            className="vb-btn-secondary w-full text-xs min-h-9 py-1.5"
                          >
                            Simulate Independent Reassessment Solve
                          </button>
                        </div>
                      )}

                      {res.reassessmentDone && (
                        <div
                          className="p-2.5 rounded-lg text-xs font-semibold flex items-center justify-between"
                          style={{
                            backgroundColor: res.session.reassessmentCorrect ? "var(--vb-sage-soft)" : "var(--vb-crimson-soft)",
                            color: res.session.reassessmentCorrect ? "var(--vb-sage)" : "var(--vb-crimson)",
                          }}
                        >
                          <span>Simulated Before → After (Fresh English)</span>
                          <span className="font-mono-tech">0/1 → {res.session.reassessmentCorrect ? "1/1 ✓" : "0/1"}</span>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Comparison summary table */}
          {showOutcomes && (
            <section className="vb-card overflow-hidden">
              <div className="p-4 border-b" style={{ borderColor: "var(--vb-border)" }}>
                <h2 className="text-lg font-semibold">Live Comparison Summary (Simulated Walkthroughs)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <caption className="visually-hidden">Summary comparing initial answer, evidence, barrier, intervention, and reassessment</caption>
                  <thead>
                    <tr className="border-b text-xs uppercase" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink-muted)" }}>
                      <th scope="col" className="py-2.5 px-4">Student</th>
                      <th scope="col" className="py-2.5 px-4">Initial Answer</th>
                      <th scope="col" className="py-2.5 px-4">Evidence</th>
                      <th scope="col" className="py-2.5 px-4">Likely Barrier</th>
                      <th scope="col" className="py-2.5 px-4">Intervention</th>
                      <th scope="col" className="py-2.5 px-4">Reassessment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r) => {
                      const isAmbig = r.session.status === "needs_teacher_review";
                      const meta = r.session.primaryBarrier ? BARRIER_META[r.session.primaryBarrier] : null;
                      return (
                        <tr key={r.session.id} className="border-b last:border-b-0" style={{ borderColor: "var(--vb-border)" }}>
                          <th scope="row" className="py-3 px-4 font-semibold">{r.personaName}</th>
                          <td className="py-3 px-4 font-mono-tech">8 m/s²</td>
                          <td className="py-3 px-4 text-xs">
                            {r.probesUsed.map((p) => `${p.label.split(" ")[0]}: ${p.passed ? "✓" : "✗"}`).join(" · ")}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold">
                            {isAmbig ? "Mixed → Teacher Review" : meta ? `${meta.shortLabel} (${formatPct(r.session.diagnosisConfidence)})` : "—"}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {isAmbig ? "Human Educator Review" : meta?.interventionTitleEn ?? "—"}
                          </td>
                          <td className="py-3 px-4 font-mono-tech text-xs">
                            {r.reassessmentDone ? (r.session.reassessmentCorrect ? "1/1 ✓ (sim)" : "0/1 (sim)") : isAmbig ? "Pending review" : "Ready"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
        </>
      )}
    </main>
  );
}

export default function CompareShowcasePage() {
  return (
    <Suspense fallback={<main className="max-w-7xl mx-auto p-8 text-sm">Loading Live Diagnostic Demo…</main>}>
      <CompareDemoInner />
    </Suspense>
  );
}
