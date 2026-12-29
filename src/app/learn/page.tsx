"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileUp,
  Network,
  Search,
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
import type {
  CourseMaterial,
  DocumentChunk,
  GlossaryTerm,
  LearningDnaRecord,
  Lesson,
  OfflineLessonPack,
} from "@/types/domain";

function LearnHubInner() {
  const { learner, isOnline, announce } = useApp();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const validTab =
    initialTab === "glossary" || initialTab === "graph" || initialTab === "upload" || initialTab === "prepost"
      ? initialTab
      : "lessons";
  const [tab, setTab] = useState<"lessons" | "graph" | "glossary" | "upload" | "prepost">(validTab);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [materials, setMaterials] = useState<Array<CourseMaterial & { chunkCount?: number }>>([]);
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [dna, setDna] = useState<LearningDnaRecord[]>([]);
  const [glossaryQuery, setGlossaryQuery] = useState("");
  const [savedPackIds, setSavedPackIds] = useState<Set<string>>(new Set());
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [uploadStage, setUploadStage] = useState<number>(0);

  // PDF upload & grounded Q&A state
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

  // 3-Item Pre/Post check state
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
          const [lRes, mRes, gRes] = await Promise.all([
            fetch("/api/lessons"),
            fetch("/api/materials"),
            fetch("/api/glossary"),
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
          if (learnerId) {
            const dnaRes = await fetch(`/api/profile/${learnerId}/dna`);
            if (dnaRes.ok) {
              const dd = (await dnaRes.json()) as { dna?: LearningDnaRecord[] };
              setDna(dd.dna ?? []);
            }
          }
          return;
        } catch {
          // fall back to IndexedDB
        }
      }

      // Offline view powered by ALL downloaded IndexedDB packs (deduplicated)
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
      setGlossary(
        Array.from(glossaryMap.values()).sort((a, b) => a.termEn.localeCompare(b.termEn))
      );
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
      announce(`Processed ${data.material.title} into ${data.chunks.length} grounded chunks.`);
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

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 w-full">
      <div className="space-y-2 max-w-[66ch]">
        <h1 id="main-heading" tabIndex={-1} className="font-editorial text-3xl sm:text-4xl">
          Learning Hub &amp; Course Materials
        </h1>
        <p className="text-sm sm:text-base" style={{ color: "var(--vb-ink-muted)" }}>
          Start from curated OpenStax <em>University Physics Vol. 1</em> Ch. 5 lessons (CC BY 4.0), upload your own course PDF, download offline lesson packs, or run a 3-item Pre/Post comprehension check.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: "var(--vb-border)" }} role="tablist" aria-label="Learning hub sections">
        {[
          { id: "lessons", label: "Lessons & Offline", icon: BookOpen },
          { id: "graph", label: "Knowledge Graph", icon: Network },
          { id: "glossary", label: `Bilingual Glossary (${glossary.length})`, icon: Search },
          { id: "upload", label: "Upload Course PDF", icon: FileUp },
          { id: "prepost", label: "3-Item Pre/Post Check", icon: ClipboardCheck },
        ].map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id as typeof tab)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border cursor-pointer"
              style={{
                backgroundColor: active ? "var(--vb-cobalt-action)" : "var(--vb-surface)",
                color: active ? "#FFFFFF" : "var(--vb-ink)",
                borderColor: active ? "var(--vb-cobalt-action)" : "var(--vb-border)",
              }}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* LESSONS TAB */}
      {tab === "lessons" && (
        <div className="space-y-8">
          <div className="grid md:grid-cols-3 gap-5">
            {lessons.map((lesson) => {
              const saved = savedPackIds.has(lesson.id);
              return (
                <article key={lesson.id} className="vb-card p-6 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded" style={{ backgroundColor: "var(--vb-cobalt-soft)", color: "var(--vb-cobalt-action)" }}>
                      {lesson.conceptKey.replace(/_/g, " ")}
                    </span>
                    {saved && (
                      <span className="vb-badge" style={{ backgroundColor: "var(--vb-sage-soft)", color: "var(--vb-sage)" }}>
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Offline Ready
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-xl font-editorial font-semibold leading-snug">
                      {lesson.titleEn}
                    </h2>
                    <p className="font-telugu text-sm" lang="te" style={{ color: "var(--vb-terracotta)" }}>
                      {lesson.titleTe}
                    </p>
                    <p className="text-sm leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
                      {lesson.summaryEn}
                    </p>
                  </div>
                  <p className="text-[11px] font-mono-tech mt-auto" style={{ color: "var(--vb-ink-muted)" }}>
                    {lesson.chapterRef}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: "var(--vb-border)" }}>
                    <Link href={`/learn/${lesson.id}`} className="vb-btn-primary flex-1 text-sm">
                      <span>Open Studio</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    {saved ? (
                      <button
                        type="button"
                        onClick={() => void handleDeletePack(lesson.id)}
                        className="vb-btn-secondary px-3"
                        aria-label={`Remove offline pack for ${lesson.titleEn}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!isOnline || downloadingId === lesson.id}
                        onClick={() => void handleDownloadPack(lesson.id)}
                        className="vb-btn-secondary px-3 text-sm"
                        aria-label={`Download ${lesson.titleEn} for offline access`}
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <OfflineManagerCard
            downloading={downloadingId === "lesson_newton_2nd"}
            onDownloadSample={() => handleDownloadPack("lesson_newton_2nd")}
          />

          {materials.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold">Course Sources &amp; Attribution</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {materials.map((m) => (
                  <div key={m.id} className="vb-card-muted p-4 space-y-1 text-sm">
                    <div className="font-semibold">{m.title}</div>
                    <div className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                      {m.authorAttribution} · License: {m.license} · {m.pageCount} page(s)
                      {m.chunkCount !== undefined ? ` · ${m.chunkCount} grounded chunks` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* KNOWLEDGE GRAPH TAB */}
      {tab === "graph" && <KnowledgeGraph dna={dna} glossary={glossary} />}

      {/* BILINGUAL GLOSSARY TAB */}
      {tab === "glossary" && (
        <section className="space-y-5">
          <div className="max-w-md space-y-1">
            <label htmlFor="glossary-search" className="text-sm font-semibold">
              Search English or Telugu physics terms
            </label>
            <input
              id="glossary-search"
              type="search"
              value={glossaryQuery}
              onChange={(e) => setGlossaryQuery(e.target.value)}
              placeholder="e.g., net force, friction, ఘర్షణ..."
              className="w-full rounded-lg border px-3 py-2.5 text-sm"
              style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
            />
          </div>

          <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
            Review transparency: Terms marked <code>ai_draft</code> await fluent Telugu-speaker sign-off (teachers can mark terms verified in{" "}
            <Link href="/teacher" className="underline">Teacher Insights</Link>).
          </p>

          <div className="grid md:grid-cols-2 gap-4">
            {filteredGlossary.map((term) => (
              <article key={term.id} className="vb-card p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-base">
                      {term.termEn}{" "}
                      {term.symbol && term.symbol !== "—" && (
                        <code className="text-xs font-mono-tech ml-1 px-1.5 py-0.5 rounded" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                          {term.symbol}
                        </code>
                      )}
                    </h3>
                    <p className="font-telugu font-semibold text-base" lang="te" style={{ color: "var(--vb-terracotta)" }}>
                      {term.termTe}
                    </p>
                  </div>
                  <span
                    className="vb-badge shrink-0"
                    style={{
                      backgroundColor: term.reviewStatus === "ai_draft" ? "var(--vb-amber-soft)" : "var(--vb-sage-soft)",
                      color: term.reviewStatus === "ai_draft" ? "var(--vb-amber)" : "var(--vb-sage)",
                    }}
                  >
                    {term.reviewStatus === "ai_draft" ? "Draft · Unreviewed" : "Reviewed"}
                  </span>
                </div>
                <p className="text-sm">{term.definitionEn}</p>
                <p className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                  {term.definitionTe}
                </p>
                <p className="text-xs italic pt-1 border-t" style={{ borderColor: "var(--vb-border)", color: "var(--vb-ink-muted)" }}>
                  Example: {term.exampleEn}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* PDF UPLOAD TAB */}
      {tab === "upload" && (
        <section className="max-w-3xl space-y-6">
          <form onSubmit={handlePdfUpload} className="vb-card p-6 space-y-4">
            <h2 className="text-xl font-editorial font-semibold">Upload Your Own Textbook Chapter (PDF)</h2>
            <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
              PDFs (≤ 10 MB, up to 20 pages) are parsed using <strong>Gemini multimodal extraction</strong> when <code>GEMINI_API_KEY</code> is set (preserving equations, diagrams, and Telugu summaries), or deterministic <strong><code>unpdf</code></strong> chunking locally.
            </p>
            <div className="space-y-2">
              <label htmlFor="pdfFile" className="block text-sm font-semibold">
                Choose a PDF file
              </label>
              <input
                id="pdfFile"
                name="pdfFile"
                type="file"
                accept="application/pdf,.pdf"
                required
                className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border file:font-semibold file:cursor-pointer"
              />
            </div>
            {uploadError && (
              <p role="alert" className="text-sm font-medium" style={{ color: "var(--vb-crimson)" }}>
                {uploadError}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={uploading || !isOnline} className="vb-btn-primary">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{uploading ? "Processing Pipeline…" : "Upload & Extract Chunks"}</span>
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
                      extractorUsed: "preloaded_openstax_ch5",
                      suggestedGlossaryCount: data.glossary.length,
                    });
                  }
                }}
              >
                Load Sample Chapter (OpenStax Ch. 5)
              </button>
            </div>

            {uploadStage > 0 && (
              <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 text-[11px]" aria-label="PDF processing stages">
                {[
                  { label: "1. Extracting content", auto: true },
                  { label: "2. Identifying concepts", auto: true },
                  { label: "3. Mapping prerequisites (curated graph)", auto: false },
                  { label: "4. Extracting vocabulary (Gemini)", auto: true },
                  { label: "5. Generating bilingual notes (Gemini)", auto: true },
                  { label: "6. Creating variants (curated / live)", auto: false },
                  { label: "7. Validating physics math (deterministic)", auto: false },
                ].map((stage, idx) => {
                  const done = uploadStage > idx + 1 || (!uploading && uploadStage === 7);
                  const active = uploading && uploadStage === idx + 1;
                  return (
                    <li
                      key={stage.label}
                      className="px-2.5 py-2 rounded-lg border font-medium"
                      style={{
                        borderColor: done ? "var(--vb-sage)" : active ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                        backgroundColor: done ? "var(--vb-sage-soft)" : active ? "var(--vb-cobalt-soft)" : "var(--vb-surface-muted)",
                        color: done ? "var(--vb-sage)" : active ? "var(--vb-cobalt-action)" : "var(--vb-ink-muted)",
                      }}
                    >
                      {done ? `✓ ${stage.label}` : stage.label}
                    </li>
                  );
                })}
              </ol>
            )}
          </form>

          {uploadResult && (
            <div className="vb-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold">Ingested: {uploadResult.material.title}</h3>
                <span className="vb-badge" style={{ backgroundColor: "var(--vb-sage-soft)", color: "var(--vb-sage)" }}>
                  Extractor: {uploadResult.extractorUsed}
                </span>
              </div>
              <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                Created {uploadResult.chunks.length} grounded chunks
                {uploadResult.suggestedGlossaryCount > 0 ? ` and ${uploadResult.suggestedGlossaryCount} draft Telugu glossary terms` : ""}.
              </p>
              <div className="space-y-3">
                {uploadResult.chunks.slice(0, 4).map((c) => (
                  <div key={c.id} className="vb-card-muted p-4 space-y-1 text-sm">
                    <div className="font-mono-tech text-xs" style={{ color: "var(--vb-cobalt-action)" }}>
                      {c.chapter} · {c.section} · {c.pageLabel} — {c.heading}
                    </div>
                    <p className="text-xs leading-relaxed line-clamp-4">{c.contentEn}</p>
                    {c.conceptTags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {c.conceptTags.map((t) => (
                          <span key={t} className="text-[11px] px-2 py-0.5 rounded border" style={{ borderColor: "var(--vb-border)" }}>
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Immediate source-grounded bilingual Q&A against the uploaded PDF */}
              <div className="pt-4 border-t space-y-3" style={{ borderColor: "var(--vb-border)" }}>
                <h4 className="text-sm font-semibold">Ask a Bilingual Question About This Uploaded PDF</h4>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label htmlFor="pdf-ask-input" className="visually-hidden">
                    Question about uploaded PDF
                  </label>
                  <input
                    id="pdf-ask-input"
                    type="text"
                    value={pdfQuery}
                    onChange={(e) => setPdfQuery(e.target.value)}
                    placeholder="e.g., Summarize the main force equation in Telugu + English"
                    className="flex-1 rounded-lg border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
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
                    {pdfQuerying ? "Searching…" : "Ask PDF"}
                  </button>
                </div>
                {pdfAnswer && (
                  <div className="vb-card-muted p-4 space-y-2 text-sm">
                    <div className="text-[11px] font-mono-tech uppercase" style={{ color: "var(--vb-cobalt-action)" }}>
                      {pdfAnswer.generationOrigin === "gemini_live" ? "Gemini Live · PDF-Grounded" : "Direct Uploaded Passage Excerpt"}
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">{pdfAnswer.answer}</p>
                    {pdfAnswer.citationLabels.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {pdfAnswer.citationLabels.map((lbl) => (
                          <span key={lbl} className="text-[11px] font-mono-tech px-2 py-0.5 rounded border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}>
                            {lbl}
                          </span>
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

      {/* 3-ITEM PRE/POST CHECK TAB */}
      {tab === "prepost" && (
        <section className="max-w-3xl space-y-6">
          <div className="space-y-2">
            <h2 className="text-xl font-editorial font-semibold">Measurable 3-Item Comprehension Check</h2>
            <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
              Designed for real pilot testing: record learners’ comparable scores out of 3 <em>before</em> and <em>after</em> VidyaBridge support.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                aria-pressed={checkMode === "pre"}
                onClick={() => setCheckMode("pre")}
                className={checkMode === "pre" ? "vb-btn-primary text-sm" : "vb-btn-secondary text-sm"}
              >
                Pre-Test {checkScores.pre !== undefined ? `(${checkScores.pre}/3)` : ""}
              </button>
              <button
                type="button"
                aria-pressed={checkMode === "post"}
                onClick={() => setCheckMode("post")}
                className={checkMode === "post" ? "vb-btn-primary text-sm" : "vb-btn-secondary text-sm"}
              >
                Equivalent Post-Test {checkScores.post !== undefined ? `(${checkScores.post}/3)` : ""}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {activeItems.map((item, idx) => (
              <fieldset key={item.id} className="vb-card p-5 space-y-3">
                <legend className="text-xs font-mono-tech" style={{ color: "var(--vb-ink-muted)" }}>
                  Item {idx + 1}/3 · {item.citation}
                </legend>
                <p className="font-editorial text-lg">{item.stemEn}</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {item.options.map((opt) => (
                    <label
                      key={opt.id}
                      className="flex items-center gap-2.5 p-3 rounded-lg border cursor-pointer text-sm"
                      style={{
                        borderColor: checkAnswers[item.id] === opt.id ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                        backgroundColor: checkAnswers[item.id] === opt.id ? "var(--vb-cobalt-soft)" : "var(--vb-surface)",
                      }}
                    >
                      <input
                        type="radio"
                        name={item.id}
                        value={opt.id}
                        checked={checkAnswers[item.id] === opt.id}
                        onChange={() => setCheckAnswers((prev) => ({ ...prev, [item.id]: opt.id }))}
                      />
                      <span>{opt.labelEn}</span>
                    </label>
                  ))}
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
              Score {checkMode === "pre" ? "Pre-Test" : "Post-Test"}
            </button>
            {checkScores.pre !== undefined && checkScores.post !== undefined && (
              <span className="vb-badge" style={{ backgroundColor: "var(--vb-sage-soft)", color: "var(--vb-sage)" }}>
                Observed Gain: {checkScores.pre}/3 → {checkScores.post}/3 (n = 1 learner, local check)
              </span>
            )}
          </div>
        </section>
      )}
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
