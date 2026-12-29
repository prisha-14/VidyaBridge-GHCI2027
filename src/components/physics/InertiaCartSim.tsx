"use client";

import React, { useState } from "react";
import { solveNetForceAccel } from "@/lib/physics/verifier";

/**
 * Interactive Empty vs. Loaded Cart Simulator for the CONCEPT intervention.
 * Deterministic physics engine (a = F_net / m) powers live visual comparison.
 */
export function InertiaCartSim() {
  const [pushForce, setPushForce] = useState(30);
  const [friction, setFriction] = useState(10);
  const [loadedMass, setLoadedMass] = useState(10);

  const emptyMass = 5;
  const emptySol = solveNetForceAccel({ massKg: emptyMass, pushForceN: pushForce, frictionForceN: friction });
  const loadedSol = solveNetForceAccel({ massKg: loadedMass, pushForceN: pushForce, frictionForceN: friction });

  const maxAccel = 12;
  const emptyPct = Math.min(100, (emptySol.accelMs2 / maxAccel) * 100);
  const loadedPct = Math.min(100, (loadedSol.accelMs2 / maxAccel) * 100);

  return (
    <div className="vb-card-muted p-4 space-y-5">
      <div className="grid sm:grid-cols-3 gap-4 text-sm">
        <label className="space-y-1">
          <div className="flex justify-between font-medium">
            <span>Push Force</span>
            <span className="font-mono-tech tabular-nums">{pushForce} N</span>
          </div>
          <input
            type="range"
            min={10}
            max={60}
            step={5}
            value={pushForce}
            onChange={(e) => setPushForce(Number(e.target.value))}
            className="w-full"
          />
        </label>

        <label className="space-y-1">
          <div className="flex justify-between font-medium">
            <span>Opposing Friction</span>
            <span className="font-mono-tech tabular-nums">{friction} N</span>
          </div>
          <input
            type="range"
            min={0}
            max={30}
            step={5}
            value={friction}
            onChange={(e) => setFriction(Number(e.target.value))}
            className="w-full"
          />
        </label>

        <label className="space-y-1">
          <div className="flex justify-between font-medium">
            <span>Loaded Cart Mass</span>
            <span className="font-mono-tech tabular-nums">{loadedMass} kg</span>
          </div>
          <input
            type="range"
            min={5}
            max={20}
            step={5}
            value={loadedMass}
            onChange={(e) => setLoadedMass(Number(e.target.value))}
            className="w-full"
          />
        </label>
      </div>

      <div className="text-xs font-mono-tech p-2.5 rounded-lg border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}>
        Net Force (both carts): F_net = max(0, {pushForce} − {friction}) ={" "}
        <strong>{emptySol.netForceN} N</strong>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex justify-between text-sm font-semibold">
            <span>Empty Cart (5 kg)</span>
            <span className="font-mono-tech tabular-nums" style={{ color: "var(--vb-sage)" }}>
              a = {emptySol.netForceN} / {emptyMass} = {emptySol.accelMs2.toFixed(2)} m/s²
            </span>
          </div>
          <div className="h-6 rounded-full overflow-hidden border" style={{ backgroundColor: "var(--vb-surface)", borderColor: "var(--vb-border)" }}>
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${emptyPct}%`, backgroundColor: "#1B6E50" }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-sm font-semibold">
            <span>Loaded Cart ({loadedMass} kg)</span>
            <span className="font-mono-tech tabular-nums" style={{ color: "var(--vb-terracotta)" }}>
              a = {loadedSol.netForceN} / {loadedMass} = {loadedSol.accelMs2.toFixed(2)} m/s²
            </span>
          </div>
          <div className="h-6 rounded-full overflow-hidden border" style={{ backgroundColor: "var(--vb-surface)", borderColor: "var(--vb-border)" }}>
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${loadedPct}%`, backgroundColor: "#B8531E" }}
            />
          </div>
        </div>
      </div>

      <p className="text-xs leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
        <strong>Key takeaway:</strong> Because mass resists acceleration (inertia), the lighter 5 kg cart always accelerates{" "}
        {emptySol.netForceN > 0 && loadedSol.accelMs2 > 0
          ? `${(emptySol.accelMs2 / loadedSol.accelMs2).toFixed(1)}× faster`
          : "faster once F_net > 0"}{" "}
        than the {loadedMass} kg cart under the exact same net force.
        <span className="block font-telugu mt-1" lang="te">
          ఒకే ఫలిత బలానికి ద్రవ్యరాశి పెరిగితే త్వరణం తగ్గుతుంది — ఎప్పుడూ పెరగదు.
        </span>
      </p>
    </div>
  );
}
