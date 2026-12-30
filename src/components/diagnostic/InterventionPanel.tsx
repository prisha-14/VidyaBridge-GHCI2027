"use client";

import React, { useState } from "react";
import { BookOpen, CheckCircle2, Flag, ArrowRight } from "lucide-react";
import type { InterventionContent } from "@/types/domain";
import { BARRIER_META } from "@/lib/constants/barriers";
import { MathFormula } from "@/components/physics/MathFormula";
import { InertiaCartSim } from "@/components/physics/InertiaCartSim";
import { InteractiveFbdBuilder } from "@/components/physics/FreeBodyDiagram";
import { AudioPlayer } from "@/components/speech/AudioPlayer";
import { BarrierIcon } from "@/components/diagnostic/BeliefStateBars";

export function InterventionPanel({
  content,
  onContinueToReassessment,
  onChallengeDiagnosis,
}: {
  content: InterventionContent;
  onContinueToReassessment: () => void;
  onChallengeDiagnosis: (note: string) => Promise<void>;
}) {
  const meta = BARRIER_META[content.barrierType];
  const [checkedBoxes, setCheckedBoxes] = useState<Record<number, boolean>>({});
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [challengeNote, setChallengeNote] = useState("");
  const [challengeSent, setChallengeSent] = useState(false);

  const handleChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (challengeNote.trim().length < 4) return;
    await onChallengeDiagnosis(challengeNote.trim());
    setChallengeSent(true);
    setChallengeOpen(false);
  };

  return (
    <section className="space-y-6">
      <div
        className="p-5 rounded-xl border space-y-3"
        style={{
          backgroundColor: meta.bgTint,
          borderColor: meta.color,
          color: "#18202C",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="vb-badge bg-white/80" style={{ color: meta.color }}>
            <BarrierIcon barrier={content.barrierType} className="w-3.5 h-3.5" />
            <span>Matched to: {meta.labelEn}</span>
          </span>
          <span className="text-xs font-medium opacity-80">
            {content.generationOrigin === "gemini_live"
              ? "Gemini Live · Passage-Grounded"
              : "Curated OpenStax Intervention"}
          </span>
        </div>

        <h3 className="text-xl font-semibold font-heading leading-snug">
          {content.titleEn}
        </h3>
        <p className="font-telugu text-sm font-medium" lang="te">
          {content.titleTe}
        </p>
        <AudioPlayer
          compact
          label={content.titleEn}
          textEn={content.explanationEn}
          textTe={content.explanationTe}
          textMixed={`${content.explanationTe} ${content.explanationEn}`}
          allowExplainMode
        />

        <div className="text-sm bg-white/75 rounded-lg p-3 space-y-1">
          <p className="font-semibold">Why VidyaBridge chose this:</p>
          <p>{content.whySelectedEn}</p>
          <p className="font-telugu text-xs opacity-90" lang="te">
            {content.whySelectedTe}
          </p>
        </div>
      </div>

      {/* Main explanation */}
      <div className="space-y-3 vb-paper-margin">
        <p className="text-sm sm:text-base leading-relaxed">{content.explanationEn}</p>
        <p className="font-telugu text-sm leading-relaxed" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
          {content.explanationTe}
        </p>
      </div>

      {/* Barrier-specific interactive widget */}
      {content.interactiveType === "term_bridge" && content.bridgeTerms && (
        <div className="grid sm:grid-cols-3 gap-3">
          {content.bridgeTerms.map((term) => (
            <div key={term.termEn} className="vb-card p-4 space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <strong className="text-base">{term.termEn}</strong>
                {term.symbol && (
                  <code className="text-xs font-mono-tech px-1.5 py-0.5 rounded" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                    {term.symbol}
                  </code>
                )}
              </div>
              <p className="font-telugu font-semibold" lang="te" style={{ color: "var(--vb-terracotta)" }}>
                {term.termTe}
              </p>
              <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                {term.intuitionEn}
              </p>
              <p className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                {term.intuitionTe}
              </p>
              {term.unit && (
                <span className="inline-block text-[11px] font-mono-tech pt-1" style={{ color: "var(--vb-cobalt-action)" }}>
                  Unit: {term.unit}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {content.interactiveType === "sentence_chunker" && content.sentenceChunks && (
        <div className="space-y-2.5">
          {content.sentenceChunks.map((chunk, i) => (
            <div
              key={i}
              className="vb-card p-3.5 grid sm:grid-cols-[90px_1fr_1fr] gap-3 items-center text-sm"
            >
              <span className="vb-badge justify-center" style={{ backgroundColor: "var(--vb-cobalt-soft)", color: "var(--vb-cobalt-action)" }}>
                {chunk.tag}
              </span>
              <div>
                <div className="font-medium">{chunk.clauseEn}</div>
                <div className="text-xs" style={{ color: "var(--vb-sage)" }}>
                  → {chunk.plainEn}
                </div>
              </div>
              <div className="font-telugu text-sm" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                {chunk.clauseTe}
              </div>
            </div>
          ))}
        </div>
      )}

      {content.interactiveType === "cart_simulator" && <InertiaCartSim />}

      {content.interactiveType === "fbd_builder" && (
        <InteractiveFbdBuilder
          massKg={content.fbdTarget?.massKg}
          pushForceN={content.fbdTarget?.pushForceN}
          frictionForceN={content.fbdTarget?.frictionForceN}
          pushDirection={content.fbdTarget?.pushDirection}
        />
      )}

      {(content.interactiveType === "algebra_stepper" || content.interactiveType === "dissection_checklist") && (
        <div className="space-y-2">
          {content.workedSteps.map((step, i) => (
            <label
              key={i}
              className="vb-card p-3.5 flex items-start gap-3 cursor-pointer text-sm"
            >
              <input
                type="checkbox"
                checked={Boolean(checkedBoxes[i])}
                onChange={(e) =>
                  setCheckedBoxes((prev) => ({ ...prev, [i]: e.target.checked }))
                }
                className="w-5 h-5 mt-0.5 shrink-0"
              />
              <div className="space-y-1 flex-1">
                <div className="font-medium">{step.labelEn}</div>
                <div className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                  {step.labelTe}
                </div>
                {step.equation && (
                  <div className="pt-1 overflow-x-auto">
                    <MathFormula tex={step.equation} display={false} />
                  </div>
                )}
              </div>
            </label>
          ))}
        </div>
      )}

      {/* Worked steps summary for visual/vocab/lang modes */}
      {content.interactiveType !== "algebra_stepper" &&
        content.interactiveType !== "dissection_checklist" && (
          <ol className="space-y-2.5 list-decimal list-inside">
            {content.workedSteps.map((step, idx) => (
              <li
                key={idx}
                className="p-3 rounded-lg border text-sm space-y-1"
                style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}
              >
                <span className="font-medium">{step.labelEn}</span>
                <span className="block font-telugu text-xs pl-5" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                  {step.labelTe}
                </span>
                {step.equation && (
                  <div className="pl-5 pt-1 overflow-x-auto">
                    <MathFormula tex={step.equation} display={false} />
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}

      {/* Source citations */}
      <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--vb-ink-muted)" }}>
        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Cited source passages:</span>
        {content.citationLabels.map((label) => (
          <span
            key={label}
            className="px-2 py-0.5 rounded border font-mono-tech"
            style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}
          >
            {label}
          </span>
        ))}
      </div>

      {/* Actions */}
      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t" style={{ borderColor: "var(--vb-border)" }}>
        <button
          type="button"
          onClick={() => setChallengeOpen((v) => !v)}
          className="text-sm font-medium inline-flex items-center gap-1.5 underline cursor-pointer"
          style={{ color: "var(--vb-ink-muted)" }}
        >
          <Flag className="w-3.5 h-3.5" aria-hidden="true" />
          {challengeSent ? "Sent to Teacher Review Queue" : "Disagree with this diagnosis?"}
        </button>

        <button type="button" onClick={onContinueToReassessment} className="vb-btn-primary">
          <span>Try a fresh unhinted problem</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {challengeOpen && (
        <form onSubmit={handleChallenge} className="vb-card-muted p-4 space-y-3">
          <label htmlFor="challenge-note" className="block text-sm font-semibold">
            Tell your teacher why this suggestion doesn’t fit:
          </label>
          <textarea
            id="challenge-note"
            rows={2}
            value={challengeNote}
            onChange={(e) => setChallengeNote(e.target.value)}
            className="w-full rounded-lg border p-2.5 text-sm"
            style={{ backgroundColor: "var(--vb-surface)", borderColor: "var(--vb-border-strong)" }}
            placeholder="e.g., I knew the words already — I just slipped on division."
            required
          />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setChallengeOpen(false)} className="vb-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="vb-btn-primary">
              Submit for Teacher Review
            </button>
          </div>
        </form>
      )}

      {challengeSent && (
        <p className="text-xs flex items-center gap-1.5" style={{ color: "var(--vb-sage)" }}>
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          Your challenge was logged to the Teacher Review Queue.
        </p>
      )}
    </section>
  );
}
