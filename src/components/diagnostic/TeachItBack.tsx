"use client";

import React, { useState } from "react";
import { CheckCircle2, Mic, MicOff, MessageSquare, AlertTriangle } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { useSpeech } from "@/lib/speech/useSpeech";
import type { TeachBackEvaluation } from "@/types/domain";

export function TeachItBack() {
  const { prefs, announce } = useApp();
  const speech = useSpeech(prefs.ttsRate);

  const [transcript, setTranscript] = useState("");
  const [inputMode, setInputMode] = useState<"text" | "voice">("text");
  const [voiceLang, setVoiceLang] = useState<"en-IN" | "te-IN">("en-IN");
  const [voiceConsent, setVoiceConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<TeachBackEvaluation | null>(null);

  const handleVoiceToggle = () => {
    if (!voiceConsent) {
      setError("Please confirm voice processing consent before using the microphone.");
      return;
    }
    setError(null);
    if (speech.listening) {
      speech.stopListening();
    } else {
      setInputMode("voice");
      speech.startListening(voiceLang, (text) => {
        setTranscript((prev) => `${prev} ${text}`.trim());
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (transcript.trim().length < 5) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/teach-back", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: transcript.trim(),
          inputMode,
          voiceConsentConfirmed: inputMode === "voice" ? voiceConsent : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Evaluation failed.");
      setEvaluation(data.evaluation);
      announce("Teach It Back feedback ready.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not evaluate explanation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="vb-card p-5 sm:p-6 space-y-4">
      <div className="space-y-1">
        <h3 className="font-editorial text-xl font-medium flex items-center gap-2">
          <MessageSquare className="w-5 h-5" style={{ color: "var(--vb-terracotta)" }} aria-hidden="true" />
          <span>Teach It Back (EN / తెలుగు / Mixed)</span>
        </h3>
        <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
          “Imagine you are teaching Newton’s Second Law to a friend. Explain what happens when the same force is applied to a heavier object.”
        </p>
        <p className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-terracotta)" }}>
          ఒకే బలాన్ని బరువైన వస్తువుపై ప్రయోగిస్తే ఏమవుతుందో మీ స్నేహితుడికి మీ సొంత మాటల్లో వివరించండి.
        </p>
      </div>

      {/* Consent & voice controls */}
      <div className="vb-card-muted p-3.5 space-y-2.5 text-xs">
        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={voiceConsent}
            onChange={(e) => { setVoiceConsent(e.target.checked); setError(null); }}
            className="mt-0.5 w-4 h-4"
          />
          <span>
            <strong>Voice consent (optional):</strong> Process my speech locally via browser speech recognition to fill the editable text box below. <strong>No raw audio is recorded or stored.</strong>
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          {speech.hasStt ? (
            <>
              <select
                aria-label="Voice recognition language"
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as "en-IN" | "te-IN")}
                className="rounded border px-2 py-1 text-xs"
                style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
              >
                <option value="en-IN">English (India)</option>
                <option value="te-IN">Telugu (తెలుగు)</option>
              </select>
              <button
                type="button"
                onClick={handleVoiceToggle}
                className="vb-btn-secondary text-xs min-h-8 py-1 px-3"
              >
                {speech.listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{speech.listening ? "Stop Mic" : "Speak Explanation"}</span>
              </button>
            </>
          ) : (
            <span style={{ color: "var(--vb-ink-muted)" }}>
              Voice recognition is unavailable in this browser — type directly below in English, Telugu, or mixed.
            </span>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <label htmlFor="teach-back-transcript" className="text-xs font-semibold block">
          Editable transcript / explanation (edit freely before submitting)
        </label>
        <textarea
          id="teach-back-transcript"
          rows={3}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="e.g., Same force on heavier autorickshaw gives smaller acceleration because mass resists motion (a = F/m) / బరువు పెరిగితే త్వరణం తగ్గుతుంది."
          className="w-full rounded-lg border p-3 text-sm"
          style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
          required
        />
        {error && (
          <p role="alert" className="text-xs font-medium" style={{ color: "var(--vb-crimson)" }}>
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
            Accents, grammar &amp; English fluency are never penalized.
          </span>
          <button type="submit" disabled={submitting || transcript.trim().length < 5} className="vb-btn-primary text-sm">
            {submitting ? "Evaluating…" : "Check My Explanation"}
          </button>
        </div>
      </form>

      {evaluation && (
        <div className="space-y-3 pt-3 border-t text-sm" style={{ borderColor: "var(--vb-border)" }}>
          {evaluation.speechUncertaintyNote && (
            <div className="p-2.5 rounded-lg border text-xs flex items-start gap-2" style={{ backgroundColor: "var(--vb-amber-soft)", borderColor: "var(--vb-amber)", color: "#78350F" }}>
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{evaluation.speechUncertaintyNote}</span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="vb-card-muted p-3 space-y-1">
              <strong style={{ color: "var(--vb-sage)" }}>Key concepts mentioned ({evaluation.conceptsMentioned.length})</strong>
              {evaluation.conceptsMentioned.length === 0 ? (
                <p style={{ color: "var(--vb-ink-muted)" }}>Try naming force, mass, or acceleration.</p>
              ) : (
                <ul className="list-disc list-inside space-y-0.5">
                  {evaluation.conceptsMentioned.map((c) => <li key={c}>{c}</li>)}
                </ul>
              )}
            </div>
            <div className="vb-card-muted p-3 space-y-1">
              <strong style={{ color: "var(--vb-cobalt-action)" }}>Missing relationships ({evaluation.missingRelationships.length})</strong>
              {evaluation.missingRelationships.length === 0 ? (
                <p className="flex items-center gap-1" style={{ color: "var(--vb-sage)" }}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Core inverse relationship covered!
                </p>
              ) : (
                <ul className="list-disc list-inside space-y-0.5">
                  {evaluation.missingRelationships.map((m) => <li key={m}>{m}</li>)}
                </ul>
              )}
            </div>
          </div>

          {evaluation.correctReasoning.length > 0 && (
            <div className="p-3 rounded-lg text-xs" style={{ backgroundColor: "var(--vb-sage-soft)", color: "var(--vb-sage)" }}>
              <strong>Correct reasoning:</strong> {evaluation.correctReasoning.join(" ")}
            </div>
          )}
          {evaluation.possibleMisconceptions.length > 0 && (
            <div className="p-3 rounded-lg text-xs" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
              <strong>Possible misconception:</strong> {evaluation.possibleMisconceptions.join(" ")}
            </div>
          )}
          <div className="text-xs space-y-1 vb-paper-margin">
            <p><strong>Next polish:</strong> {evaluation.suggestedImprovementEn}</p>
            <p className="font-telugu" lang="te" style={{ color: "var(--vb-ink-muted)" }}>{evaluation.suggestedImprovementTe}</p>
          </div>
        </div>
      )}
    </section>
  );
}
