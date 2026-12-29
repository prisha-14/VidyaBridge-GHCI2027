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
      ? { label: "Likely cause found", bg: "var(--vb-mint)", fg: "var(--vb-success)" }
      : diagnosisStatus === "tentative"
        ? { label: "Moderate confidence", bg: "var(--vb-peach)", fg: "var(--vb-amber)" }
        : diagnosisStatus === "ambiguous"
          ? { label: "Mixed evidence · Teacher review", bg: "var(--vb-crimson-soft)", fg: "var(--vb-crimson)" }
          : diagnosisStatus === "no_barrier"
            ? { label: "No barrier detected", bg: "var(--vb-mint)", fg: "var(--vb-success)" }
            : { label: `Checking evidence (${probesCompleted}/2+)`, bg: "var(--vb-lavender)", fg: "var(--vb-primary)" };

  return (
    <div className="space-y-3.5" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-heading font-semibold" style={{ color: "var(--vb-ink-muted)" }}>
          Evidence strength
        </span>
        <span className="vb-badge" style={{ backgroundColor: statusMeta.bg, color: statusMeta.fg }}>
          {statusMeta.label}
        </span>
      </div>

      <div className={compact ? "space-y-2.5" : "space-y-3"}>
        {sorted.map((barrier) => {
          const meta = BARRIER_META[barrier];
          const prob = belief[barrier];
          const isTop = primaryBarrier === barrier && diagnosisStatus !== "insufficient";
          return (
            <div key={barrier} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-2 font-medium" style={{ color: isTop ? "var(--vb-ink)" : "var(--vb-ink-muted)" }}>
                  <span
                    className="inline-flex items-center justify-center w-6 h-6 rounded-lg"
                    style={{
                      backgroundColor: isTop ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                      color: isTop ? "var(--vb-primary)" : meta.color,
                    }}
                  >
                    <BarrierIcon barrier={barrier} className="w-3.5 h-3.5" />
                  </span>
                  <span className={isTop ? "font-heading font-bold" : ""}>{meta.shortLabel}</span>
                </span>
                <span className="font-mono-tech tabular-nums font-semibold" style={{ color: isTop ? "var(--vb-primary)" : "var(--vb-ink-muted)" }}>
                  {formatPct(prob)}
                </span>
              </div>
              <div
                className="h-2.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: "var(--vb-surface-muted)" }}
                role="meter"
                aria-label={`${meta.labelEn} likelihood`}
                aria-valuenow={Math.round(prob * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <motion.div
                  initial={false}
                  animate={{ width: `${Math.max(2, prob * 100)}%` }}
                  transition={{ duration: 0.32, ease: "easeOut" }}
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: isTop ? "var(--vb-primary)" : meta.color,
                    opacity: isTop ? 1 : 0.72,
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
