"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Download,
  MessageCircleQuestion,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { useSpeech } from "@/lib/speech/useSpeech";
import {
  clearOfflineActiveSession,
  getLocalDnaForLearner,
  getOfflineActiveSession,
  getOfflinePack,
  queueOfflineAttempt,
  queueOfflineDnaBatch,
  queueOfflineIntervention,
  queueOfflineReview,
  queueOfflineSession,
  saveOfflineActiveSession,
  saveOfflinePack,
} from "@/lib/offline/db";
import {
  applyBaselineAttempt,
  applyProbeOutcome,
  computeDnaUpdates,
  createInitialBeliefState,
  decayBarrierAfterFailedReassessment,
  evaluateDiagnosis,
  extractDeterministicCues,
  rankBarriers,
  selectNextProbe,
} from "@/lib/diagnostic/engine";
import { classifyErrorSignature } from "@/lib/physics/verifier";
import { CURATED_INTERVENTIONS } from "@/lib/data/interventions";
import { VARIANT_LABELS, BARRIER_META } from "@/lib/constants/barriers";
import { safeId } from "@/lib/utils";
import type {
  AttemptEvent,
  BarrierType,
  CourseMaterial,
  DiagnosticSession,
  DocumentChunk,
  GlossaryTerm,
  InterventionRecord,
  Lesson,
  OfflineLessonPack,
  QuestionTemplate,
  TeacherReview,
  TutorMessage,
} from "@/types/domain";
import { BeliefStateBars, BarrierIcon } from "@/components/diagnostic/BeliefStateBars";
import { VerifierInspector } from "@/components/diagnostic/VerifierInspector";
import { FreeBodyDiagram } from "@/components/physics/FreeBodyDiagram";
import { InterventionPanel } from "@/components/diagnostic/InterventionPanel";
import { BeforeAfterCard } from "@/components/diagnostic/BeforeAfterCard";
import { TutorDrawer } from "@/components/diagnostic/TutorDrawer";
import { WhyThisDiagnosis } from "@/components/diagnostic/WhyThisDiagnosis";
import { TeachItBack } from "@/components/diagnostic/TeachItBack";
import { ClickableBilingualText } from "@/components/learn/BilingualTermText";

export default function DiagnosticStudioPage() {
  const params = useParams<{ lessonId: string }>();
  const lessonId = params?.lessonId ?? "lesson_newton_2nd";
  const { learner, prefs, isOnline, announce, refreshQueueCount } = useApp();
  const speech = useSpeech(prefs.ttsRate);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [offlineSource, setOfflineSource] = useState(false);

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [material, setMaterial] = useState<CourseMaterial | null>(null);
  const [chunks, setChunks] = useState<DocumentChunk[]>([]);
  const [allQuestions, setAllQuestions] = useState<QuestionTemplate[]>([]);
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [packSaved, setPackSaved] = useState(false);

  const [session, setSession] = useState<DiagnosticSession | null>(null);
  const [attempts, setAttempts] = useState<AttemptEvent[]>([]);
  const [activeQuestion, setActiveQuestion] = useState<QuestionTemplate | null>(null);
  const [intervention, setIntervention] = useState<InterventionRecord | null>(null);
  const [reassessmentQ, setReassessmentQ] = useState<QuestionTemplate | null>(null);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [resumedBanner, setResumedBanner] = useState(false);

  // UI view state
  const [passageLang, setPassageLang] = useState<"en" | "te" | "bilingual">("bilingual");
  const [leftTab, setLeftTab] = useState<"passage" | "evidence">("passage");
  const [mobileTab, setMobileTab] = useState<"task" | "passage" | "evidence">("task");
  const [selectedOpt, setSelectedOpt] = useState<string>("");
  const [confidence, setConfidence] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [reasoning, setReasoning] = useState("");
  const [reasoningLang, setReasoningLang] = useState<"en" | "te" | "mixed">("en");
  const [submitting, setSubmitting] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [lastInputMode, setLastInputMode] = useState<"pointer" | "keyboard" | "voice">("pointer");
  const startTimeRef = useRef<number>(0);

  const initFreshSession = useCallback(
    async (
      loadedLesson: Lesson,
      loadedQuestions: QuestionTemplate[],
      activeLearnerId: string,
      isOffline: boolean
    ) => {
      const base = loadedQuestions.find((q) => q.role === "baseline") ?? loadedQuestions[0];
      if (!base) return;
      setAttempts([]);
      setIntervention(null);
      setReassessmentQ(null);
      setTutorMessages([]);
      setResumedBanner(false);
      setSelectedOpt("");
      setReasoning("");
      setConfidence(3);
      startTimeRef.current = Date.now();
      await clearOfflineActiveSession(activeLearnerId, loadedLesson.id);

      if (!isOffline) {
        try {
          const res = await fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              learnerId: activeLearnerId,
              lessonId: loadedLesson.id,
              mode: "practice",
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              session: DiagnosticSession;
              baseQuestion: QuestionTemplate;
            };
            setSession(data.session);
            setActiveQuestion(data.baseQuestion);
            return;
          }
        } catch {
          // Fall through to offline session initialization
        }
      }

      // Local offline session fallback (syncs idempotently when back online)
      setOfflineSource(true);
      const offSession: DiagnosticSession = {
        id: safeId("sess_off"),
        learnerId: activeLearnerId,
        lessonId: loadedLesson.id,
        mode: "practice",
        dataOrigin: learner?.dataOrigin ?? "real_learner",
        status: "baseline",
        baseQuestionId: base.id,
        beliefState: createInitialBeliefState(),
        diagnosisStatus: "insufficient",
        primaryBarrier: null,
        secondaryBarrier: null,
        diagnosisConfidence: 0,
        evidenceSummary: [],
        interventionType: null,
        retryCycle: 0,
        startedAt: new Date().toISOString(),
      };
      setSession(offSession);
      setActiveQuestion(base);
      await saveOfflineActiveSession({
        session: offSession,
        attempts: [],
        activeQuestionId: base.id,
        intervention: null,
        reassessmentQuestionId: null,
      });
    },
    [learner?.dataOrigin]
  );

  // Load lesson (online first, falling back cleanly to IndexedDB offline pack) and resume any active session
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      const cached = await getOfflinePack(lessonId);
      if (cached && !cancelled) setPackSaved(true);

      let loadedLesson: Lesson | null = null;
      let loadedQuestions: QuestionTemplate[] = [];
      let loadedOffline = false;

      if (navigator.onLine) {
        try {
          const res = await fetch(`/api/lessons/${lessonId}`);
          if (res.ok) {
            const data = (await res.json()) as {
              lesson: Lesson;
              material: CourseMaterial;
              chunks: DocumentChunk[];
              questions: QuestionTemplate[];
              glossary: GlossaryTerm[];
            };
            if (!cancelled) {
              setLesson(data.lesson);
              setMaterial(data.material);
              setChunks(data.chunks);
              setAllQuestions(data.questions);
              setGlossary(data.glossary);
              setOfflineSource(false);
              loadedLesson = data.lesson;
              loadedQuestions = data.questions;
            }
          }
        } catch {
          // fallback to IndexedDB
        }
      }

      if (!loadedLesson && cached && !cancelled) {
        setLesson(cached.lesson);
        setMaterial(cached.material);
        setChunks(cached.chunks);
        setAllQuestions(cached.questions);
        setGlossary(cached.glossary);
        setOfflineSource(true);
        loadedOffline = true;
        loadedLesson = cached.lesson;
        loadedQuestions = cached.questions;
      }

      if (!cancelled) {
        if (!loadedLesson) {
          setErrorMsg("Lesson could not be loaded. Reconnect or download an offline lesson pack from /learn.");
        } else if (learner) {
          let resumed = false;

          // Attempt online resume of latest active practice session
          if (navigator.onLine && !loadedOffline) {
            try {
              const listRes = await fetch(
                `/api/sessions?learnerId=${encodeURIComponent(learner.id)}&lessonId=${encodeURIComponent(loadedLesson.id)}&mode=practice&status=active`
              );
              if (listRes.ok) {
                const listData = (await listRes.json()) as { sessions?: DiagnosticSession[] };
                const active = listData.sessions?.find((s) => s.evidenceSummary.length > 0);
                if (active) {
                  const detailRes = await fetch(`/api/sessions/${active.id}`);
                  if (detailRes.ok) {
                    const detail = (await detailRes.json()) as {
                      session: DiagnosticSession;
                      baseQuestion: QuestionTemplate | null;
                      activeProbeQuestion: QuestionTemplate | null;
                      reassessmentQuestion: QuestionTemplate | null;
                      attempts: AttemptEvent[];
                      intervention: InterventionRecord | null;
                      tutorMessages: TutorMessage[];
                    };
                    if (!cancelled) {
                      setSession(detail.session);
                      setAttempts(detail.attempts);
                      setIntervention(detail.intervention);
                      setReassessmentQ(detail.reassessmentQuestion);
                      setTutorMessages(detail.tutorMessages ?? []);
                      const nextQ =
                        detail.session.status === "probing"
                          ? detail.activeProbeQuestion ?? detail.baseQuestion
                          : detail.session.status === "reassessing"
                            ? detail.reassessmentQuestion ?? detail.baseQuestion
                            : detail.baseQuestion;
                      setActiveQuestion(nextQ ?? loadedQuestions[0] ?? null);
                      setLeftTab(detail.attempts.length > 0 ? "evidence" : "passage");
                      setResumedBanner(true);
                      startTimeRef.current = Date.now();
                      resumed = true;
                    }
                  }
                }
              }
            } catch {
              // Fall back to offline snapshot or fresh session
            }
          }

          // Attempt offline resume from IndexedDB snapshot
          if (!resumed && (loadedOffline || !navigator.onLine)) {
            const snap = await getOfflineActiveSession(learner.id, loadedLesson.id);
            if (snap && ["baseline", "probing", "intervention", "reassessing"].includes(snap.session.status) && !cancelled) {
              setSession(snap.session);
              setAttempts(snap.attempts);
              setIntervention(snap.intervention);
              const qActive =
                loadedQuestions.find((q) => q.id === snap.activeQuestionId) ??
                loadedQuestions.find((q) => q.role === "baseline") ??
                loadedQuestions[0] ??
                null;
              const qRe = snap.reassessmentQuestionId
                ? loadedQuestions.find((q) => q.id === snap.reassessmentQuestionId) ?? null
                : null;
              setActiveQuestion(qActive);
              setReassessmentQ(qRe);
              setLeftTab(snap.attempts.length > 0 ? "evidence" : "passage");
              setResumedBanner(true);
              startTimeRef.current = Date.now();
              resumed = true;
            }
          }

          if (!resumed && !cancelled) {
            await initFreshSession(loadedLesson, loadedQuestions, learner.id, !navigator.onLine || loadedOffline);
          }
        }
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, learner?.id]);

  // Keyboard shortcuts 1–4 for MCQ options + Enter to submit
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (!activeQuestion || !session || !["baseline", "probing", "reassessing"].includes(session.status)) return;
      const idx = ["1", "2", "3", "4"].indexOf(e.key);
      if (idx >= 0 && activeQuestion.options[idx]) {
        setSelectedOpt(activeQuestion.options[idx].id);
        setLastInputMode("keyboard");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeQuestion, session]);

  const handleDownloadPack = async () => {
    if (!lesson) return;
    const res = await fetch(`/api/lessons/${lesson.id}/pack`);
    if (res.ok) {
      const pack = (await res.json()) as OfflineLessonPack;
      await saveOfflinePack(pack);
      setPackSaved(true);
      announce("Lesson pack saved for offline access.");
    }
  };

  const handleSubmitAttempt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !activeQuestion || !selectedOpt || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    const stage: "baseline" | "probe" | "reassessment" =
      session.status === "baseline"
        ? "baseline"
        : session.status === "probing"
          ? "probe"
          : "reassessment";

    const payload = {
      idempotencyKey: safeId("idem"),
      questionId: activeQuestion.id,
      stage,
      selectedOptionId: selectedOpt,
      confidenceRating: confidence,
      reasoningText: reasoning.trim() || undefined,
      reasoningLang,
      timeSpentMs: startTimeRef.current ? Date.now() - startTimeRef.current : 0,
      inputMode: lastInputMode,
      servedOffline: offlineSource || !isOnline,
      useLiveAiVariants: isOnline && !offlineSource,
    };

    try {
      if (isOnline && !offlineSource) {
        const res = await fetch(`/api/sessions/${session.id}/attempt`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("Failed to evaluate attempt.");
        const data = (await res.json()) as {
          attempt: AttemptEvent;
          session: DiagnosticSession;
          nextProbe: QuestionTemplate | null;
          intervention: InterventionRecord | null;
          reassessmentQuestion: QuestionTemplate | null;
        };

        setAttempts((prev) => [...prev, data.attempt]);
        setSession(data.session);
        setSelectedOpt("");
        setReasoning("");
        startTimeRef.current = Date.now();

        if (data.nextProbe) {
          setActiveQuestion(data.nextProbe);
          setLeftTab("evidence");
          announce(`Next controlled probe ready: ${VARIANT_LABELS[data.nextProbe.variantType]?.labelEn ?? "probe"}.`);
        } else if (data.intervention) {
          setIntervention(data.intervention);
          setReassessmentQ(data.reassessmentQuestion);
          setLeftTab("evidence");
          announce(`Probable barrier identified: ${data.intervention.barrierType}. Personalized lesson loaded.`);
        } else if (data.session.status === "needs_teacher_review") {
          setLeftTab("evidence");
          announce("Mixed evidence detected. Session queued for teacher review.");
        } else if (data.session.status === "completed") {
          announce("Session complete! Before and after comparison ready.");
        }
        return;
      }

      // --- OFFLINE ENGINE EXECUTION (100% parity: Bayes + Verifier + Retry/Decay + Review + DNA!) ---
      const selOptObj = activeQuestion.options.find((o) => o.id === selectedOpt);
      const isCorrect = selectedOpt === activeQuestion.correctOptionId;
      const errSig = isCorrect ? null : classifyErrorSignature(activeQuestion.params, selOptObj);
      const cues = reasoning.trim() ? extractDeterministicCues(reasoning) : [];
      const prior = session.beliefState.current;
      const nowIso = new Date().toISOString();
      let nextBelief = session.beliefState;
      const nextEvidence = [...session.evidenceSummary];
      const nextSession: DiagnosticSession = { ...session };
      const probePool = allQuestions.filter((q) => q.role === "counterfactual_probe");
      let nextActiveQ: QuestionTemplate = activeQuestion;
      let nextIntervention: InterventionRecord | null = intervention;
      let nextReassessmentQ: QuestionTemplate | null = reassessmentQ;
      let createdReview: TeacherReview | null = null;
      let dnaUpdates = null;

      if (stage === "baseline") {
        nextBelief = applyBaselineAttempt(session.beliefState, errSig, cues, isCorrect);
        nextSession.baselineCorrect = isCorrect;
        if (isCorrect) {
          nextEvidence.push({
            id: safeId("ev_off"),
            source: "baseline",
            summaryEn: `Solved baseline English item (${selOptObj?.labelEn ?? selectedOpt}) correctly without hints.`,
            effect: "No diagnostic barrier flagged.",
          });
          nextSession.status = "completed";
          nextSession.diagnosisStatus = "no_barrier";
          nextSession.diagnosisConfidence = 1;
          nextSession.completedAt = nowIso;
          if (learner) {
            const curDna = await getLocalDnaForLearner(learner.id);
            dnaUpdates = computeDnaUpdates(curDna, learner.id, session.id, null, null, true);
          }
        } else {
          nextEvidence.push({
            id: safeId("ev_off"),
            source: "baseline",
            summaryEn: `Missed baseline English item (answered ${selOptObj?.labelEn ?? selectedOpt}${errSig ? ` · pattern: ${errSig.replace(/_/g, " ")}` : ""}).`,
            quote: reasoning.trim() || undefined,
            effect:
              cues.length > 0
                ? `Weak signal only (no diagnosis yet): ${cues[0].barrier} ×${cues[0].weightMultiplier.toFixed(1)}`
                : "No barrier diagnosed from a single attempt. Starting controlled probes.",
          });
          const picked = selectNextProbe(
            nextBelief,
            probePool.map((q) => q.variantType),
            learner?.priorSchoolLang ?? "te"
          );
          const nextQ = probePool.find((q) => q.variantType === picked) ?? probePool[0];
          if (nextQ) {
            nextActiveQ = nextQ;
            nextSession.activeProbeQuestionId = nextQ.id;
            setActiveQuestion(nextQ);
          }
          nextSession.diagnosisStatus = "insufficient";
          nextSession.status = "probing";
          setLeftTab("evidence");
        }
      } else if (stage === "probe") {
        if (activeQuestion.variantType !== "base_en") {
          nextBelief = applyProbeOutcome(
            session.beliefState,
            activeQuestion.variantType,
            isCorrect,
            `Probe ${session.beliefState.probesCompleted + 1}`
          );
        }
        nextEvidence.push({
          id: safeId("ev_off"),
          source: "probe",
          summaryEn: `${activeQuestion.variantType.replace(/_/g, " ")} → ${isCorrect ? "Solved correctly" : "Still missed"} (${selOptObj?.labelEn ?? selectedOpt}).`,
          quote: reasoning.trim() || undefined,
          effect: nextBelief.history[nextBelief.history.length - 1]?.deltaNote ?? "",
        });
        const ev = evaluateDiagnosis(nextBelief, nextSession.baselineCorrect);
        nextSession.diagnosisStatus = ev.status;
        nextSession.primaryBarrier = ev.primaryBarrier;
        nextSession.secondaryBarrier = ev.secondaryBarrier;
        nextSession.diagnosisConfidence = ev.confidence;
        nextSession.activeProbeQuestionId = undefined;

        if (ev.shouldContinueProbing) {
          const picked = selectNextProbe(
            nextBelief,
            probePool.map((q) => q.variantType),
            learner?.priorSchoolLang ?? "te"
          );
          const nextQ = probePool.find((q) => q.variantType === picked);
          if (nextQ) {
            nextActiveQ = nextQ;
            nextSession.activeProbeQuestionId = nextQ.id;
            setActiveQuestion(nextQ);
            nextSession.status = "probing";
          } else {
            nextSession.status = "needs_teacher_review";
            nextSession.diagnosisStatus = "ambiguous";
            createdReview = {
              id: safeId("rev_off"),
              sessionId: session.id,
              questionId: session.baseQuestionId,
              triggerReason: "ambiguous_evidence",
              studentNote: "Exhausted available offline probes before reaching high certainty.",
              status: "pending",
              createdAt: nowIso,
            };
          }
        } else if (ev.needsTeacherReview) {
          nextSession.status = "needs_teacher_review";
          createdReview = {
            id: safeId("rev_off"),
            sessionId: session.id,
            questionId: session.baseQuestionId,
            triggerReason: "ambiguous_evidence",
            studentNote: ev.reasonEn,
            status: "pending",
            createdAt: nowIso,
          };
          setLeftTab("evidence");
        } else if (ev.primaryBarrier) {
          const intContent = CURATED_INTERVENTIONS[ev.primaryBarrier];
          nextIntervention = {
            id: safeId("int_off"),
            sessionId: session.id,
            barrierType: ev.primaryBarrier,
            content: { ...intContent, generationOrigin: "offline_cache" },
            citedChunkIds: [],
            generationOrigin: "offline_cache",
          };
          nextReassessmentQ =
            allQuestions.find((q) => q.role === "reassessment") ?? allQuestions[0] ?? null;
          setIntervention(nextIntervention);
          setReassessmentQ(nextReassessmentQ);
          nextSession.interventionType = ev.primaryBarrier;
          nextSession.reassessmentQuestionId = nextReassessmentQ?.id;
          nextSession.status = "intervention";
          setLeftTab("evidence");
        }
      } else {
        nextSession.reassessmentCorrect = isCorrect;
        nextEvidence.push({
          id: safeId("ev_off"),
          source: "reassessment",
          summaryEn: isCorrect
            ? `Solved fresh unhinted English problem (${selOptObj?.labelEn ?? selectedOpt}) independently.`
            : `Missed fresh unhinted English problem (${selOptObj?.labelEn ?? selectedOpt}).`,
          quote: reasoning.trim() || undefined,
          effect: isCorrect
            ? "Independent transfer verified for this concept."
            : "Re-opening diagnosis — lowering confidence in previous barrier hypothesis.",
        });

        if (learner) {
          const curDna = await getLocalDnaForLearner(learner.id);
          dnaUpdates = computeDnaUpdates(
            curDna,
            learner.id,
            session.id,
            session.primaryBarrier,
            isCorrect,
            false
          );
        }

        if (isCorrect) {
          nextSession.status = "completed";
          nextSession.completedAt = nowIso;
        } else if (session.retryCycle < 1 && session.primaryBarrier) {
          nextBelief = decayBarrierAfterFailedReassessment(
            session.beliefState,
            session.primaryBarrier
          );
          const topAfterDecay = rankBarriers(nextBelief.current)[0];
          const nextBarrier: BarrierType = topAfterDecay.barrier;
          nextSession.retryCycle = session.retryCycle + 1;
          nextSession.primaryBarrier = nextBarrier;
          nextSession.diagnosisStatus = "tentative";
          nextSession.diagnosisConfidence = topAfterDecay.prob;
          nextSession.interventionType = nextBarrier;

          const baseInt = CURATED_INTERVENTIONS[nextBarrier];
          nextIntervention = {
            id: safeId("int_off"),
            sessionId: session.id,
            barrierType: nextBarrier,
            content: {
              ...baseInt,
              whySelectedEn: `The fresh reassessment item was missed after ${session.primaryBarrier} support. Lowered confidence in ${session.primaryBarrier} and pivoted to ${nextBarrier}.`,
              generationOrigin: "offline_cache",
            },
            citedChunkIds: [],
            generationOrigin: "offline_cache",
          };
          nextReassessmentQ =
            allQuestions.find((q) => q.role === "reassessment" && q.id !== activeQuestion.id) ??
            allQuestions.find((q) => q.role === "reassessment") ??
            allQuestions[0] ??
            null;
          nextSession.reassessmentQuestionId = nextReassessmentQ?.id;
          nextSession.status = "intervention";
          setIntervention(nextIntervention);
          setReassessmentQ(nextReassessmentQ);
        } else {
          nextSession.status = "needs_teacher_review";
          nextSession.diagnosisStatus = "ambiguous";
          createdReview = {
            id: safeId("rev_off"),
            sessionId: session.id,
            questionId: nextSession.reassessmentQuestionId,
            triggerReason: "reassessment_failed",
            studentNote: "Missed fresh equivalent English problem even after alternate intervention (offline). Human review requested.",
            status: "pending",
            createdAt: nowIso,
          };
        }
      }

      nextSession.beliefState = nextBelief;
      nextSession.evidenceSummary = nextEvidence;
      const offAttempt: AttemptEvent = {
        id: safeId("att_off"),
        idempotencyKey: payload.idempotencyKey,
        sessionId: session.id,
        questionId: activeQuestion.id,
        stage,
        probeNumber: stage === "probe" ? nextBelief.probesCompleted : undefined,
        variantType: activeQuestion.variantType,
        selectedOptionId: selectedOpt,
        isCorrect,
        errorSignature: errSig,
        confidenceRating: confidence,
        reasoningText: reasoning.trim() || undefined,
        reasoningLang,
        extractedCues: cues,
        timeSpentMs: payload.timeSpentMs,
        inputMode: lastInputMode,
        servedOffline: true,
        priorBelief: prior,
        posteriorBelief: nextBelief.current,
        createdAt: nowIso,
      };
      const nextAttempts = [...attempts, offAttempt];

      await queueOfflineSession(nextSession);
      await queueOfflineAttempt(offAttempt);
      if (nextIntervention && (nextSession.status === "intervention" || nextSession.status === "needs_teacher_review")) {
        await queueOfflineIntervention(nextIntervention);
      }
      if (dnaUpdates) await queueOfflineDnaBatch(dnaUpdates);
      if (createdReview) await queueOfflineReview(createdReview);

      if (["completed", "needs_teacher_review"].includes(nextSession.status) && learner && lesson) {
        await clearOfflineActiveSession(learner.id, lesson.id);
      } else {
        await saveOfflineActiveSession({
          session: nextSession,
          attempts: nextAttempts,
          activeQuestionId: nextActiveQ.id,
          intervention: nextIntervention,
          reassessmentQuestionId: nextReassessmentQ?.id ?? null,
        });
      }

      await refreshQueueCount();
      setAttempts(nextAttempts);
      setSession(nextSession);
      setSelectedOpt("");
      setReasoning("");
      setResumedBanner(false);
      startTimeRef.current = Date.now();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not submit attempt.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReadPassage = (chunk: DocumentChunk, mode: "en" | "te") => {
    const text = mode === "te" ? chunk.contentLocalized.te ?? chunk.contentEn : chunk.contentEn;
    const res = speech.speak(text, mode === "te" ? "te-IN" : "en-IN");
    setAudioNotice(res.note ?? null);
  };

  const handleChallenge = async (note: string) => {
    if (!session) return;
    const updatedSession: DiagnosticSession = { ...session, status: "needs_teacher_review" };
    if (isOnline && !offlineSource) {
      await fetch(`/api/sessions/${session.id}/challenge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentNote: note }),
      });
    } else {
      await queueOfflineSession(updatedSession);
      await queueOfflineReview({
        id: safeId("rev_off"),
        sessionId: session.id,
        questionId: session.baseQuestionId,
        triggerReason: "student_challenge",
        studentNote: note,
        status: "pending",
        createdAt: new Date().toISOString(),
      });
      if (learner && lesson) await clearOfflineActiveSession(learner.id, lesson.id);
      await refreshQueueCount();
    }
    setSession(updatedSession);
  };

  if (loading) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="vb-card p-8 space-y-3 animate-pulse">
          <div className="h-6 w-64 rounded" style={{ backgroundColor: "var(--vb-surface-muted)" }} />
          <div className="h-4 w-full rounded" style={{ backgroundColor: "var(--vb-surface-muted)" }} />
          <div className="h-4 w-3/4 rounded" style={{ backgroundColor: "var(--vb-surface-muted)" }} />
        </div>
      </main>
    );
  }

  if (errorMsg && !lesson) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-12 space-y-4">
        <h1 id="main-heading" tabIndex={-1} className="text-2xl font-editorial">
          Lesson Unavailable
        </h1>
        <p className="text-sm" style={{ color: "var(--vb-crimson)" }}>
          {errorMsg}
        </p>
        <Link href="/learn" className="vb-btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Back to Lessons
        </Link>
      </main>
    );
  }

  const stageLabel =
    session?.status === "baseline"
      ? "Step 1 · Baseline English Attempt"
      : session?.status === "probing"
        ? `Step 2 · Counterfactual Probe ${session.beliefState.probesCompleted + 1}`
        : session?.status === "intervention"
          ? "Step 3 · Personalised Intervention"
          : session?.status === "reassessing"
            ? "Step 4 · Fresh Unhinted Reassessment"
            : session?.status === "needs_teacher_review"
              ? "Escalated · Teacher Review"
              : "Step 5 · Before & After Summary";

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 w-full">
      {/* Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--vb-border)" }}>
        <div className="space-y-1">
          <Link href="/learn" className="text-xs font-semibold inline-flex items-center gap-1" style={{ color: "var(--vb-cobalt-action)" }}>
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            All Lessons
          </Link>
          <h1 id="main-heading" tabIndex={-1} className="text-2xl sm:text-3xl font-editorial leading-tight">
            {lesson?.titleEn}
          </h1>
          <p className="font-telugu text-sm" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
            {lesson?.titleTe} · <span className="font-mono-tech">{lesson?.chapterRef}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {offlineSource && (
            <span className="vb-badge" style={{ backgroundColor: "var(--vb-terracotta-soft)", color: "var(--vb-terracotta)" }}>
              Offline Pack Active
            </span>
          )}
          <button type="button" onClick={handleDownloadPack} className="vb-btn-secondary text-sm">
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{packSaved ? "Saved Offline" : "Save Offline"}</span>
          </button>
          {session && isOnline && !offlineSource && (
            <button type="button" onClick={() => setTutorOpen(true)} className="vb-btn-secondary text-sm">
              <MessageCircleQuestion className="w-4 h-4" aria-hidden="true" />
              <span>Ask Tutor</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile tab switcher */}
      <div className="lg:hidden flex gap-1 p-1 rounded-xl border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }} role="tablist">
        {(["task", "passage", "evidence"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={mobileTab === t}
            onClick={() => setMobileTab(t)}
            className="flex-1 py-2 rounded-lg text-sm font-semibold capitalize cursor-pointer"
            style={{
              backgroundColor: mobileTab === t ? "var(--vb-surface)" : "transparent",
              color: mobileTab === t ? "var(--vb-cobalt-action)" : "var(--vb-ink-muted)",
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Split-pane Studio */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANE: Source Passage OR Evidence & Beliefs */}
        <aside
          className={`lg:col-span-5 space-y-4 ${mobileTab === "task" ? "hidden lg:block" : "block"}`}
          aria-label="Course material and diagnostic evidence"
        >
          <div className="hidden lg:flex gap-1 p-1 rounded-xl border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === "passage"}
              onClick={() => setLeftTab("passage")}
              className="flex-1 py-2 rounded-lg text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: leftTab === "passage" ? "var(--vb-surface)" : "transparent",
                color: leftTab === "passage" ? "var(--vb-cobalt-action)" : "var(--vb-ink-muted)",
              }}
            >
              Source Passage
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === "evidence"}
              onClick={() => setLeftTab("evidence")}
              className="flex-1 py-2 rounded-lg text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: leftTab === "evidence" ? "var(--vb-surface)" : "transparent",
                color: leftTab === "evidence" ? "var(--vb-cobalt-action)" : "var(--vb-ink-muted)",
              }}
            >
              Evidence &amp; Beliefs ({session?.beliefState.probesCompleted ?? 0})
            </button>
          </div>

          {/* Passage View */}
          {(mobileTab === "passage" || (mobileTab !== "evidence" && leftTab === "passage")) && (
            <div className="vb-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: "var(--vb-ink-muted)" }}>
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  {material?.title.slice(0, 42)}…
                </span>
                <div className="flex flex-wrap gap-1 text-xs" role="group" aria-label="Reading mode">
                  {(
                    [
                      ["te", "తెలుగు + EN terms"],
                      ["bilingual", "Side-by-side"],
                      ["en", "EN Exam Mode"],
                    ] as const
                  ).map(([code, lbl]) => (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={passageLang === code}
                      onClick={() => setPassageLang(code)}
                      className="px-2 py-1 rounded border cursor-pointer font-medium"
                      style={{
                        backgroundColor: passageLang === code ? "var(--vb-cobalt-soft)" : "transparent",
                        borderColor: passageLang === code ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                        color: passageLang === code ? "var(--vb-cobalt-action)" : "var(--vb-ink-muted)",
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {audioNotice && (
                <div className="text-xs p-2.5 rounded-lg border" style={{ backgroundColor: "var(--vb-amber-soft)", color: "var(--vb-amber)", borderColor: "var(--vb-amber)" }}>
                  {audioNotice}
                </div>
              )}

              {prefs.captionsEnabled && speech.captionText && (
                <div className="text-xs p-2.5 rounded-lg border" style={{ backgroundColor: "var(--vb-surface-muted)", borderColor: "var(--vb-border)" }}>
                  <strong>Caption:</strong> {speech.captionText.slice(0, 180)}…
                </div>
              )}

              <div className="space-y-4">
                {chunks.slice(0, 2).map((chunk) => (
                  <article key={chunk.id} className="space-y-2 pb-4 border-b last:border-b-0 last:pb-0" style={{ borderColor: "var(--vb-border)" }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-xs px-2 py-0.5 rounded" style={{ backgroundColor: "var(--vb-cobalt-soft)", color: "var(--vb-cobalt-action)" }}>
                        {chunk.chapter} · {chunk.section} · {chunk.pageLabel}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => (speech.speaking ? speech.stop() : handleReadPassage(chunk, "en"))}
                          className="p-1.5 rounded border cursor-pointer"
                          style={{ borderColor: "var(--vb-border)" }}
                          aria-label={`Listen to ${chunk.heading} in English`}
                        >
                          {speech.speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReadPassage(chunk, "te")}
                          className="px-1.5 py-1 rounded border text-[11px] font-telugu cursor-pointer"
                          style={{ borderColor: "var(--vb-border)" }}
                          aria-label={`Listen to ${chunk.heading} in Telugu`}
                        >
                          తె
                        </button>
                      </div>
                    </div>
                    <h2 className="font-semibold text-base">{chunk.heading}</h2>
                    {passageLang === "te" && chunk.contentLocalized.te && (
                      <>
                        <p className="text-sm font-telugu leading-relaxed p-2.5 rounded-lg" lang="te" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                          {chunk.contentLocalized.te}
                        </p>
                        <div className="flex flex-wrap gap-1 text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                          {chunk.conceptTags.map((t) => (
                            <span key={t} className="px-1.5 py-0.5 rounded border" style={{ borderColor: "var(--vb-border)" }}>
                              {t.replace(/_/g, " ")}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                    {passageLang === "bilingual" && (
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <p className="text-sm leading-relaxed">
                          <ClickableBilingualText text={chunk.contentEn} glossary={glossary} />
                        </p>
                        {chunk.contentLocalized.te && (
                          <p className="text-sm font-telugu leading-relaxed p-2.5 rounded-lg" lang="te" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                            {chunk.contentLocalized.te}
                          </p>
                        )}
                      </div>
                    )}
                    {passageLang === "en" && (
                      <p className="text-sm leading-relaxed">
                        <ClickableBilingualText text={chunk.contentEn} glossary={glossary} />
                      </p>
                    )}
                  </article>
                ))}
              </div>

              {/* Compact glossary strip */}
              <div className="pt-2 space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
                  Key Terms (Draft pending native review)
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {glossary.slice(0, 6).map((g) => (
                    <span
                      key={g.id}
                      className="text-xs px-2 py-1 rounded-md border"
                      style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}
                    >
                      <strong>{g.termEn}</strong> ·{" "}
                      <span className="font-telugu" lang="te">{g.termTe.split(" ")[0]}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Evidence & Beliefs View */}
          {(mobileTab === "evidence" || (mobileTab !== "passage" && leftTab === "evidence")) && session && (
            <div className="vb-card p-5 space-y-5">
              <BeliefStateBars
                belief={session.beliefState.current}
                diagnosisStatus={session.diagnosisStatus}
                primaryBarrier={session.primaryBarrier}
                probesCompleted={session.beliefState.probesCompleted}
              />

              <WhyThisDiagnosis session={session} attempts={attempts} />

              <div className="space-y-2 border-t pt-4" style={{ borderColor: "var(--vb-border)" }}>
                <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
                  Observable Evidence Trail (No Hidden Reasoning)
                </h3>
                {session.evidenceSummary.length === 0 ? (
                  <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                    Submit your baseline attempt first. VidyaBridge never assigns a barrier from zero evidence or a single wrong answer.
                  </p>
                ) : (
                  <ol className="space-y-2 text-xs">
                    {session.evidenceSummary.map((ev) => (
                      <li key={ev.id} className="p-2.5 rounded-lg border space-y-1" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}>
                        <div className="font-semibold">{ev.summaryEn}</div>
                        {ev.quote && (
                          <div className="italic" style={{ color: "var(--vb-ink-muted)" }}>“{ev.quote}”</div>
                        )}
                        <div style={{ color: "var(--vb-cobalt-action)" }}>{ev.effect}</div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT PANE: Active Studio Task */}
        <section
          className={`lg:col-span-7 vb-card p-5 sm:p-7 space-y-6 ${mobileTab !== "task" ? "hidden lg:block" : "block"}`}
          aria-label="Active learning task"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--vb-border)" }}>
            <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-cobalt-action)" }}>
              {stageLabel}
            </span>
            {session?.dataOrigin === "demo_persona" && (
              <span className="vb-badge" style={{ backgroundColor: "var(--vb-amber-soft)", color: "var(--vb-amber)" }}>
                Demo Persona
              </span>
            )}
          </div>

          {resumedBanner && session && (
            <div
              className="p-3 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: "var(--vb-cobalt-soft)",
                borderColor: "var(--vb-cobalt-action)",
                color: "var(--vb-cobalt-action)",
              }}
            >
              <span>
                <strong>Resumed your active session</strong> ({attempts.length} previous attempt{attempts.length === 1 ? "" : "s"} restored).
              </span>
              <button
                type="button"
                onClick={() => lesson && learner && void initFreshSession(lesson, allQuestions, learner.id, offlineSource)}
                className="underline font-semibold cursor-pointer"
              >
                Start Fresh Instead
              </button>
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="p-3 rounded-lg border text-sm" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)", borderColor: "var(--vb-crimson)" }}>
              {errorMsg}
            </div>
          )}

          {/* BASELINE, PROBE, OR REASSESSMENT FORM */}
          {session && activeQuestion && ["baseline", "probing", "reassessing"].includes(session.status) && (
            <form onSubmit={handleSubmitAttempt} className="space-y-5">
              {/* Controlled single-change banner for probes */}
              {session.status === "probing" && VARIANT_LABELS[activeQuestion.variantType] && (
                <div
                  className="p-3.5 rounded-lg border text-sm space-y-1"
                  style={{
                    backgroundColor: "var(--vb-terracotta-soft)",
                    borderColor: "var(--vb-terracotta)",
                  }}
                >
                  <strong style={{ color: "var(--vb-terracotta)" }}>
                    Counterfactual Probe: {VARIANT_LABELS[activeQuestion.variantType].labelEn}
                  </strong>
                  <p className="text-xs" style={{ color: "var(--vb-ink)" }}>
                    {VARIANT_LABELS[activeQuestion.variantType].singleChange}
                  </p>
                </div>
              )}

              {session.status === "reassessing" && (
                <div className="p-3 rounded-lg border text-xs font-semibold" style={{ backgroundColor: "var(--vb-cobalt-soft)", borderColor: "var(--vb-cobalt-action)", color: "var(--vb-cobalt-action)" }}>
                  Independent Check: Fresh numbers · English only · Zero hints or diagrams
                </div>
              )}

              {/* Question Stem */}
              <div className="space-y-3">
                {activeQuestion.variantType === "telugu_parallel" && activeQuestion.stemLocalized.te ? (
                  <p className="font-telugu text-lg sm:text-xl font-medium leading-relaxed" lang="te">
                    {activeQuestion.stemLocalized.te}
                  </p>
                ) : (
                  <p className="font-editorial text-lg sm:text-xl leading-snug">
                    {activeQuestion.stemEn}
                  </p>
                )}

                {/* Glossary Scaffold inline glosses ONLY (syntax untouched!) */}
                {activeQuestion.variantType === "glossary_scaffold" && activeQuestion.glossaryGlosses.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {activeQuestion.glossaryGlosses.map((g) => (
                      <span
                        key={g.termEn}
                        className="px-2.5 py-1 rounded-lg border text-xs"
                        style={{ backgroundColor: "var(--vb-amber-soft)", borderColor: "#B45309", color: "#78350F" }}
                      >
                        <strong>{g.termEn}</strong> ={" "}
                        <span className="font-telugu font-semibold" lang="te">{g.termTe}</span>
                        {g.shortHintTe ? ` (${g.shortHintTe})` : ""}
                      </span>
                    ))}
                  </div>
                )}

                {/* Visual Free-Body Diagram for VISUAL_FBD probe */}
                {activeQuestion.variantType === "visual_fbd" && activeQuestion.diagramSpec && (
                  <FreeBodyDiagram spec={activeQuestion.diagramSpec} />
                )}

                {/* Step Decomposition prompts */}
                {activeQuestion.variantType === "step_decomposed" && activeQuestion.stepPrompts && (
                  <ol className="vb-card-muted p-3.5 text-sm space-y-1.5 list-decimal list-inside">
                    {activeQuestion.stepPrompts.map((s) => (
                      <li key={s.step}>
                        {s.promptEn}
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* MCQ Choices (keyboard 1-4 supported) */}
              <fieldset className="space-y-2.5">
                <legend className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
                  Choose your answer (keys 1–{activeQuestion.options.length})
                </legend>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {activeQuestion.options.map((opt, idx) => {
                    const active = selectedOpt === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className="flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors"
                        style={{
                          borderColor: active ? "var(--vb-cobalt-action)" : "var(--vb-border-strong)",
                          backgroundColor: active ? "var(--vb-cobalt-soft)" : "var(--vb-surface)",
                        }}
                      >
                        <input
                          type="radio"
                          name="mcq-option"
                          value={opt.id}
                          checked={active}
                          onChange={() => {
                            setSelectedOpt(opt.id);
                            setLastInputMode("pointer");
                          }}
                          className="mt-1 w-4 h-4 shrink-0"
                        />
                        <div className="text-sm space-y-0.5">
                          <span className="font-mono-tech text-xs opacity-60 mr-1.5">[{idx + 1}]</span>
                          <span className="font-semibold">
                            {activeQuestion.variantType === "telugu_parallel" && opt.labelTe
                              ? opt.labelTe
                              : opt.labelEn}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {/* Confidence + optional reasoning (text or voice STT) */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="confidence-select" className="text-xs font-semibold block">
                    How confident are you? ({confidence}/5)
                  </label>
                  <input
                    id="confidence-select"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={confidence}
                    onChange={(e) => setConfidence(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                    className="w-full"
                  />
                  <div className="flex justify-between text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                    <span>Guessing</span>
                    <span>Very sure</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      aria-pressed={confidence === 1}
                      onClick={() => {
                        setConfidence(1);
                        setReasoning((r) => (r.trim() ? r : "I guessed"));
                      }}
                      className="px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                      style={{
                        borderColor: confidence === 1 ? "var(--vb-amber)" : "var(--vb-border)",
                        backgroundColor: confidence === 1 ? "var(--vb-amber-soft)" : "var(--vb-surface)",
                        color: confidence === 1 ? "#78350F" : "var(--vb-ink-muted)",
                      }}
                    >
                      I guessed
                    </button>
                    <button
                      type="button"
                      aria-pressed={confidence === 2}
                      onClick={() => {
                        setConfidence(2);
                        setReasoning((r) => (r.trim() ? r : "I am not sure"));
                      }}
                      className="px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                      style={{
                        borderColor: confidence === 2 ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                        backgroundColor: confidence === 2 ? "var(--vb-cobalt-soft)" : "var(--vb-surface)",
                        color: confidence === 2 ? "var(--vb-cobalt-action)" : "var(--vb-ink-muted)",
                      }}
                    >
                      I am not sure
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="reasoning-box" className="text-xs font-semibold">
                      Briefly explain why (optional · EN / తెలుగు)
                    </label>
                    {speech.hasStt && (
                      <button
                        type="button"
                        onClick={() => {
                          if (speech.listening) {
                            speech.stopListening();
                          } else {
                            setLastInputMode("voice");
                            speech.startListening(
                              reasoningLang === "te" ? "te-IN" : "en-IN",
                              (text) => setReasoning((prev) => `${prev} ${text}`.trim())
                            );
                          }
                        }}
                        className="text-xs inline-flex items-center gap-1 px-2 py-0.5 rounded border cursor-pointer"
                        style={{ borderColor: "var(--vb-border-strong)" }}
                      >
                        {speech.listening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                        {speech.listening ? "Stop" : "Voice"}
                      </button>
                    )}
                  </div>
                  <textarea
                    id="reasoning-box"
                    rows={2}
                    value={reasoning}
                    onChange={(e) => {
                      setReasoning(e.target.value);
                      setReasoningLang(/[\u0C00-\u0C7F]/.test(e.target.value) ? "mixed" : "en");
                    }}
                    placeholder="e.g., I didn't know what 'net force' meant / రెండు బలాలు కలిపాను"
                    className="w-full rounded-lg border p-2 text-sm"
                    style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
                  />
                </div>
              </div>

              {/* Deterministic Physics Verifier Log */}
              <VerifierInspector
                status={activeQuestion.verifierStatus}
                log={activeQuestion.verifierLog}
                origin={activeQuestion.generationOrigin}
              />

              <div className="flex justify-end">
                <button type="submit" disabled={!selectedOpt || submitting} className="vb-btn-primary">
                  <span>{submitting ? "Checking…" : "Submit Answer"}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}

          {/* INTERVENTION STAGE */}
          {session?.status === "intervention" && intervention && (
            <InterventionPanel
              content={intervention.content}
              onContinueToReassessment={() => {
                if (reassessmentQ) {
                  const nextSess: DiagnosticSession = { ...session, status: "reassessing" };
                  setActiveQuestion(reassessmentQ);
                  setSelectedOpt("");
                  setReasoning("");
                  startTimeRef.current = Date.now();
                  setSession(nextSess);
                  if (offlineSource || !isOnline) {
                    void saveOfflineActiveSession({
                      session: nextSess,
                      attempts,
                      activeQuestionId: reassessmentQ.id,
                      intervention,
                      reassessmentQuestionId: reassessmentQ.id,
                    });
                  }
                  announce("Fresh unhinted English reassessment ready.");
                }
              }}
              onChallengeDiagnosis={handleChallenge}
            />
          )}

          {/* AMBIGUOUS / TEACHER REVIEW ESCALATION */}
          {session?.status === "needs_teacher_review" && (
            <div className="space-y-5">
              <div className="p-5 rounded-xl border space-y-2" style={{ backgroundColor: "var(--vb-crimson-soft)", borderColor: "var(--vb-crimson)" }}>
                <h2 className="text-lg font-semibold flex items-center gap-2" style={{ color: "var(--vb-crimson)" }}>
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                  Mixed Evidence — Escalated to Teacher Review
                </h2>
                <p className="text-sm" style={{ color: "var(--vb-ink)" }}>
                  VidyaBridge refused to force a single label because your responses sent conflicting signals (for example, solving one variant yet missing another check). A human educator can review your attempt trail in the Teacher Dashboard and assign the right support.
                </p>
              </div>
              {session.primaryBarrier && (
                <div className="text-sm flex items-center gap-2">
                  <span>Top tentative candidate:</span>
                  <span className="vb-badge" style={{ backgroundColor: BARRIER_META[session.primaryBarrier].bgTint, color: BARRIER_META[session.primaryBarrier].color }}>
                    <BarrierIcon barrier={session.primaryBarrier} className="w-3.5 h-3.5" />
                    {BARRIER_META[session.primaryBarrier].labelEn}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <Link href="/teacher" className="vb-btn-primary">Open Teacher Review Queue</Link>
                <button
                  type="button"
                  onClick={() => lesson && learner && void initFreshSession(lesson, allQuestions, learner.id, offlineSource)}
                  className="vb-btn-secondary"
                >
                  Start New Session
                </button>
              </div>
            </div>
          )}

          {/* COMPLETED BEFORE/AFTER */}
          {session?.status === "completed" && (
            <BeforeAfterCard
              session={session}
              attempts={attempts}
              onRestart={() => lesson && learner && void initFreshSession(lesson, allQuestions, learner.id, offlineSource)}
            />
          )}
        </section>
      </div>

      {/* Section 10: Voice / Text Teach It Back */}
      <TeachItBack />

      {session && (
        <TutorDrawer
          key={session.id}
          open={tutorOpen}
          onClose={() => setTutorOpen(false)}
          sessionId={session.id}
          initialMessages={tutorMessages}
        />
      )}
    </main>
  );
}
