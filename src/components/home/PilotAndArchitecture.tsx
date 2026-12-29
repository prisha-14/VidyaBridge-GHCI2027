"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronUp, Cpu, ShieldCheck, UserCheck } from "lucide-react";

const ARCH_STAGES = [
  { id: "material", title: "Learning Material", kind: "implemented", engine: "Source", detail: "OpenStax University Physics Vol. 1 Ch. 5 (CC BY 4.0) or user-uploaded PDFs (≤10 MB, ≤20 pages)." },
  { id: "extract", title: "Content Extraction", kind: "hybrid", engine: "GenAI + Deterministic", detail: "Gemini multimodal PDF extraction when GEMINI_API_KEY is configured; deterministic unpdf fallback otherwise." },
  { id: "graph", title: "Concept & Prerequisite Graph", kind: "implemented", engine: "Deterministic", detail: "Curated dependency graph linking Basic Maths → Vectors → Force & Direction → Net Force → Newton's 2nd Law → Applications." },
  { id: "variants", title: "Question Variant Generation", kind: "hybrid", engine: "GenAI + Curated", detail: "Generates single-factor counterfactual variants (Telugu parallel, glossary scaffold, simplified English) constrained by bilingual glossary." },
  { id: "verify", title: "Deterministic Physics Validation", kind: "implemented", engine: "Deterministic TS", detail: "Pure TypeScript checks mass, push/friction magnitudes, vector signs, SI units, and answer invariance. Rejects hallucinated math." },
  { id: "probes", title: "Controlled Diagnostic Checks", kind: "implemented", engine: "Deterministic", detail: "Expected Information Gain selects 1-factor probes while delaying corrective feedback until diagnosis completes." },
  { id: "bayes", title: "Bayesian Evidence Update", kind: "implemented", engine: "Deterministic TS", detail: "Explicit uniform prior (16.7% each) updated via transparent likelihood matrix; NLP reasoning cues hard-capped at ×1.4." },
  { id: "uncertainty", title: "Uncertainty & Escalation", kind: "implemented", engine: "Deterministic + Teacher", detail: "Mixed or low-margin evidence routes automatically to Teacher Review rather than forcing a single barrier label." },
  { id: "intervene", title: "Personalised Intervention", kind: "hybrid", engine: "RAG + Interactive", detail: "Retrieves cited chunks via Supabase pgvector, pairs interactive tools (Term Bridge, Physics Playground, FBD Builder) with Gemini copy." },
  { id: "reassess", title: "Independent Reassessment", kind: "implemented", engine: "Deterministic", detail: "Fresh integer-friendly English problem with zero hints. Missed reassessments lower confidence and re-probe prerequisites." },
  { id: "dna", title: "Learning DNA Update", kind: "implemented", engine: "Deterministic", detail: "Conservative updates with explicit sample counts (n). Real learner rows stay isolated from Demo Walkthrough personas." },
];

export function PilotAndArchitecture() {
  const [archOpen, setArchOpen] = useState(false);
  const [activeStageId, setActiveStageId] = useState<string>("verify");
  const activeStage = ARCH_STAGES.find((s) => s.id === activeStageId) ?? ARCH_STAGES[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 space-y-12">
      {/* Section 15: Impact & Proposed Pilot */}
      <section aria-labelledby="pilot-heading" className="vb-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2 max-w-[66ch]">
            <span
              className="vb-badge border"
              style={{ backgroundColor: "var(--vb-amber-soft)", color: "var(--vb-amber)", borderColor: "var(--vb-amber)" }}
            >
              Proposed Pilot · Future Study (Not Achieved Results)
            </span>
            <h2 id="pilot-heading" className="font-editorial text-3xl sm:text-4xl font-medium">
              How we will measure success
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
              No fabricated testimonials, scores, or efficacy claims appear in this prototype. Our Round 1 study plan evaluates VidyaBridge rigorously in a real classroom.
            </p>
          </div>
          <Link href="/teacher" className="vb-btn-secondary shrink-0 text-sm">
            <span>Inspect Real vs. Demo Filter</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div className="vb-card-muted p-4 space-y-1">
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Pilot Cohort (Proposed)</div>
            <div className="text-xl font-bold font-mono-tech">20–30 students</div>
            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>2 weeks · 1 physics chapter · Telugu &amp; English</p>
          </div>
          <div className="vb-card-muted p-4 space-y-1">
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Study Design</div>
            <div className="text-xl font-bold font-mono-tech">Pre / Post</div>
            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>VidyaBridge group vs. conventional multilingual AI tutor</p>
          </div>
          <div className="vb-card-muted p-4 space-y-1">
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Primary Target</div>
            <div className="text-xl font-bold font-mono-tech" style={{ color: "var(--vb-terracotta)" }}>+15 pp target</div>
            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>Greater comprehension gain than comparison group</p>
          </div>
          <div className="vb-card-muted p-4 space-y-1">
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--vb-ink-muted)" }}>Status</div>
            <div className="text-xl font-bold font-mono-tech" style={{ color: "var(--vb-cobalt-action)" }}>Planned</div>
            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>Not yet run with pilot learners</p>
          </div>
        </div>

        <div className="text-xs grid sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t" style={{ borderColor: "var(--vb-border)", color: "var(--vb-ink-muted)" }}>
          <span>• Agreement with teacher assessments</span>
          <span>• English terminology comprehension</span>
          <span>• Time to mastery &amp; reassessment</span>
          <span>• Learner confidence &amp; uncertainty rate</span>
        </div>
      </section>

      {/* Section 18: Optional Under the Hood Architecture */}
      <section aria-labelledby="arch-heading" className="vb-card overflow-hidden">
        <button
          type="button"
          onClick={() => setArchOpen((v) => !v)}
          aria-expanded={archOpen}
          className="w-full p-6 flex items-center justify-between gap-4 text-left cursor-pointer"
        >
          <div className="space-y-1">
            <span className="text-xs font-mono-tech uppercase" style={{ color: "var(--vb-cobalt-action)" }}>
              Optional Technical View
            </span>
            <h2 id="arch-heading" className="font-editorial text-2xl font-medium">
              Under the Hood — Actual Implemented Architecture
            </h2>
          </div>
          {archOpen ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
        </button>

        {archOpen && (
          <div className="px-6 pb-6 space-y-6 border-t pt-5" style={{ borderColor: "var(--vb-border)" }}>
            <div className="flex flex-wrap gap-2">
              {ARCH_STAGES.map((st, idx) => {
                const active = st.id === activeStageId;
                return (
                  <React.Fragment key={st.id}>
                    <button
                      type="button"
                      onClick={() => setActiveStageId(st.id)}
                      aria-pressed={active}
                      className="px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: active ? "var(--vb-cobalt-action)" : "var(--vb-surface-muted)",
                        color: active ? "#FFFFFF" : "var(--vb-ink)",
                        borderColor: active ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                      }}
                    >
                      {idx + 1}. {st.title}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>

            <div className="vb-card-muted p-4 space-y-1.5 vb-paper-margin">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{activeStage.title}</h3>
                <span className="vb-badge" style={{ backgroundColor: "var(--vb-sage-soft)", color: "var(--vb-sage)" }}>
                  {activeStage.engine} · Implemented
                </span>
              </div>
              <p className="text-sm leading-relaxed">{activeStage.detail}</p>
            </div>

            <div className="grid md:grid-cols-3 gap-4 text-xs leading-relaxed">
              <div className="p-4 rounded-xl border space-y-1.5" style={{ borderColor: "var(--vb-border)" }}>
                <div className="font-semibold flex items-center gap-1.5" style={{ color: "var(--vb-cobalt-action)" }}>
                  <Cpu className="w-4 h-4" aria-hidden="true" /> GenAI vs Deterministic
                </div>
                <p style={{ color: "var(--vb-ink-muted)" }}>
                  Gemini 2.5 Flash handles prose, bilingual explanations, PDF extraction, and RAG tutor replies. Pure TypeScript handles physics math, invariance verification, Bayesian updates, stopping rules, and DNA scoring.
                </p>
              </div>
              <div className="p-4 rounded-xl border space-y-1.5" style={{ borderColor: "var(--vb-border)" }}>
                <div className="font-semibold flex items-center gap-1.5" style={{ color: "var(--vb-sage)" }}>
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" /> Grounding &amp; Privacy
                </div>
                <p style={{ color: "var(--vb-ink-muted)" }}>
                  Supabase Postgres + <code>pgvector</code> (768-d embeddings) stores passages with RLS enabled (deny-all public; <code>service_role</code> server routes only). Real-learner classroom metrics require explicit consent.
                </p>
              </div>
              <div className="p-4 rounded-xl border space-y-1.5" style={{ borderColor: "var(--vb-border)" }}>
                <div className="font-semibold flex items-center gap-1.5" style={{ color: "var(--vb-terracotta)" }}>
                  <UserCheck className="w-4 h-4" aria-hidden="true" /> Planned (Not Yet Built)
                </div>
                <p style={{ color: "var(--vb-ink-muted)" }}>
                  Full SSO/Supabase Auth class rosters, cloud neural <code>te-IN</code> TTS fallback, Hindi/Tamil content packs, and empirical calibration of Bayesian likelihood priors from pilot data.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
