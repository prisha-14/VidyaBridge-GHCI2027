"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, HelpCircle } from "lucide-react";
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
    <div
      className="rounded-2xl overflow-hidden"
      style={{
        backgroundColor: "var(--vb-surface-muted)",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-2 cursor-pointer text-left text-sm font-heading font-semibold"
        style={{ color: "var(--vb-ink)" }}
      >
        <span className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 shrink-0" style={{ color: "var(--vb-primary)" }} aria-hidden="true" />
          <span>See how we know</span>
        </span>
        {open ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
      </button>

      {open && (
        <div className="px-4 pb-5 pt-2 space-y-4 text-xs leading-relaxed">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-xl p-3.5 space-y-1.5" style={{ backgroundColor: "var(--vb-surface)" }}>
              <div className="font-heading font-bold text-xs" style={{ color: "var(--vb-success)" }}>
                Supporting signals
              </div>
              <ul className="list-disc list-inside space-y-1" style={{ color: "var(--vb-ink)" }}>
                {report.supportingEvidence.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl p-3.5 space-y-1.5" style={{ backgroundColor: "var(--vb-surface)" }}>
              <div className="font-heading font-bold text-xs" style={{ color: "var(--vb-crimson)" }}>
                Conflicting signals
              </div>
              {report.contradictoryEvidence.length === 0 ? (
                <p style={{ color: "var(--vb-ink-muted)" }}>None observed across the checks we ran.</p>
              ) : (
                <ul className="list-disc list-inside space-y-1" style={{ color: "var(--vb-ink)" }}>
                  {report.contradictoryEvidence.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: "var(--vb-surface)" }}>
            <div className="font-heading font-bold text-xs" style={{ color: "var(--vb-primary)" }}>
              Other possible explanations
            </div>
            <ul className="list-disc list-inside space-y-0.5" style={{ color: "var(--vb-ink-muted)" }}>
              {report.alternativeExplanations.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl p-3.5" style={{ backgroundColor: "var(--vb-peach)", color: "var(--vb-peach-ink)" }}>
            <strong>What remains uncertain:</strong> {report.remainingUncertainty}
          </div>

          <div className="rounded-xl p-3.5" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-mint-ink)" }}>
            <strong>Recommended next step:</strong> {report.recommendedNextAction}
          </div>

          {/* Optional expandable Bayesian calculation breakdown */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setTechOpen((v) => !v)}
              aria-expanded={techOpen}
              className="text-xs font-heading font-semibold underline cursor-pointer"
              style={{ color: "var(--vb-primary)" }}
            >
              {techOpen ? "Hide calculation details" : "Show calculation details"}
            </button>

            {techOpen && (
              <div className="mt-3 space-y-3 font-mono-tech text-[11px]">
                <div className="p-3.5 rounded-xl space-y-1" style={{ backgroundColor: "var(--vb-surface)" }}>
                  <div className="font-semibold">Model rules &amp; assumptions</div>
                  <p>• Uniform starting prior: 16.7% across 6 possible causes.</p>
                  <p>• At least 2 controlled checks required before a tentative conclusion.</p>
                  <p>• Written explanation cues capped at ×1.4 weight.</p>
                  <p>• Model probabilities guide tutoring — they are heuristic parameters awaiting classroom calibration, not proven accuracy.</p>
                </div>

                <div className="overflow-x-auto rounded-xl" style={{ backgroundColor: "var(--vb-surface)" }}>
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr style={{ backgroundColor: "var(--vb-lavender)" }}>
                        <th className="p-2">Step</th>
                        <th className="p-2">Trigger</th>
                        {ALL_BARRIERS.map((b) => (
                          <th key={b} className="p-2 text-right">{b}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {session.beliefState.history.map((h) => (
                        <tr key={h.step} className="border-t" style={{ borderColor: "var(--vb-border)" }}>
                          <td className="p-2 font-semibold">{h.label}</td>
                          <td className="p-2">{h.trigger}</td>
                          {ALL_BARRIERS.map((b) => (
                            <td key={b} className="p-2 text-right tabular-nums">
                              {formatPct(h.belief[b])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {session.beliefState.usedVariants.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-semibold">Update weights used:</div>
                    {session.beliefState.usedVariants
                      .filter((v): v is Exclude<typeof v, "base_en"> => v !== "base_en")
                      .map((v) => (
                        <div key={v} className="p-2.5 rounded-xl" style={{ backgroundColor: "var(--vb-surface)" }}>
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
