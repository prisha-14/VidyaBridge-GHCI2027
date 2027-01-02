import Link from "next/link";
import { ArrowRight, CheckCircle2, Users } from "lucide-react";
import { HeroScene } from "@/components/home/HeroScene";
import { HowItWorks } from "@/components/home/HowItWorks";
import { LakshmiStory } from "@/components/home/LakshmiStory";
import { FeatureBento } from "@/components/home/FeatureBento";

export default function HomePage() {
  return (
    <main className="flex-1">
      {/* 01. HERO (48% left / 52% right) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-6 min-w-0 space-y-6 lg:pr-4 lg:pt-8">
            <p
              className="inline-flex items-center gap-2 text-sm font-heading font-semibold"
              style={{ color: "var(--vb-primary)" }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: "var(--vb-primary)" }}
                aria-hidden="true"
              />
              AI-powered personalised learning
            </p>

            <h1
              id="main-heading"
              tabIndex={-1}
              className="font-heading font-extrabold leading-[1.04] tracking-tight"
              style={{ fontSize: "clamp(2.5rem, 5.2vw, 4.4rem)", color: "var(--vb-ink)" }}
            >
              Same wrong answer.
              <br />
              <span className="relative inline-block" style={{ color: "var(--vb-primary)" }}>
                Different reasons.
                {/* Subtle hand-drawn underline */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 380 20"
                  fill="none"
                  className="absolute -bottom-2.5 left-0 w-full h-3.5"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M4 14 C 95 4, 240 18, 376 6"
                    stroke="#8B5CF6"
                    strokeWidth="5"
                    strokeLinecap="round"
                    opacity="0.55"
                  />
                </svg>
              </span>
            </h1>

            <p
              className="text-[17px] sm:text-[18px] leading-relaxed max-w-[46ch]"
              style={{ color: "var(--vb-ink-muted)" }}
            >
              Discover whether language, concepts or missing foundations are holding you back. Learn in the way that makes sense to you.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href="/diagnose" className="vb-btn-primary text-[16px] px-6 min-h-[52px] whitespace-nowrap">
                <span>Diagnose My Doubt</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link href="/compare?mode=guided" className="vb-btn-secondary text-[15px] px-5 min-h-[52px] whitespace-nowrap">
                Try the interactive demo
              </Link>
            </div>
            <p className="text-sm font-medium flex flex-wrap items-center gap-x-3 gap-y-1" style={{ color: "var(--vb-ink-muted)" }}>
              <Link href="/learn" className="underline underline-offset-4 font-semibold" style={{ color: "var(--vb-ink)" }}>
                Browse lessons →
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/ask?demo=live" className="underline underline-offset-4 font-semibold" style={{ color: "var(--vb-primary)" }}>
                Multi-subject analyser &amp; live builder
              </Link>
            </p>
          </div>

          <div className="lg:col-span-6 min-w-0">
            <HeroScene />
          </div>
        </div>
      </section>

      {/* 02. HOW IT WORKS */}
      <HowItWorks />

      {/* 03. MEET LAKSHMI */}
      <LakshmiStory />

      {/* 04. EXPLORE YOUR LEARNING TOOLS (Bento Grid) */}
      <FeatureBento />

      {/* 05. FOR TEACHERS (Clean Dashboard Preview) */}
      <section aria-labelledby="teachers-heading" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
        <div
          className="rounded-[32px] p-7 sm:p-11 lg:p-14 grid lg:grid-cols-12 gap-10 items-center"
          style={{ backgroundColor: "var(--vb-lavender)" }}
        >
          <div className="lg:col-span-5 space-y-5">
            <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
              For Teachers
            </p>
            <h2
              id="teachers-heading"
              className="font-heading font-extrabold text-[2rem] sm:text-[2.5rem] leading-[1.1]"
              style={{ color: "var(--vb-ink)" }}
            >
              Know why the class is stuck before tomorrow’s lecture.
            </h2>
            <p className="text-[16px] leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
              Review mixed evidence, spot misunderstood terms, and keep classroom progress strictly separate from demo walkthroughs.
            </p>
            <Link href="/teacher" className="vb-btn-primary">
              Open Teacher View
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Crisp miniature dashboard layout preview */}
          <div className="lg:col-span-7">
            <div
              className="rounded-3xl p-5 sm:p-6 space-y-5"
              style={{
                backgroundColor: "var(--vb-surface)",
                boxShadow: "var(--vb-shadow-lg)",
              }}
              aria-hidden="true"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-heading font-bold text-sm" style={{ color: "var(--vb-ink)" }}>
                  <Users className="w-4 h-4" style={{ color: "var(--vb-primary)" }} />
                  Class barrier snapshot (example layout)
                </div>
                <span className="vb-badge" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>
                  Real &amp; demo isolated
                </span>
              </div>

              <div className="space-y-3">
                {[
                  { label: "Technical terms", pct: 72, color: "#5B4CF0" },
                  { label: "Opposing forces", pct: 54, color: "#8B5CF6" },
                  { label: "Reading diagrams", pct: 36, color: "#087F5B" },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium" style={{ color: "var(--vb-ink-muted)" }}>
                      <span>{bar.label}</span>
                      <span>Illustrative</span>
                    </div>
                    <div className="h-3 rounded-full overflow-hidden" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                      <div className="h-full rounded-full" style={{ width: `${bar.pct}%`, backgroundColor: bar.color }} />
                    </div>
                  </div>
                ))}
              </div>

              <div
                className="flex items-center justify-between gap-3 rounded-2xl p-3.5 text-xs font-medium"
                style={{ backgroundColor: "var(--vb-peach)", color: "var(--vb-peach-ink)" }}
              >
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--vb-success)" }} />
                  Review mixed signals and approve Telugu terms directly.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 06. FINAL CALL TO ACTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-6">
        <div
          className="rounded-[32px] px-6 py-14 sm:py-20 text-center space-y-6"
          style={{
            backgroundColor: "#15172B",
            color: "#FFFFFF",
          }}
        >
          <h2
            className="font-heading font-extrabold text-[2rem] sm:text-[3rem] leading-[1.08] max-w-2xl mx-auto"
          >
            Ready to discover what’s holding you back?
          </h2>
          <p className="text-[17px] text-[#C5C8E0] max-w-lg mx-auto">
            No sign-up needed. Step through four real diagnostic paths or jump right into physics practice.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/compare?mode=guided"
              className="inline-flex items-center gap-2 px-7 min-h-[52px] rounded-2xl font-heading font-bold text-[16px] text-white transition-transform hover:-translate-y-0.5"
              style={{ backgroundColor: "#5B4CF0" }}
            >
              Try the interactive demo
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/research"
              className="inline-flex items-center gap-2 px-6 min-h-[52px] rounded-2xl font-heading font-semibold text-[15px] text-white bg-white/10 hover:bg-white/15 transition-colors"
            >
              Research &amp; pilot plan
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
