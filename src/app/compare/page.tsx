"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Play, RotateCcw, ShieldAlert } from "lucide-react";
import { DEMO_PERSONAS } from "@/lib/data/seed";
import { BARRIER_META, VARIANT_LABELS } from "@/lib/constants/barriers";
import { formatPct } from "@/lib/utils";
import type { AttemptEvent, DiagnosticSession, QuestionTemplate } from "@/types/domain";
import { BeliefStateBars, BarrierIcon } from "@/components/diagnostic/BeliefStateBars";

interface RunResult {
  personaName: string;
  roleSummaryEn: string;
  roleSummaryTe: string;
  reassessmentQuestion?: QuestionTemplate | null;
  reassessmentDone?: boolean;
  session: DiagnosticSession;
  attempts: AttemptEvent[];
  probesUsed: Array<{ variant: string; passed: boolean; note: string }>;
}

export default function CompareShowcasePage() {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<RunResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const runPersonaThroughLiveEngine = async (persona: (typeof DEMO_PERSONAS)[number]): Promise<RunResult> => {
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
    const probesUsed: Array<{ variant: string; passed: boolean; note: string }> = [];

    // 1. Baseline wrong attempt — ALL 4 PICK EXACT SAME WRONG OPTION (opt_b = 8 m/s²)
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

    // 2. Adaptive counterfactual probe loop (max 3 probes)
    let guard = 0;
    let reassessmentQuestion: QuestionTemplate | null = null;
    while (currentSession.status === "probing" && currentQ && guard < 4) {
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
      probesUsed.push({
        variant: VARIANT_LABELS[currentQ.variantType]?.labelEn ?? currentQ.variantType,
        passed: probeData.attempt.isCorrect,
        note: scripted.reasoning,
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
  };

  const handleCompleteReassessment = async (index: number) => {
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
        reasoningText: "Solved fresh unhinted English problem after matched intervention.",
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
  };

  const handleRunAll = async () => {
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run comparison.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 w-full">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3 max-w-[68ch]">
          <span className="vb-badge border" style={{ backgroundColor: "var(--vb-amber-soft)", color: "var(--vb-amber)", borderColor: "var(--vb-amber)" }}>
            Demo Walkthrough Scenarios · Simulated Responses · Live Engine
          </span>
          <h1 id="main-heading" tabIndex={-1} className="font-editorial text-3xl sm:text-4xl leading-tight">
            Same Wrong Answer (<span className="font-mono-tech">8 m/s²</span>). Four Different Outcomes.
          </h1>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
            Every card below calls the <strong>exact same live backend API &amp; Bayesian engine</strong> starting from the identical OpenStax Newton’s 2nd Law question. No diagnoses are hardcoded. Sessions are strictly tagged <code>data_origin = &quot;demo_persona&quot;</code> and excluded from Real Learner metrics.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button type="button" onClick={handleRunAll} disabled={running} className="vb-btn-primary">
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>{running ? "Running Engine…" : results.length > 0 ? "Re-run Live Engine" : "Run All 4 Cases Live"}</span>
          </button>
          {results.length > 0 && (
            <button type="button" onClick={() => setResults([])} className="vb-btn-secondary">
              <RotateCcw className="w-4 h-4" aria-hidden="true" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Shared Base Question Banner */}
      <div className="vb-card p-5 vb-paper-margin space-y-1.5">
        <div className="text-xs font-mono-tech" style={{ color: "var(--vb-ink-muted)" }}>
          Shared Baseline Problem · OpenStax Ch. 5 · §5.3 · p. 201 · All 4 students pick <strong>8 m/s²</strong> (incorrect; correct is <strong>4 m/s²</strong>)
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

      {/* Pre-run teaser grid */}
      {results.length === 0 && (
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {DEMO_PERSONAS.map((p) => (
            <article key={p.learnerId} className="vb-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{p.displayName}</h2>
                <span className="font-mono-tech text-xs px-2 py-0.5 rounded" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
                  Q0: 8 m/s²
                </span>
              </div>
              <p className="text-xs font-medium" style={{ color: "var(--vb-ink-muted)" }}>{p.roleSummaryEn}</p>
              <p className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-ink-muted)" }}>{p.roleSummaryTe}</p>
              <p className="text-xs italic p-2.5 rounded-lg" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                “{p.baselineReasoning}”
              </p>
              <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>{p.expectedStoryEn}</p>
            </article>
          ))}
        </div>
      )}

      {/* Live Engine Results Grid */}
      {results.length > 0 && (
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
                  {isAmbig ? (
                    <span className="vb-badge shrink-0" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      Teacher Review
                    </span>
                  ) : meta ? (
                    <span className="vb-badge shrink-0" style={{ backgroundColor: meta.bgTint, color: meta.color }}>
                      <BarrierIcon barrier={meta.id} className="w-3.5 h-3.5" />
                      {meta.shortLabel} · {formatPct(res.session.diagnosisConfidence)}
                    </span>
                  ) : null}
                </div>

                {/* Probes taken */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
                    Controlled Probes Executed ({res.probesUsed.length})
                  </h3>
                  <ol className="space-y-1.5 text-xs">
                    {res.probesUsed.map((pr, idx) => (
                      <li key={idx} className="p-2.5 rounded-lg border flex items-start justify-between gap-2" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}>
                        <div>
                          <strong>{idx + 1}. {pr.variant}</strong>
                          <span className="block italic opacity-80">{pr.note}</span>
                        </div>
                        <span
                          className="vb-badge shrink-0"
                          style={{
                            backgroundColor: pr.passed ? "var(--vb-sage-soft)" : "var(--vb-crimson-soft)",
                            color: pr.passed ? "var(--vb-sage)" : "var(--vb-crimson)",
                          }}
                        >
                          {pr.passed ? "Pass" : "Fail"}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Live posterior bars */}
                <BeliefStateBars
                  belief={res.session.beliefState.current}
                  diagnosisStatus={res.session.diagnosisStatus}
                  primaryBarrier={res.session.primaryBarrier}
                  probesCompleted={res.session.beliefState.probesCompleted}
                  compact
                />

                {/* Matched action + live before/after reassessment */}
                <div className="mt-auto pt-3 border-t text-sm space-y-2.5" style={{ borderColor: "var(--vb-border)" }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {isAmbig ? (
                      <span className="text-xs font-medium" style={{ color: "var(--vb-crimson)" }}>
                        Queued in Teacher Review (mixed evidence guardrail triggered!)
                      </span>
                    ) : meta ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: meta.color }}>
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Intervention: {meta.interventionTitleEn}
                      </span>
                    ) : null}
                    <Link
                      href={isAmbig ? "/teacher" : "/learn/lesson_newton_2nd"}
                      className="text-xs font-semibold inline-flex items-center gap-1"
                      style={{ color: "var(--vb-cobalt-action)" }}
                    >
                      {isAmbig ? "Inspect Review Queue" : "Try Studio"} <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {!isAmbig && res.reassessmentQuestion && !res.reassessmentDone && (
                    <div className="space-y-2">
                      <p className="text-[11px] p-2 rounded border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink-muted)" }}>
                        <strong>Fresh item generated:</strong> {res.reassessmentQuestion.stemEn}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleCompleteReassessment(idx)}
                        className="vb-btn-secondary w-full text-xs py-2"
                      >
                        Simulate Fresh Unhinted Reassessment Solve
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
                      <span>Before → After (Fresh English, No Hints)</span>
                      <span className="font-mono-tech">
                        0/1 → {res.session.reassessmentCorrect ? "1/1 ✓" : "0/1"}
                      </span>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
