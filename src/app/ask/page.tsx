"use client";

import React, { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileUp,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Play,
  ShieldCheck,
} from "lucide-react";
import { useSpeech } from "@/lib/speech/useSpeech";
import { SUPPORTED_VALIDATOR_MATRIX, type ValidationStatus } from "@/lib/subjects/adapters";
import { gradeNumericAnswer } from "@/lib/subjects/answer-grader";
import type { ProcessedQuestion, QuestionMode } from "@/lib/questions/pipeline";

const EXAMPLES: Array<{ subject: string; label: string; lang: string; text: string }> = [
  {
    subject: "Physics",
    label: "Newton’s 2nd Law (Telugu)",
    lang: "తెలుగు",
    text: "8 kg బండిని కుడివైపుకు 50 N బలంతో నెడుతున్నారు. ఎడమవైపుకు 18 N ఘర్షణ పనిచేస్తుంది. త్వరణం ఎంత?",
  },
  {
    subject: "Mathematics",
    label: "Linear Equation",
    lang: "EN",
    text: "Solve for x: 5x - 7 = 18",
  },
  {
    subject: "Electrical Engineering",
    label: "Ohm’s Law (Mixed)",
    lang: "EN+తె",
    text: "24 V battery కి 6 Ω resistor connect చేస్తే current ఎంత?",
  },
  {
    subject: "Chemistry",
    label: "Molarity (Draft/AI)",
    lang: "EN",
    text: "What is the molarity of a solution containing 0.5 moles of NaCl in 2 litres of water?",
  },
  {
    subject: "Biology",
    label: "Osmosis (Concept)",
    lang: "తెలుగు",
    text: "ద్రవాభిసరణ (Osmosis) మరియు విసరణ (Diffusion) మధ్య ముఖ్యమైన తేడా ఏమిటి?",
  },
  {
    subject: "Computer Science",
    label: "Time Complexity",
    lang: "EN",
    text: "Why is binary search O(log n) while linear search is O(n) on a sorted array?",
  },
];

function badgeForStatus(st: ValidationStatus) {
  switch (st) {
    case "deterministically_verified":
      return { label: "Deterministically verified", bg: "var(--vb-mint)", fg: "var(--vb-success)" };
    case "teacher_verified":
      return { label: "Teacher verified", bg: "var(--vb-mint)", fg: "var(--vb-success)" };
    case "ai_draft":
      return { label: "AI-generated draft", bg: "var(--vb-lavender)", fg: "var(--vb-primary)" };
    case "requires_review":
      return { label: "Requires review", bg: "var(--vb-peach)", fg: "var(--vb-amber)" };
    default:
      return { label: "Explanation only", bg: "var(--vb-surface-muted)", fg: "var(--vb-ink-muted)" };
  }
}

function AskInner() {
  const searchParams = useSearchParams();
  const initialBuildLive = searchParams.get("demo") === "live";
  const initialQuery = searchParams.get("q") ?? "";
  const speech = useSpeech(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [questionText, setQuestionText] = useState(
    initialQuery
      ? initialQuery
      : initialBuildLive
        ? "24 వోల్ట్ల బ్యాటరీకి 6 ఓమ్ల నిరోధం కనెక్ట్ చేస్తే విద్యుత్ ప్రవాహం ఎంత?"
        : ""
  );
  const [preferredSubject, setPreferredSubject] = useState<string>("");
  const [mode, setMode] = useState<QuestionMode>("diagnose");
  const [extracting, setExtracting] = useState(false);
  const [extractNote, setExtractNote] = useState<string | null>(null);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessedQuestion | null>(null);

  // Interactive student preview state
  const [studentAnswer, setStudentAnswer] = useState("");
  const [studentFeedback, setStudentFeedback] = useState<string | null>(null);
  const [revealInDiagnose, setRevealInDiagnose] = useState(false);
  const [techOpen, setTechOpen] = useState(false);
  const [showMatrix, setShowMatrix] = useState(false);

  const handleFileUpload = async (file: File) => {
    setExtracting(true);
    setExtractNote(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/questions/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Extraction failed.");
      setQuestionText(data.extractedText || "");
      setExtractNote(`Extracted from ${data.fileName}. Please review or edit the text below before continuing.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not extract text.");
    } finally {
      setExtracting(false);
    }
  };

  const handleProcess = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (questionText.trim().length < 4) {
      setError("Please enter a question (at least 4 characters).");
      return;
    }
    setProcessing(true);
    setError(null);
    setResult(null);
    setStudentAnswer("");
    setStudentFeedback(null);
    setRevealInDiagnose(false);
    try {
      const res = await fetch("/api/questions/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionText: questionText.trim(),
          preferredSubject: preferredSubject || undefined,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Processing failed.");
      setResult(data as ProcessedQuestion);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process question.");
    } finally {
      setProcessing(false);
    }
  };

  const handleCheckStudentAnswer = () => {
    if (!result || !studentAnswer.trim()) return;
    if (typeof result.expectedAnswer === "number") {
      const graded = gradeNumericAnswer(studentAnswer, {
        expectedAnswer: result.expectedAnswer,
        expectedUnit: result.expectedUnit,
      });
      if (graded.isCorrect) {
        const extra = graded.unitConversionApplied ? ` (${graded.reason})` : "";
        setStudentFeedback(`Correct! Verified result: ${result.expectedAnswer}${result.expectedUnit ? ` ${result.expectedUnit}` : ""}${extra}. Try the fresh practice variant below.`);
      } else {
        setStudentFeedback(
          `Not quite yet (${graded.reason}). Instead of giving away the answer immediately, try checking the controlled variants below (${result.diagnosticFocus.slice(0, 2).join(", ")}).`
        );
      }
    } else {
      setStudentFeedback("Open-ended / non-validated answer saved for guided review. Compare your reasoning with the explanation steps.");
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 w-full">
      {/* Hero */}
      <div className="space-y-3 max-w-2xl">
        <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
          {initialBuildLive ? "Build a Lesson Live" : "Try Your Own Question"}
        </p>
        <h1
          id="main-heading"
          tabIndex={-1}
          className="font-heading font-extrabold text-[2.1rem] sm:text-[2.85rem] leading-[1.08]"
          style={{ color: "var(--vb-ink)" }}
        >
          Your question. Your language. Your learning path.
        </h1>
        <p className="text-[17px] leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
          Bring a question from your textbook, classroom or examination. VidyaBridge will help you understand what is making it difficult.{" "}
          <Link href="/diagnose" className="underline underline-offset-4 font-semibold" style={{ color: "var(--vb-primary)" }}>
            Prefer guided step-by-step chat with Vidya? →
          </Link>
        </p>
      </div>

      {/* Mode Switcher (strictly separates Diagnose vs Explain vs Practise!) */}
      <div
        className="inline-flex flex-wrap p-1.5 rounded-2xl gap-1"
        style={{ backgroundColor: "var(--vb-surface-muted)" }}
        role="group"
        aria-label="Choose learning mode"
      >
        {(
          [
            ["diagnose", "Diagnose my difficulty"],
            ["explain", "Explain this question"],
            ["practise", "Practise similar questions"],
          ] as const
        ).map(([m, lbl]) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className="px-4 py-2 rounded-xl text-sm font-heading font-semibold cursor-pointer transition-all"
            style={{
              backgroundColor: mode === m ? "var(--vb-surface)" : "transparent",
              color: mode === m ? "var(--vb-primary)" : "var(--vb-ink-muted)",
              boxShadow: mode === m ? "0 2px 8px rgba(21,23,43,0.08)" : "none",
            }}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Question Input Workspace */}
      <form onSubmit={handleProcess} className="vb-card p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="ask-textarea" className="font-heading font-bold text-base" style={{ color: "var(--vb-ink)" }}>
            Enter or upload a question (English, తెలుగు, Mixed, or Romanised Telugu)
          </label>
          <div className="flex flex-wrap gap-2">
            {speech.hasStt && (
              <button
                type="button"
                onClick={() => {
                  if (speech.listening) speech.stopListening();
                  else {
                    speech.startListening("te-IN", (t) =>
                      setQuestionText((prev) => `${prev} ${t}`.trim())
                    );
                  }
                }}
                className="vb-btn-secondary min-h-9 py-1.5 px-3 text-xs"
              >
                {speech.listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {speech.listening ? "Stop Voice" : "Voice"}
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={extracting}
              onClick={() => fileInputRef.current?.click()}
              className="vb-btn-secondary min-h-9 py-1.5 px-3 text-xs"
            >
              {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
              {extracting ? "Extracting…" : "Image / OCR"}
            </button>
            <button
              type="button"
              disabled={extracting}
              onClick={() => fileInputRef.current?.click()}
              className="vb-btn-secondary min-h-9 py-1.5 px-3 text-xs"
            >
              <FileUp className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        <textarea
          id="ask-textarea"
          rows={3}
          value={questionText}
          onChange={(e) => setQuestionText(e.target.value)}
          placeholder="Example: 12 V battery ki 4 Ω resistor connect చేస్తే current entha?  OR  Solve 3x + 5 = 20"
          className="w-full rounded-2xl border p-4 text-base leading-relaxed"
          style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)", color: "var(--vb-ink)" }}
        />

        {extractNote && (
          <p className="text-xs font-medium px-3 py-2 rounded-xl" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>
            {extractNote}
          </p>
        )}

        {/* Editable Example Questions across 6 Subjects */}
        <div className="space-y-2">
          <p className="text-xs font-heading font-semibold" style={{ color: "var(--vb-ink-muted)" }}>
            Try an example (editable before processing):
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setQuestionText(ex.text);
                  setPreferredSubject(ex.subject);
                  setExtractNote(null);
                  setResult(null);
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors"
                style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink)" }}
              >
                <span className="font-heading font-bold" style={{ color: "var(--vb-primary)" }}>{ex.subject}</span>{" "}
                · {ex.label} <span className="opacity-70">({ex.lang})</span>
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm font-medium px-3 py-2 rounded-xl" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button type="submit" disabled={processing} className="vb-btn-primary px-6 min-h-12 text-[15px]">
            {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {processing ? "Analysing question…" : "Process Question"}
          </button>

          <button
            type="button"
            onClick={() => setShowMatrix((v) => !v)}
            className="vb-btn-ghost text-xs"
          >
            <ShieldCheck className="w-4 h-4" />
            Supported validators ({SUPPORTED_VALIDATOR_MATRIX.length})
          </button>
        </div>

        {showMatrix && (
          <div className="rounded-2xl p-4 overflow-x-auto text-xs" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="font-heading font-bold border-b" style={{ borderColor: "var(--vb-border)" }}>
                  <th className="py-2 pr-4">Validator</th>
                  <th className="py-2 pr-4">Subject</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Physics Bayesian Model</th>
                </tr>
              </thead>
              <tbody>
                {SUPPORTED_VALIDATOR_MATRIX.map((row) => (
                  <tr key={row.id} className="border-b last:border-b-0" style={{ borderColor: "var(--vb-border)" }}>
                    <td className="py-2 pr-4 font-medium">{row.label}</td>
                    <td className="py-2 pr-4">{row.subject}</td>
                    <td className="py-2 pr-4" style={{ color: "var(--vb-success)" }}>{row.validation}</td>
                    <td className="py-2">{row.physicsBayesianApplicable ? "Applied" : "Not applied (subject-specific)"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </form>

      {/* Live Processed Output */}
      {result && (() => {
        const badge = badgeForStatus(result.validationStatus);
        const showAnswer = mode === "explain" || revealInDiagnose;
        const freshVar = result.questionVariants.find((v) => v.kind === "fresh_reassessment");

        return (
          <section className="space-y-6" aria-live="polite">
            {/* Detected Metadata Header */}
            <div className="vb-card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="vb-badge" style={{ backgroundColor: badge.bg, color: badge.fg }}>
                      {badge.label}
                    </span>
                    <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                      Language: {result.detectedLanguage}
                    </span>
                    <span className="vb-badge" style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink)" }}>
                      {result.subject} · {result.topic}
                    </span>
                  </div>
                  <h2 className="font-heading font-extrabold text-2xl">{result.concept}</h2>
                </div>
                <span className="text-xs font-mono-tech" style={{ color: "var(--vb-ink-muted)" }}>
                  v{result.contentVersion}
                </span>
              </div>

              {result.warning && (
                <div className="rounded-2xl p-3.5 text-xs flex items-start gap-2.5" style={{ backgroundColor: "var(--vb-peach)", color: "var(--vb-peach-ink)" }}>
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{result.warning}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl p-3.5" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                  <strong className="block mb-1 font-heading">Prerequisites</strong>
                  <p style={{ color: "var(--vb-ink-muted)" }}>{result.prerequisites.join(" · ")}</p>
                </div>
                <div className="rounded-xl p-3.5" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                  <strong className="block mb-1 font-heading">Diagnostic focus</strong>
                  <p style={{ color: "var(--vb-ink-muted)" }}>{result.diagnosticFocus.join(" · ")}</p>
                </div>
                <div className="rounded-xl p-3.5" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                  <strong className="block mb-1 font-heading">Answer status</strong>
                  <p style={{ color: "var(--vb-ink-muted)" }}>
                    {showAnswer
                      ? result.expectedAnswer !== undefined
                        ? `${result.expectedAnswer}${result.expectedUnit ? ` ${result.expectedUnit}` : ""}`
                        : "Open-ended / explanation mode"
                      : "Hidden until diagnostic checks finish"}
                  </p>
                </div>
              </div>

              {/* Student Interactive Preview */}
              <div className="rounded-2xl p-5 space-y-3" style={{ backgroundColor: "var(--vb-lavender)" }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading font-bold text-base">Student Preview</h3>
                  {mode === "diagnose" && !revealInDiagnose && (
                    <button
                      type="button"
                      onClick={() => setRevealInDiagnose(true)}
                      className="text-xs font-heading font-semibold inline-flex items-center gap-1 underline cursor-pointer"
                      style={{ color: "var(--vb-primary)" }}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Switch to reveal answer
                    </button>
                  )}
                </div>
                <p className="text-sm font-medium">{result.originalQuestion}</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={studentAnswer}
                    onChange={(e) => setStudentAnswer(e.target.value)}
                    placeholder="Try entering a student answer…"
                    className="flex-1 min-w-44 rounded-xl border px-3.5 py-2 text-sm"
                    style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
                  />
                  <button type="button" onClick={handleCheckStudentAnswer} className="vb-btn-primary text-sm min-h-10">
                    Check Response
                  </button>
                </div>
                {studentFeedback && (
                  <p className="text-xs font-medium" style={{ color: "var(--vb-ink)" }}>
                    {studentFeedback}
                  </p>
                )}
              </div>

              {/* Explanation Steps (shown in explain mode or after reveal) */}
              {showAnswer && (
                <div className="rounded-2xl p-5 space-y-2" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-mint-ink)" }}>
                  <h3 className="font-heading font-bold text-sm flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" />
                    Solution Walkthrough ({result.validationStatus === "deterministically_verified" ? "Verified" : "Draft"})
                  </h3>
                  <ol className="list-decimal list-inside text-sm space-y-1">
                    {result.solutionSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Controlled Matched Variants */}
              <div className="space-y-3 pt-2">
                <h3 className="font-heading font-bold text-lg">
                  Matched Single-Factor Variants ({result.questionVariants.length})
                </h3>
                <div className="grid md:grid-cols-2 gap-3">
                  {result.questionVariants
                    .filter((v) => (mode === "practise" ? v.kind === "fresh_reassessment" || v.kind === "original" : true))
                    .map((v) => {
                      const vb = badgeForStatus(v.validationStatus);
                      return (
                        <div key={v.id} className="rounded-2xl p-4 space-y-2" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-heading font-bold" style={{ color: "var(--vb-primary)" }}>
                              {v.changedFactor}
                            </span>
                            <span className="vb-badge" style={{ backgroundColor: vb.bg, color: vb.fg }}>
                              {vb.label}
                            </span>
                          </div>
                          <p className={`text-sm leading-relaxed ${v.language === "te" ? "font-telugu" : ""}`} lang={v.language === "te" ? "te" : undefined}>
                            {v.prompt}
                          </p>
                          {v.hint && (
                            <p className="text-xs font-medium" style={{ color: "var(--vb-ink-muted)" }}>
                              Terms: {v.hint}
                            </p>
                          )}
                          <p className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                            Kept constant: {v.keptConstant}
                          </p>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Technical Vocabulary */}
              {result.technicalVocabulary.length > 0 && (
                <div className="space-y-2 pt-1">
                  <h3 className="font-heading font-bold text-sm">Key Terms</h3>
                  <div className="flex flex-wrap gap-2">
                    {result.technicalVocabulary.map((t) => (
                      <span key={t.termEn} className="px-3 py-1.5 rounded-xl text-xs" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-ink)" }}>
                        <strong>{t.termEn}</strong> · <span className="font-telugu" lang="te">{t.termTe}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Fresh Practice Highlight */}
              {freshVar && (
                <div className="rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                  <div className="space-y-1 max-w-2xl">
                    <span className="text-xs font-heading font-bold inline-flex items-center gap-1" style={{ color: "var(--vb-success)" }}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Fresh Practice Generated (Zero Hints)
                    </span>
                    <p className={`text-sm ${freshVar.language === "te" ? "font-telugu" : ""}`}>{freshVar.prompt}</p>
                  </div>
                  <Link href="/compare?mode=guided" className="vb-btn-secondary text-xs shrink-0">
                    Open Demo Walkthrough <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {/* Optional Technical Details Drawer */}
              <div className="pt-2 border-t" style={{ borderColor: "var(--vb-border)" }}>
                <button
                  type="button"
                  onClick={() => setTechOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-heading font-semibold cursor-pointer"
                  style={{ color: "var(--vb-primary)" }}
                >
                  {techOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  Technical Details (actual processing stages &amp; validation)
                </button>
                {techOpen && (
                  <div className="mt-3 rounded-2xl p-4 space-y-2 text-xs font-mono-tech" style={{ backgroundColor: "var(--vb-bg)" }}>
                    <div>origin: {result.generationOrigin} · adapter: {result.adapterId ?? "none"} · physicsBayesian: {String(result.physicsBayesianApplicable)}</div>
                    {result.processingStages.map((s) => (
                      <div key={s.stage}>
                        [{s.status}] {s.stage}: {s.detail}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}
    </main>
  );
}

export default function AskQuestionPage() {
  return (
    <Suspense fallback={<main className="max-w-6xl mx-auto p-8 text-sm">Loading Try Your Own Question…</main>}>
      <AskInner />
    </Suspense>
  );
}
