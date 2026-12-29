"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import type { AttemptEvent, DiagnosticSession } from "@/types/domain";
import { BARRIER_META } from "@/lib/constants/barriers";
import { formatPct } from "@/lib/utils";
import { BarrierIcon } from "@/components/diagnostic/BeliefStateBars";

export function BeforeAfterCard({
  session,
  attempts,
  onRestart,
}: {
  session: DiagnosticSession;
  attempts: AttemptEvent[];
  onRestart?: () => void;
}) {
  const baseline = attempts.find((a) => a.stage === "baseline");
  const probes = attempts.filter((a) => a.stage === "probe");
  const reassessments = attempts.filter((a) => a.stage === "reassessment");
  const finalRe = reassessments[reassessments.length - 1];
  const meta = session.primaryBarrier ? BARRIER_META[session.primaryBarrier] : null;

  const improved = session.baselineCorrect === false && session.reassessmentCorrect === true;

  return (
    <section className="space-y-6">
      <div
        className="p-5 rounded-xl border space-y-2"
        style={{
          backgroundColor: improved ? "var(--vb-sage-soft)" : "var(--vb-cobalt-soft)",
          borderColor: improved ? "var(--vb-sage)" : "var(--vb-cobalt-action)",
        }}
      >
        <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: improved ? "var(--vb-sage)" : "var(--vb-cobalt-action)" }}>
          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          <span>
            {session.baselineCorrect
              ? "Solved Independently on First Attempt"
              : improved
                ? "Before → After: Independent Transfer Demonstrated (1/1 fresh problem)"
                : "Session Recorded — Review Evidence Trail"}
          </span>
        </div>
        <p className="text-sm" style={{ color: "var(--vb-ink)" }}>
          {improved
            ? "After barrier-matched support, you solved a brand-new English physics question with different numbers and zero hints."
            : "Every attempt is tracked transparently in your Learning DNA profile."}
        </p>
        <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
          Honest scope note: this card reports this single concept session (0/1 → 1/1), not a generalized exam claim.
        </p>
      </div>

      {/* Side-by-side comparison */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="vb-card p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
            <span>Before Support (Baseline Q0)</span>
            {baseline?.isCorrect ? (
              <span style={{ color: "var(--vb-sage)" }}>Correct</span>
            ) : (
              <span className="inline-flex items-center gap-1" style={{ color: "var(--vb-crimson)" }}>
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> Missed
              </span>
            )}
          </div>
          <div className="text-2xl font-bold font-mono-tech tabular-nums">
            {baseline?.isCorrect ? "1 / 1" : "0 / 1"}
          </div>
          <ul className="text-sm space-y-1" style={{ color: "var(--vb-ink-muted)" }}>
            <li>
              Error pattern:{" "}
              <strong style={{ color: "var(--vb-ink)" }}>
                {baseline?.errorSignature ? baseline.errorSignature.replace(/_/g, " ") : "None"}
              </strong>
            </li>
            <li>Confidence reported: {baseline?.confidenceRating ?? "—"}/5</li>
            {baseline?.reasoningText && (
              <li className="italic border-l-2 pl-2 mt-2" style={{ borderColor: "var(--vb-border-strong)" }}>
                “{baseline.reasoningText}”
              </li>
            )}
          </ul>
        </div>

        <div className="vb-card p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
            <span>After Support (Fresh English, No Hints)</span>
            {finalRe?.isCorrect ? (
              <span className="inline-flex items-center gap-1" style={{ color: "var(--vb-sage)" }}>
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Solved
              </span>
            ) : finalRe ? (
              <span style={{ color: "var(--vb-crimson)" }}>Missed</span>
            ) : (
              <span>—</span>
            )}
          </div>
          <div className="text-2xl font-bold font-mono-tech tabular-nums">
            {finalRe ? (finalRe.isCorrect ? "1 / 1" : "0 / 1") : session.baselineCorrect ? "1 / 1" : "Pending"}
          </div>
          <ul className="text-sm space-y-1" style={{ color: "var(--vb-ink-muted)" }}>
            <li>
              Support matched:{" "}
              {meta ? (
                <span className="inline-flex items-center gap-1 font-semibold" style={{ color: meta.color }}>
                  <BarrierIcon barrier={meta.id} className="w-3.5 h-3.5" />
                  {meta.interventionTitleEn}
                </span>
              ) : (
                "None needed"
              )}
            </li>
            <li>
              Diagnostic certainty:{" "}
              <strong style={{ color: "var(--vb-ink)" }}>
                {session.diagnosisStatus === "no_barrier"
                  ? "Solved baseline"
                  : `${session.diagnosisStatus} (${formatPct(session.diagnosisConfidence)})`}
              </strong>
            </li>
            {finalRe && <li>Confidence reported: {finalRe.confidenceRating}/5</li>}
          </ul>
        </div>
      </div>

      {/* Controlled probes trail */}
      {probes.length > 0 && (
        <div className="vb-card-muted p-4 space-y-2.5">
          <h3 className="text-sm font-semibold">How VidyaBridge Identified the Barrier ({probes.length} controlled probes)</h3>
          <ol className="space-y-2 text-sm">
            {probes.map((p, idx) => (
              <li key={p.id} className="flex items-start justify-between gap-3 border-b pb-2 last:border-b-0 last:pb-0" style={{ borderColor: "var(--vb-border)" }}>
                <div>
                  <span className="font-semibold">
                    Probe {idx + 1}: {p.variantType?.replace(/_/g, " ")}
                  </span>
                  {p.reasoningText && (
                    <span className="block text-xs italic" style={{ color: "var(--vb-ink-muted)" }}>
                      “{p.reasoningText}”
                    </span>
                  )}
                </div>
                <span
                  className="vb-badge shrink-0"
                  style={{
                    backgroundColor: p.isCorrect ? "var(--vb-sage-soft)" : "var(--vb-crimson-soft)",
                    color: p.isCorrect ? "var(--vb-sage)" : "var(--vb-crimson)",
                  }}
                >
                  {p.isCorrect ? "Passed" : "Missed"}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Link href="/profile" className="vb-btn-primary">
          <span>View Updated Learning DNA</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
        <Link href="/compare" className="vb-btn-secondary">
          Open Live Diagnostic Demo
        </Link>
        {onRestart && (
          <button type="button" onClick={onRestart} className="vb-btn-secondary">
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Try Another Attempt</span>
          </button>
        )}
      </div>
    </section>
  );
}
