"use client";

import React, { useEffect, useState } from "react";
import { Maximize2, Minus, Plus, X } from "lucide-react";
import type { DiagramRenderData } from "@/lib/subjects/registry";
import type { UiLang } from "@/lib/i18n/vidya-copy";
import { VIDYA_COPY } from "@/lib/i18n/vidya-copy";

export function InlineDiagramSvg({ data }: { data: DiagramRenderData }) {
  if (data.kind === "fbd") {
    return (
      <svg viewBox="0 0 380 155" className="w-full h-auto" role="img" aria-label={data.captionEn}>
        {/* Ground */}
        <line x1="20" y1="126" x2="360" y2="126" stroke="#CBD5E1" strokeWidth="3" strokeDasharray="8 6" />
        {/* Friction left arrow */}
        <line x1="142" y1="88" x2="62" y2="88" stroke="#C2273D" strokeWidth="4.5" strokeLinecap="round" />
        <polygon points="56,88 70,80 70,96" fill="#C2273D" />
        <text x="98" y="72" textAnchor="middle" fontSize="13" fontWeight="700" fill="#C2273D">
          {data.frictionN ?? 0} N
        </text>
        <text x="98" y="109" textAnchor="middle" fontSize="11" fill="#596078">
          Friction
        </text>
        {/* Block */}
        <rect x="142" y="54" width="96" height="68" rx="14" fill="#5B4CF0" />
        <text x="190" y="94" textAnchor="middle" fontSize="17" fontWeight="800" fill="#FFFFFF">
          {data.massKg ?? 5} kg
        </text>
        {/* Applied push right arrow */}
        <line x1="238" y1="88" x2="318" y2="88" stroke="#087F5B" strokeWidth="4.5" strokeLinecap="round" />
        <polygon points="324,88 310,80 310,96" fill="#087F5B" />
        <text x="282" y="72" textAnchor="middle" fontSize="13" fontWeight="700" fill="#087F5B">
          {data.pushN ?? 0} N
        </text>
        <text x="282" y="109" textAnchor="middle" fontSize="11" fill="#596078">
          Push
        </text>
      </svg>
    );
  }

  if (data.kind === "circuit") {
    return (
      <svg viewBox="0 0 380 180" className="w-full h-auto" role="img" aria-label={data.captionEn}>
        {/* Wire loop */}
        <rect x="64" y="34" width="252" height="110" rx="10" fill="none" stroke="#15172B" strokeWidth="3.5" />
        {/* Battery on left side */}
        <rect x="52" y="68" width="24" height="42" fill="#FFFFFF" />
        <line x1="44" y1="78" x2="84" y2="78" stroke="#5B4CF0" strokeWidth="4.5" strokeLinecap="round" />
        <line x1="54" y1="92" x2="74" y2="92" stroke="#5B4CF0" strokeWidth="3.5" strokeLinecap="round" />
        <text x="38" y="88" textAnchor="end" fontSize="13" fontWeight="700" fill="#5B4CF0">
          {data.voltageV !== undefined ? `${data.voltageV} V` : "V = ?"}
        </text>
        {/* Resistor zig-zag on top */}
        <rect x="135" y="20" width="110" height="28" fill="#FFFFFF" />
        <polyline
          points="136,34 150,20 166,48 182,20 198,48 214,20 230,48 244,34"
          fill="none"
          stroke="#087F5B"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <text x="190" y="70" textAnchor="middle" fontSize="14" fontWeight="700" fill="#087F5B">
          {data.resistanceOhm !== undefined ? `R = ${data.resistanceOhm} Ω` : "R = ?"}
        </text>
        {/* Current arrow on bottom */}
        <line x1="150" y1="144" x2="230" y2="144" stroke="#D97706" strokeWidth="4.5" />
        <polygon points="236,144 222,136 222,152" fill="#D97706" />
        <text x="190" y="168" textAnchor="middle" fontSize="13" fontWeight="700" fill="#9A5205">
          {data.currentA !== undefined ? `I = ${data.currentA} A` : "I = ?"}
        </text>
      </svg>
    );
  }

  return null;
}

export function QuestionMediaViewer({
  imageUrl,
  diagramData,
  altText,
  uiLang,
}: {
  imageUrl?: string | null;
  diagramData?: DiagramRenderData | null;
  altText?: string;
  uiLang: UiLang;
}) {
  const t = VIDYA_COPY[uiLang];
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  if (!imageUrl && !diagramData) return null;

  const caption =
    diagramData
      ? uiLang === "te"
        ? diagramData.captionTe
        : diagramData.captionEn
      : altText;

  return (
    <>
      <figure
        className="rounded-2xl p-4 space-y-3"
        style={{ backgroundColor: "var(--vb-surface-muted)" }}
      >
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
            aria-label={t.zoomOut}
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-white text-[#15172B] cursor-pointer shadow-sm"
          >
            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="text-xs font-mono-tech tabular-nums px-1.5" style={{ color: "var(--vb-ink-muted)" }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
            aria-label={t.zoomIn}
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-white text-[#15172B] cursor-pointer shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            aria-label={t.fullscreen}
            className="px-2.5 h-8 rounded-lg inline-flex items-center gap-1 text-xs font-semibold bg-white text-[#5B4CF0] cursor-pointer shadow-sm"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t.fullscreen}</span>
          </button>
        </div>

        <div className="overflow-auto rounded-xl bg-white p-3 flex items-center justify-center max-h-80">
          <div style={{ transform: `scale(${zoom})`, transformOrigin: "center", transition: "transform 160ms ease" }}>
            {diagramData ? (
              <div className="w-[320px] max-w-full">
                <InlineDiagramSvg data={diagramData} />
              </div>
            ) : imageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={imageUrl}
                alt={altText || "Uploaded question diagram"}
                className="max-h-64 w-auto object-contain rounded-lg"
              />
            ) : null}
          </div>
        </div>

        {caption && (
          <figcaption className="text-xs leading-relaxed text-center" style={{ color: "var(--vb-ink-muted)" }}>
            {caption}
          </figcaption>
        )}
      </figure>

      {fullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={caption || "Expanded diagram view"}
          className="fixed inset-0 z-50 bg-[#15172B]/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setFullscreen(false)}
        >
          <div
            className="bg-white rounded-3xl p-5 sm:p-8 max-w-4xl w-full max-h-[90vh] overflow-auto space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-heading font-bold text-[#15172B]">
                {caption || "Figure"}
              </p>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                className="px-3 py-1.5 rounded-xl bg-[#EFEDFF] text-[#5B4CF0] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                {t.closePreview}
              </button>
            </div>
            <div className="flex items-center justify-center">
              {diagramData ? (
                <div className="w-full max-w-xl">
                  <InlineDiagramSvg data={diagramData} />
                </div>
              ) : imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={imageUrl}
                  alt={altText || "Enlarged question diagram"}
                  className="max-h-[70vh] w-auto object-contain rounded-xl"
                />
              ) : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
