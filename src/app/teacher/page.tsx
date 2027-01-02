"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, GraduationCap, ShieldAlert } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ALL_BARRIERS, type BarrierType, type GlossaryTerm, type TeacherReview } from "@/types/domain";
import { BARRIER_META } from "@/lib/constants/barriers";
import { useApp } from "@/components/providers/AppProvider";
import { ContentStudio } from "@/components/teacher/ContentStudio";

interface InsightsData {
  origin: "real_learner" | "demo_persona" | "all";
  totalConsentedSessions: number;
  baselineWrongCount: number;
  completedCount: number;
  improvedCount: number;
  ambiguousCount: number;
  realConsentedCount: number;
  demoSessionCount: number;
  barrierCounts: Record<BarrierType, number>;
  pendingReviewsCount: number;
  glossaryDraftCount: number;
  glossaryReviewedCount: number;
  classroomAction: { suggestion: string; generationOrigin: string };
  note: string;
}

export default function TeacherDashboardPage() {
  const { announce } = useApp();
  const [activeTab, setActiveTab] = useState<"insights" | "studio">("insights");
  const [origin, setOrigin] = useState<"real_learner" | "demo_persona" | "all">("real_learner");
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [reviews, setReviews] = useState<TeacherReview[]>([]);
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [overridePick, setOverridePick] = useState<Record<string, BarrierType>>({});
  const [teacherNote, setTeacherNote] = useState<Record<string, string>>({});
  const [reviewerName, setReviewerName] = useState("Native Telugu Reviewer");
  const [actionError, setActionError] = useState<string | null>(null);
  const [teacherKey, setTeacherKey] = useState("");

  const loadAll = useCallback(async (selectedOrigin: "real_learner" | "demo_persona" | "all") => {
    const [iRes, rRes, gRes] = await Promise.all([
      fetch(`/api/teacher/insights?origin=${selectedOrigin}`),
      fetch("/api/teacher/reviews"),
      fetch("/api/glossary"),
    ]);
    if (iRes.ok) setInsights(await iRes.json());
    if (rRes.ok) {
      const rd = (await rRes.json()) as { reviews: TeacherReview[] };
      setReviews(rd.reviews);
    }
    if (gRes.ok) {
      const gd = (await gRes.json()) as { terms: GlossaryTerm[] };
      setGlossary(gd.terms);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const [iRes, rRes, gRes] = await Promise.all([
        fetch(`/api/teacher/insights?origin=${origin}`),
        fetch("/api/teacher/reviews"),
        fetch("/api/glossary"),
      ]);
      if (cancelled) return;
      if (iRes.ok) setInsights(await iRes.json());
      if (rRes.ok) {
        const rd = (await rRes.json()) as { reviews: TeacherReview[] };
        setReviews(rd.reviews);
      }
      if (gRes.ok) {
        const gd = (await gRes.json()) as { terms: GlossaryTerm[] };
        setGlossary(gd.terms);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [origin]);

  const handleOverride = async (revId: string, actionLabel = "Override") => {
    setActionError(null);
    const barrier = overridePick[revId] ?? "VOCAB";
    const note = teacherNote[revId]?.trim() || `${actionLabel}: Reviewed student attempt trail and assigned targeted support.`;
    const res = await fetch(`/api/teacher/reviews/${revId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(teacherKey.trim() ? { "x-teacher-key": teacherKey.trim() } : {}),
      },
      body: JSON.stringify({ overrideBarrier: barrier, teacherNote: note }),
    });
    if (res.ok) {
      announce(`Teacher review saved (${barrier}).`);
      await loadAll(origin);
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      setActionError(d.error ?? "Could not save teacher review.");
    }
  };

  const handleVerifyTerm = async (term: GlossaryTerm) => {
    setActionError(null);
    const res = await fetch(`/api/glossary/${term.id}/review`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(teacherKey.trim() ? { "x-teacher-key": teacherKey.trim() } : {}),
      },
      body: JSON.stringify({
        reviewStatus: term.reviewStatus === "ai_draft" ? "native_reviewed" : "ai_draft",
        reviewedBy: reviewerName.trim() || "Reviewer",
      }),
    });
    if (res.ok) {
      announce(`Updated review status for ${term.termEn}.`);
      await loadAll(origin);
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      setActionError(d.error ?? "Could not update glossary review status.");
    }
  };

  const chartData = insights
    ? ALL_BARRIERS.map((b) => ({
        name: BARRIER_META[b].shortLabel,
        count: insights.barrierCounts[b],
        color: BARRIER_META[b].color,
      }))
    : [];

  const maxCount = Math.max(1, ...chartData.map((d) => d.count));
  const effectivenessPct =
    insights && insights.baselineWrongCount > 0
      ? Math.round((insights.improvedCount / insights.baselineWrongCount) * 100)
      : null;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 w-full">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-[66ch]">
          <h1 id="main-heading" tabIndex={-1} className="font-heading font-extrabold text-[2rem] sm:text-[2.5rem] leading-tight flex items-center gap-3">
            <GraduationCap className="w-8 h-8 shrink-0" style={{ color: "var(--vb-primary)" }} aria-hidden="true" />
            <span>For Teachers</span>
          </h1>
          <p className="text-sm sm:text-base" style={{ color: "var(--vb-ink-muted)" }}>
            Anonymized classroom insights with strict separation between <strong>Real Learners</strong> and <strong>Demo Walkthroughs</strong>.
          </p>
        </div>

        {/* Top section switcher: Insights & Review vs Content Studio */}
        <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
          <div className="inline-flex p-1.5 rounded-2xl shrink-0" style={{ backgroundColor: "var(--vb-surface-muted)" }} role="tablist" aria-label="Teacher dashboard sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "insights"}
              onClick={() => setActiveTab("insights")}
              className="px-4 py-1.5 rounded-xl text-xs font-heading font-bold cursor-pointer"
              style={{
                backgroundColor: activeTab === "insights" ? "var(--vb-surface)" : "transparent",
                color: activeTab === "insights" ? "var(--vb-primary)" : "var(--vb-ink-muted)",
              }}
            >
              Insights &amp; Review
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "studio"}
              onClick={() => setActiveTab("studio")}
              className="px-4 py-1.5 rounded-xl text-xs font-heading font-bold cursor-pointer"
              style={{
                backgroundColor: activeTab === "studio" ? "var(--vb-surface)" : "transparent",
                color: activeTab === "studio" ? "var(--vb-primary)" : "var(--vb-ink-muted)",
              }}
            >
              Content Studio
            </button>
          </div>

          {activeTab === "insights" && (
            <div className="flex flex-wrap gap-1 p-1.5 rounded-2xl shrink-0" style={{ backgroundColor: "var(--vb-surface-muted)" }} role="group" aria-label="Filter classroom view">
              {[
                { id: "real_learner", label: `Real Data (${insights?.realConsentedCount ?? 0})` },
                { id: "demo_persona", label: `Demo Data (${insights?.demoSessionCount ?? 0})` },
                { id: "all", label: "Combined" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={origin === f.id}
                  onClick={() => setOrigin(f.id as typeof origin)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: origin === f.id ? "var(--vb-cobalt-action)" : "transparent",
                    color: origin === f.id ? "#FFFFFF" : "var(--vb-ink-muted)",
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeTab === "studio" ? (
        <ContentStudio />
      ) : (
        <>

      {actionError && (
        <div role="alert" className="rounded-2xl p-3.5 text-xs font-medium flex flex-wrap items-center justify-between gap-2" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
          <span>{actionError}</span>
          <input
            type="password"
            value={teacherKey}
            onChange={(e) => setTeacherKey(e.target.value)}
            placeholder="Teacher key (if required)"
            aria-label="Teacher authorization key"
            className="rounded-lg border px-2.5 py-1 text-xs"
            style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)", color: "var(--vb-ink)" }}
          />
        </div>
      )}

      {insights && (
        <>
          <div className="text-xs px-3 py-2 rounded-lg border flex flex-wrap items-center justify-between gap-2" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink-muted)" }}>
            <span>
              <strong>Data separation:</strong>{" "}
              {origin === "real_learner"
                ? "Showing only real student sessions where sharing consent was enabled."
                : origin === "demo_persona"
                  ? "Showing simulated demo journeys only — kept completely separate from real students."
                  : "Showing real and demo sessions combined for comparison."}
            </span>
            <Link href="/doubts" className="font-semibold inline-flex items-center gap-1" style={{ color: "var(--vb-cobalt-action)" }}>
              Moderate Doubt Commons <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* KPI row */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="vb-card p-5 space-y-1">
              <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Sessions Shown</div>
              <div className="text-3xl font-bold font-mono-tech tabular-nums">{insights.totalConsentedSessions}</div>
              <div className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>Baseline wrong: {insights.baselineWrongCount}</div>
            </div>
            <div className="vb-card p-5 space-y-1">
              <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Reassessment Outcomes</div>
              <div className="text-3xl font-bold font-mono-tech tabular-nums" style={{ color: "var(--vb-sage)" }}>
                {insights.improvedCount}
              </div>
              <div className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                {effectivenessPct !== null ? `${effectivenessPct}% improved in this filter` : "No missed baselines yet"}
              </div>
            </div>
            <div className="vb-card p-5 space-y-1">
              <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Pending Reviews</div>
              <div className="text-3xl font-bold font-mono-tech tabular-nums" style={{ color: "var(--vb-crimson)" }}>{insights.pendingReviewsCount}</div>
              <div className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>Mixed evidence &amp; challenges</div>
            </div>
            <div className="vb-card p-5 space-y-1">
              <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Glossary Verified</div>
              <div className="text-3xl font-bold font-mono-tech tabular-nums">{insights.glossaryReviewedCount}/{insights.glossaryReviewedCount + insights.glossaryDraftCount}</div>
              <div className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>Native Telugu check status</div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Barrier Chart */}
            <section className="lg:col-span-7 vb-card p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Class-Level Barrier Distribution</h2>
                {insights.totalConsentedSessions === 0 && (
                  <span className="text-xs font-medium" style={{ color: "var(--vb-ink-muted)" }}>
                    No sessions in this filter yet
                  </span>
                )}
              </div>
              <div className="relative w-full h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--vb-border)" />
                    <XAxis dataKey="name" tick={{ fill: "var(--vb-ink-muted)", fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: "var(--vb-ink-muted)", fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Classroom action */}
            <section className="lg:col-span-5 vb-card p-6 space-y-3 vb-paper-margin">
              <div className="flex items-center justify-between text-xs font-semibold uppercase" style={{ color: "var(--vb-terracotta)" }}>
                <span>Actionable Classroom Recommendation</span>
              </div>
              <p className="text-sm sm:text-base leading-relaxed">
                {insights.classroomAction.suggestion}
              </p>
              <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                Based only on the anonymized classroom view selected above.
              </p>
              {insights.totalConsentedSessions === 0 && origin === "real_learner" && (
                <button
                  type="button"
                  onClick={() => setOrigin("demo_persona")}
                  className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5"
                >
                  View Demo Walkthrough Data ({insights.demoSessionCount})
                </button>
              )}
            </section>
          </div>

          {/* Concept-wise difficulty heatmap + misunderstood technical terms */}
          <div className="grid lg:grid-cols-2 gap-6">
            <section className="vb-card p-6 space-y-3">
              <h2 className="text-lg font-semibold">Barrier Intensity Heatmap</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {ALL_BARRIERS.map((b) => {
                  const cnt = insights.barrierCounts[b];
                  const intensity = Math.min(1, cnt / maxCount);
                  const meta = BARRIER_META[b];
                  return (
                    <div
                      key={b}
                      className="p-3 rounded-xl border space-y-1"
                      style={{
                        borderColor: cnt > 0 ? meta.color : "var(--vb-border)",
                        backgroundColor: cnt > 0 ? `color-mix(in srgb, ${meta.color} ${Math.round(12 + intensity * 26)}%, var(--vb-surface))` : "var(--vb-surface-muted)",
                      }}
                    >
                      <div className="font-semibold">{meta.shortLabel}</div>
                      <div className="font-mono-tech text-lg font-bold tabular-nums">{cnt}</div>
                      <div className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                        {cnt === 0 ? "No flags yet" : `${Math.round(intensity * 100)}% of peak`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="vb-card p-6 space-y-3">
              <h2 className="text-lg font-semibold">Priority Technical Terms to Anchor</h2>
              <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                Key Newton’s 2nd Law terms linked to vocabulary flags and awaiting bilingual review.
              </p>
              <div className="flex flex-wrap gap-2">
                {glossary.slice(0, 6).map((g) => (
                  <div
                    key={g.id}
                    className="px-3 py-2 rounded-lg border text-xs space-y-0.5"
                    style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}
                  >
                    <div className="font-semibold">{g.termEn}</div>
                    <div className="font-telugu" lang="te" style={{ color: "var(--vb-terracotta)" }}>{g.termTe}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

      {/* Teacher Review Queue */}
      <section className="vb-card p-6 space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <ShieldAlert className="w-5 h-5" style={{ color: "var(--vb-crimson)" }} aria-hidden="true" />
          Human-in-the-Loop Review Queue ({reviews.length})
        </h2>

        {reviews.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
            No pending escalations yet. Run the 4-case demo on <Link href="/compare" className="underline">Live Diagnostic Demo</Link> (Ananya’s mixed signals) or click “Challenge” on a session in Learning DNA to inspect queue items here.
          </p>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <article key={rev.id} className="vb-card-muted p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold">
                    {rev.learnerName ?? "Anonymized Learner"} · {rev.triggerReason.replace(/_/g, " ")}
                  </div>
                  <div className="flex gap-2">
                    {rev.dataOrigin && (
                      <span className="vb-badge" style={{ backgroundColor: rev.dataOrigin === "demo_persona" ? "var(--vb-amber-soft)" : "var(--vb-sage-soft)", color: rev.dataOrigin === "demo_persona" ? "var(--vb-amber)" : "var(--vb-sage)" }}>
                        {rev.dataOrigin === "demo_persona" ? "Demo" : "Real"}
                      </span>
                    )}
                    <span className="vb-badge" style={{ backgroundColor: rev.status === "pending" ? "var(--vb-crimson-soft)" : "var(--vb-sage-soft)", color: rev.status === "pending" ? "var(--vb-crimson)" : "var(--vb-sage)" }}>
                      {rev.status}
                    </span>
                  </div>
                </div>
                {rev.studentNote && (() => {
                  let parsed: {
                    source?: string;
                    subject?: string;
                    concept?: string;
                    originalQuestion?: string;
                    studentReasoning?: string;
                    submittedAttempts?: Array<{ changedFactor: string; submittedAnswer: string; skipped: boolean; serverGradedCorrect: boolean; perceivedClarity?: string }>;
                    uncertaintyNote?: string;
                    aiRecommendation?: string;
                  } | null = null;
                  if (rev.studentNote.startsWith("{")) {
                    try { parsed = JSON.parse(rev.studentNote); } catch { parsed = null; }
                  }
                  if (parsed?.source === "diagnose_my_doubt") {
                    return (
                      <div className="text-xs leading-relaxed p-3 rounded border space-y-1.5" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)", color: "var(--vb-ink)" }}>
                        <div><strong>Question ({parsed.subject} · {parsed.concept}):</strong> {parsed.originalQuestion}</div>
                        {parsed.studentReasoning && <div><strong>Student Reasoning:</strong> {parsed.studentReasoning}</div>}
                        {parsed.submittedAttempts && parsed.submittedAttempts.length > 0 && (
                          <div>
                            <strong>Submitted Responses (Server-Graded):</strong>
                            <ul className="list-disc list-inside mt-0.5 space-y-0.5">
                              {parsed.submittedAttempts.map((a, idx) => (
                                <li key={idx}>
                                  {a.changedFactor}: {a.skipped ? "skipped" : `"${a.submittedAnswer}"`} →{" "}
                                  <strong>{a.serverGradedCorrect ? "correct" : "not verified"}</strong>
                                  {a.perceivedClarity ? ` (clarity: ${a.perceivedClarity})` : ""}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {parsed.aiRecommendation && <div><strong>System Recommendation:</strong> {parsed.aiRecommendation}</div>}
                        {parsed.uncertaintyNote && <div style={{ color: "var(--vb-ink-muted)" }}><strong>Uncertainty:</strong> {parsed.uncertaintyNote}</div>}
                      </div>
                    );
                  }
                  return (
                    <p className="text-xs leading-relaxed p-2.5 rounded border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)", color: "var(--vb-ink)" }}>
                      <strong>Evidence / Reasoning:</strong> {rev.studentNote}
                    </p>
                  );
                })()}

                {rev.status === "pending" ? (
                  <div className="flex flex-wrap gap-2 items-center pt-1">
                    <label htmlFor={`override-${rev.id}`} className="visually-hidden">
                      Choose barrier for {rev.learnerName}
                    </label>
                    <select
                      id={`override-${rev.id}`}
                      value={overridePick[rev.id] ?? rev.currentBarrier ?? "VOCAB"}
                      onChange={(e) =>
                        setOverridePick((prev) => ({
                          ...prev,
                          [rev.id]: e.target.value as BarrierType,
                        }))
                      }
                      className="rounded-lg border px-2.5 py-2 text-xs font-medium"
                      style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
                    >
                      {ALL_BARRIERS.map((b) => (
                        <option key={b} value={b}>{BARRIER_META[b].labelEn}</option>
                      ))}
                    </select>
                    <label htmlFor={`note-${rev.id}`} className="visually-hidden">
                      Educator rationale
                    </label>
                    <input
                      id={`note-${rev.id}`}
                      type="text"
                      value={teacherNote[rev.id] ?? ""}
                      onChange={(e) => setTeacherNote((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                      placeholder="Record reason for confirmation or override..."
                      className="flex-1 min-w-44 rounded-lg border px-3 py-2 text-xs"
                      style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
                    />
                    <button type="button" onClick={() => void handleOverride(rev.id, "Confirmed")} className="vb-btn-secondary text-xs min-h-9 py-1.5">
                      Confirm
                    </button>
                    <button type="button" onClick={() => void handleOverride(rev.id, "Overridden")} className="vb-btn-primary text-xs min-h-9 py-1.5">
                      Override &amp; Assign
                    </button>
                  </div>
                ) : (
                  <div className="text-xs flex items-center gap-1.5" style={{ color: "var(--vb-sage)" }}>
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Resolved → Assigned <strong>{rev.overrideBarrier}</strong> ({rev.teacherNote})
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Native Telugu Glossary Review Table */}
      <section className="vb-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Telugu Technical Term Approval</h2>
            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
              Every glossary entry stays tagged <strong>Draft</strong> until approved here by a fluent Telugu educator.
            </p>
          </div>
          <label className="text-xs flex items-center gap-2">
            <span>Reviewer:</span>
            <input
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              className="rounded border px-2 py-1 text-xs"
              style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <caption className="visually-hidden">Telugu glossary verification queue</caption>
            <thead>
              <tr className="border-b text-xs uppercase" style={{ borderColor: "var(--vb-border)", color: "var(--vb-ink-muted)" }}>
                <th scope="col" className="py-2 pr-4">English Term</th>
                <th scope="col" className="py-2 pr-4">Telugu Term</th>
                <th scope="col" className="py-2 pr-4">Status</th>
                <th scope="col" className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {glossary.map((t) => (
                <tr key={t.id} className="border-b" style={{ borderColor: "var(--vb-border)" }}>
                  <td className="py-2.5 pr-4 font-medium">{t.termEn}</td>
                  <td className="py-2.5 pr-4 font-telugu" lang="te">{t.termTe}</td>
                  <td className="py-2.5 pr-4">
                    <span className="vb-badge" style={{ backgroundColor: t.reviewStatus === "ai_draft" ? "var(--vb-peach)" : "var(--vb-mint)", color: t.reviewStatus === "ai_draft" ? "var(--vb-amber)" : "var(--vb-success)" }}>
                      {t.reviewStatus === "ai_draft" ? "Draft · Needs review" : `Verified (${t.reviewedBy ?? "Reviewer"})`}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <button type="button" onClick={() => void handleVerifyTerm(t)} className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5">
                      {t.reviewStatus === "ai_draft" ? "Approve Telugu" : "Revert to Draft"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
        </>
      )}
    </main>
  );
}
