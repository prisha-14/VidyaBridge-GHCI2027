"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Code2, HelpCircle } from "lucide-react";
import {
  buildWhyThisDiagnosis,
  LIKELIHOOD_MATRIX,
} from "@/lib/diagnostic/engine";
import { ALL_BARRIERS, type AttemptEvent, type DiagnosticSession } from "@/types/domain";
import { formatPct } from "@/lib/utils";

export function WhyThisDiagnosis({
  session,
  attempts = [],
}: {
  session: DiagnosticSession;
  attempts?: AttemptEvent[];
}) {
  const [open, setOpen] = useState(false);
  const [techOpen, setTechOpen] = useState(false);

  const report = buildWhyThisDiagnosis({
    beliefState: session.beliefState,
    diagnosisStatus: session.diagnosisStatus,
    primaryBarrier: session.primaryBarrier,
    secondaryBarrier: session.secondaryBarrier,
    baselineCorrect: session.baselineCorrect,
    attempts,
  });

  return (
    <div className="rounded-xl border text-xs" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 cursor-pointer text-left font-semibold"
      >
        <span className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4" style={{ color: "var(--vb-cobalt-action)" }} aria-hidden="true" />
          <span>Why this diagnosis? ({report.confidenceLabel})</span>
        </span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      {open && (
        <div className="px-4 pb-4 pt-2 border-t space-y-3" style={{ borderColor: "var(--vb-border)" }}>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="font-semibold" style={{ color: "var(--vb-sage)" }}>
                1. Supporting evidence
              </div>
              <ul className="list-disc list-inside space-y-1" style={{ color: "var(--vb-ink)" }}>
                {report.supportingEvidence.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1">
              <div className="font-semibold" style={{ color: "var(--vb-crimson)" }}>
                2. Contradictory evidence
              </div>
              {report.contradictoryEvidence.length === 0 ? (
                <p style={{ color: "var(--vb-ink-muted)" }}>None observed across executed checks.</p>
              ) : (
                <ul className="list-disc list-inside space-y-1">
                  {report.contradictoryEvidence.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-semibold" style={{ color: "var(--vb-cobalt-action)" }}>
              3. Alternative explanations (coexisting barriers possible)
            </div>
            <ul className="list-disc list-inside space-y-0.5" style={{ color: "var(--vb-ink-muted)" }}>
              {report.alternativeExplanations.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="p-2.5 rounded-lg" style={{ backgroundColor: "var(--vb-amber-soft)", color: "#78350F" }}>
            <strong>4. Remaining uncertainty:</strong> {report.remainingUncertainty}
          </div>

          <div className="p-2.5 rounded-lg" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
            <strong>5. Recommended next action:</strong> {report.recommendedNextAction}
          </div>

          {/* Optional Technical View: Real Bayesian math & assumptions */}
          <div className="pt-2 border-t" style={{ borderColor: "var(--vb-border)" }}>
            <button
              type="button"
              onClick={() => setTechOpen((v) => !v)}
              aria-expanded={techOpen}
              className="inline-flex items-center gap-1.5 font-semibold underline cursor-pointer"
              style={{ color: "var(--vb-cobalt-action)" }}
            >
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{techOpen ? "Hide Technical View (Bayesian Details)" : "Show Technical View (Bayesian Details)"}</span>
            </button>

            {techOpen && (
              <div className="mt-3 space-y-3 font-mono-tech text-[11px]">
                <div className="p-3 rounded-lg border space-y-1" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}>
                  <div className="font-semibold">Decision rules &amp; unvalidated assumptions:</div>
                  <p>• Uniform prior: 16.7% per barrier (past DNA never biases new sessions).</p>
                  <p>• Hard gate: min 2 controlled probes before tentative/probable output.</p>
                  <p>• NLP cue multiplier hard-capped at ×1.4.</p>
                  <p>• Stopping thresholds: PROBABLE ≥ 65% &amp; margin ≥ 18 pp (no conflict); TENTATIVE ≥ 48% &amp; margin ≥ 12 pp after 3 probes; else AMBIGUOUS → Teacher Review.</p>
                  <p style={{ color: "var(--vb-terracotta)" }}>
                    • Status: Heuristic likelihood weights awaiting empirical calibration in the proposed 20–30 student pilot. Model probabilities are NOT proven diagnostic accuracy.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse border" style={{ borderColor: "var(--vb-border)" }}>
                    <thead>
                      <tr style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                        <th className="p-1.5 border" style={{ borderColor: "var(--vb-border)" }}>Step</th>
                        <th className="p-1.5 border" style={{ borderColor: "var(--vb-border)" }}>Trigger</th>
                        {ALL_BARRIERS.map((b) => (
                          <th key={b} className="p-1.5 border text-right" style={{ borderColor: "var(--vb-border)" }}>{b}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {session.beliefState.history.map((h) => (
                        <tr key={h.step}>
                          <td className="p-1.5 border font-semibold" style={{ borderColor: "var(--vb-border)" }}>{h.label}</td>
                          <td className="p-1.5 border" style={{ borderColor: "var(--vb-border)" }}>{h.trigger}</td>
                          {ALL_BARRIERS.map((b) => (
                            <td key={b} className="p-1.5 border text-right tabular-nums" style={{ borderColor: "var(--vb-border)" }}>
                              {formatPct(h.belief[b])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {session.beliefState.usedVariants.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-semibold">Likelihood multipliers used (Pass / Fail):</div>
                    {session.beliefState.usedVariants
                      .filter((v): v is Exclude<typeof v, "base_en"> => v !== "base_en")
                      .map((v) => (
                        <div key={v} className="p-2 rounded border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}>
                          <strong>{v}:</strong> pass={JSON.stringify(LIKELIHOOD_MATRIX[v].pass)} · fail={JSON.stringify(LIKELIHOOD_MATRIX[v].fail)}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
