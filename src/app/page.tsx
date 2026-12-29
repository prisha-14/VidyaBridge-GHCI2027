import Link from "next/link";
import { ArrowRight, Atom, BookOpen, Compass, GitFork, ShieldCheck, WifiOff } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex-1">
      {/* Hero section — Warm Academic Editorial */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2">
              <span
                className="vb-badge border"
                style={{
                  backgroundColor: "var(--vb-terracotta-soft)",
                  color: "var(--vb-terracotta)",
                  borderColor: "color-mix(in srgb, var(--vb-terracotta) 35%, transparent)",
                }}
              >
                GHCI 2027 · Round 2 Prototype
              </span>
              <span
                className="vb-badge border"
                style={{
                  backgroundColor: "var(--vb-cobalt-soft)",
                  color: "var(--vb-cobalt-action)",
                  borderColor: "var(--vb-border)",
                }}
              >
                English ↔ తెలుగు · Newton’s Laws
              </span>
            </div>

            <h1
              id="main-heading"
              tabIndex={-1}
              className="font-editorial font-medium leading-[1.08] tracking-tight"
              style={{ fontSize: "clamp(2.35rem, 1.5rem + 3vw, 4.1rem)" }}
            >
              Same wrong answer.
              <br />
              <span style={{ color: "var(--vb-terracotta)" }}>Different reasons.</span>
            </h1>

            <p className="text-base sm:text-lg max-w-[60ch] leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
              Three engineering students solve the same English physics problem and get{" "}
              <strong className="font-mono-tech" style={{ color: "var(--vb-ink)" }}>8 m/s²</strong> — zero marks.
              Instead of guessing or dumping a generic translation, VidyaBridge’s{" "}
              <strong style={{ color: "var(--vb-ink)" }}>Counterfactual Learning Diagnostic Engine</strong>{" "}
              changes one factor at a time to uncover <em>why</em> each learner got stuck.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/compare" className="vb-btn-primary">
                <GitFork className="w-4 h-4" aria-hidden="true" />
                <span>Run 3-Student Live Demo</span>
              </Link>
              <Link href="/learn/lesson_newton_2nd" className="vb-btn-secondary">
                <span>Try as Student</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link href="/learn" className="vb-btn-secondary">
                <span>Browse Lessons &amp; PDF Upload</span>
              </Link>
            </div>
          </div>

          {/* Right column: Crisp textbook problem sheet */}
          <div className="lg:col-span-5">
            <article className="vb-card p-6 sm:p-7 space-y-5">
              <div className="flex items-center justify-between gap-2 text-xs font-mono-tech" style={{ color: "var(--vb-ink-muted)" }}>
                <span>OpenStax Ch. 5 · §5.3 · p. 201</span>
                <span className="inline-flex items-center gap-1" style={{ color: "var(--vb-sage)" }}>
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> Verified: 4 m/s²
                </span>
              </div>

              <blockquote className="vb-paper-margin font-editorial text-lg sm:text-xl leading-snug">
                “A 5 kg cart is pushed with a force of 30 N to the right. Friction acts with 10 N to the left. What is the cart’s acceleration?”
              </blockquote>

              <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: "var(--vb-border)" }}>
                <div className="flex items-start gap-3 p-2.5 rounded-lg" style={{ backgroundColor: "#FEF3C7", color: "#78350F" }}>
                  <BookOpen className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="text-xs leading-relaxed">
                    <strong>Lakshmi · 8 m/s²</strong> → Passes Telugu &amp; glossary-only check →{" "}
                    <span className="font-semibold">Vocabulary gap (83.1%)</span>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-2.5 rounded-lg" style={{ backgroundColor: "#FEE2E2", color: "#7F1D1D" }}>
                  <Atom className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="text-xs leading-relaxed">
                    <strong>Rahul · 8 m/s²</strong> → Misses Telugu, diagram &amp; mass comparison →{" "}
                    <span className="font-semibold">Conceptual gap (87.5%)</span>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-2.5 rounded-lg" style={{ backgroundColor: "#E0F2FE", color: "#0C4A6E" }}>
                  <Compass className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <div className="text-xs leading-relaxed">
                    <strong>Priya · 8 m/s²</strong> → Misses Telugu, solves with Force Diagram →{" "}
                    <span className="font-semibold">Visualisation barrier (71.5%)</span>
                  </div>
                </div>
              </div>
              <p className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                Numbers shown come from our live Bayesian diagnostic engine (simulated walkthrough responses, verified by unit tests). Mixed evidence escalates automatically to teacher review.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Three engineering pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
        <div className="grid md:grid-cols-3 gap-6">
          <div className="vb-card p-6 space-y-2.5">
            <ShieldCheck className="w-5 h-5" style={{ color: "var(--vb-sage)" }} aria-hidden="true" />
            <h2 className="text-lg font-semibold">Deterministic Physics Verifier</h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
              LLMs never grade math alone. Every generated variant passes pure TypeScript checks for mass, forces, directions, SI units, and expected answer invariance before reaching a learner.
            </p>
          </div>
          <div className="vb-card p-6 space-y-2.5">
            <BookOpen className="w-5 h-5" style={{ color: "var(--vb-terracotta)" }} aria-hidden="true" />
            <h2 className="text-lg font-semibold">Source-Grounded Bilingual Help</h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
              Every explanation cites OpenStax <em>University Physics Vol. 1</em> Ch. 5 (or your uploaded PDF) with AP/TS-style Telugu support (<span className="font-telugu" lang="te">ఫలిత బలం · ఘర్షణ బలం</span>).
            </p>
          </div>
          <div className="vb-card p-6 space-y-2.5">
            <WifiOff className="w-5 h-5" style={{ color: "var(--vb-cobalt-action)" }} aria-hidden="true" />
            <h2 className="text-lg font-semibold">Built for Low-End Offline Access</h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
              Download lessons, glossary, and verified probes into IndexedDB via Service Worker. Works with Noto Sans Telugu, 100–150% text scaling, high contrast, keyboard nav, and captions.
            </p>
          </div>
        </div>
      </section>

      {/* Honest scope & pilot transparency strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
        <div className="vb-card-muted p-6 flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
          <div className="space-y-1 max-w-[68ch]">
            <h2 className="text-base font-semibold">Transparent Evidence Reporting</h2>
            <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
              VidyaBridge strictly separates <strong>Demo Walkthrough Personas</strong> from <strong>Real Learner Sessions</strong>.
              Our Round 1 pilot targets (20–30 students, 80% agreement with teachers, +15 pp gain) are <em>proposed future study goals</em> — never reported as achieved results.
            </p>
          </div>
          <Link href="/teacher" className="vb-btn-secondary shrink-0">
            Inspect Teacher Insights
          </Link>
        </div>
      </section>
    </main>
  );
}
