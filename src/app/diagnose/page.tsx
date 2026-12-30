"use client";

import React, { Suspense, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileUp,
  HelpCircle,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Network,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { useSpeech } from "@/lib/speech/useSpeech";
import { FULL_SUBJECT_MATRIX } from "@/lib/subjects/registry";
import type { UnderstoodQuestion } from "@/lib/diagnostic/question-understanding";
import type { GenericDiagnosticOutcome, ProbeRecord } from "@/lib/diagnostic/generic-engine";
import type { SolutionAnalysisResult } from "@/lib/diagnostic/solution-analyser";
import type { CounterfactualVariantSpec } from "@/lib/subjects/registry";

type DoubtMode = "diagnose" | "explain" | "practise";

const SAMPLE_DOUBTS = [
  { label: "Newton (తెలుగు)", text: "4 కిలోగ్రాముల బ్లాక్‌పై 28 న్యూటన్ల బలం మరియు 8 న్యూటన్ల ఘర్షణ పనిచేస్తున్నాయి. త్వరణం ఎంత?", attempt: "9" },
  { label: "Ohm’s Law (Mixed)", text: "24 V battery కి 6 Ω resistor connect చేస్తే current ఎంత?", attempt: "144" },
  { label: "Linear Eq (EN)", text: "Solve for x: 5x - 7 = 18", attempt: "2.2" },
  { label: "Percent (తెలుగు)", text: "400 లో 15 శాతం ఎంత?", attempt: "6000" },
  { label: "Arithmetic", text: "Calculate 84 / 7", attempt: "588" },
  { label: "Conceptual (Bio)", text: "Why does osmosis occur across a semi-permeable membrane?", attempt: "" },
];

function DiagnoseInner() {
  const { learner, announce } = useApp();
  const speech = useSpeech(1);
  const qFileRef = useRef<HTMLInputElement | null>(null);
  const solFileRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<DoubtMode>("diagnose");
  const [questionText, setQuestionText] = useState("");
  const [attemptedAnswer, setAttemptedAnswer] = useState("");
  const [reasoning, setReasoning] = useState("");
  const [confidence, setConfidence] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [isGuessed, setIsGuessed] = useState(false);
  const [preferredLang, setPreferredLang] = useState<"te" | "bilingual" | "en">("bilingual");
  const [sourceMaterial, setSourceMaterial] = useState("");

  // Optional Analyse My Solution steps
  const [workingSteps, setWorkingSteps] = useState("");
  const [stepsFromOcr, setStepsFromOcr] = useState(false);
  const [solutionResult, setSolutionResult] = useState<SolutionAnalysisResult | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [extractMsg, setExtractMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [understood, setUnderstood] = useState<UnderstoodQuestion | null>(null);
  const [outcome, setOutcome] = useState<GenericDiagnosticOutcome | null>(null);
  const [probesDone, setProbesDone] = useState<ProbeRecord[]>([]);
  const [probeConfidence, setProbeConfidence] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [probeNote, setProbeNote] = useState("");

  // Reassessment state (never auto-marks mastered from reading!)
  const [reassessInput, setReassessInput] = useState("");
  const [reassessResult, setReassessResult] = useState<{ passed: boolean; msg: string } | null>(null);
  const [graphSavedMsg, setGraphSavedMsg] = useState<string | null>(null);
  const [showMatrix, setShowMatrix] = useState(false);

  const handleExtract = async (file: File, target: "question" | "solution") => {
    setExtracting(true);
    setExtractMsg(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/questions/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Extraction failed.");
      if (target === "question") {
        setQuestionText(String(data.extractedText ?? "").trim());
        setExtractMsg(`Extracted question from ${file.name}. Review or edit before starting.`);
      } else {
        setWorkingSteps(String(data.extractedText ?? "").trim());
        setStepsFromOcr(true);
        setExtractMsg(`Extracted handwritten steps from ${file.name}. Verify digits/symbols before analysing.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not extract text.");
    } finally {
      setExtracting(false);
    }
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (questionText.trim().length < 3) {
      setError("Please enter or upload your question first.");
      return;
    }
    setLoading(true);
    setError(null);
    setUnderstood(null);
    setOutcome(null);
    setSolutionResult(null);
    setProbesDone([]);
    setReassessResult(null);
    setGraphSavedMsg(null);

    try {
      const res = await fetch("/api/diagnose/understand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionText: questionText.trim(),
          sourceMaterial: sourceMaterial.trim() || undefined,
          studentAttempt: attemptedAnswer.trim() || undefined,
          studentReasoning: reasoning.trim() || undefined,
          confidence,
          isGuessed,
          useAi: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to understand question.");
      setUnderstood(data.understood);
      setOutcome(data.initialDiagnosis);

      // Run Analyse My Solution immediately if working steps were supplied
      if (workingSteps.trim().length > 0) {
        const sRes = await fetch("/api/diagnose/solution", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionText: questionText.trim(),
            workingStepsText: workingSteps.trim(),
            fromOcr: stepsFromOcr,
            useAi: true,
          }),
        });
        if (sRes.ok) {
          const sd = await sRes.json();
          setSolutionResult(sd.analysis);
        }
      }
      announce("Question analyzed. Starting diagnostic guidance.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not analyse doubt.");
    } finally {
      setLoading(false);
    }
  };

  const handleProbeResponse = async (
    probe: CounterfactualVariantSpec,
    isCorrect: boolean,
    guessed: boolean
  ) => {
    if (!understood) return;
    setLoading(true);
    const nextProbes: ProbeRecord[] = [
      ...probesDone,
      {
        variantId: probe.id,
        targetHypothesis: probe.targetHypothesis,
        changedFactor: probe.changedFactor,
        isCorrect,
        confidence: guessed ? 1 : probeConfidence,
        isGuessed: guessed,
        studentNote: probeNote.trim() || undefined,
      },
    ];
    try {
      const res = await fetch("/api/diagnose/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionText: understood.originalQuestion,
          studentAttempt: attemptedAnswer.trim() || undefined,
          studentReasoning: reasoning.trim() || undefined,
          confidence,
          isGuessed,
          probes: nextProbes,
          solutionErrorHint: solutionResult?.diagnosticSignal ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update evidence.");
      setProbesDone(nextProbes);
      setOutcome(data.outcome);
      setProbeNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Diagnostic step failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleCheckReassessment = async () => {
    if (!outcome?.reassessment || !understood) return;
    const given = Number(reassessInput.replace(/[^\d.-]/g, ""));
    const passed = Number.isFinite(given) && Math.abs(given - outcome.reassessment.expectedAnswer) < 0.05;
    setReassessResult({
      passed,
      msg: passed
        ? `Independent transfer confirmed! Verified answer: ${outcome.reassessment.expectedAnswer}${outcome.reassessment.expectedUnit ? ` ${outcome.reassessment.expectedUnit}` : ""}.`
        : `Not quite yet (expected ${outcome.reassessment.expectedAnswer}${outcome.reassessment.expectedUnit ? ` ${outcome.reassessment.expectedUnit}` : ""}). Review the core step and retry — mastery is only updated after independent success.`,
    });

    if (learner) {
      await fetch(`/api/profile/${learner.id}/readiness`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordEvent: {
            canonicalConceptId: outcome.reassessment.canonicalConceptId,
            subjectName: understood.subject,
            dimension: outcome.primaryHypothesis ?? "CONCEPT",
            outcome: passed ? "pass" : "fail",
            isIndependent: true,
            languageBarrierDetected: !passed && outcome.primaryHypothesis === "LANG",
            evidenceNote: passed ? "Solved fresh unhinted reassessment." : "Missed fresh reassessment.",
          },
        }),
      }).catch(() => {});
    }
  };

  const handleSaveToKnowledgeGraph = async () => {
    if (!understood) return;
    try {
      const res = await fetch("/api/graph", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectName: understood.subject,
          topic: understood.topic,
          labelEn: understood.concept,
          labelTe: understood.technicalVocabulary[0]?.termTe ?? "",
          explanationEn: understood.requiredReasoningSteps.join(" "),
          prerequisites: understood.prerequisiteConcepts,
          sourceRef: "Diagnose My Doubt submission",
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setGraphSavedMsg(`Saved canonical concept node (${d.canonicalId}) and prerequisites to the Knowledge Graph.`);
      } else {
        setGraphSavedMsg("Could not persist concept node right now.");
      }
    } catch {
      setGraphSavedMsg("Offline — graph sync skipped.");
    }
  };

  const resetAll = () => {
    setUnderstood(null);
    setOutcome(null);
    setSolutionResult(null);
    setProbesDone([]);
    setReassessResult(null);
    setReassessInput("");
    setGraphSavedMsg(null);
    setError(null);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
            Diagnose My Doubt
          </p>
          <h1
            id="main-heading"
            tabIndex={-1}
            className="font-heading font-extrabold text-[2.1rem] sm:text-[2.85rem] leading-[1.06]"
            style={{ color: "var(--vb-ink)" }}
          >
            Find out why you’re stuck — before we reveal the answer.
          </h1>
          <p className="text-[16px] leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
            Bring any academic question in English, తెలుగు, mixed, or Romanised Telugu. We infer the subject, inspect your working steps, run single-factor checks, and tailor support.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowMatrix((v) => !v)}
          className="vb-btn-secondary text-xs shrink-0 self-start md:self-auto"
        >
          <ClipboardCheck className="w-4 h-4" />
          Supported adapters ({FULL_SUBJECT_MATRIX.length})
        </button>
      </div>

      {showMatrix && (
        <div className="vb-card p-4 overflow-x-auto text-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b font-heading font-bold" style={{ borderColor: "var(--vb-border)" }}>
                <th className="py-2 pr-4">Adapter</th>
                <th className="py-2 pr-4">Subject</th>
                <th className="py-2 pr-4">Verification</th>
                <th className="py-2">Evidence Model</th>
              </tr>
            </thead>
            <tbody>
              {FULL_SUBJECT_MATRIX.map((m) => (
                <tr key={m.id} className="border-b last:border-b-0" style={{ borderColor: "var(--vb-border)" }}>
                  <td className="py-2 pr-4 font-medium">{m.label}</td>
                  <td className="py-2 pr-4">{m.subject}</td>
                  <td className="py-2 pr-4" style={{ color: "var(--vb-success)" }}>{m.verified}</td>
                  <td className="py-2">
                    {m.hasCalibratedPriors ? "Calibrated heuristic Bayesian" : "Transparent evidence tally (uncalibrated)"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Mode Selector */}
      <div className="inline-flex flex-wrap gap-1 p-1.5 rounded-2xl" style={{ backgroundColor: "var(--vb-surface-muted)" }} role="group" aria-label="Choose learning goal">
        {(
          [
            ["diagnose", "Find out why I am stuck"],
            ["explain", "Explain the concept"],
            ["practise", "Practise similar questions"],
          ] as const
        ).map(([m, lbl]) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
            className="px-4 py-2 rounded-xl text-sm font-heading font-semibold cursor-pointer"
            style={{
              backgroundColor: mode === m ? "var(--vb-surface)" : "transparent",
              color: mode === m ? "var(--vb-primary)" : "var(--vb-ink-muted)",
            }}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Input Form */}
      {!understood && (
        <form onSubmit={handleStart} className="vb-card p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="doubt-question" className="font-heading font-bold text-base">
              1. Original Question (subject detected automatically)
            </label>
            <div className="flex flex-wrap gap-2">
              {speech.hasStt && (
                <button
                  type="button"
                  onClick={() => {
                    if (speech.listening) speech.stopListening();
                    else speech.startListening(preferredLang === "en" ? "en-IN" : "te-IN", (t) => setQuestionText((prev) => `${prev} ${t}`.trim()));
                  }}
                  className="vb-btn-secondary min-h-9 py-1.5 px-3 text-xs"
                >
                  {speech.listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {speech.listening ? "Stop" : "Voice"}
                </button>
              )}
              <input ref={qFileRef} type="file" accept="image/png,image/jpeg,image/webp,application/pdf,.pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleExtract(f, "question"); e.target.value = ""; }} />
              <button type="button" disabled={extracting} onClick={() => qFileRef.current?.click()} className="vb-btn-secondary min-h-9 py-1.5 px-3 text-xs">
                <ImagePlus className="w-3.5 h-3.5" /> Image OCR / PDF
              </button>
            </div>
          </div>

          <textarea
            id="doubt-question"
            rows={3}
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Paste or speak any question in English, తెలుగు, mixed, or Romanised Telugu…"
            className="w-full rounded-2xl border p-4 text-base"
            style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
          />

          <div className="flex flex-wrap gap-1.5 items-center text-xs">
            <span className="font-heading font-semibold" style={{ color: "var(--vb-ink-muted)" }}>Try sample:</span>
            {SAMPLE_DOUBTS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => { setQuestionText(s.text); setAttemptedAnswer(s.attempt); }}
                className="px-2.5 py-1 rounded-xl font-medium cursor-pointer"
                style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink)" }}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="text-xs space-y-1">
              <span className="font-semibold">2. Your Attempted Answer</span>
              <input
                type="text"
                value={attemptedAnswer}
                onChange={(e) => setAttemptedAnswer(e.target.value)}
                placeholder="e.g., 9 or 144"
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold">3. Explanation Language</span>
              <select
                value={preferredLang}
                onChange={(e) => setPreferredLang(e.target.value as typeof preferredLang)}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
              >
                <option value="te">తెలుగు (Telugu)</option>
                <option value="bilingual">Bilingual (EN + తెలుగు)</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold">4. Confidence: {confidence}/5</span>
              <input
                type="range"
                min={1}
                max={5}
                value={confidence}
                onChange={(e) => setConfidence(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                className="vb-slider w-full mt-2"
              />
            </label>
            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input type="checkbox" checked={isGuessed} onChange={(e) => setIsGuessed(e.target.checked)} />
                I guessed / not sure
              </label>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="text-xs space-y-1">
              <span className="font-semibold">5. Optional Reasoning (why did you pick that answer?)</span>
              <textarea
                rows={2}
                value={reasoning}
                onChange={(e) => setReasoning(e.target.value)}
                placeholder="e.g., I multiplied voltage and resistance / ఘర్షణ అంటే తెలియదు"
                className="w-full rounded-xl border p-3 text-sm"
                style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
              />
            </label>

            <div className="text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold">6. Analyse My Solution (steps or handwritten photo)</span>
                <input ref={solFileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleExtract(f, "solution"); e.target.value = ""; }} />
                <button type="button" onClick={() => solFileRef.current?.click()} className="underline font-semibold cursor-pointer" style={{ color: "var(--vb-primary)" }}>
                  <FileUp className="w-3 h-3 inline mr-1" />Upload handwriting
                </button>
              </div>
              <textarea
                rows={2}
                value={workingSteps}
                onChange={(e) => { setWorkingSteps(e.target.value); setStepsFromOcr(false); }}
                placeholder={"Line 1: F_net = 28 + 8 = 36\nLine 2: a = 36 / 4 = 9"}
                className="w-full rounded-xl border p-3 text-sm font-mono-tech"
                style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
              />
            </div>
          </div>

          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Optional Source Material / Textbook Excerpt</span>
            <input
              type="text"
              value={sourceMaterial}
              onChange={(e) => setSourceMaterial(e.target.value)}
              placeholder="Paste relevant chapter text to ground the explanation…"
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
            />
          </label>

          {extractMsg && <p className="text-xs font-medium px-3 py-2 rounded-xl" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>{extractMsg}</p>}
          {error && <p role="alert" className="text-xs font-medium px-3 py-2 rounded-xl" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>{error}</p>}

          <button type="submit" disabled={loading} className="vb-btn-primary px-7 min-h-12 text-[15px]">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? "Understanding your doubt…" : "Start Diagnosis"}
          </button>
        </form>
      )}

      {/* Results & Adaptive Investigation */}
      {understood && outcome && (
        <section className="space-y-6" aria-live="polite">
          {/* Understood Header */}
          <div className="vb-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                    {understood.subject} · {understood.topic}
                  </span>
                  <span className="vb-badge" style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink)" }}>
                    {understood.questionType} · {understood.originalLanguage}
                  </span>
                  <span
                    className="vb-badge"
                    style={{
                      backgroundColor: understood.validationStatus === "deterministically_verified" ? "var(--vb-mint)" : "var(--vb-peach)",
                      color: understood.validationStatus === "deterministically_verified" ? "var(--vb-success)" : "var(--vb-amber)",
                    }}
                  >
                    {understood.validationStatus.replace(/_/g, " ")}
                  </span>
                  <span className="vb-badge" style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink-muted)" }}>
                    {outcome.mode === "calibrated_bayesian" ? "Calibrated physics model" : "Transparent evidence mode"}
                  </span>
                </div>
                <h2 className="font-heading font-bold text-2xl">{understood.concept}</h2>
                <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>{understood.originalQuestion}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => void handleSaveToKnowledgeGraph()} className="vb-btn-secondary text-xs min-h-9 py-1.5 px-3">
                  <Network className="w-3.5 h-3.5" /> Add to Knowledge Map
                </button>
                <button type="button" onClick={resetAll} className="vb-btn-ghost text-xs">
                  <RotateCcw className="w-3.5 h-3.5" /> New doubt
                </button>
              </div>
            </div>

            {graphSavedMsg && <p className="text-xs font-medium" style={{ color: "var(--vb-success)" }}>{graphSavedMsg}</p>}

            {/* Clarification questions if missing info / ambiguities */}
            {(understood.missingInformation.length > 0 || understood.clarificationQuestions.length > 0) && (
              <div className="rounded-2xl p-4 space-y-1.5 text-xs" style={{ backgroundColor: "var(--vb-peach)", color: "#7C2D12" }}>
                <div className="font-heading font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Clarification needed before verifying deterministically
                </div>
                <ul className="list-disc list-inside space-y-0.5">
                  {understood.clarificationQuestions.map((c) => <li key={c}>{c}</li>)}
                </ul>
              </div>
            )}

            {/* Answer hidden in Diagnose mode! Shown only in Explain mode */}
            {mode === "explain" && understood.expectedAnswer !== undefined && (
              <div className="rounded-2xl p-4 text-sm space-y-1" style={{ backgroundColor: "var(--vb-mint)", color: "#065F46" }}>
                <strong>Expected result:</strong> {understood.expectedAnswer}{understood.expectedUnit ? ` ${understood.expectedUnit}` : ""}
                <ol className="list-decimal list-inside text-xs pt-1 space-y-0.5">
                  {understood.requiredReasoningSteps.map((st, idx) => <li key={idx}>{st}</li>)}
                </ol>
              </div>
            )}
          </div>

          {/* Analyse My Solution Result */}
          {solutionResult && (
            <div className="vb-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading font-bold text-lg flex items-center gap-2">
                  <BookOpen className="w-5 h-5" style={{ color: "var(--vb-primary)" }} />
                  Solution Step Analysis
                </h3>
                <span className="vb-badge" style={{ backgroundColor: solutionResult.errorCategory === "none" ? "var(--vb-mint)" : "var(--vb-peach)", color: solutionResult.errorCategory === "none" ? "var(--vb-success)" : "var(--vb-amber)" }}>
                  {solutionResult.errorCategory.replace(/_/g, " ")}
                  {solutionResult.firstIncorrectStep ? ` · first slip: step ${solutionResult.firstIncorrectStep}` : ""}
                </span>
              </div>
              {solutionResult.ocrUncertaintyNote && (
                <p className="text-xs px-3 py-2 rounded-xl" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                  {solutionResult.ocrUncertaintyNote}
                </p>
              )}
              <ol className="space-y-2 text-sm">
                {solutionResult.structuredSteps.map((st) => (
                  <li key={st.stepNumber} className="p-3 rounded-xl flex items-start justify-between gap-3" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                    <div>
                      <span className="font-mono-tech font-bold mr-2">#{st.stepNumber}</span>
                      <span>{st.text}</span>
                      <p className="text-xs mt-1" style={{ color: "var(--vb-ink-muted)" }}>{st.feedback}</p>
                    </div>
                    {st.isCorrect === true && <CheckCircle2 className="w-4 h-4 text-[#087F5B] shrink-0" />}
                    {st.isCorrect === false && <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />}
                  </li>
                ))}
              </ol>
              <p className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>{solutionResult.fluencyNotice}</p>
            </div>
          )}

          {/* Adaptive Counterfactual Probe Card (when more evidence is needed!) */}
          {outcome.nextRecommendedProbe && mode !== "explain" && (
            <div className="vb-card p-6 space-y-4 border-2" style={{ borderColor: "var(--vb-primary)" }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading font-bold text-lg flex items-center gap-2">
                  <HelpCircle className="w-5 h-5" style={{ color: "var(--vb-primary)" }} />
                  Controlled Check #{probesDone.length + 1} — Single Factor Changed
                </h3>
                <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                  Changed: {outcome.nextRecommendedProbe.changedFactor}
                </span>
              </div>
              <p className="text-base font-medium leading-relaxed">{outcome.nextRecommendedProbe.prompt}</p>
              {outcome.nextRecommendedProbe.hint && (
                <p className="text-xs px-3 py-2 rounded-xl" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                  Support gloss: {outcome.nextRecommendedProbe.hint}
                </p>
              )}
              <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                Kept identical: {outcome.nextRecommendedProbe.keptConstant}
              </p>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-2">
                  <span>Confidence: {probeConfidence}/5</span>
                  <input type="range" min={1} max={5} value={probeConfidence} onChange={(e) => setProbeConfidence(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)} className="vb-slider w-28" />
                </label>
                <input
                  type="text"
                  value={probeNote}
                  onChange={(e) => setProbeNote(e.target.value)}
                  placeholder="Optional quick note…"
                  className="rounded-xl border px-3 py-1.5 flex-1 min-w-40"
                  style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleProbeResponse(outcome.nextRecommendedProbe!, true, false)}
                  className="vb-btn-primary text-sm"
                >
                  This made it clear — I can solve it ✓
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleProbeResponse(outcome.nextRecommendedProbe!, false, false)}
                  className="vb-btn-secondary text-sm"
                >
                  Still stuck on this version ✗
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleProbeResponse(outcome.nextRecommendedProbe!, false, true)}
                  className="vb-btn-ghost text-sm"
                >
                  I am not sure / guessed
                </button>
              </div>
            </div>
          )}

          {/* Phase 6 — "What we discovered" */}
          <div className="vb-card p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading font-extrabold text-2xl">What we discovered</h3>
              <span
                className="vb-badge"
                style={{
                  backgroundColor: outcome.needsTeacherReview ? "var(--vb-peach)" : outcome.status === "insufficient" ? "var(--vb-lavender)" : "var(--vb-mint)",
                  color: outcome.needsTeacherReview ? "var(--vb-amber)" : outcome.status === "insufficient" ? "var(--vb-primary)" : "var(--vb-success)",
                }}
              >
                {outcome.needsTeacherReview && <ShieldAlert className="w-3.5 h-3.5" />}
                {outcome.status === "insufficient"
                  ? `Collecting checks (${outcome.probesCompleted}/2 min)`
                  : outcome.status.replace(/_/g, " ")}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-2xl p-4 space-y-1.5" style={{ backgroundColor: "var(--vb-mint)" }}>
                <div className="font-heading font-bold text-xs uppercase text-[#065F46]">What you already understand</div>
                <p className="text-[#064E3B]">
                  {outcome.whatWeDiscovered.alreadyUnderstand.length > 0
                    ? outcome.whatWeDiscovered.alreadyUnderstand.join(" · ")
                    : "Still establishing strengths through controlled checks."}
                </p>
              </div>
              <div className="rounded-2xl p-4 space-y-1.5" style={{ backgroundColor: "var(--vb-peach)" }}>
                <div className="font-heading font-bold text-xs uppercase text-[#9A3412]">Where you may be getting stuck</div>
                <p className="text-[#7C2D12] font-medium">{outcome.whatWeDiscovered.whereStuck}</p>
              </div>
              <div className="rounded-2xl p-4 space-y-1.5" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                <div className="font-heading font-bold text-xs uppercase" style={{ color: "var(--vb-ink-muted)" }}>Why we think so</div>
                <p className="text-xs leading-relaxed">{outcome.uncertaintyNote}</p>
              </div>
              <div className="rounded-2xl p-4 space-y-1.5" style={{ backgroundColor: "var(--vb-lavender)" }}>
                <div className="font-heading font-bold text-xs uppercase" style={{ color: "var(--vb-primary)" }}>What we should practise next</div>
                <p className="font-semibold text-[#312E81]">{outcome.intervention.title}</p>
                <p className="font-telugu text-xs text-[#4338CA]" lang="te">{outcome.intervention.bilingualTip}</p>
              </div>
            </div>

            {/* Fresh Unhinted Reassessment */}
            {outcome.reassessment && (outcome.intervention.reassessmentReady || mode === "practise") && (
              <div className="rounded-2xl p-5 space-y-3 border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}>
                <div className="text-xs font-heading font-bold uppercase" style={{ color: "var(--vb-primary)" }}>
                  Fresh Independent Reassessment (different numbers · zero hints)
                </div>
                <p className="font-medium text-sm">
                  {preferredLang === "te" ? outcome.reassessment.promptTe : outcome.reassessment.promptEn}
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={reassessInput}
                    onChange={(e) => setReassessInput(e.target.value)}
                    placeholder={`Enter answer${outcome.reassessment.expectedUnit ? ` (${outcome.reassessment.expectedUnit})` : ""}`}
                    className="rounded-xl border px-3 py-2 text-sm flex-1 min-w-44"
                    style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}
                  />
                  <button type="button" onClick={() => void handleCheckReassessment()} className="vb-btn-primary text-sm">
                    Verify Independent Solve
                  </button>
                </div>
                {reassessResult && (
                  <p className="text-xs font-medium" style={{ color: reassessResult.passed ? "var(--vb-success)" : "var(--vb-amber)" }}>
                    {reassessResult.msg}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/profile" className="vb-btn-secondary text-sm">
                View Learning DNA <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/learn?tab=graph" className="vb-btn-ghost text-sm">
                Open Knowledge Map
              </Link>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default function DiagnosePage() {
  return (
    <Suspense fallback={<main className="max-w-6xl mx-auto p-8 text-sm">Loading Diagnose My Doubt…</main>}>
      <DiagnoseInner />
    </Suspense>
  );
}
