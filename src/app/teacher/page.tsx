"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, GraduationCap, ShieldAlert } from "lucide-react";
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
  const [origin, setOrigin] = useState<"real_learner" | "demo_persona" | "all">("all");
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [reviews, setReviews] = useState<TeacherReview[]>([]);
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [overridePick, setOverridePick] = useState<Record<string, BarrierType>>({});
  const [teacherNote, setTeacherNote] = useState<Record<string, string>>({});
  const [reviewerName, setReviewerName] = useState("Native Telugu Reviewer");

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

  const handleOverride = async (revId: string) => {
    const barrier = overridePick[revId] ?? "VOCAB";
    const note = teacherNote[revId]?.trim() || "Reviewed student attempt trail and reassigned support.";
    const res = await fetch(`/api/teacher/reviews/${revId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ overrideBarrier: barrier, teacherNote: note }),
    });
    if (res.ok) {
      announce(`Teacher override saved: ${barrier}.`);
      await loadAll(origin);
    }
  };

  const handleVerifyTerm = async (term: GlossaryTerm) => {
    const res = await fetch(`/api/glossary/${term.id}/review`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reviewStatus: term.reviewStatus === "ai_draft" ? "native_reviewed" : "ai_draft",
        reviewedBy: reviewerName.trim() || "Reviewer",
      }),
    });
    if (res.ok) {
      announce(`Updated review status for ${term.termEn}.`);
      await loadAll(origin);
    }
  };

  const chartData = insights
    ? ALL_BARRIERS.map((b) => ({
        name: BARRIER_META[b].shortLabel,
        count: insights.barrierCounts[b],
        color: BARRIER_META[b].color,
      }))
    : [];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 w-full">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-[65ch]">
          <h1 id="main-heading" tabIndex={-1} className="font-editorial text-3xl sm:text-4xl flex items-center gap-3">
            <GraduationCap className="w-8 h-8 shrink-0" style={{ color: "var(--vb-cobalt-action)" }} aria-hidden="true" />
            <span>Teacher Insights &amp; Review Queue</span>
          </h1>
          <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
            Anonymized classroom barriers (consent-gated for real learners), human-in-the-loop overrides for mixed evidence, and native Telugu glossary verification.
          </p>
        </div>

        {/* Strict Demo vs Real origin filter */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl border shrink-0" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }} role="group" aria-label="Filter analytics data origin">
          {[
            { id: "real_learner", label: `Real (${insights?.realConsentedCount ?? 0})` },
            { id: "demo_persona", label: `Demo (${insights?.demoSessionCount ?? 0})` },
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
      </div>

      {insights && (
        <>
          <div className="text-xs px-3 py-2 rounded-lg border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink-muted)" }}>
            <strong>Filter transparency:</strong> {insights.note}
          </div>

          {/* KPI row */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="vb-card p-5 space-y-1">
              <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Sessions Shown</div>
              <div className="text-3xl font-bold font-mono-tech tabular-nums">{insights.totalConsentedSessions}</div>
              <div className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>Baseline wrong: {insights.baselineWrongCount}</div>
            </div>
            <div className="vb-card p-5 space-y-1">
              <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Improved After Support</div>
              <div className="text-3xl font-bold font-mono-tech tabular-nums" style={{ color: "var(--vb-sage)" }}>{insights.improvedCount}</div>
              <div className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>Baseline 0/1 → Fresh 1/1</div>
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
              <h2 className="text-lg font-semibold">Observed Barrier Distribution</h2>
              <div className="w-full h-64">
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
                <span>Suggested Next-Class Action</span>
                <span className="font-mono-tech">{insights.classroomAction.generationOrigin}</span>
              </div>
              <p className="text-sm sm:text-base leading-relaxed">
                {insights.classroomAction.suggestion}
              </p>
              <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                Grounded strictly in the aggregated barrier counts shown in this filter.
              </p>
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
            No pending escalations yet. Run the 4-case demo on <code>/compare</code> (Ananya’s mixed signals) or challenge a diagnosis inside the Studio to see real queue items appear here.
          </p>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <article key={rev.id} className="vb-card-muted p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold">
                    {rev.learnerName} · {rev.triggerReason.replace(/_/g, " ")}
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
                {rev.studentNote && (
                  <p className="text-xs leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
                    Note: {rev.studentNote}
                  </p>
                )}

                {rev.status === "pending" ? (
                  <div className="flex flex-wrap gap-2 items-center pt-1">
                    <label htmlFor={`override-${rev.id}`} className="visually-hidden">
                      Override barrier for {rev.learnerName}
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
                      Teacher override note
                    </label>
                    <input
                      id={`note-${rev.id}`}
                      type="text"
                      value={teacherNote[rev.id] ?? ""}
                      onChange={(e) => setTeacherNote((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                      placeholder="Short educator rationale..."
                      className="flex-1 min-w-44 rounded-lg border px-3 py-2 text-xs"
                      style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
                    />
                    <button type="button" onClick={() => void handleOverride(rev.id)} className="vb-btn-primary text-xs py-2">
                      Apply Override
                    </button>
                  </div>
                ) : (
                  <div className="text-xs flex items-center gap-1.5" style={{ color: "var(--vb-sage)" }}>
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Resolved → Overridden to <strong>{rev.overrideBarrier}</strong> ({rev.teacherNote})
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
            <h2 className="text-lg font-semibold">Telugu Technical Term Review</h2>
            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
              Per our prototype plan, have a fluent Telugu speaker verify every <code>ai_draft</code> term below.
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
                    <span className="vb-badge" style={{ backgroundColor: t.reviewStatus === "ai_draft" ? "var(--vb-amber-soft)" : "var(--vb-sage-soft)", color: t.reviewStatus === "ai_draft" ? "var(--vb-amber)" : "var(--vb-sage)" }}>
                      {t.reviewStatus === "ai_draft" ? "ai_draft" : `Verified (${t.reviewedBy ?? "Reviewer"})`}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <button type="button" onClick={() => void handleVerifyTerm(t)} className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5">
                      {t.reviewStatus === "ai_draft" ? "Mark Reviewed" : "Revert to Draft"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
