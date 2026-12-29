"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Download, Flag, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/components/providers/AppProvider";
import { BARRIER_META } from "@/lib/constants/barriers";
import { formatPct } from "@/lib/utils";
import type { BarrierType, DiagnosticSession, LearningDnaRecord } from "@/types/domain";
import { BarrierIcon } from "@/components/diagnostic/BeliefStateBars";

interface HydratedSession extends DiagnosticSession {
  lessonTitle?: string;
}

const DIM_GUIDANCE: Record<BarrierType, { tip: string; ctaLabel: string; href: string }> = {
  VOCAB: {
    tip: "Your recent answers suggest that strengthening English-to-Telugu terms like friction (ఘర్షణ) and net force (ఫలిత బలం) may help you solve more problems independently.",
    ctaLabel: "Practise These Terms",
    href: "/learn?tab=glossary",
  },
  LANG: {
    tip: "Try splitting long multi-clause English prompts into Given → Direction → Unknown before computing.",
    ctaLabel: "Open Reading Studio",
    href: "/learn/lesson_newton_2nd",
  },
  CONCEPT: {
    tip: "Compare empty vs. loaded autorickshaws under the same push to lock in a = F_net / m.",
    ctaLabel: "Open Physics Playground",
    href: "/playground",
  },
  MATH: {
    tip: "Isolate a = F_net / m and check SI unit cancellation (N ÷ kg = m/s²) before moving to multi-step items.",
    ctaLabel: "Practise Newton’s 2nd Law",
    href: "/learn/lesson_newton_2nd",
  },
  Q_COMP: {
    tip: "Circle the exact quantity asked and its unit first so you don’t stop at net force instead of acceleration.",
    ctaLabel: "Try Dissection Studio",
    href: "/learn/lesson_newton_2nd",
  },
  VISUAL: {
    tip: "Sketch opposing horizontal force arrows before adding or subtracting magnitudes.",
    ctaLabel: "Open Force-Arrow Playground",
    href: "/playground",
  },
};

export default function ProfileDnaPage() {
  const { learner, announce } = useApp();
  const [dna, setDna] = useState<LearningDnaRecord[]>([]);
  const [sessions, setSessions] = useState<HydratedSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDim, setSelectedDim] = useState<string>("VOCAB");
  const [challengedIds, setChallengedIds] = useState<Set<string>>(new Set());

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

  // Derived 7th dimension: Independent Application (strictly from real reassessment attempts)
  const reassessedSessions = sessions.filter((s) => s.reassessmentCorrect !== undefined);
  const indepSolved = reassessedSessions.filter((s) => s.reassessmentCorrect === true).length;
  const indepScore =
    reassessedSessions.length > 0
      ? Math.round((indepSolved / reassessedSessions.length) * 100)
      : null;

  const allSeven = [
    ...dna.map((r) => ({
      id: r.dimension,
      label: BARRIER_META[r.dimension].labelEn,
      shortLabel: BARRIER_META[r.dimension].shortLabel,
      score: r.evidenceCount > 0 ? r.masteryScore : null,
      evidence: r.evidenceCount,
      color: BARRIER_META[r.dimension].color,
      tip: DIM_GUIDANCE[r.dimension].tip,
      ctaLabel: DIM_GUIDANCE[r.dimension].ctaLabel,
      href: DIM_GUIDANCE[r.dimension].href,
    })),
    {
      id: "INDEP_APP",
      label: "Independent Application",
      shortLabel: "Indep. App.",
      score: indepScore,
      evidence: reassessedSessions.length,
      color: "#087F68",
      tip:
        reassessedSessions.length > 0
          ? `Solved ${indepSolved}/${reassessedSessions.length} fresh unhinted English reassessment item(s) independently.`
          : "Complete a diagnostic session including the fresh unhinted English reassessment to measure independent transfer.",
      ctaLabel: "Open Studio",
      href: "/learn/lesson_newton_2nd",
    },
  ];

  const assessed = allSeven.filter((d) => d.score !== null && d.evidence > 0);
  const strengths = assessed.filter((d) => (d.score ?? 0) >= 60).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const needsSupport = assessed.filter((d) => (d.score ?? 0) < 60).sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
  const activeDetail = allSeven.find((d) => d.id === selectedDim) ?? allSeven[0];

  const radarData = allSeven.map((d) => ({
    dimension: d.shortLabel,
    score: d.score ?? 0,
    assessed: d.evidence > 0,
  }));

  const progressData = [...sessions]
    .reverse()
    .map((s, idx) => ({
      session: `#${idx + 1}`,
      baseline: s.baselineCorrect === undefined ? 0 : s.baselineCorrect ? 100 : 0,
      reassessment: s.reassessmentCorrect === undefined ? null : s.reassessmentCorrect ? 100 : 0,
    }));

  const handleChallengeSession = async (sessionId: string) => {
    const res = await fetch(`/api/sessions/${sessionId}/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        note: "Requested teacher review directly from Learning DNA profile history.",
      }),
    });
    if (res.ok) {
      setChallengedIds((prev) => new Set([...prev, sessionId]));
      announce("Assessment challenge sent to Teacher Review Queue.");
    }
  };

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
          <p className="text-sm max-w-[68ch]" style={{ color: "var(--vb-ink-muted)" }}>
            Tracks 7 distinct dimensions separately with explicit sample counts (<code>n</code>). Unassessed dimensions show <strong>“More evidence needed”</strong> instead of invented percentages.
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
        <>
          {/* Strengths, Support, Recommended Next */}
          <div className="grid md:grid-cols-3 gap-4">
            <div className="vb-card p-5 space-y-1.5">
              <h2 className="text-xs font-semibold uppercase" style={{ color: "var(--vb-sage)" }}>Strengths</h2>
              {strengths.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>More evidence needed — complete a lesson to populate.</p>
              ) : (
                <ul className="text-sm space-y-1">
                  {strengths.slice(0, 3).map((s) => (
                    <li key={s.id} className="font-medium">{s.shortLabel} ({s.score}/100, n={s.evidence})</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="vb-card p-5 space-y-1.5">
              <h2 className="text-xs font-semibold uppercase" style={{ color: "var(--vb-terracotta)" }}>Areas Requiring Support</h2>
              {needsSupport.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>No low-evidence areas flagged yet.</p>
              ) : (
                <ul className="text-sm space-y-1">
                  {needsSupport.slice(0, 3).map((s) => (
                    <li key={s.id} className="font-medium">{s.shortLabel} ({s.score}/100, n={s.evidence})</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="vb-card p-5 space-y-2 vb-paper-margin">
              <h2 className="text-xs font-semibold uppercase" style={{ color: "var(--vb-cobalt-action)" }}>Recommended Next Lesson</h2>
              <p className="text-sm font-semibold">
                {needsSupport[0]?.id === "CONCEPT" ? "Newton’s 2nd Law Playground" : "Newton’s Second Law & Opposing Forces"}
              </p>
              <Link href={needsSupport[0]?.href ?? "/learn/lesson_newton_2nd"} className="text-xs font-semibold inline-flex items-center gap-1" style={{ color: "var(--vb-cobalt-action)" }}>
                {needsSupport[0]?.ctaLabel ?? "Open Diagnostic Studio"} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Radar Chart */}
            <section className="lg:col-span-5 vb-card p-6 space-y-3">
              <h2 className="text-lg font-semibold">7-Dimension Profile Radar</h2>
              {assessed.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-center p-4 rounded-xl border border-dashed" style={{ borderColor: "var(--vb-border-strong)", color: "var(--vb-ink-muted)" }}>
                  <p className="font-semibold text-sm">More evidence needed</p>
                  <p className="text-xs mt-1">Complete at least one diagnostic session to plot real learner scores (no placeholder percentages).</p>
                  <Link href="/learn/lesson_newton_2nd" className="vb-btn-primary text-xs mt-3">Start First Session</Link>
                </div>
              ) : (
                <div className="w-full h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="var(--vb-border-strong)" />
                      <PolarAngleAxis dataKey="dimension" tick={{ fill: "var(--vb-ink)", fontSize: 10 }} />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "var(--vb-ink-muted)", fontSize: 10 }} />
                      <Radar name="Score" dataKey="score" stroke="#2453A6" fill="#2453A6" fillOpacity={0.25} />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Clickable dimensions + equivalent accessible table */}
            <section className="lg:col-span-7 vb-card p-6 space-y-4">
              <h2 className="text-lg font-semibold">Click Any Dimension for Actionable Guidance</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <caption className="visually-hidden">Equivalent accessible table for the Learning DNA radar chart</caption>
                  <thead>
                    <tr className="border-b text-xs uppercase" style={{ borderColor: "var(--vb-border)", color: "var(--vb-ink-muted)" }}>
                      <th scope="col" className="py-2 pr-3">Dimension</th>
                      <th scope="col" className="py-2 pr-3">Status / Score</th>
                      <th scope="col" className="py-2">Evidence (n)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allSeven.map((dim) => {
                      const active = selectedDim === dim.id;
                      return (
                        <tr
                          key={dim.id}
                          className="border-b cursor-pointer"
                          style={{
                            borderColor: "var(--vb-border)",
                            backgroundColor: active ? "var(--vb-cobalt-soft)" : "transparent",
                          }}
                          onClick={() => setSelectedDim(dim.id)}
                        >
                          <th scope="row" className="py-2.5 pr-3">
                            <button
                              type="button"
                              aria-pressed={active}
                              onClick={() => setSelectedDim(dim.id)}
                              className="flex items-center gap-2 text-left font-medium cursor-pointer"
                            >
                              {dim.id !== "INDEP_APP" ? (
                                <BarrierIcon barrier={dim.id as BarrierType} className="w-4 h-4" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4" style={{ color: "#087F68" }} aria-hidden="true" />
                              )}
                              <span>{dim.label}</span>
                            </button>
                          </th>
                          <td className="py-2.5 pr-3 font-mono-tech text-xs">
                            {dim.score === null ? (
                              <span style={{ color: "var(--vb-ink-muted)" }}>More evidence needed</span>
                            ) : (
                              <strong>{dim.score}/100</strong>
                            )}
                          </td>
                          <td className="py-2.5 font-mono-tech text-xs">n={dim.evidence}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {activeDetail && (
                <div className="vb-card-muted p-4 space-y-2 vb-paper-margin">
                  <div className="font-semibold text-sm">{activeDetail.label}</div>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
                    {activeDetail.tip}
                  </p>
                  <Link href={activeDetail.href} className="vb-btn-primary text-xs min-h-9 py-1.5">
                    <span>{activeDetail.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </section>
          </div>

          {/* Progress Over Time */}
          {progressData.length >= 2 && (
            <section className="vb-card p-6 space-y-3">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <TrendingUp className="w-5 h-5" style={{ color: "var(--vb-sage)" }} aria-hidden="true" />
                Progress Over Time (Baseline vs. Fresh Reassessment)
              </h2>
              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={progressData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--vb-border)" />
                    <XAxis dataKey="session" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="baseline" name="Baseline (%)" stroke="#BE5424" strokeWidth={2} />
                    <Line type="monotone" dataKey="reassessment" name="Reassessment (%)" stroke="#087F68" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </>
      )}

      {/* Session History + Challenge Assessment */}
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
                  <th scope="col" className="py-2 pr-4">Barrier</th>
                  <th scope="col" className="py-2 pr-4">Reassessment</th>
                  <th scope="col" className="py-2">Review</th>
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
                    <td className="py-3 pr-4 text-xs">
                      {s.primaryBarrier ? `${s.primaryBarrier} (${formatPct(s.diagnosisConfidence)})` : s.diagnosisStatus}
                    </td>
                    <td className="py-3 pr-4 font-mono-tech text-xs">
                      {s.reassessmentCorrect === undefined ? (s.status === "needs_teacher_review" ? "Teacher Review" : "—") : s.reassessmentCorrect ? "1/1 ✓" : "0/1"}
                    </td>
                    <td className="py-3">
                      {challengedIds.has(s.id) ? (
                        <span className="text-xs font-semibold" style={{ color: "var(--vb-sage)" }}>Queued</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleChallengeSession(s.id)}
                          className="text-xs underline inline-flex items-center gap-1 cursor-pointer"
                          style={{ color: "var(--vb-ink-muted)" }}
                        >
                          <Flag className="w-3 h-3" aria-hidden="true" /> Challenge
                        </button>
                      )}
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
