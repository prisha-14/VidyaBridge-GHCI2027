"use client";

import React, { useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import type { DiagramSpec } from "@/types/domain";

interface FreeBodyDiagramProps {
  spec: DiagramSpec;
  showTelugu?: boolean;
}

/**
 * Clean, scalable, accessible SVG Free-Body Diagram used in VISUAL_FBD probes.
 * Zero formula hints — strictly displays labeled opposing vector arrows.
 */
export function FreeBodyDiagram({ spec, showTelugu = false }: FreeBodyDiagramProps) {
  const rightForces = spec.forces.filter((f) => f.direction === "right");
  const leftForces = spec.forces.filter((f) => f.direction === "left");
  const maxMag = Math.max(10, ...spec.forces.map((f) => f.magnitudeN));
  const scaleLen = (mag: number) => Math.max(46, Math.round((mag / maxMag) * 110));

  const titleText = `Free-body diagram of ${spec.massKg ?? ""} kg ${spec.objectLabel}: ${spec.forces
    .map((f) => `${f.label} ${f.magnitudeN} N ${f.direction}`)
    .join(", ")}`;

  return (
    <figure className="vb-card-muted p-4 space-y-2">
      <svg
        role="img"
        viewBox="0 0 580 185"
        className="w-full max-w-2xl mx-auto h-auto"
        aria-label={titleText}
      >
        <title>{titleText}</title>
        <defs>
          <marker id="vb-arrow-push" markerWidth="10" markerHeight="10" refX="7" refY="3.5" orient="auto">
            <polygon points="0 0, 8 3.5, 0 7" fill="var(--vb-sage)" />
          </marker>
          <marker id="vb-arrow-fric" markerWidth="10" markerHeight="10" refX="7" refY="3.5" orient="auto">
            <polygon points="0 0, 8 3.5, 0 7" fill="var(--vb-terracotta)" />
          </marker>
        </defs>

        {/* Ground surface */}
        <line x1="20" y1="138" x2="560" y2="138" stroke="var(--vb-border-strong)" strokeWidth="2" />
        <text x="290" y="160" textAnchor="middle" fontSize="11" fill="var(--vb-ink-muted)">
          {spec.surfaceLabel ?? "Horizontal surface"}
          {showTelugu && spec.objectLabelTe ? ` · ${spec.objectLabel} (${spec.objectLabelTe})` : ""}
        </text>

        {/* Cart / Object box — cleanly centered with room for labels */}
        <rect
          x="228"
          y="74"
          width="124"
          height="54"
          rx="9"
          fill="var(--vb-cobalt-soft)"
          stroke="var(--vb-cobalt)"
          strokeWidth="2.5"
        />
        <circle cx="252" cy="132" r="6" fill="var(--vb-cobalt)" />
        <circle cx="328" cy="132" r="6" fill="var(--vb-cobalt)" />
        <text
          x="290"
          y="97"
          textAnchor="middle"
          fontSize="14"
          fontWeight="700"
          fill="var(--vb-ink)"
        >
          {spec.massKg ? `${spec.massKg} kg` : spec.objectLabel}
        </text>
        <text x="290" y="114" textAnchor="middle" fontSize="10.5" fill="var(--vb-ink-muted)">
          {spec.objectLabel}
        </text>

        {/* Rightward arrows (strictly outside x=352..560) */}
        {rightForces.map((f, i) => {
          const len = scaleLen(f.magnitudeN);
          const y = 96 + i * 22;
          const labelX = Math.min(500, 360 + Math.max(len / 2, 58));
          return (
            <g key={f.id}>
              <line
                x1="352"
                y1={y}
                x2={352 + len}
                y2={y}
                stroke="var(--vb-sage)"
                strokeWidth="4"
                markerEnd="url(#vb-arrow-push)"
              />
              <text
                x={labelX}
                y={y - 14}
                textAnchor="middle"
                fontSize="12.5"
                fontWeight="700"
                fill="var(--vb-sage)"
              >
                {f.magnitudeN} N →
              </text>
              <text
                x={labelX}
                y={y + 19}
                textAnchor="middle"
                fontSize="10.5"
                fill="var(--vb-ink-muted)"
              >
                {f.label}
                {showTelugu && f.labelTe ? ` (${f.labelTe})` : ""}
              </text>
            </g>
          );
        })}

        {/* Leftward arrows (strictly outside x=20..228) */}
        {leftForces.map((f, i) => {
          const len = scaleLen(f.magnitudeN);
          const y = 96 + i * 22;
          const labelX = Math.max(80, 220 - Math.max(len / 2, 58));
          return (
            <g key={f.id}>
              <line
                x1="228"
                y1={y}
                x2={228 - len}
                y2={y}
                stroke="var(--vb-terracotta)"
                strokeWidth="4"
                markerEnd="url(#vb-arrow-fric)"
              />
              <text
                x={labelX}
                y={y - 14}
                textAnchor="middle"
                fontSize="12.5"
                fontWeight="700"
                fill="var(--vb-terracotta)"
              >
                ← {f.magnitudeN} N
              </text>
              <text
                x={labelX}
                y={y + 19}
                textAnchor="middle"
                fontSize="10.5"
                fill="var(--vb-ink-muted)"
              >
                {f.label}
                {showTelugu && f.labelTe ? ` (${f.labelTe})` : ""}
              </text>
            </g>
          );
        })}
      </svg>
      {(spec.caption || spec.captionTe) && (
        <figcaption className="text-xs text-center" style={{ color: "var(--vb-ink-muted)" }}>
          {spec.caption}
          {showTelugu && spec.captionTe ? (
            <span className="block font-telugu mt-0.5" lang="te">
              {spec.captionTe}
            </span>
          ) : null}
        </figcaption>
      )}
    </figure>
  );
}

/**
 * Interactive Force-Arrow Builder for the VISUAL barrier intervention.
 * Students configure push & friction directions and verify deterministically.
 */
export function InteractiveFbdBuilder({
  massKg = 5,
  pushForceN = 30,
  frictionForceN = 10,
  pushDirection = "right",
  onVerified,
}: {
  massKg?: number;
  pushForceN?: number;
  frictionForceN?: number;
  pushDirection?: "right" | "left";
  onVerified?: () => void;
}) {
  const [chosenPushDir, setChosenPushDir] = useState<"right" | "left">("right");
  const [chosenFricDir, setChosenFricDir] = useState<"right" | "left">("right");
  const [checked, setChecked] = useState(false);

  const expectedFricDir = pushDirection === "right" ? "left" : "right";
  const isCorrect =
    chosenPushDir === pushDirection && chosenFricDir === expectedFricDir;

  const spec: DiagramSpec = {
    objectLabel: "Cart",
    objectLabelTe: "బండి",
    massKg,
    surfaceLabel: "Your force sketch",
    forces: [
      { id: "p", label: "Applied Push", labelTe: "నెట్టే బలం", magnitudeN: pushForceN, direction: chosenPushDir, kind: "applied" },
      { id: "f", label: "Friction", labelTe: "ఘర్షణ బలం", magnitudeN: frictionForceN, direction: chosenFricDir, kind: "friction" },
    ],
  };

  return (
    <div className="space-y-4">
      <p className="text-sm">
        Practice turning text into arrows: <em>“A {massKg} kg cart is pushed with {pushForceN} N to the {pushDirection}. Friction opposes it with {frictionForceN} N to the {expectedFricDir}.”</em>
      </p>

      <div className="grid sm:grid-cols-2 gap-3">
        <fieldset className="p-3 rounded-lg border space-y-2" style={{ borderColor: "var(--vb-border)" }}>
          <legend className="text-xs font-semibold px-1">Applied Push ({pushForceN} N) direction</legend>
          <div className="flex gap-2">
            {(["left", "right"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                aria-pressed={chosenPushDir === dir}
                onClick={() => {
                  setChosenPushDir(dir);
                  setChecked(false);
                }}
                className="flex-1 py-2 rounded-md border text-sm font-semibold cursor-pointer capitalize"
                style={{
                  backgroundColor: chosenPushDir === dir ? "#E6F4EE" : "var(--vb-surface)",
                  color: chosenPushDir === dir ? "#1B6E50" : "var(--vb-ink)",
                  borderColor: chosenPushDir === dir ? "#1B6E50" : "var(--vb-border)",
                }}
              >
                {dir === "left" ? "← Left" : "Right →"}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="p-3 rounded-lg border space-y-2" style={{ borderColor: "var(--vb-border)" }}>
          <legend className="text-xs font-semibold px-1">Friction ({frictionForceN} N) direction</legend>
          <div className="flex gap-2">
            {(["left", "right"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                aria-pressed={chosenFricDir === dir}
                onClick={() => {
                  setChosenFricDir(dir);
                  setChecked(false);
                }}
                className="flex-1 py-2 rounded-md border text-sm font-semibold cursor-pointer capitalize"
                style={{
                  backgroundColor: chosenFricDir === dir ? "#FDF0E8" : "var(--vb-surface)",
                  color: chosenFricDir === dir ? "#B8531E" : "var(--vb-ink)",
                  borderColor: chosenFricDir === dir ? "#B8531E" : "var(--vb-border)",
                }}
              >
                {dir === "left" ? "← Left" : "Right →"}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <FreeBodyDiagram spec={spec} showTelugu />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="vb-btn-secondary"
          onClick={() => {
            setChecked(true);
            if (isCorrect) onVerified?.();
          }}
        >
          Check my diagram
        </button>
        <button
          type="button"
          className="text-sm underline cursor-pointer inline-flex items-center gap-1"
          style={{ color: "var(--vb-ink-muted)" }}
          onClick={() => {
            setChosenPushDir("right");
            setChosenFricDir("right");
            setChecked(false);
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset
        </button>

        {checked && isCorrect && (
          <span className="vb-badge" style={{ backgroundColor: "var(--vb-sage-soft)", color: "var(--vb-sage)" }}>
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Spot on! Opposite arrows → F_net = {pushForceN} − {frictionForceN} = {pushForceN - frictionForceN} N
          </span>
        )}
        {checked && !isCorrect && (
          <span className="text-sm font-medium" style={{ color: "var(--vb-crimson)" }}>
            Remember: friction always points opposite to the push. Flip the friction arrow and re-check.
          </span>
        )}
      </div>
    </div>
  );
}
