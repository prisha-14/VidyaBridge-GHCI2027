"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  EyeOff,
  Lightbulb,
  Merge,
  MessageSquarePlus,
  Search,
  ThumbsUp,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import type { DoubtItem } from "@/types/domain";

const TOPICS = ["All", "Net Force & Friction", "Mass & Inertia", "Free-Body Diagrams", "Action-Reaction", "Maths & Units"];

function answerBadge(kind: DoubtItem["answers"][number]["labelKind"]) {
  if (kind === "teacher_verified") {
    return { label: "Teacher-verified", bg: "var(--vb-sage-soft)", fg: "var(--vb-sage)" };
  }
  if (kind === "ai_generated") {
    return { label: "AI-generated", bg: "var(--vb-cobalt-soft)", fg: "var(--vb-cobalt-action)" };
  }
  return { label: "Community answer", bg: "var(--vb-amber-soft)", fg: "var(--vb-amber)" };
}

export default function DoubtCommonsPage() {
  const { learner, announce } = useApp();
  const [doubts, setDoubts] = useState<DoubtItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [topicFilter, setTopicFilter] = useState("All");
  const [teacherMode, setTeacherMode] = useState(false);

  // Post doubt form
  const [newQuestion, setNewQuestion] = useState("");
  const [newTopic, setNewTopic] = useState("Net Force & Friction");
  const [newLang, setNewLang] = useState<"en" | "te" | "bilingual">("bilingual");
  const [posting, setPosting] = useState(false);

  // Answer drafts
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [teacherKey, setTeacherKey] = useState("");

  const loadDoubts = useCallback(async () => {
    try {
      const res = await fetch("/api/doubts");
      if (res.ok) {
        const d = (await res.json()) as { doubts: DoubtItem[] };
        setDoubts(d.doubts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDoubts();
  }, [loadDoubts]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newQuestion.trim().length < 6) return;
    setPosting(true);
    setActionError(null);
    try {
      const res = await fetch("/api/doubts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: newTopic,
          questionText: newQuestion.trim(),
          language: newLang,
          authorLearnerId: learner?.id,
          anonymousToClassmates: true,
        }),
      });
      if (res.ok) {
        setNewQuestion("");
        announce("Doubt posted anonymously to classmates.");
        await loadDoubts();
      } else {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setActionError(d.error ?? "Could not post your doubt right now.");
      }
    } finally {
      setPosting(false);
    }
  };

  const patchDoubt = async (id: string, payload: Record<string, unknown>) => {
    setBusyId(id);
    setActionError(null);
    try {
      const res = await fetch(`/api/doubts/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(teacherKey.trim() ? { "x-teacher-key": teacherKey.trim() } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await loadDoubts();
      } else {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setActionError(d.error ?? "Could not update doubt right now.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const filtered = doubts.filter((d) => {
    if (!teacherMode && d.status === "hidden") return false;
    if (topicFilter !== "All" && d.topic !== topicFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      d.questionText.toLowerCase().includes(q) ||
      d.topic.toLowerCase().includes(q) ||
      d.answers.some((a) => a.content.toLowerCase().includes(q))
    );
  });

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
            Community Q&amp;A
          </p>
          <h1 id="main-heading" tabIndex={-1} className="font-heading font-extrabold text-[2rem] sm:text-[2.6rem] leading-tight">
            Doubt Commons
          </h1>
          <p className="text-[16px]" style={{ color: "var(--vb-ink-muted)" }}>
            Ask physics questions in Telugu or English without hesitation. Classmates never see your name.
            <span className="block text-xs mt-1.5" style={{ color: "var(--vb-ink-muted)" }}>
              Note: Instructors can view author records for safety and moderation — anonymous to classmates, not untraceable.
            </span>
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={teacherMode}
          onClick={() => setTeacherMode((v) => !v)}
          className="inline-flex items-center gap-2.5 text-xs font-heading font-semibold px-3.5 py-2.5 rounded-2xl cursor-pointer shrink-0 transition-colors"
          style={{
            backgroundColor: teacherMode ? "var(--vb-lavender)" : "var(--vb-surface)",
            color: teacherMode ? "var(--vb-primary)" : "var(--vb-ink-muted)",
            boxShadow: "var(--vb-shadow-xs)",
          }}
        >
          <span
            className="w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors"
            style={{ backgroundColor: teacherMode ? "var(--vb-primary)" : "var(--vb-border-strong)" }}
          >
            <span
              className="w-3.5 h-3.5 rounded-full bg-white transition-transform"
              style={{ transform: teacherMode ? "translateX(14px)" : "translateX(0)" }}
            />
          </span>
          Moderator View
        </button>
      </div>

      {/* Post a Doubt */}
      {actionError && (
        <div role="alert" className="rounded-2xl p-3.5 text-xs font-medium flex flex-wrap items-center justify-between gap-2" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
          <span>{actionError}</span>
          <input
            type="password"
            value={teacherKey}
            onChange={(e) => setTeacherKey(e.target.value)}
            placeholder="Teacher key (if required)"
            aria-label="Teacher moderation key"
            className="rounded-lg border px-2.5 py-1 text-xs"
            style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)", color: "var(--vb-ink)" }}
          />
        </div>
      )}

      <form onSubmit={handlePost} className="vb-card p-6 space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <MessageSquarePlus className="w-5 h-5" style={{ color: "var(--vb-terracotta)" }} aria-hidden="true" />
          Ask a Doubt (EN / తెలుగు)
        </h2>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-xs space-y-1">
            <span className="font-semibold">Topic</span>
            <select
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
            >
              {TOPICS.filter((t) => t !== "All").map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="text-xs space-y-1">
            <span className="font-semibold">Language</span>
            <select
              value={newLang}
              onChange={(e) => setNewLang(e.target.value as typeof newLang)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
            >
              <option value="bilingual">Bilingual (EN + తెలుగు)</option>
              <option value="te">Telugu (తెలుగు)</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>

        <div>
          <label htmlFor="doubt-text" className="visually-hidden">Your question</label>
          <textarea
            id="doubt-text"
            rows={2}
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="e.g., ఘర్షణ బలాన్ని ఎందుకు తీసివేయాలి? / Why does a heavier cart accelerate slower?"
            className="w-full rounded-lg border p-3 text-sm"
            style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
            required
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={posting || newQuestion.trim().length < 6} className="vb-btn-primary text-sm">
            {posting ? "Posting…" : "Post Anonymously to Classmates"}
          </button>
        </div>
      </form>

      {/* Search & filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--vb-ink-muted)" }} aria-hidden="true" />
          <label htmlFor="doubt-search" className="visually-hidden">Search doubts</label>
          <input
            id="doubt-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search doubts in English or Telugu…"
            className="w-full h-10 rounded-lg border pl-9 pr-3 text-sm"
            style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
          />
        </div>
        <select
          aria-label="Filter doubts by topic"
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          className="h-10 rounded-lg border px-3 text-sm"
          style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
        >
          {TOPICS.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>

      {/* Doubt list */}
      {loading ? (
        <div className="vb-card p-6 text-sm animate-pulse">Loading doubts…</div>
      ) : filtered.length === 0 ? (
        <div className="vb-card p-6 text-sm" style={{ color: "var(--vb-ink-muted)" }}>
          No matching doubts yet. Post the first question above!
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((doubt) => (
            <article key={doubt.id} className="vb-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <span className="vb-badge border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}>
                    {doubt.topic}
                  </span>
                  {doubt.isSample && (
                    <span className="vb-badge" style={{ backgroundColor: "var(--vb-amber-soft)", color: "var(--vb-amber)" }}>
                      Sample Doubt
                    </span>
                  )}
                  {doubt.status === "verified" && (
                    <span className="vb-badge" style={{ backgroundColor: "var(--vb-sage-soft)", color: "var(--vb-sage)" }}>
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Teacher-verified
                    </span>
                  )}
                  {doubt.status === "merged" && (
                    <span className="vb-badge" style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink-muted)" }}>
                      Merged duplicate
                    </span>
                  )}
                  {doubt.status === "hidden" && (
                    <span className="vb-badge" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
                      Hidden by moderator
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={busyId === doubt.id}
                  onClick={() => void patchDoubt(doubt.id, { action: "upvote", voterId: learner?.id ?? "guest" })}
                  className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5"
                >
                  <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>I have the same doubt ({doubt.sameDoubtCount})</span>
                </button>
              </div>

              <p className={`text-base font-medium leading-relaxed ${doubt.language === "te" ? "font-telugu" : ""}`} lang={doubt.language === "te" ? "te" : undefined}>
                {doubt.questionText}
              </p>

              {/* Answers */}
              {doubt.answers.length > 0 && (
                <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--vb-border)" }}>
                  {doubt.answers.map((ans) => {
                    const b = answerBadge(ans.labelKind);
                    return (
                      <div key={ans.id} className="vb-card-muted p-3.5 space-y-1.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="vb-badge" style={{ backgroundColor: b.bg, color: b.fg }}>
                            {b.label}
                          </span>
                          <span style={{ color: "var(--vb-ink-muted)" }}>
                            {ans.authorLabel}
                            {ans.verifiedBy ? ` · verified by ${ans.verifiedBy}` : ""}
                          </span>
                        </div>
                        <p className="leading-relaxed whitespace-pre-wrap">{ans.content}</p>
                        {teacherMode && ans.labelKind !== "teacher_verified" && (
                          <button
                            type="button"
                            onClick={() =>
                              void patchDoubt(doubt.id, {
                                action: "verify",
                                answerId: ans.id,
                                authorLabel: learner?.displayName || "Instructor",
                              })
                            }
                            className="text-xs font-semibold underline cursor-pointer"
                            style={{ color: "var(--vb-sage)" }}
                          >
                            Mark Teacher-verified
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Reply / AI Draft / Teacher moderation */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <label htmlFor={`reply-${doubt.id}`} className="visually-hidden">Add answer</label>
                <input
                  id={`reply-${doubt.id}`}
                  type="text"
                  value={replyDraft[doubt.id] ?? ""}
                  onChange={(e) => setReplyDraft((prev) => ({ ...prev, [doubt.id]: e.target.value }))}
                  placeholder={teacherMode ? "Add teacher-verified explanation…" : "Share a helpful hint or explanation…"}
                  className="flex-1 rounded-lg border px-3 py-2 text-xs"
                  style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
                />
                <button
                  type="button"
                  disabled={busyId === doubt.id || !(replyDraft[doubt.id] ?? "").trim()}
                  onClick={async () => {
                    const txt = replyDraft[doubt.id]?.trim();
                    if (!txt) return;
                    await patchDoubt(doubt.id, {
                      action: "answer",
                      content: txt,
                      role: teacherMode ? "teacher" : "student",
                      authorLabel: teacherMode ? learner?.displayName || "Instructor" : "Classmate",
                    });
                    setReplyDraft((prev) => ({ ...prev, [doubt.id]: "" }));
                  }}
                  className="vb-btn-primary text-xs min-h-9 py-1.5"
                >
                  {teacherMode ? "Post Verified" : "Post Answer"}
                </button>
                <button
                  type="button"
                  disabled={busyId === doubt.id}
                  onClick={() => void patchDoubt(doubt.id, { action: "ai_draft", language: "bilingual" })}
                  className="vb-btn-secondary text-xs min-h-9 py-1.5"
                >
                  <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                  Draft Hint
                </button>
              </div>

              {teacherMode && (
                <div className="flex flex-wrap gap-2 text-xs pt-2 border-t" style={{ borderColor: "var(--vb-border)" }}>
                  <button
                    type="button"
                    onClick={() =>
                      void patchDoubt(doubt.id, {
                        action: doubt.status === "hidden" ? "restore" : "hide",
                      })
                    }
                    className="inline-flex items-center gap-1 underline cursor-pointer"
                    style={{ color: "var(--vb-crimson)" }}
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    {doubt.status === "hidden" ? "Restore" : "Hide (Moderation)"}
                  </button>
                  {doubt.status !== "merged" && doubts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = doubts.find((d) => d.id !== doubt.id);
                        if (target) void patchDoubt(doubt.id, { action: "merge", mergedIntoId: target.id });
                      }}
                      className="inline-flex items-center gap-1 underline cursor-pointer"
                      style={{ color: "var(--vb-ink-muted)" }}
                    >
                      <Merge className="w-3.5 h-3.5" /> Mark Duplicate
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
