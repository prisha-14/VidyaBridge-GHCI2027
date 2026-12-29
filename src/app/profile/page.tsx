"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, ArrowRight } from "lucide-react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { useApp } from "@/components/providers/AppProvider";
import { BARRIER_META } from "@/lib/constants/barriers";
import { formatPct } from "@/lib/utils";
import type { DiagnosticSession, LearningDnaRecord } from "@/types/domain";
import { BarrierIcon } from "@/components/diagnostic/BeliefStateBars";

interface HydratedSession extends DiagnosticSession {
  lessonTitle?: string;
}

export default function ProfileDnaPage() {
  const { learner } = useApp();
  const [dna, setDna] = useState<LearningDnaRecord[]>([]);
  const [sessions, setSessions] = useState<HydratedSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!learner) return;
    let cancelled = false;
    fetch(`/api/profile/${learner.id}/dna`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { dna?: LearningDnaRecord[]; sessions?: HydratedSession[] } | null) => {
        if (cancelled) return;
        if (d) {
          setDna(d.dna ?? []);
          setSessions(d.sessions ?? []);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [learner]);

  const radarData = dna.map((r) => ({
    dimension: BARRIER_META[r.dimension].shortLabel,
    score: r.masteryScore,
    evidence: r.evidenceCount,
  }));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="main-heading" tabIndex={-1} className="font-editorial text-3xl sm:text-4xl">
              Learning DNA Profile
            </h1>
            {learner && (
              <span
                className="vb-badge"
                style={{
                  backgroundColor: learner.dataOrigin === "real_learner" ? "var(--vb-sage-soft)" : "var(--vb-amber-soft)",
                  color: learner.dataOrigin === "real_learner" ? "var(--vb-sage)" : "var(--vb-amber)",
                }}
              >
                {learner.displayName} · {learner.dataOrigin === "real_learner" ? "Real Learner" : "Demo Persona"}
              </span>
            )}
          </div>
          <p className="text-sm max-w-[65ch]" style={{ color: "var(--vb-ink-muted)" }}>
            Tracks 6 distinct learning dimensions separately with explicit sample counts (<code>n</code>). Low-<code>n</code> bars remain visually tentative so VidyaBridge never overclaims mastery.
          </p>
        </div>

        {learner && (
          <div className="flex gap-2">
            <a href={`/api/profile/${learner.id}/export?format=csv`} className="vb-btn-secondary text-sm">
              <Download className="w-4 h-4" aria-hidden="true" /> CSV
            </a>
            <a href={`/api/profile/${learner.id}/export?format=json`} className="vb-btn-secondary text-sm">
              <Download className="w-4 h-4" aria-hidden="true" /> JSON
            </a>
          </div>
        )}
      </div>

      {loading ? (
        <div className="vb-card p-8 animate-pulse text-sm" style={{ color: "var(--vb-ink-muted)" }}>
          Loading Learning DNA…
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Radar Chart */}
          <section className="lg:col-span-5 vb-card p-6 space-y-3">
            <h2 className="text-lg font-semibold">6-Dimension Profile</h2>
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="var(--vb-border-strong)" />
                  <PolarAngleAxis dataKey="dimension" tick={{ fill: "var(--vb-ink)", fontSize: 11 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "var(--vb-ink-muted)", fontSize: 10 }} />
                  <Radar name="Score" dataKey="score" stroke="#2451A6" fill="#2451A6" fillOpacity={0.25} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
              Baseline starts neutral at 50/100 (<code>n = 0</code>) until observed session evidence accumulates.
            </p>
          </section>

          {/* Accessible bar table alternative */}
          <section className="lg:col-span-7 vb-card p-6 space-y-4">
            <h2 className="text-lg font-semibold">Dimension Breakdown (Accessible Data View)</h2>
            <div className="space-y-3">
              {dna.map((rec) => {
                const meta = BARRIER_META[rec.dimension];
                const tentative = rec.evidenceCount < 2;
                return (
                  <div key={rec.dimension} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <span className="w-6 h-6 rounded inline-flex items-center justify-center" style={{ backgroundColor: meta.bgTint, color: meta.color }}>
                          <BarrierIcon barrier={rec.dimension} className="w-3.5 h-3.5" />
                        </span>
                        <span>{meta.labelEn}</span>
                      </span>
                      <span className="font-mono-tech text-xs tabular-nums">
                        <strong>{rec.masteryScore}</strong>/100 · n={rec.evidenceCount}{" "}
                        {tentative ? "(tentative)" : ""}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full overflow-hidden border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${rec.masteryScore}%`,
                          backgroundColor: meta.color,
                          opacity: tentative ? 0.55 : 1,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Session History */}
      <section className="vb-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Diagnostic Session History ({sessions.length})</h2>
          <Link href="/learn/lesson_newton_2nd" className="text-sm font-semibold inline-flex items-center gap-1" style={{ color: "var(--vb-cobalt-action)" }}>
            Start New Session <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {sessions.length === 0 ? (
          <p className="text-sm py-4" style={{ color: "var(--vb-ink-muted)" }}>
            No sessions recorded for this profile yet. Complete a Newton’s Laws diagnostic session to see before-and-after progress here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <caption className="visually-hidden">Session history and before-after outcomes</caption>
              <thead>
                <tr className="border-b text-xs uppercase" style={{ borderColor: "var(--vb-border)", color: "var(--vb-ink-muted)" }}>
                  <th scope="col" className="py-2 pr-4">Lesson</th>
                  <th scope="col" className="py-2 pr-4">Origin</th>
                  <th scope="col" className="py-2 pr-4">Baseline</th>
                  <th scope="col" className="py-2 pr-4">Probes</th>
                  <th scope="col" className="py-2 pr-4">Barrier</th>
                  <th scope="col" className="py-2 pr-4">Reassessment</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className="border-b" style={{ borderColor: "var(--vb-border)" }}>
                    <td className="py-3 pr-4 font-medium">{s.lessonTitle ?? s.lessonId}</td>
                    <td className="py-3 pr-4">
                      <span className="vb-badge" style={{ backgroundColor: s.dataOrigin === "real_learner" ? "var(--vb-sage-soft)" : "var(--vb-amber-soft)", color: s.dataOrigin === "real_learner" ? "var(--vb-sage)" : "var(--vb-amber)" }}>
                        {s.dataOrigin === "real_learner" ? "Real" : "Demo"}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono-tech">{s.baselineCorrect === undefined ? "—" : s.baselineCorrect ? "1/1" : "0/1"}</td>
                    <td className="py-3 pr-4 font-mono-tech">{s.beliefState.probesCompleted}</td>
                    <td className="py-3 pr-4">
                      {s.primaryBarrier ? `${s.primaryBarrier} (${formatPct(s.diagnosisConfidence)})` : s.diagnosisStatus}
                    </td>
                    <td className="py-3 pr-4 font-mono-tech">
                      {s.reassessmentCorrect === undefined ? (s.status === "needs_teacher_review" ? "Teacher Review" : "—") : s.reassessmentCorrect ? "1/1 ✓" : "0/1"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
