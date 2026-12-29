import { PhysicsPlayground } from "@/components/physics/PhysicsPlayground";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function PlaygroundPage() {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
            Interactive Simulation
          </p>
          <h1
            id="main-heading"
            tabIndex={-1}
            className="font-heading font-extrabold text-[2rem] sm:text-[2.6rem] leading-[1.08]"
            style={{ color: "var(--vb-ink)" }}
          >
            Newton’s Second Law Playground
          </h1>
          <p className="text-[16px]" style={{ color: "var(--vb-ink-muted)" }}>
            Adjust mass and forces, predict acceleration before running, and watch how real Indian street vehicles respond.
          </p>
        </div>
        <Link href="/learn/lesson_newton_2nd" className="vb-btn-secondary shrink-0">
          <span>Open Lesson</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      <PhysicsPlayground />
    </main>
  );
}
