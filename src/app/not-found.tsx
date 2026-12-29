import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-full" style={{ backgroundColor: "var(--vb-cobalt-soft)", color: "var(--vb-cobalt-action)" }}>
        <Compass className="w-6 h-6" aria-hidden="true" />
      </div>
      <h1 id="main-heading" tabIndex={-1} className="font-editorial text-3xl sm:text-4xl">
        Page not found
      </h1>
      <p className="text-sm sm:text-base" style={{ color: "var(--vb-ink-muted)" }}>
        That lesson or route doesn’t exist in this VidyaBridge workspace. Return to the Learning Hub or open the Live Diagnostic Demo.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link href="/learn" className="vb-btn-primary">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Learning Hub</span>
        </Link>
        <Link href="/compare" className="vb-btn-secondary">
          Live Diagnostic Demo
        </Link>
      </div>
    </main>
  );
}
