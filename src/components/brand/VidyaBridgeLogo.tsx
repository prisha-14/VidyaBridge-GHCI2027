import React from "react";

export function VidyaBridgeLogo({
  size = 32,
  showWordmark = true,
}: {
  size?: number;
  showWordmark?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Original open-book + bridge arch emblem (no square box) */}
        <path
          d="M5 29C9.5 19.5 16 14 20 14C24 14 30.5 19.5 35 29"
          stroke="var(--vb-primary)"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <path
          d="M4 29H15.5C17.2 29 18.8 30 20 31.6C21.2 30 22.8 29 24.5 29H36"
          stroke="var(--vb-ink)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11 26C13.5 22 17 20 20 20C23 20 26.5 22 29 26"
          stroke="var(--vb-secondary)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="20" cy="9" r="3.2" fill="var(--vb-success)" />
      </svg>
      {showWordmark && (
        <span
          className="vb-wordmark font-heading text-[1.18rem] font-extrabold tracking-tight leading-none"
          style={{ color: "var(--vb-ink)" }}
        >
          Vidya<span style={{ color: "var(--vb-primary)" }}>Bridge</span>
        </span>
      )}
    </span>
  );
}
