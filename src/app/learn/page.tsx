"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileUp,
  HelpCircle,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import {
  deleteOfflinePack,
  listOfflinePacks,
  saveOfflinePack,
} from "@/lib/offline/db";
import { PRE_POST_CHECK_ITEMS } from "@/lib/data/seed";
import { KnowledgeGraph } from "@/components/learn/KnowledgeGraph";
import { OfflineManagerCard } from "@/components/learn/OfflineManagerCard";
import { LessonArtwork } from "@/components/learn/LessonArtwork";
import { AudioPlayer } from "@/components/speech/AudioPlayer";
import { StudentAvatar } from "@/components/brand/StudentAvatar";
import type {
  CourseMaterial,
  DiagnosticSession,
  DocumentChunk,
  GlossaryTerm,
  LearningDnaRecord,
  Lesson,
  OfflineLessonPack,
} from "@/types/domain";

type HubTab = "lessons" | "graph" | "glossary" | "upload" | "prepost";

function LearnHubInner() {
  const { learner, isOnline, announce } = useApp();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const validTab: HubTab =
    initialTab === "glossary" || initialTab === "graph" || initialTab === "upload" || initialTab === "prepost"
      ? initialTab
      : "lessons";

  const [tab, setTab] = useState<HubTab>(validTab);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [materials, setMaterials] = useState<Array<CourseMaterial & { chunkCount?: number }>>([]);
  const [publishedStudioItems, setPublishedStudioItems] = useState<
    Array<{
      id: string;
      item_type: string;
      subject_name: string;
      title: string;
      body_en: string;
      body_te: string;
      validation_status: string;
      version: number;
    }>
  >([]);
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [dna, setDna] = useState<LearningDnaRecord[]>([]);
  const [sessions, setSessions] = useState<DiagnosticSession[]>([]);
  const [glossaryQuery, setGlossaryQuery] = useState("");
  const [savedPackIds, setSavedPackIds] = useState<Set<string>>(new Set());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [uploadStage, setUploadStage] = useState<number>(0);

  // PDF upload & Q&A state
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<{
    material: CourseMaterial;
    chunks: DocumentChunk[];
    extractorUsed: string;
    suggestedGlossaryCount: number;
  } | null>(null);
  const [pdfQuery, setPdfQuery] = useState("");
  const [pdfQuerying, setPdfQuerying] = useState(false);
  const [pdfAnswer, setPdfAnswer] = useState<{
    answer: string;
    citationLabels: string[];
    generationOrigin: string;
  } | null>(null);

  // Pre/Post check state
  const [checkMode, setCheckMode] = useState<"pre" | "post">("pre");
  const [checkAnswers, setCheckAnswers] = useState<Record<string, string>>({});
  const [checkScores, setCheckScores] = useState<{ pre?: number; post?: number }>({});

  const learnerId = learner?.id;

  useEffect(() => {
    void (async () => {
      const packs = await listOfflinePacks();
      setSavedPackIds(new Set(packs.map((p) => p.lesson.id)));

      if (navigator.onLine) {
        try {
          const [lRes, mRes, gRes, sRes] = await Promise.all([
            fetch("/api/lessons"),
            fetch("/api/materials"),
            fetch("/api/glossary"),
            fetch("/api/studio?scope=published"),
          ]);
          if (lRes.ok) {
            const ld = (await lRes.json()) as { lessons: Lesson[] };
            setLessons(ld.lessons);
          }
          if (mRes.ok) {
            const md = (await mRes.json()) as { materials: CourseMaterial[] };
            setMaterials(md.materials);
          }
          if (gRes.ok) {
            const gd = (await gRes.json()) as { terms: GlossaryTerm[] };
            setGlossary(gd.terms);
          }
          if (sRes.ok) {
            const sd = await sRes.json();
            setPublishedStudioItems(sd.items ?? []);
          }
          if (learnerId) {
            const dnaRes = await fetch(`/api/profile/${learnerId}/dna`);
            if (dnaRes.ok) {
              const dd = (await dnaRes.json()) as { dna?: LearningDnaRecord[]; sessions?: DiagnosticSession[] };
              setDna(dd.dna ?? []);
              setSessions(dd.sessions ?? []);
            }
          }
          return;
        } catch {
          // fall back to IndexedDB
        }
      }

      setLessons(packs.map((p) => p.lesson));
      const matMap = new Map<string, CourseMaterial>();
      const glossaryMap = new Map<string, GlossaryTerm>();
      for (const p of packs) {
        if (!matMap.has(p.material.id)) matMap.set(p.material.id, p.material);
        for (const term of p.glossary) {
          if (!glossaryMap.has(term.id)) glossaryMap.set(term.id, term);
        }
      }
      setMaterials(Array.from(matMap.values()));
      setGlossary(Array.from(glossaryMap.values()).sort((a, b) => a.termEn.localeCompare(b.termEn)));
    })();
  }, [learnerId]);

  const handleDownloadPack = async (lessonId: string) => {
    setDownloadingId(lessonId);
    try {
      const res = await fetch(`/api/lessons/${lessonId}/pack`);
      if (res.ok) {
        const pack = (await res.json()) as OfflineLessonPack;
        await saveOfflinePack(pack);
        setSavedPackIds((prev) => new Set([...prev, lessonId]));
        announce(`Saved ${pack.lesson.titleEn} for offline use.`);
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeletePack = async (lessonId: string) => {
    await deleteOfflinePack(lessonId);
    setSavedPackIds((prev) => {
      const copy = new Set(prev);
      copy.delete(lessonId);
      return copy;
    });
  };

  const handlePdfUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const input = formEl.elements.namedItem("pdfFile") as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    setUploadResult(null);
    setUploadStage(1);
    const fd = new FormData();
    fd.append("file", file);
    if (learner) fd.append("learnerId", learner.id);

    const timer = setInterval(() => {
      setUploadStage((s) => (s < 6 ? s + 1 : s));
    }, 850);

    try {
      const res = await fetch("/api/materials/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed.");
      setUploadStage(7);
      setUploadResult(data);
      setMaterials((prev) => [{ ...data.material, chunkCount: data.chunks.length }, ...prev]);
      announce(`Processed ${data.material.title} into grounded sections.`);
      formEl.reset();
    } catch (err) {
      setUploadStage(0);
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      clearInterval(timer);
      setUploading(false);
    }
  };

  const filteredGlossary = glossary.filter((g) => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      g.termEn.toLowerCase().includes(q) ||
      g.termTe.toLowerCase().includes(q) ||
      g.definitionEn.toLowerCase().includes(q) ||
      (g.transliterationTe ?? "").toLowerCase().includes(q)
    );
  });

  const activeItems = PRE_POST_CHECK_ITEMS[checkMode];
  const firstName = learner?.displayName?.split(" ")[0] ?? "Student";

  const getLessonProgress = (lessonId: string) => {
    const matched = sessions.filter((s) => s.lessonId === lessonId);
    if (matched.length === 0) return null;
    const completed = matched.filter((s) => s.status === "completed").length;
    return { attempts: matched.length, completed };
  };

  const featuredLesson = lessons.find((l) => l.id === "lesson_newton_2nd") ?? lessons[0];
  const featuredProgress = featuredLesson ? getLessonProgress(featuredLesson.id) : null;

  const sidebarItems: Array<{ id?: HubTab; href?: string; label: string; icon: typeof BookOpen }> = [
    { id: "lessons", label: "Overview", icon: LayoutDashboard },
    { id: "lessons", label: "My Lessons", icon: BookOpen },
    { href: "/ask", label: "Ask a Question", icon: HelpCircle },
    { href: "/profile", label: "Learning DNA", icon: Activity },
    { id: "graph", label: "Knowledge Map", icon: Network },
    { href: "/playground", label: "Playground", icon: SlidersHorizontal },
    { id: "glossary", label: "Saved Words", icon: Bookmark },
    { href: "/doubts", label: "Community", icon: MessageSquareText },
    { id: "upload", label: "Upload PDF", icon: FileUp },
    { id: "prepost", label: "Quick Check", icon: ClipboardCheck },
  ];

  const renderSidebarContent = () => (
    <nav aria-label="Student learning navigation" className="space-y-1">
      {sidebarItems.map((item) => {
        const Icon = item.icon;
        const active = item.id !== undefined && tab === item.id && item.label !== "My Lessons";
        const content = (
          <>
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
          </>
        );
        const cls = "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-heading font-semibold transition-colors cursor-pointer";
        const style = {
          backgroundColor: active ? "var(--vb-lavender)" : "transparent",
          color: active ? "var(--vb-primary)" : "var(--vb-ink-muted)",
        };

        if (item.href) {
          return (
            <Link key={item.label} href={item.href} onClick={() => setMobileNavOpen(false)} className={cls} style={style}>
              {content}
            </Link>
          );
        }
        return (
          <button
            key={item.label}
            type="button"
            onClick={() => {
              setTab(item.id!);
              setMobileNavOpen(false);
            }}
            className={cls}
            style={style}
          >
            {content}
          </button>
        );
      })}
      <a
        href="#downloads"
        onClick={() => {
          setTab("lessons");
          setMobileNavOpen(false);
        }}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-heading font-semibold transition-colors"
        style={{ color: "var(--vb-ink-muted)" }}
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        {!sidebarCollapsed && <span className="truncate">Downloads</span>}
      </a>
    </nav>
  );

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 w-full">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 rounded-3xl p-3.5 transition-all sticky top-24 ${sidebarCollapsed ? "w-[68px]" : "w-60"}`}
          style={{
            backgroundColor: "var(--vb-surface)",
            boxShadow: "var(--vb-shadow-xs)",
            border: "1px solid var(--vb-border)",
          }}
        >
          <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b" style={{ borderColor: "var(--vb-border)" }}>
            {!sidebarCollapsed && (
              <span className="font-heading font-bold text-xs uppercase tracking-wider" style={{ color: "var(--vb-ink-muted)" }}>
                Study Menu
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="p-1.5 rounded-lg cursor-pointer"
              style={{ color: "var(--vb-ink-muted)" }}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>
          {renderSidebarContent()}
        </aside>

        {/* Main Hub Content */}
        <div className="flex-1 min-w-0 space-y-8 w-full">
          {/* Header + Mobile menu trigger */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3.5 min-w-0 flex-1">
              <div className="flex items-center justify-between w-full sm:w-auto shrink-0">
                <StudentAvatar name={firstName} size={52} />
                <div className="sm:hidden shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen((v) => !v)}
                    className="vb-btn-secondary px-3 min-h-10"
                    aria-expanded={mobileNavOpen}
                    aria-label="Toggle student menu"
                  >
                    <Menu className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="min-w-0 w-full sm:w-auto">
                <h1
                  id="main-heading"
                  tabIndex={-1}
                  className="font-heading font-extrabold text-[1.75rem] sm:text-[2.25rem] leading-tight tracking-tight break-words"
                  style={{ color: "var(--vb-ink)" }}
                >
                  Welcome back, {firstName}
                </h1>
                <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
                  Pick up a physics lesson, explore your concept map, or practice key terms.
                </p>
              </div>
            </div>
            <div className="hidden sm:block lg:hidden shrink-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                className="vb-btn-secondary px-3 min-h-10"
                aria-expanded={mobileNavOpen}
                aria-label="Toggle student menu"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>
          </div>

          {mobileNavOpen && (
            <div className="lg:hidden vb-card p-3">{renderSidebarContent()}</div>
          )}

          {/* Compact section tabs for quick mobile/tablet switching (sidebar handles desktop) */}
          <div className="flex flex-wrap gap-2 lg:hidden" role="tablist" aria-label="Learning hub sections">
            {(
              [
                ["lessons", "Lessons", BookOpen],
                ["graph", "Knowledge Graph", Network],
                ["glossary", `Bilingual Glossary (${glossary.length})`, Search],
                ["upload", "Upload PDF", FileUp],
                ["prepost", "Quick Check", ClipboardCheck],
              ] as const
            ).map(([id, label, Icon]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-heading font-semibold cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? "var(--vb-primary)" : "var(--vb-surface)",
                    color: active ? "#FFFFFF" : "var(--vb-ink-muted)",
                    boxShadow: active ? "0 4px 12px -4px rgba(91,76,240,0.45)" : "var(--vb-shadow-xs)",
                  }}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* LESSONS & OVERVIEW TAB */}
          {tab === "lessons" && (
            <div className="space-y-8">
              {/* Continue Learning Featured Card */}
              {featuredLesson && (
                <section
                  className="rounded-[28px] p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center"
                  style={{ backgroundColor: "var(--vb-lavender)" }}
                >
                  <div className="md:col-span-7 space-y-3">
                    <span className="vb-badge bg-white text-[#5B4CF0]">
                      {featuredProgress ? "Continue learning" : "Recommended start"}
                    </span>
                    <h2 className="font-heading font-extrabold text-2xl sm:text-3xl leading-tight" style={{ color: "var(--vb-ink)" }}>
                      {featuredLesson.titleEn}
                    </h2>
                    <p className="text-sm sm:text-base max-w-md" style={{ color: "var(--vb-ink-muted)" }}>
                      {featuredLesson.summaryEn}
                    </p>
                    <p className="text-xs font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
                      {featuredProgress
                        ? `${featuredProgress.completed} completed · ${featuredProgress.attempts} session(s)`
                        : "Not started yet · English & తెలుగు"}
                    </p>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <Link href={`/learn/${featuredLesson.id}`} className="vb-btn-primary">
                        <span>{featuredProgress ? "Continue lesson" : "Start lesson"}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                      <Link href="/ask" className="vb-btn-secondary">
                        Try Your Own Question
                      </Link>
                    </div>
                  </div>
                  <div className="md:col-span-5">
                    <LessonArtwork lessonId={featuredLesson.id} />
                  </div>
                </section>
              )}

              {/* Illustrated Lesson Cards */}
              <div className="grid md:grid-cols-3 gap-5">
                {lessons.map((lesson) => {
                  const saved = savedPackIds.has(lesson.id);
                  const prog = getLessonProgress(lesson.id);
                  return (
                    <article
                      key={lesson.id}
                      className="vb-card p-5 flex flex-col gap-4 transition-transform duration-200 hover:-translate-y-1"
                    >
                      <LessonArtwork lessonId={lesson.id} />

                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
                            EN · తెలుగు
                          </span>
                          {saved && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: "var(--vb-success)" }}>
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Saved
                            </span>
                          )}
                        </div>
                        <h3 className="font-heading font-bold text-lg leading-snug" style={{ color: "var(--vb-ink)" }}>
                          {lesson.titleEn}
                        </h3>
                        <p className="text-sm leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
                          {lesson.summaryEn}
                        </p>
                      </div>

                      <div className="text-xs font-medium" style={{ color: prog ? "var(--vb-success)" : "var(--vb-ink-muted)" }}>
                        {prog ? `${prog.completed} completed session(s)` : "Not started yet"}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <Link href={`/learn/${lesson.id}`} className="vb-btn-primary flex-1 text-sm min-h-10 py-2">
                          <span>{prog ? "Continue" : "Start"}</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                        {saved ? (
                          <button
                            type="button"
                            onClick={() => void handleDeletePack(lesson.id)}
                            className="vb-btn-secondary px-3 min-h-10"
                            aria-label={`Remove offline pack for ${lesson.titleEn}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!isOnline || downloadingId === lesson.id}
                            onClick={() => void handleDownloadPack(lesson.id)}
                            className="vb-btn-secondary px-3 min-h-10"
                            aria-label={`Download ${lesson.titleEn} for offline access`}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {/* Source info tucked neatly inside accessible expandable panel */}
                      <details className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                        <summary className="cursor-pointer font-medium hover:underline">
                          Textbook source
                        </summary>
                        <p className="mt-1">{lesson.chapterRef} · OpenStax University Physics Vol. 1 (CC BY 4.0)</p>
                      </details>
                    </article>
                  );
                })}
              </div>

              {/* Dynamically Published Content Studio Items (Live from Supabase, zero redeploy) */}
              {publishedStudioItems.length > 0 && (
                <section className="space-y-3" aria-labelledby="published-studio-heading">
                  <div className="flex items-center justify-between gap-2">
                    <h2 id="published-studio-heading" className="font-heading font-bold text-lg" style={{ color: "var(--vb-ink)" }}>
                      Newly Published by Teachers
                    </h2>
                    <span className="vb-badge" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>
                      Live updates
                    </span>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    {publishedStudioItems.map((si) => (
                      <article key={si.id} className="vb-card p-5 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                            {si.subject_name}
                          </span>
                          <span className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                            {si.item_type} · v{si.version} · {si.validation_status.replace(/_/g, " ")}
                          </span>
                        </div>
                        <h3 className="font-heading font-bold text-base">{si.title}</h3>
                        {si.body_en && <p className="text-xs leading-relaxed line-clamp-2" style={{ color: "var(--vb-ink-muted)" }}>{si.body_en}</p>}
                        {si.body_te && <p className="text-xs font-telugu line-clamp-2" lang="te" style={{ color: "var(--vb-primary)" }}>{si.body_te}</p>}
                        <Link
                          href={`/ask?q=${encodeURIComponent(si.body_te || si.body_en || si.title)}`}
                          className="inline-flex items-center gap-1 text-xs font-heading font-semibold pt-1"
                          style={{ color: "var(--vb-primary)" }}
                        >
                          Try this question <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {/* Compact collapsible offline download manager */}
              <OfflineManagerCard
                downloading={downloadingId === "lesson_newton_2nd"}
                onDownloadSample={() => handleDownloadPack("lesson_newton_2nd")}
              />

              {materials.length > 0 && (
                <details className="text-xs px-2" style={{ color: "var(--vb-ink-muted)" }}>
                  <summary className="cursor-pointer font-heading font-semibold">
                    Course material credits ({materials.length})
                  </summary>
                  <ul className="mt-2 space-y-1.5 list-disc list-inside">
                    {materials.map((m) => (
                      <li key={m.id}>
                        <strong style={{ color: "var(--vb-ink)" }}>{m.title}</strong> — {m.authorAttribution} ({m.license})
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}

          {/* KNOWLEDGE GRAPH TAB */}
          {tab === "graph" && <KnowledgeGraph dna={dna} glossary={glossary} />}

          {/* BILINGUAL GLOSSARY TAB */}
          {tab === "glossary" && (
            <section className="space-y-5">
              <div className="max-w-md space-y-1.5">
                <label htmlFor="glossary-search" className="text-sm font-heading font-semibold">
                  Search English or Telugu words
                </label>
                <input
                  id="glossary-search"
                  type="search"
                  value={glossaryQuery}
                  onChange={(e) => setGlossaryQuery(e.target.value)}
                  placeholder="e.g., friction, ఘర్షణ..."
                  className="w-full rounded-xl border px-4 py-2.5 text-sm"
                  style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}
                />
              </div>

              <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                Telugu definitions labeled <strong>Draft</strong> await review by a fluent educator in{" "}
                <Link href="/teacher" className="underline" style={{ color: "var(--vb-primary)" }}>
                  For Teachers
                </Link>
                .
              </p>

              <div className="grid md:grid-cols-2 gap-4">
                {filteredGlossary.map((term) => (
                  <article key={term.id} className="vb-card p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-heading font-bold text-base" style={{ color: "var(--vb-ink)" }}>
                          {term.termEn}
                        </h3>
                        <p className="font-telugu font-semibold text-base" lang="te" style={{ color: "var(--vb-primary)" }}>
                          {term.termTe}
                        </p>
                      </div>
                      <span
                        className="vb-badge shrink-0"
                        style={{
                          backgroundColor: term.reviewStatus === "ai_draft" ? "var(--vb-peach)" : "var(--vb-mint)",
                          color: term.reviewStatus === "ai_draft" ? "var(--vb-amber)" : "var(--vb-success)",
                        }}
                      >
                        {term.reviewStatus === "ai_draft" ? "Draft" : "Verified"}
                      </span>
                    </div>
                    <p className="text-sm" style={{ color: "var(--vb-ink)" }}>{term.definitionEn}</p>
                    <p className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                      {term.definitionTe}
                    </p>
                    <AudioPlayer
                      compact
                      label={term.termEn}
                      textEn={`${term.termEn}. ${term.definitionEn}`}
                      textTe={`${term.termTe}. ${term.definitionTe}`}
                      textMixed={`${term.termEn}, ${term.termTe}. ${term.definitionTe}`}
                    />
                    <p className="text-xs pt-2 border-t" style={{ borderColor: "var(--vb-border)", color: "var(--vb-ink-muted)" }}>
                      Example: {term.exampleEn}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* UPLOAD PDF TAB */}
          {tab === "upload" && (
            <section className="max-w-3xl space-y-6">
              <form onSubmit={handlePdfUpload} className="vb-card p-6 sm:p-7 space-y-5">
                <div className="space-y-1.5">
                  <h2 className="font-heading font-bold text-2xl">Upload a Textbook Chapter</h2>
                  <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
                    Add a PDF (up to 10 MB, 20 pages) to extract concepts, bilingual notes, and grounded Q&amp;A.
                  </p>
                </div>

                <label
                  htmlFor="pdfFile"
                  className="block rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors"
                  style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface-muted)" }}
                >
                  <Upload className="w-6 h-6 mx-auto mb-2" style={{ color: "var(--vb-primary)" }} aria-hidden="true" />
                  <span className="font-heading font-semibold text-sm block">Select a PDF file</span>
                  <input
                    id="pdfFile"
                    name="pdfFile"
                    type="file"
                    accept="application/pdf,.pdf"
                    required
                    className="mt-3 text-xs max-w-full"
                  />
                </label>

                {uploadError && (
                  <p role="alert" className="text-sm font-medium" style={{ color: "var(--vb-crimson)" }}>
                    {uploadError}
                  </p>
                )}

                <div className="flex flex-wrap gap-3">
                  <button type="submit" disabled={uploading || !isOnline} className="vb-btn-primary">
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>{uploading ? "Processing…" : "Upload & Process"}</span>
                  </button>
                  <button
                    type="button"
                    className="vb-btn-secondary"
                    onClick={async () => {
                      setUploadError(null);
                      setUploadStage(7);
                      const res = await fetch("/api/lessons/lesson_newton_2nd");
                      if (res.ok) {
                        const data = await res.json();
                        setUploadResult({
                          material: data.material,
                          chunks: data.chunks,
                          extractorUsed: "Sample chapter (OpenStax Ch. 5)",
                          suggestedGlossaryCount: data.glossary.length,
                        });
                      }
                    }}
                  >
                    Load Sample Chapter
                  </button>
                </div>

                {uploadStage > 0 && (
                  <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 text-[11px]" aria-label="Processing stages">
                    {[
                      "1. Extracting content",
                      "2. Identifying concepts",
                      "3. Mapping prerequisites",
                      "4. Extracting terms",
                      "5. Bilingual summaries",
                      "6. Creating questions",
                      "7. Validating physics math",
                    ].map((stage, idx) => {
                      const done = uploadStage > idx + 1 || (!uploading && uploadStage === 7);
                      const active = uploading && uploadStage === idx + 1;
                      return (
                        <li
                          key={stage}
                          className="px-3 py-2 rounded-xl font-medium"
                          style={{
                            backgroundColor: done ? "var(--vb-mint)" : active ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                            color: done ? "var(--vb-success)" : active ? "var(--vb-primary)" : "var(--vb-ink-muted)",
                          }}
                        >
                          {done ? `✓ ${stage}` : stage}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </form>

              {uploadResult && (
                <div className="vb-card p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading font-bold text-lg">Ready: {uploadResult.material.title}</h3>
                    <span className="vb-badge" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>
                      {uploadResult.chunks.length} sections
                    </span>
                  </div>

                  <div className="space-y-3">
                    {uploadResult.chunks.slice(0, 3).map((c) => (
                      <div key={c.id} className="rounded-2xl p-4 space-y-1 text-sm" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                        <div className="text-xs font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
                          {c.pageLabel} — {c.heading}
                        </div>
                        <p className="text-xs leading-relaxed line-clamp-3">{c.contentEn}</p>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t space-y-2.5" style={{ borderColor: "var(--vb-border)" }}>
                    <label htmlFor="pdf-ask-input" className="text-sm font-heading font-semibold block">
                      Ask a question about this chapter
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="pdf-ask-input"
                        type="text"
                        value={pdfQuery}
                        onChange={(e) => setPdfQuery(e.target.value)}
                        placeholder="Summarize the key idea in English and Telugu…"
                        className="flex-1 rounded-xl border px-3.5 py-2.5 text-sm"
                        style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
                      />
                      <button
                        type="button"
                        disabled={pdfQuerying || !pdfQuery.trim()}
                        onClick={async () => {
                          setPdfQuerying(true);
                          try {
                            const res = await fetch(`/api/materials/${uploadResult.material.id}/ask`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ question: pdfQuery.trim(), language: "bilingual" }),
                            });
                            if (res.ok) setPdfAnswer(await res.json());
                          } finally {
                            setPdfQuerying(false);
                          }
                        }}
                        className="vb-btn-primary text-sm shrink-0"
                      >
                        {pdfQuerying ? "Searching…" : "Ask Chapter"}
                      </button>
                    </div>
                    {pdfAnswer && (
                      <div className="rounded-2xl p-4 space-y-2 text-sm" style={{ backgroundColor: "var(--vb-lavender)" }}>
                        <p className="whitespace-pre-wrap leading-relaxed">{pdfAnswer.answer}</p>
                        {pdfAnswer.citationLabels.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {pdfAnswer.citationLabels.map((lbl) => (
                              <span key={lbl} className="vb-badge bg-white text-[#5B4CF0]">{lbl}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* QUICK PRE/POST CHECK TAB */}
          {tab === "prepost" && (
            <section className="max-w-3xl space-y-6">
              <div className="space-y-3">
                <h2 className="font-heading font-bold text-2xl">Quick 3-Item Check</h2>
                <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
                  Compare your score before and after studying with equivalent questions.
                </p>
                <div className="inline-flex p-1.5 rounded-2xl" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                  <button
                    type="button"
                    aria-pressed={checkMode === "pre"}
                    onClick={() => setCheckMode("pre")}
                    className="px-4 py-2 rounded-xl text-sm font-heading font-semibold cursor-pointer"
                    style={{
                      backgroundColor: checkMode === "pre" ? "var(--vb-surface)" : "transparent",
                      color: checkMode === "pre" ? "var(--vb-primary)" : "var(--vb-ink-muted)",
                    }}
                  >
                    Pre-Test {checkScores.pre !== undefined ? `(${checkScores.pre}/3)` : ""}
                  </button>
                  <button
                    type="button"
                    aria-pressed={checkMode === "post"}
                    onClick={() => setCheckMode("post")}
                    className="px-4 py-2 rounded-xl text-sm font-heading font-semibold cursor-pointer"
                    style={{
                      backgroundColor: checkMode === "post" ? "var(--vb-surface)" : "transparent",
                      color: checkMode === "post" ? "var(--vb-primary)" : "var(--vb-ink-muted)",
                    }}
                  >
                    Post-Test {checkScores.post !== undefined ? `(${checkScores.post}/3)` : ""}
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {activeItems.map((item, idx) => (
                  <fieldset key={item.id} className="vb-card p-6 space-y-3">
                    <legend className="text-xs font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
                      Question {idx + 1} of 3
                    </legend>
                    <p className="font-heading font-semibold text-lg leading-snug">{item.stemEn}</p>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {item.options.map((opt) => {
                        const checked = checkAnswers[item.id] === opt.id;
                        return (
                          <label
                            key={opt.id}
                            className="flex items-center gap-3 p-3.5 rounded-2xl cursor-pointer text-sm font-medium transition-colors"
                            style={{
                              backgroundColor: checked ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                              color: checked ? "var(--vb-primary-dark)" : "var(--vb-ink)",
                              boxShadow: checked ? "0 0 0 2px var(--vb-primary)" : "none",
                            }}
                          >
                            <input
                              type="radio"
                              name={item.id}
                              value={opt.id}
                              checked={checked}
                              onChange={() => setCheckAnswers((prev) => ({ ...prev, [item.id]: opt.id }))}
                              className="sr-only"
                            />
                            <span
                              className="w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center"
                              style={{ borderColor: checked ? "var(--vb-primary)" : "var(--vb-border-strong)" }}
                            >
                              {checked && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--vb-primary)" }} />}
                            </span>
                            <span>{opt.labelEn}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  className="vb-btn-primary"
                  onClick={() => {
                    const score = activeItems.filter((it) => checkAnswers[it.id] === it.correctOptionId).length;
                    setCheckScores((prev) => ({ ...prev, [checkMode]: score }));
                    announce(`${checkMode}-test scored ${score} out of 3.`);
                  }}
                >
                  Check Score
                </button>
                {checkScores.pre !== undefined && checkScores.post !== undefined && (
                  <span className="vb-badge" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>
                    Score change: {checkScores.pre}/3 → {checkScores.post}/3
                  </span>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

export default function LearnHubPage() {
  return (
    <Suspense fallback={<main className="max-w-7xl mx-auto p-8 text-sm">Loading Learning Hub…</main>}>
      <LearnHubInner />
    </Suspense>
  );
}
