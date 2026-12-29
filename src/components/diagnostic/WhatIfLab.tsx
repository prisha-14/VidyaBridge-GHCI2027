"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, RotateCcw, ShieldAlert, Sliders } from "lucide-react";
import {
  applyBaselineAttempt,
  applyProbeOutcome,
  createInitialBeliefState,
  evaluateDiagnosis,
  extractDeterministicCues,
  PROBE_VARIANTS,
  rankBarriers,
  selectNextProbe,
} from "@/lib/diagnostic/engine";
import { BARRIER_META, VARIANT_LABELS } from "@/lib/constants/barriers";
import { formatPct } from "@/lib/utils";
import type { AttemptEvent, DiagnosticSession, VariantType } from "@/types/domain";
import { BeliefStateBars, BarrierIcon } from "@/components/diagnostic/BeliefStateBars";
import { WhyThisDiagnosis } from "@/components/diagnostic/WhyThisDiagnosis";

type ProbeChoice = "skip" | "pass" | "fail";
type ProbeMap = Record<Exclude<VariantType, "base_en">, ProbeChoice>;

const EMPTY_PROBES: ProbeMap = {
  telugu_parallel: "skip",
  glossary_scaffold: "skip",
  simplified_en: "skip",
  visual_fbd: "skip",
  step_decomposed: "skip",
  math_isolated: "skip",
  concept_contrast: "skip",
};

const ERROR_OPTIONS = [
  { id: "added_friction", label: "8 m/s² — Added push + friction (30+10)/5" },
  { id: "ignored_friction", label: "6 m/s² — Ignored friction (30/5)" },
  { id: "stopped_at_net_force", label: "20 m/s² — Stopped at net force (30−10)" },
  { id: "multiplied_mass_force", label: "Multiplied mass × force" },
  { id: "inverted_ratio", label: "Inverted ratio (m / F_net)" },
  { id: "none", label: "No specific signature (neutral)" },
];

const PRESETS: Record<
  string,
  {
    label: string;
    errorSig: string;
    reasoning: string;
    confidence: 1 | 2 | 3 | 4 | 5;
    probes: ProbeMap;
  }
> = {
  blank: {
    label: "Blank Slate",
    errorSig: "added_friction",
    reasoning: "",
    confidence: 3,
    probes: { ...EMPTY_PROBES },
  },
  lakshmi: {
    label: "Lakshmi (Preset)",
    errorSig: "added_friction",
    reasoning: "net force మరియు friction అంటే అర్థం కాలేదు",
    confidence: 2,
    probes: { ...EMPTY_PROBES, telugu_parallel: "pass", glossary_scaffold: "pass" },
  },
  rahul: {
    label: "Rahul (Preset)",
    errorSig: "added_friction",
    reasoning: "I added both forces (30 + 10 = 40) and divided by 5.",
    confidence: 4,
    probes: { ...EMPTY_PROBES, telugu_parallel: "fail", visual_fbd: "fail", concept_contrast: "fail" },
  },
  priya: {
    label: "Priya (Preset)",
    errorSig: "added_friction",
    reasoning: "Hard to picture left and right forces just from text.",
    confidence: 2,
    probes: { ...EMPTY_PROBES, telugu_parallel: "fail", visual_fbd: "pass" },
  },
  ananya: {
    label: "Ananya (Mixed Preset)",
    errorSig: "added_friction",
    reasoning: "I guessed between 6 and 8.",
    confidence: 1,
    probes: { ...EMPTY_PROBES, telugu_parallel: "pass", visual_fbd: "fail", concept_contrast: "fail" },
  },
};

export function WhatIfLab() {
  const [errorSig, setErrorSig] = useState<string>("added_friction");
  const [reasoning, setReasoning] = useState<string>("net force మరియు friction అంటే అర్థం కాలేదు");
  const [confidence, setConfidence] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [probes, setProbes] = useState<ProbeMap>({
    ...EMPTY_PROBES,
    telugu_parallel: "pass",
    glossary_scaffold: "pass",
  });
  const [order, setOrder] = useState<Array<Exclude<VariantType, "base_en">>>([
    "telugu_parallel",
    "glossary_scaffold",
  ]);
  const [activePreset, setActivePreset] = useState<string>("lakshmi");

  const applyPreset = (key: string) => {
    const p = PRESETS[key];
    if (!p) return;
    setActivePreset(key);
    setErrorSig(p.errorSig);
    setReasoning(p.reasoning);
    setConfidence(p.confidence);
    setProbes({ ...p.probes });
    const nextOrder = (Object.entries(p.probes) as Array<[Exclude<VariantType, "base_en">, ProbeChoice]>)
      .filter(([, v]) => v !== "skip")
      .map(([k]) => k);
    setOrder(nextOrder);
  };

  const setProbeChoice = (variant: Exclude<VariantType, "base_en">, choice: ProbeChoice) => {
    setActivePreset("custom");
    setProbes((prev) => ({ ...prev, [variant]: choice }));
    setOrder((prev) => {
      if (choice === "skip") return prev.filter((v) => v !== variant);
      return prev.includes(variant) ? prev : [...prev, variant];
    });
  };

  // Run the EXACT real diagnostic engine live — zero hardcoded outcomes!
  const computed = useMemo(() => {
    let belief = createInitialBeliefState();
    const cues = reasoning.trim() ? extractDeterministicCues(reasoning) : [];
    const sig = errorSig === "none" ? null : errorSig;
    belief = applyBaselineAttempt(belief, sig, cues, false);

    const syntheticAttempts: AttemptEvent[] = [
      {
        id: "lab_base",
        idempotencyKey: "lab_base",
        sessionId: "whatif_lab",
        questionId: "q_n2_base",
        stage: "baseline",
        variantType: "base_en",
        selectedOptionId: "opt_b",
        isCorrect: false,
        errorSignature: sig,
        confidenceRating: confidence,
        reasoningText: reasoning.trim() || undefined,
        reasoningLang: /[\u0C00-\u0C7F]/.test(reasoning) ? "mixed" : "en",
        extractedCues: cues,
        timeSpentMs: 0,
        inputMode: "pointer",
        servedOffline: false,
        priorBelief: createInitialBeliefState().current,
        posteriorBelief: belief.current,
        createdAt: "2026-12-29T00:00:00.000Z",
      },
    ];

    const executedVariants = order.filter((v) => probes[v] !== "skip");
    executedVariants.forEach((v, idx) => {
      const passed = probes[v] === "pass";
      const prior = belief.current;
      belief = applyProbeOutcome(belief, v, passed, `Probe ${idx + 1}`);
      syntheticAttempts.push({
        id: `lab_p_${idx}`,
        idempotencyKey: `lab_p_${idx}`,
        sessionId: "whatif_lab",
        questionId: `q_${v}`,
        stage: "probe",
        probeNumber: idx + 1,
        variantType: v,
        selectedOptionId: passed ? "opt_a" : "opt_b",
        isCorrect: passed,
        confidenceRating: confidence,
        reasoningLang: "en",
        extractedCues: [],
        timeSpentMs: 0,
        inputMode: "pointer",
        servedOffline: false,
        priorBelief: prior,
        posteriorBelief: belief.current,
        createdAt: "2026-12-29T00:00:00.000Z",
      });
    });

    const maxProbesForEval = Math.max(3, executedVariants.length);
    const evaluation = evaluateDiagnosis(belief, false, maxProbesForEval);
    const ranked = rankBarriers(belief.current);
    const nextRecommendedProbe = selectNextProbe(belief, PROBE_VARIANTS, "te");

    const syntheticSession: DiagnosticSession = {
      id: "whatif_lab_preview",
      learnerId: "whatif_sandbox",
      lessonId: "lesson_newton_2nd",
      mode: "demo_walkthrough",
      dataOrigin: "demo_persona",
      status: evaluation.needsTeacherReview
        ? "needs_teacher_review"
        : evaluation.shouldContinueProbing
          ? "probing"
          : "intervention",
      baseQuestionId: "q_n2_base",
      baselineCorrect: false,
      beliefState: belief,
      diagnosisStatus: evaluation.status,
      primaryBarrier: evaluation.primaryBarrier,
      secondaryBarrier: evaluation.secondaryBarrier,
      diagnosisConfidence: evaluation.confidence,
      evidenceSummary: belief.history
        .filter((h) => h.step > 0)
        .map((h) => ({
          id: `ev_${h.step}`,
          source: h.step === 1 ? "baseline" : "probe",
          summaryEn: `${h.label}: ${h.trigger}`,
          effect: h.deltaNote,
        })),
      interventionType: evaluation.needsTeacherReview ? null : evaluation.primaryBarrier,
      retryCycle: 0,
      startedAt: "2026-12-29T00:00:00.000Z",
    };

    return {
      belief,
      cues,
      evaluation,
      ranked,
      executedVariants,
      nextRecommendedProbe,
      syntheticAttempts,
      syntheticSession,
    };
  }, [confidence, errorSig, order, probes, reasoning]);

  const topMeta = computed.evaluation.primaryBarrier
    ? BARRIER_META[computed.evaluation.primaryBarrier]
    : null;
  const isAmbig = computed.evaluation.needsTeacherReview;
  const isInsufficient = computed.evaluation.status === "insufficient";

  return (
    <section className="space-y-6" aria-labelledby="whatif-heading">
      <div className="vb-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-[66ch]">
          <span
            className="vb-badge border"
            style={{ backgroundColor: "var(--vb-cobalt-soft)", color: "var(--vb-cobalt-action)", borderColor: "var(--vb-cobalt-action)" }}
          >
            <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
            Real Diagnostic Engine Sandbox · Zero Hardcoded Outcomes
          </span>
          <h2 id="whatif-heading" className="font-editorial text-2xl sm:text-3xl font-medium">
            What If Lab
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--vb-ink-muted)" }}>
            Flip any student response below (pass, fail, or skip) and watch the actual Bayesian engine recalculate posteriors, uncertainty, next probe choice (EIG), and recommended intervention in real time. Sandbox runs stay local and never pollute Real Learner or Teacher metrics.
          </p>
        </div>

        <button
          type="button"
          onClick={() => applyPreset("blank")}
          className="vb-btn-secondary text-xs shrink-0 self-start lg:self-center"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset to Blank Slate
        </button>
      </div>

      {/* Preset buttons */}
      <div className="flex flex-wrap gap-2 items-center" role="group" aria-label="Load simulated starting preset">
        <span className="text-xs font-semibold" style={{ color: "var(--vb-ink-muted)" }}>
          Load preset:
        </span>
        {Object.entries(PRESETS).map(([key, p]) => (
          <button
            key={key}
            type="button"
            aria-pressed={activePreset === key}
            onClick={() => applyPreset(key)}
            className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: activePreset === key ? "var(--vb-cobalt-action)" : "var(--vb-surface)",
              color: activePreset === key ? "#FFFFFF" : "var(--vb-ink)",
              borderColor: activePreset === key ? "var(--vb-cobalt-action)" : "var(--vb-border)",
            }}
          >
            {p.label}
          </button>
        ))}
        {activePreset === "custom" && (
          <span className="vb-badge" style={{ backgroundColor: "var(--vb-terracotta-soft)", color: "var(--vb-terracotta)" }}>
            Custom scenario
          </span>
        )}
      </div>

      {/* Main split lab */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Modify simulated student inputs */}
        <div className="lg:col-span-6 space-y-4">
          <div className="vb-card p-5 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wide" style={{ color: "var(--vb-cobalt-action)" }}>
              1. Baseline Attempt (Q0)
            </h3>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold">Wrong answer pattern (weak prior nudge only)</span>
              <select
                value={errorSig}
                onChange={(e) => { setActivePreset("custom"); setErrorSig(e.target.value); }}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
              >
                {ERROR_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </label>

            <div className="space-y-1 text-xs">
              <label htmlFor="whatif-reasoning" className="font-semibold block">
                Student reasoning text (EN / తెలుగు — deterministic cue extractor, capped ×1.4)
              </label>
              <textarea
                id="whatif-reasoning"
                rows={2}
                value={reasoning}
                onChange={(e) => { setActivePreset("custom"); setReasoning(e.target.value); }}
                placeholder="Try: 'net force అర్థం కాలేదు' or 'heavier cart goes faster' or 'hard to picture direction'"
                className="w-full rounded-lg border p-2.5 text-sm"
                style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
              />
              {computed.cues.length > 0 ? (
                <div className="text-[11px] font-medium" style={{ color: "var(--vb-terracotta)" }}>
                  Extracted cue: <strong>{computed.cues[0].barrier}</strong> (×{computed.cues[0].weightMultiplier.toFixed(1)}, hard-capped at ×1.4)
                </div>
              ) : (
                <div className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                  No explicit reasoning cue extracted (neutral ×1.0).
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label htmlFor="whatif-confidence" className="font-semibold">
                Self-reported confidence: {confidence}/5 {confidence === 1 ? "(I guessed)" : confidence === 2 ? "(Not sure)" : ""}
              </label>
              <input
                id="whatif-confidence"
                type="range"
                min={1}
                max={5}
                step={1}
                value={confidence}
                onChange={(e) => { setActivePreset("custom"); setConfidence(Number(e.target.value) as 1 | 2 | 3 | 4 | 5); }}
                className="w-40"
              />
            </div>
          </div>

          <div className="vb-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide" style={{ color: "var(--vb-cobalt-action)" }}>
                2. Controlled Counterfactual Probes ({computed.executedVariants.length} active)
              </h3>
              {computed.executedVariants.length > 3 && (
                <span className="text-[11px]" style={{ color: "var(--vb-amber)" }}>
                  Studio stops at 3 probes (sandbox allows exploring all 7).
                </span>
              )}
            </div>

            <ul className="space-y-2.5">
              {(PROBE_VARIANTS.filter((v): v is Exclude<VariantType, "base_en"> => v !== "base_en")).map((variant) => {
                const choice = probes[variant];
                const meta = VARIANT_LABELS[variant];
                const isEigNext = isInsufficient && computed.nextRecommendedProbe === variant;
                return (
                  <li
                    key={variant}
                    className="p-3 rounded-xl border space-y-2"
                    style={{
                      borderColor: isEigNext
                        ? "var(--vb-terracotta)"
                        : choice !== "skip"
                          ? "var(--vb-cobalt-action)"
                          : "var(--vb-border)",
                      backgroundColor: choice !== "skip" ? "var(--vb-cobalt-soft)" : "var(--vb-surface-muted)",
                    }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 max-w-[26rem]">
                        <div className="text-xs font-semibold flex flex-wrap items-center gap-1.5">
                          <span>{meta?.labelEn ?? variant}</span>
                          {isEigNext && (
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                              style={{ backgroundColor: "var(--vb-terracotta)", color: "#FFFFFF" }}
                            >
                              Recommended Next (EIG)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                          {meta?.singleChange}
                        </p>
                      </div>

                      <div className="flex gap-1 shrink-0" role="group" aria-label={`Response for ${meta?.labelEn ?? variant}`}>
                        {(
                          [
                            ["skip", "Skip"],
                            ["pass", "Pass ✓"],
                            ["fail", "Fail ✗"],
                          ] as const
                        ).map(([c, lbl]) => {
                          const active = choice === c;
                          return (
                            <button
                              key={c}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setProbeChoice(variant, c)}
                              className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                              style={{
                                backgroundColor: active
                                  ? c === "pass"
                                    ? "#087F68"
                                    : c === "fail"
                                      ? "#B42318"
                                      : "#15233B"
                                  : "var(--vb-surface)",
                                color: active ? "#FFFFFF" : "var(--vb-ink)",
                                borderColor: active ? "transparent" : "var(--vb-border-strong)",
                              }}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* RIGHT: Live Recalculated Engine Output */}
        <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-20">
          <div className="vb-card p-5 sm:p-6 space-y-5">
            {/* Diagnosis Outcome Card */}
            <div
              className="p-4 rounded-xl border space-y-2"
              style={{
                backgroundColor: isAmbig
                  ? "var(--vb-crimson-soft)"
                  : isInsufficient
                    ? "var(--vb-cobalt-soft)"
                    : topMeta
                      ? topMeta.bgTint
                      : "var(--vb-surface-muted)",
                borderColor: isAmbig
                  ? "var(--vb-crimson)"
                  : isInsufficient
                    ? "var(--vb-cobalt-action)"
                    : topMeta?.color ?? "var(--vb-border)",
                color: "#15233B",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  {isAmbig ? (
                    <ShieldAlert className="w-4 h-4 text-red-700" aria-hidden="true" />
                  ) : isInsufficient ? (
                    <AlertTriangle className="w-4 h-4" style={{ color: "#2453A6" }} aria-hidden="true" />
                  ) : topMeta ? (
                    <BarrierIcon barrier={topMeta.id} className="w-4 h-4" />
                  ) : null}
                  <span className="uppercase tracking-wide">
                    {computed.evaluation.status === "probable"
                      ? "Probable Barrier"
                      : computed.evaluation.status === "tentative"
                        ? "Tentative (Moderate)"
                        : computed.evaluation.status === "ambiguous"
                          ? "Ambiguous → Teacher Review"
                          : "Insufficient Evidence"}
                  </span>
                </span>
                <span className="font-mono-tech tabular-nums">
                  Margin: {(computed.evaluation.margin * 100).toFixed(1)} pp
                </span>
              </div>

              <div className="font-editorial text-2xl font-medium">
                {isAmbig
                  ? "Mixed signals — do not force a single label"
                  : isInsufficient
                    ? "No barrier assigned yet — run another check"
                    : topMeta
                      ? `${topMeta.labelEn} (${formatPct(computed.evaluation.confidence)})`
                      : "—"}
              </div>
              <p className="text-xs leading-relaxed opacity-90">
                {computed.evaluation.reasonEn}
              </p>
              {computed.belief.contradictoryFlag && (
                <p className="text-[11px] font-semibold" style={{ color: "#B42318" }}>
                  Contradictory-evidence flag is ACTIVE (e.g., solved Telugu parallel yet missed a physics or visual check).
                </p>
              )}
            </div>

            {/* Live Posterior Probability Bars */}
            <BeliefStateBars
              belief={computed.belief.current}
              diagnosisStatus={computed.evaluation.status}
              primaryBarrier={computed.evaluation.primaryBarrier}
              probesCompleted={computed.belief.probesCompleted}
            />

            {/* Dynamic Recommended Intervention / Next Step */}
            <div className="pt-3 border-t space-y-2.5 text-sm" style={{ borderColor: "var(--vb-border)" }}>
              <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
                Engine Recommendation
              </div>
              {isAmbig ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium" style={{ color: "var(--vb-crimson)" }}>
                    Escalate to human educator review with full attempt trail.
                  </span>
                  <Link href="/teacher" className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5">
                    Open Teacher Queue <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : isInsufficient ? (
                <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                  Next highest-value probe (EIG):{" "}
                  <strong style={{ color: "var(--vb-terracotta)" }}>
                    {computed.nextRecommendedProbe
                      ? VARIANT_LABELS[computed.nextRecommendedProbe]?.labelEn
                      : "All probes executed"}
                  </strong>
                  . Flip it on the left to observe how probabilities shift.
                </p>
              ) : topMeta ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: topMeta.color }}>
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      {topMeta.interventionTitleEn}
                    </div>
                    <p className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                      Runner-up: {computed.ranked[1].barrier} ({formatPct(computed.ranked[1].prob)}) — may coexist as secondary barrier.
                    </p>
                  </div>
                  <Link
                    href={topMeta.id === "CONCEPT" || topMeta.id === "VISUAL" ? "/playground" : "/learn/lesson_newton_2nd"}
                    className="vb-btn-primary text-xs min-h-8 py-1 px-2.5"
                  >
                    Try Support <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : null}
            </div>

            {/* Expandable Why This Diagnosis + Technical View */}
            <WhyThisDiagnosis
              session={computed.syntheticSession}
              attempts={computed.syntheticAttempts}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
