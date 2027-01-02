"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Download, Fingerprint, Flag, Network } from "lucide-react";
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
import { StudentAvatar } from "@/components/brand/StudentAvatar";
import { BarrierIcon } from "@/components/diagnostic/BeliefStateBars";
import { READINESS_LEVELS, type ReadinessLevel, type ReadinessState } from "@/lib/readiness/english-readiness";
import type { BarrierType, DiagnosticSession, LearningDnaRecord } from "@/types/domain";

interface HydratedSession extends DiagnosticSession {
  lessonTitle?: string;
}

const DIM_GUIDANCE: Record<BarrierType, { tip: string; ctaLabel: string; href: string }> = {
  VOCAB: {
    tip: "Strengthening key English-to-Telugu terms like friction (ఘర్షణ) and net force (ఫలిత బలం) can unlock faster solving.",
    ctaLabel: "Practise terms",
    href: "/learn?tab=glossary",
  },
  LANG: {
    tip: "Split longer English questions into Given → Direction → Asked before choosing a formula.",
    ctaLabel: "Open lesson",
    href: "/learn/lesson_newton_2nd",
  },
  CONCEPT: {
    tip: "Compare empty vs. loaded autorickshaws under the same push to make acceleration intuitive.",
    ctaLabel: "Open Playground",
    href: "/playground",
  },
  MATH: {
    tip: "Check unit cancellation (N ÷ kg = m/s²) alongside the ratio F_net / m.",
    ctaLabel: "Practise math",
    href: "/learn/lesson_newton_2nd",
  },
  Q_COMP: {
    tip: "Underline the exact quantity asked so you don’t stop early at net force.",
    ctaLabel: "Try a lesson",
    href: "/learn/lesson_newton_2nd",
  },
  VISUAL: {
    tip: "Sketch opposing horizontal force arrows before combining numbers.",
    ctaLabel: "Open Playground",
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
  const [readiness, setReadiness] = useState<ReadinessState | null>(null);
  const [crossSubjectCount, setCrossSubjectCount] = useState(0);
  const [continueData, setContinueData] = useState<{
    recommendedNextConcept: string;
    misunderstoodTerms: Array<{ en: string; te: string }>;
    revisionQueue: Array<{ id: string; stage: string; conceptLabel: string; subjectName: string; dueAt: string; isDueNow: boolean; status: string; promptEn: string; expectedUnit: string }>;
    recentQuestions: Array<{ id: string; subject: string; topic: string; questionText: string; status: string; reassessmentPassed: boolean | null }>;
    independentProgress: { immediateReassessment: { passed: number; total: number }; longTermRetention: { passed: number; total: number } };
  } | null>(null);
  const [retentionInputs, setRetentionInputs] = useState<Record<string, string>>({});
  const [retentionFeedback, setRetentionFeedback] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!learner) return;
    let cancelled = false;
    Promise.all([
      fetch(`/api/profile/${learner.id}/dna`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/profile/${learner.id}/readiness`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/profile/${learner.id}/continue`).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([d, rr, cont]: [
        { dna?: LearningDnaRecord[]; sessions?: HydratedSession[] } | null,
        { readiness?: ReadinessState; conceptEvidence?: unknown[] } | null,
        {
          recommendedNextConcept: string;
          misunderstoodTerms: Array<{ en: string; te: string }>;
          revisionQueue: Array<{ id: string; stage: string; conceptLabel: string; subjectName: string; dueAt: string; isDueNow: boolean; status: string; promptEn: string; expectedUnit: string }>;
          recentQuestions: Array<{ id: string; subject: string; topic: string; questionText: string; status: string; reassessmentPassed: boolean | null }>;
          independentProgress: { immediateReassessment: { passed: number; total: number }; longTermRetention: { passed: number; total: number } };
        } | null
      ]) => {
        if (cancelled) return;
        if (d) {
          setDna(d.dna ?? []);
          setSessions(d.sessions ?? []);
        }
        if (rr?.readiness) {
          setReadiness(rr.readiness);
          setCrossSubjectCount((rr.conceptEvidence ?? []).length);
        }
        if (cont) setContinueData(cont);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [learner]);

  const handleRetentionCheck = async (revisionId: string) => {
    if (!learner || !retentionInputs[revisionId]?.trim()) return;
    const res = await fetch("/api/retention/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        learnerId: learner.id,
        revisionId,
        studentAnswer: retentionInputs[revisionId].trim(),
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setRetentionFeedback((prev) => ({
        ...prev,
        [revisionId]: d.retained ? `Retained (${d.stage})! ${d.gradeReason}` : `Needs review (${d.stage}): ${d.gradeReason}`,
      }));
    }
  };

  const handleSetReadinessLevel = async (lvl: ReadinessLevel) => {
    if (!learner) return;
    const res = await fetch(`/api/profile/${learner.id}/readiness`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ manualLevel: lvl, manualOverride: true }),
    });
    if (res.ok) {
      const data = await res.json();
      setReadiness(data.readiness);
      announce(`Language readiness preference set to Level ${lvl}.`);
    }
  };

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
      color: "#087F5B",
      tip:
        reassessedSessions.length > 0
          ? `Solved ${indepSolved} of ${reassessedSessions.length} fresh unhinted problem(s) on your own.`
          : "Try a fresh unhinted question at the end of a lesson to build independent evidence.",
      ctaLabel: "Start lesson",
      href: "/learn/lesson_newton_2nd",
    },
  ];

  const assessed = allSeven.filter((d) => d.score !== null && d.evidence > 0);
  const activeDetail = allSeven.find((d) => d.id === selectedDim) ?? allSeven[0];

  const radarData = allSeven.map((d) => ({
    dimension: d.shortLabel,
    score: d.score ?? 0,
  }));

  const handleChallengeSession = async (sessionId: string) => {
    const res = await fetch(`/api/sessions/${sessionId}/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: "Requested teacher review from Learning DNA profile." }),
    });
    if (res.ok) {
      setChallengedIds((prev) => new Set([...prev, sessionId]));
      announce("Review request sent to your teacher.");
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 w-full">
      {/* Visual hero with Learning Fingerprint motif */}
      <section
        className="rounded-[30px] p-6 sm:p-9 flex flex-col md:flex-row md:items-center justify-between gap-6"
        style={{ backgroundColor: "var(--vb-lavender)" }}
      >
        <div className="flex items-center gap-4">
          <StudentAvatar name={learner?.displayName ?? "Lakshmi"} size={72} ring />
          <div className="space-y-1">
            <p className="text-xs font-heading font-semibold inline-flex items-center gap-1.5" style={{ color: "var(--vb-primary)" }}>
              <Fingerprint className="w-4 h-4" aria-hidden="true" />
              7-Dimension Learning DNA
            </p>
            <h1 id="main-heading" tabIndex={-1} className="font-heading font-extrabold text-[1.9rem] sm:text-[2.5rem] leading-tight" style={{ color: "var(--vb-ink)" }}>
              {learner?.displayName ?? "Your Learning Profile"}
            </h1>
            <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
              Only real session evidence appears here — unassessed areas honestly say “More evidence needed”.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/learn?tab=graph" className="vb-btn-secondary text-sm">
            <Network className="w-4 h-4" />
            Knowledge Map
          </Link>
          {learner && (
            <a href={`/api/profile/${learner.id}/export?format=json`} className="vb-btn-secondary text-sm">
              <Download className="w-4 h-4" />
              Export
            </a>
          )}
        </div>
      </section>

      {loading ? (
        <div className="vb-card p-10 text-sm animate-pulse" style={{ color: "var(--vb-ink-muted)" }}>
          Loading your learning profile…
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Large Radar Chart / Fingerprint Empty State */}
          <section className="lg:col-span-5 vb-card p-6 sm:p-7 space-y-4">
            <h2 className="font-heading font-bold text-xl" style={{ color: "var(--vb-ink)" }}>
              Skill Constellation
            </h2>

            {assessed.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-2xl space-y-4" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                <div
                  className="w-20 h-20 rounded-full mx-auto flex items-center justify-center"
                  style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}
                >
                  <Fingerprint className="w-10 h-10" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="font-heading font-bold text-base" style={{ color: "var(--vb-ink)" }}>
                    More evidence needed
                  </p>
                  <p className="text-sm max-w-xs mx-auto" style={{ color: "var(--vb-ink-muted)" }}>
                    Complete one short physics session to light up your personal radar map.
                  </p>
                </div>
                <Link href="/learn/lesson_newton_2nd" className="vb-btn-primary text-sm">
                  Start first lesson
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <div className="w-full h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData} outerRadius="74%">
                    <PolarGrid stroke="var(--vb-border-strong)" />
                    <PolarAngleAxis dataKey="dimension" tick={{ fill: "var(--vb-ink-muted)", fontSize: 11 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar dataKey="score" stroke="#5B4CF0" fill="#5B4CF0" fillOpacity={0.28} strokeWidth={2.5} />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Right: Animated Mastery Bars + Actionable Guidance */}
          <section className="lg:col-span-7 space-y-5">
            <div className="vb-card p-6 sm:p-7 space-y-4">
              <h2 className="font-heading font-bold text-xl" style={{ color: "var(--vb-ink)" }}>
                Select a skill for next steps
              </h2>

              <div className="space-y-3">
                {allSeven.map((dim) => {
                  const active = selectedDim === dim.id;
                  const pct = dim.score ?? 0;
                  return (
                    <button
                      key={dim.id}
                      type="button"
                      onClick={() => setSelectedDim(dim.id)}
                      aria-pressed={active}
                      className="w-full text-left p-3.5 rounded-2xl transition-all cursor-pointer space-y-2"
                      style={{
                        backgroundColor: active ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                        boxShadow: active ? "0 0 0 2px var(--vb-primary)" : "none",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex items-center gap-2 font-heading font-semibold" style={{ color: "var(--vb-ink)" }}>
                          {dim.id === "INDEP_APP" ? (
                            <CheckCircle2 className="w-4 h-4" style={{ color: "var(--vb-success)" }} />
                          ) : (
                            <BarrierIcon barrier={dim.id as BarrierType} className="w-4 h-4" />
                          )}
                          <span>{dim.label}</span>
                        </span>
                        <span className="text-xs font-medium" style={{ color: "var(--vb-ink-muted)" }}>
                          {dim.evidence === 0 ? "More evidence needed" : `n=${dim.evidence}`}
                        </span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: "var(--vb-surface)" }}>
                        <motion.div
                          initial={false}
                          animate={{ width: `${dim.evidence > 0 ? Math.max(4, pct) : 0}%` }}
                          transition={{ duration: 0.35 }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: dim.id === "INDEP_APP" ? "#087F5B" : "#5B4CF0" }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actionable insight card */}
            {activeDetail && (
              <div
                className="rounded-[24px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-mint-ink)" }}
              >
                <div className="space-y-1 max-w-lg">
                  <p className="font-heading font-bold text-base">{activeDetail.label}</p>
                  <p className="text-sm leading-relaxed">{activeDetail.tip}</p>
                </div>
                <Link href={activeDetail.href} className="vb-btn-primary text-sm shrink-0">
                  {activeDetail.ctaLabel}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </section>

          {/* Learning History Timeline */}
          <section className="lg:col-span-12 vb-card p-6 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading font-bold text-xl" style={{ color: "var(--vb-ink)" }}>
                  English Readiness Progression (Levels 1–5)
                </h2>
                <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                  Progresses only after repeated independent passes. Manual choice is always respected. Cross-subject evidence records: <strong>{crossSubjectCount}</strong>.
                </p>
              </div>
              {readiness && (
                <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                  Recommended: Level {readiness.recommendedLevel} {readiness.manualOverride ? "· Manual active" : ""}
                </span>
              )}
            </div>
            <div className="grid sm:grid-cols-5 gap-2.5">
              {READINESS_LEVELS.map((meta) => {
                const active = (readiness?.currentLevel ?? 2) === meta.level;
                return (
                  <button
                    key={meta.level}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void handleSetReadinessLevel(meta.level)}
                    className="p-3 rounded-2xl text-left transition-all cursor-pointer space-y-1"
                    style={{
                      backgroundColor: active ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                      boxShadow: active ? "0 0 0 2px var(--vb-primary)" : "none",
                    }}
                  >
                    <div className="font-heading font-bold text-xs" style={{ color: active ? "var(--vb-primary)" : "var(--vb-ink)" }}>
                      {meta.labelEn}
                    </div>
                    <div className="font-telugu text-[11px]" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                      {meta.labelTe}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-12 vb-card p-6 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading font-bold text-xl" style={{ color: "var(--vb-ink)" }}>
                  Continue Learning &amp; Spaced Revision (1d / 3d / 7d)
                </h2>
                <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                  Immediate reassessment and long-term retention checks are tracked separately without hints or revealed answers.
                </p>
              </div>
              {continueData && (
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="vb-badge" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>
                    Immediate: {continueData.independentProgress.immediateReassessment.passed}/{continueData.independentProgress.immediateReassessment.total}
                  </span>
                  <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                    Retention: {continueData.independentProgress.longTermRetention.passed}/{continueData.independentProgress.longTermRetention.total}
                  </span>
                </div>
              )}
            </div>

            {continueData && (
              <div className="grid lg:grid-cols-2 gap-4 text-xs">
                <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                  <div className="font-heading font-bold uppercase" style={{ color: "var(--vb-primary)" }}>
                    Recommended Next Concept
                  </div>
                  <p className="text-sm font-semibold">{continueData.recommendedNextConcept}</p>
                  {continueData.misunderstoodTerms.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {continueData.misunderstoodTerms.map((t) => (
                        <span key={t.en} className="px-2 py-0.5 rounded-lg bg-white text-[#15172B]">
                          {t.en} · <span className="font-telugu" lang="te">{t.te}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  <Link href="/diagnose" className="inline-flex items-center gap-1 font-heading font-semibold pt-1" style={{ color: "var(--vb-primary)" }}>
                    Diagnose a new doubt <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                  <div className="font-heading font-bold uppercase" style={{ color: "var(--vb-primary)" }}>
                    Spaced Revision Queue ({continueData.revisionQueue.length})
                  </div>
                  {continueData.revisionQueue.length === 0 ? (
                    <p style={{ color: "var(--vb-ink-muted)" }}>
                      Complete an independent reassessment in Diagnose My Doubt to schedule optional 1-day, 3-day, and 7-day checks.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {continueData.revisionQueue.slice(0, 3).map((r) => (
                        <li key={r.id} className="p-2.5 rounded-xl bg-white/80 dark:bg-black/20 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{r.stage.toUpperCase()} · {r.conceptLabel}</span>
                            <span className="opacity-70">{r.status}</span>
                          </div>
                          <p>{r.promptEn}</p>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={retentionInputs[r.id] ?? ""}
                              onChange={(e) => setRetentionInputs((prev) => ({ ...prev, [r.id]: e.target.value }))}
                              placeholder={`Answer${r.expectedUnit ? ` (${r.expectedUnit})` : ""}`}
                              className="rounded-lg border px-2 py-1 text-xs flex-1"
                              style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}
                            />
                            <button type="button" onClick={() => void handleRetentionCheck(r.id)} className="vb-btn-primary text-xs min-h-7 py-1 px-2.5">
                              Check
                            </button>
                          </div>
                          {retentionFeedback[r.id] && <p className="font-medium" style={{ color: "var(--vb-primary)" }}>{retentionFeedback[r.id]}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>

          <section className="lg:col-span-12 vb-card p-6 sm:p-7 space-y-4">
            <h2 className="font-heading font-bold text-xl" style={{ color: "var(--vb-ink)" }}>
              Recent Learning History
            </h2>
            {sessions.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
                No completed sessions yet. Once you try a lesson, each step will appear here with the option to request teacher review.
              </p>
            ) : (
              <ol className="space-y-3">
                {sessions.slice(0, 8).map((s) => (
                  <li
                    key={s.id}
                    className="rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                    style={{ backgroundColor: "var(--vb-surface-muted)" }}
                  >
                    <div className="space-y-0.5">
                      <p className="font-heading font-bold text-sm" style={{ color: "var(--vb-ink)" }}>
                        {s.lessonTitle ?? "Newton’s Second Law"}
                      </p>
                      <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                        {s.primaryBarrier ? BARRIER_META[s.primaryBarrier].shortLabel : s.diagnosisStatus}
                        {s.reassessmentCorrect !== undefined
                          ? ` · Independent check: ${s.reassessmentCorrect ? "Solved" : "Needs practice"}`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={challengedIds.has(s.id)}
                      onClick={() => void handleChallengeSession(s.id)}
                      className="vb-btn-secondary text-xs min-h-9 py-1.5"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      {challengedIds.has(s.id) ? "Sent to teacher" : "Request review"}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
