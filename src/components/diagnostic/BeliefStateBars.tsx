"use client";

import React from "react";
import {
  Atom,
  BookOpen,
  Calculator,
  Compass,
  FileSearch,
  Languages,
} from "lucide-react";
import { motion } from "framer-motion";
import { ALL_BARRIERS, type BarrierType, type BeliefVector, type DiagnosisStatus } from "@/types/domain";
import { BARRIER_META } from "@/lib/constants/barriers";
import { formatPct } from "@/lib/utils";

const ICON_MAP = {
  "book-open": BookOpen,
  languages: Languages,
  atom: Atom,
  calculator: Calculator,
  "file-search": FileSearch,
  compass: Compass,
};

export function BarrierIcon({ barrier, className = "w-4 h-4" }: { barrier: BarrierType; className?: string }) {
  const Icon = ICON_MAP[BARRIER_META[barrier].iconKey];
  return <Icon className={className} aria-hidden="true" />;
}

export function BeliefStateBars({
  belief,
  diagnosisStatus,
  primaryBarrier,
  probesCompleted,
  compact = false,
}: {
  belief: BeliefVector;
  diagnosisStatus: DiagnosisStatus;
  primaryBarrier?: BarrierType | null;
  probesCompleted: number;
  compact?: boolean;
}) {
  const sorted = [...ALL_BARRIERS].sort((a, b) => belief[b] - belief[a]);

  const statusMeta =
    diagnosisStatus === "probable"
      ? { label: "Probable Barrier", bg: "var(--vb-sage-soft)", fg: "var(--vb-sage)" }
      : diagnosisStatus === "tentative"
        ? { label: "Tentative (Moderate Confidence)", bg: "var(--vb-amber-soft)", fg: "var(--vb-amber)" }
        : diagnosisStatus === "ambiguous"
          ? { label: "Mixed Evidence → Teacher Review", bg: "var(--vb-crimson-soft)", fg: "var(--vb-crimson)" }
          : diagnosisStatus === "no_barrier"
            ? { label: "No Barrier Flagged", bg: "var(--vb-sage-soft)", fg: "var(--vb-sage)" }
            : { label: `Collecting Evidence (${probesCompleted}/2+ probes)`, bg: "var(--vb-cobalt-soft)", fg: "var(--vb-cobalt-action)" };

  return (
    <div className="space-y-3" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
          Hypothesis Posterior
        </span>
        <span className="vb-badge" style={{ backgroundColor: statusMeta.bg, color: statusMeta.fg }}>
          {statusMeta.label}
        </span>
      </div>

      <div className={compact ? "space-y-2" : "space-y-2.5"}>
        {sorted.map((barrier) => {
          const meta = BARRIER_META[barrier];
          const prob = belief[barrier];
          const isTop = primaryBarrier === barrier && diagnosisStatus !== "insufficient";
          return (
            <div key={barrier} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-medium">
                  <span
                    className="inline-flex items-center justify-center w-5 h-5 rounded"
                    style={{ backgroundColor: meta.bgTint, color: meta.color }}
                  >
                    <BarrierIcon barrier={barrier} className="w-3 h-3" />
                  </span>
                  <span className={isTop ? "font-bold" : ""}>{meta.shortLabel}</span>
                </span>
                <span className="font-mono-tech tabular-nums font-semibold">
                  {formatPct(prob)}
                </span>
              </div>
              <div
                className="h-2.5 w-full rounded-full overflow-hidden border"
                style={{
                  backgroundColor: "var(--vb-surface-muted)",
                  borderColor: isTop ? meta.color : "var(--vb-border)",
                }}
                role="meter"
                aria-label={`${meta.labelEn} probability`}
                aria-valuenow={Math.round(prob * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <motion.div
                  initial={false}
                  animate={{ width: `${Math.max(1.5, prob * 100)}%` }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: meta.color,
                    borderStyle: meta.borderStyle,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
