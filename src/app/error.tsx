"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-full" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>
        <AlertTriangle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h1 id="main-heading" tabIndex={-1} className="font-editorial text-3xl">
        Something went wrong
      </h1>
      <p className="text-sm" style={{ color: "var(--vb-ink-muted)" }}>
        {error.message || "An unexpected error occurred while rendering this view."}
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <button type="button" onClick={reset} className="vb-btn-primary">
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Try Again</span>
        </button>
        <Link href="/" className="vb-btn-secondary">
          Go Home
        </Link>
      </div>
    </main>
  );
}
