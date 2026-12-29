import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { DiagnosticTeaser } from "@/components/home/DiagnosticTeaser";
import { LakshmiStory } from "@/components/home/LakshmiStory";
import { WhyVidyaBridge } from "@/components/home/WhyVidyaBridge";
import { PilotAndArchitecture } from "@/components/home/PilotAndArchitecture";

export default function HomePage() {
  return (
    <main className="flex-1">
      {/* Hero section — Warm Academic Editorial */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 min-w-0 space-y-6">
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
                Diagnose before teaching
              </span>
            </div>

            <h1
              id="main-heading"
              tabIndex={-1}
              className="font-editorial font-medium leading-[1.08] tracking-tight"
              style={{ fontSize: "clamp(1.65rem, 6.2vw, 4.1rem)", overflowWrap: "break-word" }}
            >
              Same wrong answer.
              <br />
              <span style={{ color: "var(--vb-terracotta)" }}>Different reasons.</span>
            </h1>

            <p className="text-base sm:text-lg font-medium max-w-[54ch]" style={{ color: "var(--vb-ink)" }}>
              What if a student understands physics perfectly, but doesn’t understand the English used to ask the question?
            </p>

            <p className="text-sm sm:text-base max-w-[56ch] leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
              VidyaBridge identifies what is getting in the way and adapts learning to each student’s needs — changing one factor at a time while preserving the underlying physics.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/compare?mode=guided" className="vb-btn-primary">
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Experience the Live Demo</span>
              </Link>
              <Link href="/learn/lesson_newton_2nd" className="vb-btn-secondary">
                <span>Try as a Student</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0">
            <DiagnosticTeaser />
          </div>
        </div>
      </section>

      {/* Section 3: Interactive Lakshmi Story */}
      <LakshmiStory />

      {/* Section 14: Why VidyaBridge Workflow Comparison */}
      <WhyVidyaBridge />

      {/* Section 15 & 18: Proposed Pilot & Optional Under-the-Hood Architecture */}
      <PilotAndArchitecture />
    </main>
  );
}
