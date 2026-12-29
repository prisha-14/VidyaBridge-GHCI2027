"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, UserPlus } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import type { Learner } from "@/types/domain";

export default function OnboardingPage() {
  const router = useRouter();
  const { learner, setActiveLearner, prefs, updatePrefs, systemStatus } = useApp();
  const [learners, setLearners] = useState<Learner[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [priorLang, setPriorLang] = useState<"te" | "en" | "bilingual" | "other">("te");
  const [supportLang, setSupportLang] = useState<"te" | "en" | "bilingual">("bilingual");
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/learners")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { learners?: Learner[] } | null) => {
        if (d?.learners) setLearners(d.learners);
      })
      .catch(() => {});
  }, []);

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/learners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          role: "student",
          priorSchoolLang: priorLang,
          preferredSupportLang: supportLang,
          shareAnonymizedConsent: consent,
          accessibilityPrefs: prefs,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { learner: Learner };
        setActiveLearner(data.learner);
        setLearners((prev) => [...prev, data.learner]);
        router.push("/learn/lesson_newton_2nd");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 w-full">
      <div className="space-y-2">
        <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
          Profile &amp; Preferences
        </p>
        <h1 id="main-heading" tabIndex={-1} className="font-heading font-extrabold text-[2rem] sm:text-[2.5rem] leading-tight">
          Set up your learning profile
        </h1>
        <p className="text-[16px]" style={{ color: "var(--vb-ink-muted)" }}>
          Create your own profile to save lessons and Learning DNA separately from demo walkthroughs, or switch anytime.
        </p>
      </div>

      {/* Subtle status card */}
      {systemStatus && (
        <div className="rounded-2xl px-4 py-3 text-xs flex flex-wrap gap-x-6 gap-y-2 items-center" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-ink)" }}>
          <span>
            <strong>Tutoring:</strong>{" "}
            {systemStatus.geminiConfigured ? "Live bilingual AI connected" : "Verified offline-ready mode"}
          </span>
          <span>
            <strong>Storage:</strong>{" "}
            {systemStatus.storageMode === "supabase" ? "Cloud database synced" : "Local browser storage"}
          </span>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6 items-start">
        {/* Create Real Learner */}
        <form onSubmit={handleCreateProfile} className="vb-card p-6 space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            New Real Learner Profile
          </h2>

          <div className="space-y-1">
            <label htmlFor="display-name" className="text-sm font-semibold block">
              Name or alias
            </label>
            <input
              id="display-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g., Kavya"
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="prior-lang" className="text-sm font-semibold block">
              Prior schooling language
            </label>
            <select
              id="prior-lang"
              value={priorLang}
              onChange={(e) => setPriorLang(e.target.value as typeof priorLang)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
            >
              <option value="te">Telugu medium (తెలుగు మాధ్యమం)</option>
              <option value="bilingual">Bilingual (English + Telugu)</option>
              <option value="en">English medium</option>
              <option value="other">Other regional language</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="support-lang" className="text-sm font-semibold block">
              Preferred explanation support
            </label>
            <select
              id="support-lang"
              value={supportLang}
              onChange={(e) => setSupportLang(e.target.value as typeof supportLang)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
            >
              <option value="bilingual">Side-by-side English + తెలుగు</option>
              <option value="te">Telugu explanations with English terms</option>
              <option value="en">English only</option>
            </select>
          </div>

          <div className="space-y-2 pt-1">
            <span className="text-xs font-semibold block">Quick Reading Preferences</span>
            <div className="flex flex-wrap gap-2">
              {([100, 115, 130] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  aria-pressed={prefs.fontScale === sc}
                  onClick={() => void updatePrefs({ fontScale: sc })}
                  className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: prefs.fontScale === sc ? "var(--vb-cobalt-soft)" : "var(--vb-surface)",
                    borderColor: prefs.fontScale === sc ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                  }}
                >
                  Text {sc}%
                </button>
              ))}
              <button
                type="button"
                aria-pressed={prefs.highContrast}
                onClick={() => void updatePrefs({ highContrast: !prefs.highContrast })}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: prefs.highContrast ? "var(--vb-cobalt-soft)" : "var(--vb-surface)",
                  borderColor: prefs.highContrast ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                }}
              >
                High Contrast
              </button>
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs p-3 rounded-lg border cursor-pointer" style={{ borderColor: "var(--vb-border)" }}>
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 w-4 h-4"
            />
            <span>
              <strong>Optional consent:</strong> Share my anonymized barrier counts with the classroom Teacher Insights dashboard (name is never shown).
            </span>
          </label>

          <button type="submit" disabled={saving || !displayName.trim()} className="vb-btn-primary w-full">
            <span>{saving ? "Saving…" : "Save Profile & Start Lesson"}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        {/* Switch existing profiles */}
        <div className="vb-card p-6 space-y-4">
          <h2 className="text-lg font-semibold">Switch Active Profile</h2>
          <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
            Demo Personas are tagged <code>demo_persona</code> and isolated from Real Learner statistics.
          </p>
          <ul className="space-y-2">
            {learners.map((l) => {
              const active = learner?.id === l.id;
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => setActiveLearner(l)}
                    className="w-full text-left p-3 rounded-lg border flex items-center justify-between gap-2 cursor-pointer"
                    style={{
                      borderColor: active ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                      backgroundColor: active ? "var(--vb-cobalt-soft)" : "var(--vb-surface)",
                    }}
                  >
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-2">
                        {l.displayName}
                        {active && <CheckCircle2 className="w-4 h-4" style={{ color: "var(--vb-cobalt-action)" }} aria-hidden="true" />}
                      </div>
                      <div className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                        {l.role} · prior: {l.priorSchoolLang} · support: {l.preferredSupportLang}
                      </div>
                    </div>
                    <span
                      className="vb-badge shrink-0"
                      style={{
                        backgroundColor: l.dataOrigin === "real_learner" ? "var(--vb-sage-soft)" : "var(--vb-amber-soft)",
                        color: l.dataOrigin === "real_learner" ? "var(--vb-sage)" : "var(--vb-amber)",
                      }}
                    >
                      {l.dataOrigin === "real_learner" ? "Real" : "Demo"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={() => router.push("/learn")} className="vb-btn-secondary w-full">
            Skip to Learning Hub
          </button>
        </div>
      </div>
    </main>
  );
}
