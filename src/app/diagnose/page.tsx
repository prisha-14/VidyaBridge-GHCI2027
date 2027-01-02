"use client";

import React, { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileUp,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { useSpeech } from "@/lib/speech/useSpeech";
import { VidyaAvatar, type VidyaMood } from "@/components/diagnose/VidyaAvatar";
import { QuestionMediaViewer } from "@/components/diagnose/QuestionMediaViewer";
import { AudioPlayer } from "@/components/speech/AudioPlayer";
import { FULL_SUBJECT_MATRIX, type DiagramRenderData, type McqChoice, type SupportingGlossaryEntry } from "@/lib/subjects/registry";
import { friendlyStageIntro, VIDYA_COPY, type UiLang } from "@/lib/i18n/vidya-copy";
import type { UnderstoodQuestion } from "@/lib/diagnostic/question-understanding";
import type { GenericDiagnosticOutcome } from "@/lib/diagnostic/generic-engine";
import type { SolutionAnalysisResult } from "@/lib/diagnostic/solution-analyser";

type DoubtMode = "diagnose" | "explain" | "practise";
type SuretyLevel = "guessing" | "little" | "very";

interface SafeProbe {
  id: string;
  kind: string;
  questionText: string;
  language: "en" | "te" | "mixed";
  studentFriendlyInstruction: string;
  studentFriendlyInstructionTe: string;
  answerType: "numeric" | "mcq" | "text" | "derivation";
  options?: McqChoice[];
  expectedUnit?: string;
  supportingGlossary?: SupportingGlossaryEntry[];
  accessibleDescription?: string;
  diagramData?: DiagramRenderData;
  lockTestedLanguage?: boolean;
  technicalMeta?: {
    changedFactor: string;
    preservedFactors: string;
    diagnosticObjective: string;
  };
}

interface GradedStepLog {
  questionNum: number;
  questionShown: string;
  submittedAnswer: string;
  skipped: boolean;
  isCorrect: boolean;
  friendlyNote: string;
  technicalChanged?: string;
}

const SAMPLE_CARDS: Array<{ label: string; labelTe: string; text: string; diagram?: DiagramRenderData }> = [
  {
    label: "Circuit problem",
    labelTe: "సర్క్యూట్ లెక్క",
    text: "24 V battery కి 6 Ω resistor connect చేస్తే current ఎంత?",
    diagram: { kind: "circuit", voltageV: 24, resistanceOhm: 6, captionEn: "24 V battery with 6 Ω resistor", captionTe: "24 V బ్యాటరీ, 6 Ω నిరోధం" },
  },
  {
    label: "Push & friction (తెలుగు)",
    labelTe: "బలం & ఘర్షణ",
    text: "4 కిలోగ్రాముల బ్లాక్‌పై 28 న్యూటన్ల బలం మరియు 8 న్యూటన్ల ఘర్షణ పనిచేస్తున్నాయి. త్వరణం ఎంత?",
    diagram: { kind: "fbd", massKg: 4, pushN: 28, frictionN: 8, captionEn: "4 kg block with 28 N push and 8 N friction", captionTe: "4 kg పెట్టెపై 28 N బలం, 8 N ఘర్షణ" },
  },
  { label: "Find x (Algebra)", labelTe: "x విలువ", text: "Solve for x: 5x - 7 = 18" },
  { label: "Percent (తెలుగు)", labelTe: "శాతం", text: "400 లో 15 శాతం ఎంత?" },
  { label: "Speed & distance", labelTe: "వేగం & దూరం", text: "A bus travels 180 km in 3 hours. Find its average speed." },
  { label: "Science concept", labelTe: "జీవశాస్త్ర ప్రశ్న", text: "Why does osmosis occur across a semi-permeable membrane?" },
];

function mapSuretyToConfidence(s: SuretyLevel): { confidence: 1 | 3 | 5; isGuessed: boolean } {
  if (s === "guessing") return { confidence: 1, isGuessed: true };
  if (s === "very") return { confidence: 5, isGuessed: false };
  return { confidence: 3, isGuessed: false };
}

function DiagnoseInner() {
  const { learner, announce } = useApp();
  const speech = useSpeech(1);
  const qFileRef = useRef<HTMLInputElement | null>(null);
  const workFileRef = useRef<HTMLInputElement | null>(null);

  const [uiLang, setUiLang] = useState<UiLang>("en");
  const t = VIDYA_COPY[uiLang];

  // Setup state
  const [mode, setMode] = useState<DoubtMode>("diagnose");
  const [questionText, setQuestionText] = useState("");
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploadedAlt, setUploadedAlt] = useState<string>("");
  const [sampleDiagram, setSampleDiagram] = useState<DiagramRenderData | null>(null);

  const [showAlreadyTried, setShowAlreadyTried] = useState(false);
  const [attemptedAnswer, setAttemptedAnswer] = useState("");
  const [workingSteps, setWorkingSteps] = useState("");
  const [stepsFromOcr, setStepsFromOcr] = useState(false);

  const [extracting, setExtracting] = useState(false);
  const [gentleNotice, setGentleNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Active server-managed session state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [understood, setUnderstood] = useState<UnderstoodQuestion | null>(null);
  const [outcome, setOutcome] = useState<
    | (Omit<GenericDiagnosticOutcome, "nextRecommendedProbe" | "reassessment"> & {
        nextRecommendedProbe: SafeProbe | null;
        reassessment: { id: string; promptEn: string; promptTe: string; expectedUnit: string } | null;
      })
    | null
  >(null);
  const [solutionResult, setSolutionResult] = useState<SolutionAnalysisResult | null>(null);
  const [teacherReviewId, setTeacherReviewId] = useState<string | null>(null);

  // Active single-question interaction state
  const [activeAnswer, setActiveAnswer] = useState("");
  const [surety, setSurety] = useState<SuretyLevel>("little");
  const [showWorkBox, setShowWorkBox] = useState(false);
  const [stepReasoning, setStepReasoning] = useState("");
  const [history, setHistory] = useState<GradedStepLog[]>([]);
  const [lastSubmittedFeedback, setLastSubmittedFeedback] = useState<{
    variantId: string;
    isCorrect: boolean;
    msg: string;
  } | null>(null);

  // Reassessment state
  const [reassessAnswer, setReassessAnswer] = useState("");
  const [reassessSurety, setReassessSurety] = useState<SuretyLevel>("little");
  const [reassessResult, setReassessResult] = useState<{ passed: boolean; msg: string } | null>(null);

  // Expandables (keep student view calm!)
  const [showWhy, setShowWhy] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showJudgeTech, setShowJudgeTech] = useState(false);

  const handleFileUpload = async (file: File, purpose: "question" | "solution") => {
    setExtracting(true);
    setGentleNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("purpose", purpose);
      const res = await fetch("/api/questions/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "We couldn’t read that file clearly.");

      if (purpose === "question") {
        if (data.previewDataUrl) setUploadedImageUrl(data.previewDataUrl);
        if (data.accessibleDescription) setUploadedAlt(data.accessibleDescription);
        setSampleDiagram(null);
        if (data.extractedText) setQuestionText(String(data.extractedText).trim());
        setGentleNotice(
          data.ocrUncertaintyNote
            ? `Image attached! ${data.ocrUncertaintyNote}`
            : uiLang === "te"
              ? "చిత్రం సిద్ధంగా ఉంది. ప్రశ్నను ఒకసారి చూసి కొనసాగండి."
              : "Picture attached! You can edit the text below if anything looks slightly off."
        );
      } else {
        setWorkingSteps(String(data.extractedText ?? "").trim());
        setStepsFromOcr(true);
        setShowWorkBox(true);
        setShowAlreadyTried(true);
        setGentleNotice(
          uiLang === "te"
            ? "మీ చేతిరాత జవాబును చదివాము. సంఖ్యలు సరైనవో ఒకసారి చూడండి."
            : "Handwritten steps loaded — check that every number looks right."
        );
      }
    } catch (err) {
      setGentleNotice(err instanceof Error ? err.message : "Could not read that file — try typing the question directly.");
    } finally {
      setExtracting(false);
    }
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (questionText.trim().length < 3) {
      setGentleNotice(t.gentleMissingAnswer);
      return;
    }
    setLoading(true);
    setGentleNotice(null);
    setHistory([]);
    setLastSubmittedFeedback(null);
    setReassessResult(null);
    setTeacherReviewId(null);

    try {
      const res = await fetch("/api/diagnose/understand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learnerId: learner?.id ?? "anonymous_guest",
          mode,
          questionText: questionText.trim(),
          studentAttempt: attemptedAnswer.trim() || undefined,
          studentReasoning: workingSteps.trim() || undefined,
          useAi: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Let’s try that again in a moment.");
      setSessionId(data.sessionId);
      setUnderstood(data.understood);
      setOutcome(data.initialDiagnosis);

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
      announce("Vidya has read your question.");
    } catch (err) {
      setGentleNotice(err instanceof Error ? err.message : t.gentleRetry);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitStep = async (probe: SafeProbe, skipped: boolean) => {
    if (!sessionId) return;
    if (!skipped && activeAnswer.trim().length === 0) {
      setGentleNotice(t.gentleMissingAnswer);
      return;
    }
    setLoading(true);
    setGentleNotice(null);
    const { confidence, isGuessed } = mapSuretyToConfidence(surety);

    try {
      const res = await fetch("/api/diagnose/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          variantId: probe.id,
          studentAnswer: skipped ? "" : activeAnswer.trim(),
          skipped,
          confidence,
          isGuessed,
          reasoning: stepReasoning.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t.gentleRetry);

      const isOk = Boolean(data.attemptGraded.isCorrect);
      setHistory((prev) => [
        ...prev,
        {
          questionNum: prev.length + 1,
          questionShown: probe.questionText,
          submittedAnswer: skipped ? (uiLang === "te" ? "తెలియదు" : "I’m still stuck") : activeAnswer.trim(),
          skipped,
          isCorrect: isOk,
          friendlyNote: isOk
            ? uiLang === "te"
              ? "బాగుంది! అది సరైన సమాధానం."
              : "Nice work — that’s correct."
            : uiLang === "te"
              ? "పర్వాలేదు. మరో విధంగా చూద్దాం."
              : "That’s okay — let’s look at it another way.",
          technicalChanged: probe.technicalMeta?.changedFactor,
        },
      ]);

      setLastSubmittedFeedback({
        variantId: probe.id,
        isCorrect: isOk,
        msg: isOk
          ? uiLang === "te"
            ? "బాగుంది! మీరు దీన్ని సరిగ్గా సాధించారు."
            : "Nice work! You solved this version."
          : t.gentleRetry,
      });

      setOutcome(data.outcome);
      if (data.teacherReviewId) setTeacherReviewId(data.teacherReviewId);
      setActiveAnswer("");
      setStepReasoning("");
      setSurety("little");
      setShowWorkBox(false);
    } catch (err) {
      setGentleNotice(err instanceof Error ? err.message : t.gentleRetry);
    } finally {
      setLoading(false);
    }
  };

  const handleClarityFeedback = async (val: "clear" | "still_unclear") => {
    setLastSubmittedFeedback((prev) =>
      prev ? { ...prev, msg: val === "clear" ? (uiLang === "te" ? "ధన్యవాదాలు! ఇది ఉపయోగపడినందుకు సంతోషం." : "Thanks! Glad that felt clearer.") : (uiLang === "te" ? "ధన్యవాదాలు, మరో సరళమైన విధంగా చూపిస్తాను." : "Thanks — we’ll keep it even simpler.") } : prev
    );
  };

  const handleReassess = async () => {
    if (!sessionId || reassessAnswer.trim().length === 0) {
      setGentleNotice(t.gentleMissingAnswer);
      return;
    }
    setLoading(true);
    setGentleNotice(null);
    const { confidence, isGuessed } = mapSuretyToConfidence(reassessSurety);
    try {
      const res = await fetch("/api/diagnose/reassess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          studentAnswer: reassessAnswer.trim(),
          confidence,
          isGuessed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t.gentleRetry);
      setReassessResult({
        passed: Boolean(data.isCorrect),
        msg: data.isCorrect
          ? uiLang === "te"
            ? "అద్భుతం! మీరు మీరే స్వయంగా సరిగ్గా సాధించారు."
            : "Well done! You solved that on your own."
          : uiLang === "te"
            ? "మంచి ప్రయత్నం! పై వివరణను మరోసారి చూసి మళ్ళీ ప్రయత్నించండి."
            : "Good try! Look through the explanation above and try once more whenever you’re ready.",
      });
    } catch (err) {
      setGentleNotice(err instanceof Error ? err.message : t.gentleRetry);
    } finally {
      setLoading(false);
    }
  };

  const resetAll = () => {
    setSessionId(null);
    setUnderstood(null);
    setOutcome(null);
    setSolutionResult(null);
    setTeacherReviewId(null);
    setHistory([]);
    setActiveAnswer("");
    setAttemptedAnswer("");
    setWorkingSteps("");
    setReassessAnswer("");
    setReassessResult(null);
    setLastSubmittedFeedback(null);
    setGentleNotice(null);
    setShowWhy(false);
    setShowHistory(false);
  };

  const activeProbe = outcome?.nextRecommendedProbe ?? null;
  const showResults = Boolean(
    understood && outcome && (mode === "explain" || !activeProbe)
  );
  const vidyaMood: VidyaMood = showResults && (reassessResult?.passed || outcome?.status === "no_barrier")
    ? "celebrate"
    : understood
      ? "thinking"
      : "welcome";

  // Contextual placeholder — NEVER reveals the answer or scary math formats!
  const answerPlaceholder =
    activeProbe?.answerType === "text"
      ? t.answerPlaceholderText
      : activeProbe && /\bx\b/i.test(activeProbe.questionText) && /solve|value of x|విలువ/i.test(activeProbe.questionText)
        ? t.answerPlaceholderX
        : t.answerPlaceholderNum;

  // Friendly explanation text (zero technical jargon!)
  const friendlyConfusionText = (() => {
    if (!outcome || !understood) return "";
    if (outcome.needsTeacherReview) return t.askTeacherNote;
    const h = outcome.primaryHypothesis;
    if (h === "VOCAB") {
      const term = understood.technicalVocabulary[0]?.termEn ?? "a key word";
      return uiLang === "te"
        ? `మీరు లెక్కను అర్థం చేసుకున్నారు. ‘${term}’ అనే పదం అర్థం కొంచెం గందరగోళంగా ఉండి ఉండవచ్చు.`
        : `You handled the thinking well. A key word like ‘${term}’ may have made the question harder to read.`;
    }
    if (h === "LANG") {
      return uiLang === "te"
        ? "ప్రశ్నలోని వాక్య రచన కొంచెం కష్టంగా ఉండి ఉండవచ్చు — అసలు విషయం మీకు బాగా వస్తుంది."
        : "The wording of the question may have gotten in the way — your core thinking is strong.";
    }
    if (h === "VISUAL") {
      return uiLang === "te"
        ? "చిత్రం చూసినప్పుడు మీకు స్పష్టంగా అర్థమైంది. ముందుగా చిన్న పటం వేసుకుంటే చాలా సులభం అవుతుంది."
        : "Seeing a clear picture helped unlock this question. Sketching it first can make similar questions much easier.";
    }
    if (h === "MATH") {
      return uiLang === "te"
        ? "ప్రశ్న అర్థమైంది కానీ చిన్న లెక్క లేదా సూత్రం దగ్గర కొంచెం ఆగిపోయారు."
        : "You understood what the question is asking, and just need a quick refresher on the calculation step.";
    }
    return uiLang === "te"
      ? "మనమంతా కలిసి దీన్ని ఒక్కో చిన్న అడుగుతో స్పష్టంగా నేర్చుకుందాం."
      : "Let’s rebuild the core idea together step by step with a simple example.";
  })();

  const hasDiagramOrImage = Boolean(uploadedImageUrl || sampleDiagram || activeProbe?.diagramData);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-7 sm:py-11 space-y-6 w-full">
      {/* Top Language Selector Bar (Interface language kept separate from tested question language!) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap p-1 rounded-2xl max-w-full"
          style={{ backgroundColor: "var(--vb-surface-muted)" }}
          role="group"
          aria-label="Interface language"
        >
          {(
            [
              ["en", "English"],
              ["te", "తెలుగు"],
              ["bilingual", "EN + తెలుగు"],
            ] as const
          ).map(([code, lbl]) => (
            <button
              key={code}
              type="button"
              aria-pressed={uiLang === code}
              onClick={() => setUiLang(code)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-heading font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: uiLang === code ? "var(--vb-surface)" : "transparent",
                color: uiLang === code ? "var(--vb-primary)" : "var(--vb-ink-muted)",
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        {understood && (
          <button type="button" onClick={resetAll} className="vb-btn-ghost text-xs">
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t.newQuestionBtn}
          </button>
        )}
      </div>

      {/* ══════════════ STAGE 0: WELCOME TO VIDYA ══════════════ */}
      {!understood && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-6"
        >
          {/* Friendly Vidya greeting header */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5 text-center sm:text-left">
            <VidyaAvatar mood="welcome" size={84} />
            <div className="space-y-1.5 pt-1">
              <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                {t.badge}
              </span>
              <h1
                id="main-heading"
                tabIndex={-1}
                className="font-heading font-extrabold text-[1.85rem] sm:text-[2.45rem] leading-[1.12]"
                style={{ color: "var(--vb-ink)" }}
              >
                {t.welcomeTitle}
              </h1>
              <p className="text-[16px] leading-relaxed max-w-xl" style={{ color: "var(--vb-ink-muted)" }}>
                {t.welcomeSubtitle}
              </p>
            </div>
          </div>

          {/* Simple goal pills */}
          <div className="flex flex-wrap gap-2" role="group" aria-label="How can Vidya help?">
            {(
              [
                ["diagnose", t.modeDiagnose],
                ["explain", t.modeExplain],
                ["practise", t.modePractise],
              ] as const
            ).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className="px-4 py-2 rounded-2xl text-sm font-heading font-semibold cursor-pointer transition-all"
                style={{
                  backgroundColor: mode === m ? "var(--vb-primary)" : "var(--vb-surface)",
                  color: mode === m ? "#FFFFFF" : "var(--vb-ink-muted)",
                  boxShadow: "var(--vb-shadow-xs)",
                }}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Clean single-focus question card */}
          <form onSubmit={handleStart} className="vb-card p-6 sm:p-8 space-y-5">
            <div className="space-y-2.5">
              <label htmlFor="vidya-q-input" className="font-heading font-bold text-base block">
                {t.questionLabel}
              </label>
              <textarea
                id="vidya-q-input"
                rows={3}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder={t.questionPlaceholder}
                className="w-full rounded-2xl border p-4 text-[17px] leading-relaxed"
                style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)", color: "var(--vb-ink)" }}
              />
            </div>

            {/* Persistent preview of uploaded image or sample diagram right beside input! */}
            {(uploadedImageUrl || sampleDiagram) && (
              <QuestionMediaViewer
                imageUrl={uploadedImageUrl}
                diagramData={sampleDiagram}
                altText={uploadedAlt}
                uiLang={uiLang}
              />
            )}

            {/* Friendly compact media buttons */}
            <div className="flex flex-wrap gap-2">
              {speech.hasStt && (
                <button
                  type="button"
                  onClick={() => {
                    if (speech.listening) speech.stopListening();
                    else speech.startListening(uiLang === "en" ? "en-IN" : "te-IN", (tx) => setQuestionText((prev) => `${prev} ${tx}`.trim()));
                  }}
                  className="vb-btn-secondary text-sm min-h-10 py-2 px-4"
                >
                  {speech.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {speech.listening ? t.stopVoiceBtn : t.voiceBtn}
                </button>
              )}
              <input
                ref={qFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileUpload(f, "question");
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={extracting}
                onClick={() => qFileRef.current?.click()}
                className="vb-btn-secondary text-sm min-h-10 py-2 px-4"
              >
                {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
                {extracting ? t.readingFile : t.uploadPhotoBtn}
              </button>
            </div>

            {/* Quick sample question chips */}
            <div className="space-y-2 pt-1">
              <p className="text-xs font-heading font-semibold" style={{ color: "var(--vb-ink-muted)" }}>
                {t.sampleHeading}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SAMPLE_CARDS.map((sc) => (
                  <button
                    key={sc.label}
                    type="button"
                    onClick={() => {
                      setQuestionText(sc.text);
                      setUploadedImageUrl(null);
                      setSampleDiagram(sc.diagram ?? null);
                      setGentleNotice(null);
                    }}
                    className="px-3.5 py-2 rounded-2xl text-xs font-semibold cursor-pointer transition-colors text-center"
                    style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}
                  >
                    {uiLang === "te" ? sc.labelTe : sc.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional collapsible "I already tried it" section (keeps first view clean!) */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAlreadyTried((v) => !v)}
                className="inline-flex items-center gap-1.5 text-sm font-heading font-semibold cursor-pointer"
                style={{ color: "var(--vb-ink-muted)" }}
              >
                {showAlreadyTried ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {t.alreadyTriedToggle}
              </button>

              {showAlreadyTried && (
                <div className="mt-3 p-4 rounded-2xl space-y-3" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold">{t.attemptedAnswerLabel}</span>
                    <input
                      type="text"
                      value={attemptedAnswer}
                      onChange={(e) => setAttemptedAnswer(e.target.value)}
                      placeholder={t.attemptedAnswerPlaceholder}
                      className="w-full rounded-xl border px-3.5 py-2.5 text-sm bg-white text-[#15172B]"
                      style={{ borderColor: "var(--vb-border)" }}
                    />
                  </label>
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{t.workingStepsLabel}</span>
                      <input
                        ref={workFileRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleFileUpload(f, "solution");
                          e.target.value = "";
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => workFileRef.current?.click()}
                        className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                        style={{ color: "var(--vb-primary)" }}
                      >
                        <FileUp className="w-3.5 h-3.5" />
                        {t.uploadHandwritingBtn}
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={workingSteps}
                      onChange={(e) => { setWorkingSteps(e.target.value); setStepsFromOcr(false); }}
                      placeholder={t.workingStepsPlaceholder}
                      className="w-full rounded-xl border p-3 text-sm bg-white text-[#15172B]"
                      style={{ borderColor: "var(--vb-border)" }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Warm, supportive notice (no harsh red validation boxes!) */}
            {gentleNotice && (
              <p
                role="status"
                className="text-sm font-medium px-4 py-3 rounded-2xl"
                style={{ backgroundColor: "var(--vb-peach)", color: "var(--vb-peach-ink)" }}
              >
                {gentleNotice}
              </p>
            )}

            <button type="submit" disabled={loading} className="vb-btn-primary w-full sm:w-auto px-8 min-h-[54px] text-[16px]">
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
              {loading ? t.startingBtn : t.startBtn}
            </button>
          </form>
        </motion.div>
      )}

      {/* ══════════════ STAGE 1+: CONVERSATIONAL SINGLE QUESTION AT A TIME ══════════════ */}
      <AnimatePresence mode="wait">
        {understood && outcome && activeProbe && mode !== "explain" && (
          <motion.section
            key={activeProbe.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="space-y-5"
            aria-live="polite"
          >
            {/* Adaptive Step Pill (never shows misleading fixed total!) */}
            <div className="flex items-center justify-between gap-2 text-xs font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
              <span>{t.questionStepLabel(history.length + 1)}</span>
              <span className="h-1.5 w-28 rounded-full overflow-hidden" style={{ backgroundColor: "var(--vb-lavender)" }}>
                <span className="block h-full rounded-full transition-all" style={{ width: `${Math.min(92, (history.length + 1) * 30)}%`, backgroundColor: "var(--vb-primary)" }} />
              </span>
            </div>

            {/* Vidya speaking bubble */}
            <div className="flex items-center gap-4">
              <VidyaAvatar mood={vidyaMood} size={68} />
              <div className="rounded-3xl rounded-tl-md px-5 py-3.5 text-[15px] font-medium leading-relaxed" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-lavender-ink)" }}>
                {uiLang === "te"
                  ? activeProbe.studentFriendlyInstructionTe
                  : uiLang === "bilingual"
                    ? friendlyStageIntro(activeProbe.kind, "bilingual")
                    : activeProbe.studentFriendlyInstruction}
              </div>
            </div>

            {/* Post-submission gentle clarity feedback (optional, never graded as correctness!) */}
            {lastSubmittedFeedback && (
              <div className="rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm" style={{ backgroundColor: lastSubmittedFeedback.isCorrect ? "var(--vb-mint)" : "var(--vb-peach)", color: lastSubmittedFeedback.isCorrect ? "var(--vb-mint-ink)" : "var(--vb-peach-ink)" }}>
                <span className="font-medium">{lastSubmittedFeedback.msg}</span>
                <div className="flex items-center gap-2 text-xs">
                  <span>{t.easierQuestion}</span>
                  <button type="button" onClick={() => void handleClarityFeedback("clear")} className="px-2.5 py-1 rounded-lg bg-white/85 text-[#15172B] font-semibold cursor-pointer">
                    {t.easierYes}
                  </button>
                  <button type="button" onClick={() => void handleClarityFeedback("still_unclear")} className="px-2.5 py-1 rounded-lg bg-white/85 text-[#15172B] font-semibold cursor-pointer">
                    {t.easierNo}
                  </button>
                </div>
              </div>
            )}

            {/* Main Single-Question Card */}
            <div className="vb-card p-6 sm:p-9 space-y-6">
              {activeProbe.lockTestedLanguage && uiLang === "te" && activeProbe.language === "en" && (
                <p className="text-xs px-3 py-2 rounded-xl" style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink-muted)" }}>
                  {t.englishOnlyNotice}
                </p>
              )}

              {/* Persistent diagram / uploaded image right above or beside the question */}
              {hasDiagramOrImage && (
                <QuestionMediaViewer
                  imageUrl={uploadedImageUrl}
                  diagramData={activeProbe.diagramData ?? sampleDiagram}
                  altText={activeProbe.accessibleDescription ?? uploadedAlt}
                  uiLang={uiLang}
                />
              )}

              {/* Large readable actual solvable question */}
              <div className="space-y-3">
                <p
                  lang={activeProbe.language === "te" ? "te" : undefined}
                  className={`font-heading font-bold text-[1.35rem] sm:text-[1.65rem] leading-[1.38] ${activeProbe.language === "te" ? "font-telugu" : ""}`}
                  style={{ color: "var(--vb-ink)" }}
                >
                  {activeProbe.questionText}
                </p>

                <AudioPlayer
                  compact
                  label={t.listen}
                  defaultLanguage={activeProbe.language === "te" ? "te-IN" : activeProbe.language === "en" ? "en-IN" : "te-en"}
                  textEn={activeProbe.questionText}
                  textTe={activeProbe.questionText}
                  textMixed={activeProbe.questionText}
                />
              </div>

              {/* Word meanings card (ONLY when this check provides vocabulary support!) */}
              {activeProbe.supportingGlossary && activeProbe.supportingGlossary.length > 0 && (
                <div className="rounded-2xl p-4 space-y-2.5" style={{ backgroundColor: "var(--vb-lavender)" }}>
                  <p className="text-xs font-heading font-bold uppercase" style={{ color: "var(--vb-primary)" }}>
                    {t.wordMeaningsTitle}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {activeProbe.supportingGlossary.map((g) => (
                      <div key={g.termEn} className="rounded-xl bg-white p-3 text-xs space-y-0.5">
                        <div className="font-bold text-[#15172B]">
                          {g.termEn} · <span className="font-telugu text-[#5B4CF0]" lang="te">{g.termTe}</span>
                        </div>
                        <div className="text-[#596078]">{uiLang === "te" ? g.meaningTe : g.meaningEn}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Contextual SINGLE-PURPOSE Answer Input */}
              <div className="space-y-3 pt-1">
                <label htmlFor="vidya-step-answer" className="font-heading font-semibold text-base block">
                  {activeProbe.answerType === "text" ? t.tellMeWhatYouThink : t.whatIsYourAnswer}
                </label>

                {activeProbe.answerType === "mcq" && activeProbe.options ? (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {activeProbe.options.map((opt) => {
                      const picked = activeAnswer === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={picked}
                          onClick={() => setActiveAnswer(opt.id)}
                          className="p-4 rounded-2xl text-left font-heading font-semibold text-base cursor-pointer transition-all"
                          style={{
                            backgroundColor: picked ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                            boxShadow: picked ? "0 0 0 2.5px var(--vb-primary)" : "none",
                          }}
                        >
                          {uiLang === "te" && opt.labelTe ? opt.labelTe : opt.labelEn}
                        </button>
                      );
                    })}
                  </div>
                ) : activeProbe.answerType === "text" ? (
                  <div className="space-y-2">
                    <textarea
                      id="vidya-step-answer"
                      rows={3}
                      value={activeAnswer}
                      onChange={(e) => setActiveAnswer(e.target.value)}
                      placeholder={answerPlaceholder}
                      className="w-full rounded-2xl border p-4 text-base"
                      style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
                    />
                    {speech.hasStt && (
                      <button
                        type="button"
                        onClick={() => {
                          if (speech.listening) speech.stopListening();
                          else speech.startListening(uiLang === "en" ? "en-IN" : "te-IN", (tx) => setActiveAnswer((p) => `${p} ${tx}`.trim()));
                        }}
                        className="vb-btn-secondary text-xs min-h-9 py-1.5 px-3"
                      >
                        {speech.listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        {speech.listening ? t.stopVoiceBtn : t.voiceBtn}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 max-w-sm">
                    <input
                      id="vidya-step-answer"
                      type="text"
                      value={activeAnswer}
                      onChange={(e) => setActiveAnswer(e.target.value)}
                      placeholder={answerPlaceholder}
                      className="flex-1 rounded-2xl border px-4 py-3.5 text-lg font-medium"
                      style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
                    />
                    {activeProbe.expectedUnit && (
                      <span
                        className="px-4 py-3.5 rounded-2xl font-heading font-bold text-base shrink-0"
                        style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-primary)" }}
                      >
                        {activeProbe.expectedUnit}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Simple optional 3-button "How sure are you?" */}
              <div className="space-y-2">
                <p className="text-xs font-heading font-semibold" style={{ color: "var(--vb-ink-muted)" }}>
                  {t.howSureLabel}
                </p>
                <div className="flex flex-wrap gap-2" role="group" aria-label={t.howSureLabel}>
                  {(
                    [
                      ["guessing", `😕 ${t.sureGuessing}`],
                      ["little", `🤔 ${t.sureLittle}`],
                      ["very", `😊 ${t.sureVery}`],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={surety === val}
                      onClick={() => setSurety(val)}
                      className="px-3.5 py-2 rounded-2xl text-xs font-semibold cursor-pointer transition-all"
                      style={{
                        backgroundColor: surety === val ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                        color: surety === val ? "var(--vb-primary)" : "var(--vb-ink)",
                        boxShadow: surety === val ? "0 0 0 2px var(--vb-primary)" : "none",
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Collapsible "Show how I solved it" */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowWorkBox((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-heading font-semibold cursor-pointer"
                  style={{ color: "var(--vb-ink-muted)" }}
                >
                  {showWorkBox ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  {t.showWorkToggle}
                </button>
                {showWorkBox && (
                  <textarea
                    rows={2}
                    value={stepReasoning}
                    onChange={(e) => setStepReasoning(e.target.value)}
                    placeholder={t.workingStepsPlaceholder}
                    className="mt-2 w-full rounded-2xl border p-3 text-sm"
                    style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
                  />
                )}
              </div>

              {gentleNotice && (
                <p role="status" className="text-sm font-medium px-4 py-3 rounded-2xl" style={{ backgroundColor: "var(--vb-peach)", color: "var(--vb-peach-ink)" }}>
                  {gentleNotice}
                </p>
              )}

              {/* One clear primary button + gentle "I'm still stuck" option */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleSubmitStep(activeProbe, false)}
                  className="vb-btn-primary px-7 min-h-[52px] text-[15px]"
                >
                  {loading ? t.checkingAnswer : t.submitAnswer}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleSubmitStep(activeProbe, true)}
                  className="vb-btn-secondary min-h-[52px] px-5 text-[15px]"
                >
                  {t.stillStuck}
                </button>
              </div>
            </div>
          </motion.section>
        )}

        {/* ══════════════ STAGE 2: SIMPLE 4-SECTION RESULTS ══════════════ */}
        {understood && outcome && showResults && (
          <motion.section
            key="results"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-6"
          >
            {/* Friendly Vidya heading */}
            <div className="flex items-center gap-4">
              <VidyaAvatar mood={vidyaMood} size={76} />
              <div className="space-y-1">
                <h2 className="font-heading font-extrabold text-[1.8rem] sm:text-[2.2rem]" style={{ color: "var(--vb-ink)" }}>
                  {t.resultsHeading}
                </h2>
                <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
                  {understood.originalQuestion}
                </p>
              </div>
            </div>

            {hasDiagramOrImage && (
              <QuestionMediaViewer
                imageUrl={uploadedImageUrl}
                diagramData={sampleDiagram}
                altText={uploadedAlt}
                uiLang={uiLang}
              />
            )}

            {/* 1. What you're doing well + 2. What might be confusing you */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-3xl p-6 space-y-2" style={{ backgroundColor: "var(--vb-mint)" }}>
                <h3 className="font-heading font-bold text-base" style={{ color: "var(--vb-mint-heading)" }}>{t.doingWell}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "var(--vb-mint-ink)" }}>
                  {outcome.whatWeDiscovered.alreadyUnderstand.length > 0
                    ? outcome.whatWeDiscovered.alreadyUnderstand.join(" · ")
                    : uiLang === "te"
                      ? "మీరు ప్రయత్నించి మీ ఆలోచనలను పంచుకున్నందుకు ధన్యవాదాలు — అదే మొదటి విజయం!"
                      : "You stayed with the question and tried it honestly — that gives us a great place to build from."}
                </p>
              </div>

              <div className="rounded-3xl p-6 space-y-2" style={{ backgroundColor: "var(--vb-peach)" }}>
                <h3 className="font-heading font-bold text-base" style={{ color: "var(--vb-peach-heading)" }}>{t.mightConfuse}</h3>
                <p className="text-sm leading-relaxed font-medium" style={{ color: "var(--vb-peach-ink)" }}>
                  {friendlyConfusionText}
                </p>
                {teacherReviewId && (
                  <Link href="/teacher" className="inline-flex items-center gap-1 text-xs font-bold underline pt-1" style={{ color: "var(--vb-peach-heading)" }}>
                    {t.askTeacherBtn} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>

            {/* 3. Let's understand it together */}
            <div className="vb-card p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5" style={{ color: "var(--vb-primary)" }} />
                <h3 className="font-heading font-bold text-xl">{t.learnTogether}</h3>
              </div>

              <p className="font-heading font-bold text-base" style={{ color: "var(--vb-primary)" }}>
                {outcome.intervention.title}
              </p>

              <ol className="space-y-2 text-sm leading-relaxed">
                {(mode === "explain" && understood.requiredReasoningSteps.length > 0
                  ? understood.requiredReasoningSteps
                  : outcome.intervention.steps
                ).map((step, idx) => (
                  <li key={idx} className="flex gap-3 p-3 rounded-2xl" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                    <span className="font-heading font-bold shrink-0" style={{ color: "var(--vb-primary)" }}>{idx + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <p className="font-telugu text-sm leading-relaxed" lang="te" style={{ color: "var(--vb-primary)" }}>
                {outcome.intervention.bilingualTip}
              </p>

              <AudioPlayer
                compact
                label={t.listen}
                textEn={`${outcome.intervention.title}. ${outcome.intervention.steps.join(" ")}`}
                textTe={outcome.intervention.bilingualTip}
                textMixed={`${outcome.intervention.title}. ${outcome.intervention.bilingualTip}`}
              />

              {solutionResult && (
                <div className="pt-3 border-t space-y-2" style={{ borderColor: "var(--vb-border)" }}>
                  <p className="text-xs font-heading font-bold" style={{ color: "var(--vb-ink-muted)" }}>
                    {uiLang === "te" ? "మీరు పంపిన అడుగులపై సూచన:" : "Feedback on your steps:"}
                  </p>
                  <p className="text-sm">{solutionResult.errorSummary}</p>
                  {solutionResult.ocrUncertaintyNote && (
                    <p className="text-xs" style={{ color: "var(--vb-primary)" }}>{solutionResult.ocrUncertaintyNote}</p>
                  )}
                </div>
              )}
            </div>

            {/* 4. Try a question on your own */}
            {outcome.reassessment && (
              <div className="vb-card p-6 sm:p-7 space-y-4 border-2" style={{ borderColor: "var(--vb-lavender)" }}>
                <h3 className="font-heading font-bold text-xl">{t.tryOnYourOwn}</h3>
                <p
                  lang={uiLang === "te" ? "te" : undefined}
                  className={`font-heading font-bold text-lg leading-snug ${uiLang === "te" ? "font-telugu" : ""}`}
                >
                  {uiLang === "te" ? outcome.reassessment.promptTe : outcome.reassessment.promptEn}
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    value={reassessAnswer}
                    onChange={(e) => setReassessAnswer(e.target.value)}
                    placeholder={t.answerPlaceholderNum}
                    className="rounded-2xl border px-4 py-3 text-base w-48"
                    style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
                  />
                  {outcome.reassessment.expectedUnit && (
                    <span className="px-3.5 py-3 rounded-2xl font-heading font-bold text-sm" style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-primary)" }}>
                      {outcome.reassessment.expectedUnit}
                    </span>
                  )}
                  <button type="button" disabled={loading} onClick={() => void handleReassess()} className="vb-btn-primary px-6 min-h-12 text-sm">
                    {t.submitAnswer}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {(
                    [
                      ["guessing", `😕 ${t.sureGuessing}`],
                      ["little", `🤔 ${t.sureLittle}`],
                      ["very", `😊 ${t.sureVery}`],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={reassessSurety === val}
                      onClick={() => setReassessSurety(val)}
                      className="px-3 py-1.5 rounded-xl font-medium cursor-pointer"
                      style={{
                        backgroundColor: reassessSurety === val ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                        color: reassessSurety === val ? "var(--vb-primary)" : "var(--vb-ink)",
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {reassessResult && (
                  <div className="rounded-2xl p-4 flex items-center gap-2.5 text-sm font-medium" style={{ backgroundColor: reassessResult.passed ? "var(--vb-mint)" : "var(--vb-peach)", color: reassessResult.passed ? "var(--vb-mint-ink)" : "var(--vb-peach-ink)" }}>
                    {reassessResult.passed && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                    <span>{reassessResult.msg}</span>
                  </div>
                )}
              </div>
            )}

            {/* Plain-language "Why do you think this?" & "Your previous answers" */}
            <div className="space-y-2.5">
              <button type="button" onClick={() => setShowWhy((v) => !v)} className="inline-flex items-center gap-1.5 text-sm font-heading font-semibold cursor-pointer" style={{ color: "var(--vb-primary)" }}>
                {showWhy ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {t.whyDoYouThink}
              </button>
              {showWhy && (
                <div className="rounded-2xl p-4 text-sm space-y-1.5" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                  {outcome.whatWeDiscovered.whyWeThinkSo.map((line, i) => (
                    <p key={i}>• {line}</p>
                  ))}
                </div>
              )}

              {history.length > 0 && (
                <div>
                  <button type="button" onClick={() => setShowHistory((v) => !v)} className="inline-flex items-center gap-1.5 text-sm font-heading font-semibold cursor-pointer" style={{ color: "var(--vb-ink-muted)" }}>
                    {showHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    {t.previousAnswersTitle} ({history.length})
                  </button>
                  {showHistory && (
                    <ul className="mt-2 space-y-2 text-xs">
                      {history.map((h) => (
                        <li key={h.questionNum} className="p-3 rounded-2xl flex flex-wrap justify-between gap-2" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                          <span><strong>{t.questionStepLabel(h.questionNum)}:</strong> {h.questionShown} → <em>{h.submittedAnswer}</em></span>
                          <span style={{ color: h.isCorrect ? "var(--vb-success)" : "var(--vb-amber)" }}>{h.friendlyNote}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ══════════════ SEPARATE TECHNICAL VIEW FOR JUDGES & TEACHERS ══════════════ */}
      <footer className="pt-8 border-t" style={{ borderColor: "var(--vb-border)" }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowJudgeTech((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-heading font-semibold cursor-pointer"
            style={{ color: "var(--vb-ink-muted)" }}
          >
            {showJudgeTech ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {t.howItWorksToggle}
          </button>
          <Link href="/ask" className="text-xs font-heading font-semibold underline underline-offset-4" style={{ color: "var(--vb-primary)" }}>
            {uiLang === "te" ? "పూర్తి బహుళ-సబ్జెక్ట్ ప్రశ్న విశ్లేషకుడు →" : "Open full multi-subject analyser →"}
          </Link>
        </div>

        {showJudgeTech && (
          <div className="mt-3 vb-card p-5 space-y-3 text-xs">
            <p style={{ color: "var(--vb-ink-muted)" }}>
              VidyaBridge keeps internal diagnostic logic strictly separated from the student experience. Every submitted answer is graded server-side against an authoritative session record (expected answers never reach the browser during active diagnosis).
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b font-heading font-bold" style={{ borderColor: "var(--vb-border)" }}>
                    <th className="py-1.5 pr-4">Topic Adapter</th>
                    <th className="py-1.5 pr-4">Subject</th>
                    <th className="py-1.5 pr-4">Verification</th>
                    <th className="py-1.5">Evidence Model</th>
                  </tr>
                </thead>
                <tbody>
                  {FULL_SUBJECT_MATRIX.map((m) => (
                    <tr key={m.id} className="border-b last:border-b-0" style={{ borderColor: "var(--vb-border)" }}>
                      <td className="py-1.5 pr-4">{m.label}</td>
                      <td className="py-1.5 pr-4">{m.subject}</td>
                      <td className="py-1.5 pr-4">{m.verified}</td>
                      <td className="py-1.5">{m.hasCalibratedPriors ? "Heuristic Bayesian (uncalibrated)" : "Transparent evidence tally"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {sessionId && (
              <p className="font-mono-tech opacity-75">
                session={sessionId} · mode={outcome?.mode ?? "n/a"} · status={outcome?.status ?? "active"} · teacherReview={teacherReviewId ?? "none"}
              </p>
            )}
          </div>
        )}
      </footer>
    </main>
  );
}

export default function DiagnosePage() {
  return (
    <Suspense fallback={<main className="max-w-4xl mx-auto p-8 text-sm">Loading Vidya…</main>}>
      <DiagnoseInner />
    </Suspense>
  );
}
