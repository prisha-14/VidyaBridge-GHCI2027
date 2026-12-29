import { PhysicsPlayground } from "@/components/physics/PhysicsPlayground";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function PlaygroundPage() {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-[65ch]">
          <span
            className="vb-badge border"
            style={{ backgroundColor: "var(--vb-sage-soft)", color: "var(--vb-sage)", borderColor: "var(--vb-sage)" }}
          >
            Deterministic Physics Simulation · a = F_net / m
          </span>
          <h1 id="main-heading" tabIndex={-1} className="font-editorial text-3xl sm:text-4xl">
            Newton’s Second Law Playground
          </h1>
          <p className="text-sm sm:text-base" style={{ color: "var(--vb-ink-muted)" }}>
            Experiment with an autorickshaw or shopping cart, flip force directions, predict acceleration before running, and compare empty vs. loaded mass in English or Telugu.
          </p>
        </div>
        <Link href="/learn/lesson_newton_2nd" className="vb-btn-secondary text-sm shrink-0">
          <span>Open Diagnostic Studio</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      <PhysicsPlayground />
    </main>
  );
}
