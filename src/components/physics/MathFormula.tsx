"use client";

import React, { useMemo } from "react";
import katex from "katex";

export function MathFormula({
  tex,
  display = false,
  className = "",
}: {
  tex: string;
  display?: boolean;
  className?: string;
}) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return tex;
    }
  }, [tex, display]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
      aria-label={tex.replace(/\\text\{([^}]*)\}/g, "$1").replace(/\\/g, " ")}
    />
  );
}
