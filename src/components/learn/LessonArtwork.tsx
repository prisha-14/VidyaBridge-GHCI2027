import React from "react";

export function LessonArtwork({ lessonId }: { lessonId: string }) {
  const lower = lessonId.toLowerCase();

  if (lower.includes("1st") || lower.includes("first") || lower.includes("inertia")) {
    // Newton's First Law: Moving ball with smooth motion trail
    return (
      <div
        className="h-36 rounded-2xl flex items-center justify-center overflow-hidden"
        style={{ backgroundColor: "var(--vb-mint)" }}
      >
        <svg viewBox="0 0 260 120" className="w-full h-full max-w-[260px]" aria-hidden="true">
          <line x1="20" y1="92" x2="240" y2="92" stroke="#96DBC2" strokeWidth="4" strokeLinecap="round" />
          {/* Motion trail */}
          <line x1="36" y1="62" x2="112" y2="62" stroke="#087F5B" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="6 8" opacity="0.55" />
          <circle cx="56" cy="62" r="14" fill="#087F5B" opacity="0.16" />
          <circle cx="96" cy="62" r="19" fill="#087F5B" opacity="0.28" />
          {/* Primary ball */}
          <circle cx="152" cy="60" r="28" fill="#087F5B" />
          <ellipse cx="143" cy="50" rx="9" ry="6" fill="#FFFFFF" opacity="0.28" transform="rotate(-25 143 50)" />
          {/* Constant velocity arrow */}
          <line x1="186" y1="60" x2="224" y2="60" stroke="#15172B" strokeWidth="4" strokeLinecap="round" />
          <polygon points="224,60 212,52 212,68" fill="#15172B" />
        </svg>
      </div>
    );
  }

  if (lower.includes("3rd") || lower.includes("third") || lower.includes("action")) {
    // Newton's Third Law: Rocket launch with action/reaction arrows
    return (
      <div
        className="h-36 rounded-2xl flex items-center justify-center overflow-hidden"
        style={{ backgroundColor: "var(--vb-peach)" }}
      >
        <svg viewBox="0 0 260 120" className="w-full h-full max-w-[260px]" aria-hidden="true">
          {/* Cloud puffs */}
          <circle cx="98" cy="100" r="14" fill="#FFFFFF" opacity="0.9" />
          <circle cx="130" cy="104" r="16" fill="#FFFFFF" />
          <circle cx="162" cy="100" r="14" fill="#FFFFFF" opacity="0.9" />
          {/* Action / Reaction arrows */}
          <line x1="78" y1="54" x2="78" y2="26" stroke="var(--vb-sage)" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="78,22 71,34 85,34" fill="var(--vb-sage)" />
          <line x1="182" y1="58" x2="182" y2="86" stroke="var(--vb-crimson)" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="182,90 175,78 189,78" fill="var(--vb-crimson)" />
          {/* Rocket flame */}
          <path d="M119 78 Q130 102 141 78 Z" fill="#F59E0B" />
          <path d="M124 78 Q130 92 136 78 Z" fill="#FDE68A" />
          {/* Rocket body */}
          <path d="M114 74 L114 48 Q114 26 130 16 Q146 26 146 48 L146 74 Z" fill="#5B4CF0" />
          <path d="M114 60 L98 76 L114 76 Z" fill="#4338CA" />
          <path d="M146 60 L162 76 L146 76 Z" fill="#4338CA" />
          <circle cx="130" cy="46" r="8" fill="#FFFFFF" />
          <circle cx="130" cy="46" r="4.5" fill="#8B5CF6" />
        </svg>
      </div>
    );
  }

  // Default / Newton's Second Law: Cart with opposing force arrows
  return (
    <div
      className="h-36 rounded-2xl flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: "var(--vb-lavender)" }}
    >
      <svg viewBox="0 0 260 120" className="w-full h-full max-w-[260px]" aria-hidden="true">
        <line x1="18" y1="92" x2="242" y2="92" stroke="#C7C3F7" strokeWidth="4" strokeLinecap="round" strokeDasharray="7 6" />
        {/* Friction left arrow */}
        <line x1="88" y1="60" x2="34" y2="60" stroke="var(--vb-crimson)" strokeWidth="4.5" strokeLinecap="round" />
        <polygon points="34,60 47,52 47,68" fill="var(--vb-crimson)" />
        {/* Push right arrow */}
        <line x1="172" y1="60" x2="230" y2="60" stroke="var(--vb-sage)" strokeWidth="4.5" strokeLinecap="round" />
        <polygon points="230,60 217,52 217,68" fill="var(--vb-sage)" />
        {/* Cart */}
        <rect x="90" y="34" width="80" height="44" rx="12" fill="#5B4CF0" />
        <rect x="98" y="42" width="64" height="10" rx="4" fill="#8B5CF6" opacity="0.65" />
        <circle cx="108" cy="84" r="8.5" fill="#15172B" />
        <circle cx="108" cy="84" r="3.5" fill="#EFEDFF" />
        <circle cx="152" cy="84" r="8.5" fill="#15172B" />
        <circle cx="152" cy="84" r="3.5" fill="#EFEDFF" />
      </svg>
    </div>
  );
}
