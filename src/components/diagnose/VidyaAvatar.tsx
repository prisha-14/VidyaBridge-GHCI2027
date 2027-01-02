"use client";

import React from "react";

export type VidyaMood = "welcome" | "thinking" | "celebrate";

export function VidyaAvatar({
  mood = "welcome",
  size = 64,
  className = "",
}: {
  mood?: VidyaMood;
  size?: number;
  className?: string;
}) {
  const src =
    mood === "thinking"
      ? "/illustrations/vidya-thinking.jpg"
      : mood === "celebrate"
        ? "/illustrations/vidya-celebrate.jpg"
        : "/illustrations/vidya-welcome.jpg";

  return (
    <div
      className={`rounded-full overflow-hidden shrink-0 border-2 shadow-sm ${className}`}
      style={{
        width: size,
        height: size,
        borderColor: mood === "celebrate" ? "#087F5B" : "#5B4CF0",
        backgroundColor: mood === "celebrate" ? "#DDF8EF" : "#EFEDFF",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="Vidya, your friendly study companion"
        width={size}
        height={size}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
