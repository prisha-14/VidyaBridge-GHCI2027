"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { useSpeech } from "@/lib/speech/useSpeech";
import { FreeBodyDiagram } from "@/components/physics/FreeBodyDiagram";

type VehicleKind = "auto" | "cart";

export function PhysicsPlayground({
  compact = false,
  initialMass = 5,
  initialPush = 30,
  initialFriction = 10,
}: {
  compact?: boolean;
  initialMass?: number;
  initialPush?: number;
  initialFriction?: number;
}) {
  const { prefs } = useApp();
  const speech = useSpeech(prefs.ttsRate);

  const [vehicle, setVehicle] = useState<VehicleKind>("auto");
  const [mass, setMass] = useState(initialMass);
  const [appliedForce, setAppliedForce] = useState(initialPush);
  const [opposingForce, setOpposingForce] = useState(initialFriction);
  const [pushDir, setPushDir] = useState<"right" | "left">("right");
  const [showFbd, setShowFbd] = useState(true);
  const [lang, setLang] = useState<"en" | "te" | "bilingual">("bilingual");
  const [compareMass, setCompareMass] = useState(true);

  // Prediction step before running simulation
  const [prediction, setPrediction] = useState<string>("");
  const [predictionResult, setPredictionResult] = useState<string | null>(null);

  // Physically consistent motion state
  const [running, setRunning] = useState(false);
  const [simTime, setSimTime] = useState(0);
  const [posMain, setPosMain] = useState(0); // meters scaled to track 0..100
  const [posHeavy, setPosHeavy] = useState(0);
  const [audioNote, setAudioNote] = useState<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const signedNet =
    pushDir === "right"
      ? Math.max(0, appliedForce - opposingForce)
      : -Math.max(0, appliedForce - opposingForce);
  const magNet = Math.abs(signedNet);
  const accelMain = magNet / mass;
  const heavyMass = mass * 2;
  const accelHeavy = magNet / heavyMass;

  useEffect(() => {
    if (!running) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
      return;
    }
    const tick = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;

      setSimTime((prevT) => {
        const nextT = prevT + dt;
        // x = 0.5 * a * t^2 (clamped cleanly within track bounds)
        const dMain = Math.min(100, 0.5 * accelMain * nextT * nextT * 4.5);
        const dHeavy = Math.min(100, 0.5 * accelHeavy * nextT * nextT * 4.5);
        setPosMain(dMain);
        setPosHeavy(dHeavy);
        if (dMain >= 100 || nextT >= 6) {
          setRunning(false);
        }
        return nextT;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [running, accelMain, accelHeavy]);

  const handleReset = () => {
    setRunning(false);
    setSimTime(0);
    setPosMain(0);
    setPosHeavy(0);
    setPredictionResult(null);
  };

  const handleCheckPrediction = () => {
    const val = Number(prediction);
    if (Number.isNaN(val) || prediction.trim() === "") return;
    const diff = Math.abs(val - accelMain);
    if (diff <= 0.15) {
      setPredictionResult(`Spot on! Exact acceleration is ${accelMain.toFixed(2)} m/s² (${magNet} N ÷ ${mass} kg).`);
    } else {
      setPredictionResult(`Actual acceleration is ${accelMain.toFixed(2)} m/s² = (${appliedForce} − ${opposingForce}) ÷ ${mass}. Run the motion below to see why.`);
    }
  };

  const handleSpeak = () => {
    if (speech.speaking) {
      speech.stop();
      return;
    }
    if (lang === "te") {
      const res = speech.speak(
        `ఫలిత బలం ${magNet} న్యూటన్లు. ద్రవ్యరాశి ${mass} కిలోగ్రాములు. త్వరణం ${accelMain.toFixed(2)} మీటర్లు ప్రతి సెకను స్క్వేర్.`,
        "te-IN"
      );
      setAudioNote(res.note ?? null);
    } else {
      const res = speech.speak(
        `With applied force ${appliedForce} newtons and opposing friction ${opposingForce} newtons, net force is ${magNet} newtons. Dividing by mass ${mass} kilograms gives acceleration ${accelMain.toFixed(2)} meters per second squared.`,
        "en-IN"
      );
      setAudioNote(res.note ?? null);
    }
  };

  const oppDir = pushDir === "right" ? "left" : "right";
  const objLabel = vehicle === "auto" ? "Autorickshaw" : "Shopping Cart";
  const objLabelTe = vehicle === "auto" ? "ఆటోరిక్షా" : "షాపింగ్ బండి";

  const renderTrackVehicle = (posPct: number, mLabel: number, color: string, isHeavy = false) => {
    const leftPct = pushDir === "right" ? 4 + posPct * 0.72 : 76 - posPct * 0.72;
    return (
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <span>
            {isHeavy ? `Loaded ${objLabel} (${mLabel} kg)` : `${objLabel} (${mLabel} kg)`}
          </span>
          <span className="font-mono-tech tabular-nums" style={{ color }}>
            a = {magNet} / {mLabel} = {(magNet / mLabel).toFixed(2)} m/s²
          </span>
        </div>
        <div
          className="relative h-16 rounded-xl border overflow-hidden"
          style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
          aria-label={`${objLabel} ${mLabel} kg track at position ${Math.round(posPct)} percent`}
        >
          <div className="absolute bottom-2 inset-x-0 border-t-2 border-dashed" style={{ borderColor: "var(--vb-border-strong)" }} />
          <div
            className="absolute bottom-3 transition-none flex flex-col items-center"
            style={{ left: `${leftPct}%`, width: "68px" }}
          >
            {/* Force arrows */}
            <div className="text-[10px] font-mono-tech font-bold leading-none mb-0.5 whitespace-nowrap" style={{ color }}>
              {pushDir === "right" ? `${appliedForce}N→` : `←${appliedForce}N`}
            </div>
            {/* Simple crisp SVG vehicle */}
            <svg width="58" height="30" viewBox="0 0 58 30" aria-hidden="true">
              {vehicle === "auto" ? (
                <g>
                  <path d="M6 22 L10 8 Q14 4 28 4 L44 4 L52 14 L52 22 Z" fill={color} opacity="0.9" />
                  <rect x="28" y="7" width="14" height="7" rx="1.5" fill="#FFFFFF" opacity="0.85" />
                  <circle cx="15" cy="24" r="4.5" fill="#15233B" />
                  <circle cx="44" cy="24" r="4.5" fill="#15233B" />
                </g>
              ) : (
                <g>
                  <rect x="8" y="6" width="40" height="16" rx="4" fill={color} opacity="0.9" />
                  <line x1="6" y1="6" x2="2" y2="2" stroke="#15233B" strokeWidth="2.5" />
                  <circle cx="16" cy="24" r="4.5" fill="#15233B" />
                  <circle cx="40" cy="24" r="4.5" fill="#15233B" />
                </g>
              )}
              {isHeavy && (
                <rect x="14" y="9" width="14" height="8" rx="1" fill="#FEF3C7" stroke="#15233B" strokeWidth="1" />
              )}
            </svg>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={compact ? "vb-card-muted p-4 space-y-4" : "vb-card p-6 sm:p-8 space-y-6"}>
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select vehicle example">
          <button
            type="button"
            aria-pressed={vehicle === "auto"}
            onClick={() => { setVehicle("auto"); handleReset(); }}
            className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: vehicle === "auto" ? "var(--vb-terracotta-soft)" : "var(--vb-surface)",
              borderColor: vehicle === "auto" ? "var(--vb-terracotta)" : "var(--vb-border)",
              color: vehicle === "auto" ? "var(--vb-terracotta)" : "var(--vb-ink)",
            }}
          >
            Autorickshaw (ఆటోరిక్షా)
          </button>
          <button
            type="button"
            aria-pressed={vehicle === "cart"}
            onClick={() => { setVehicle("cart"); handleReset(); }}
            className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: vehicle === "cart" ? "var(--vb-terracotta-soft)" : "var(--vb-surface)",
              borderColor: vehicle === "cart" ? "var(--vb-terracotta)" : "var(--vb-border)",
              color: vehicle === "cart" ? "var(--vb-terracotta)" : "var(--vb-ink)",
            }}
          >
            Shopping Cart (బండి)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex gap-1" role="group" aria-label="Explanation language">
            {(["en", "bilingual", "te"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className="px-2 py-1 rounded border cursor-pointer font-semibold"
                style={{
                  backgroundColor: lang === code ? "var(--vb-cobalt-soft)" : "var(--vb-surface)",
                  borderColor: lang === code ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                }}
              >
                {code === "bilingual" ? "EN+తె" : code === "te" ? "తెలుగు" : "EN"}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleSpeak}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer font-semibold"
            style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
            aria-label="Hear audio explanation"
          >
            {speech.speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{speech.speaking ? "Stop" : "Audio"}</span>
          </button>
        </div>
      </div>

      {audioNote && (
        <div className="text-xs p-2.5 rounded-lg border" style={{ backgroundColor: "var(--vb-amber-soft)", color: "var(--vb-amber)", borderColor: "var(--vb-amber)" }}>
          {audioNote}
        </div>
      )}

      {/* Sliders */}
      <div className="grid sm:grid-cols-3 gap-4 text-sm">
        <label className="space-y-1">
          <div className="flex justify-between font-medium">
            <span>Mass (m)</span>
            <span className="font-mono-tech tabular-nums">{mass} kg</span>
          </div>
          <input
            type="range"
            min={2}
            max={20}
            step={1}
            value={mass}
            onChange={(e) => { setMass(Number(e.target.value)); handleReset(); }}
            className="w-full"
          />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between font-medium">
            <span>Applied Force</span>
            <span className="font-mono-tech tabular-nums">{appliedForce} N</span>
          </div>
          <input
            type="range"
            min={0}
            max={80}
            step={5}
            value={appliedForce}
            onChange={(e) => { setAppliedForce(Number(e.target.value)); handleReset(); }}
            className="w-full"
          />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between font-medium">
            <span>Opposing Force</span>
            <span className="font-mono-tech tabular-nums">{opposingForce} N</span>
          </div>
          <input
            type="range"
            min={0}
            max={40}
            step={5}
            value={opposingForce}
            onChange={(e) => { setOpposingForce(Number(e.target.value)); handleReset(); }}
            className="w-full"
          />
        </label>
      </div>

      {/* Direction, FBD & compare toggles */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <button
          type="button"
          onClick={() => { setPushDir((d) => (d === "right" ? "left" : "right")); handleReset(); }}
          className="vb-btn-secondary text-xs min-h-9 py-1.5 px-3"
        >
          Push Direction: {pushDir === "right" ? "Right →" : "← Left"}
        </button>
        <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
          <input type="checkbox" checked={compareMass} onChange={(e) => setCompareMass(e.target.checked)} className="w-4 h-4" />
          Compare 2× mass ({heavyMass} kg)
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
          <input type="checkbox" checked={showFbd} onChange={(e) => setShowFbd(e.target.checked)} className="w-4 h-4" />
          Show Free-Body Diagram
        </label>
      </div>

      {/* Live deterministic formula readout */}
      <div className="grid sm:grid-cols-2 gap-3 font-mono-tech text-xs">
        <div className="p-3 rounded-lg border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}>
          Net force = Applied − Opposing ={" "}
          <strong>{magNet} N</strong> ({pushDir})
        </div>
        <div className="p-3 rounded-lg border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}>
          Acceleration = {magNet} ÷ {mass} ={" "}
          <strong style={{ color: "var(--vb-sage)" }}>{accelMain.toFixed(2)} m/s²</strong>
        </div>
      </div>

      {/* Predict before running */}
      <div className="flex flex-wrap items-center gap-2 text-xs p-3 rounded-xl border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}>
        <label htmlFor="pg-predict" className="font-semibold">
          Predict acceleration (m/s²) before running:
        </label>
        <input
          id="pg-predict"
          type="number"
          step="0.1"
          value={prediction}
          onChange={(e) => setPrediction(e.target.value)}
          placeholder="e.g., 4"
          className="w-24 rounded border px-2 py-1 text-xs font-mono-tech"
          style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-bg)" }}
        />
        <button type="button" onClick={handleCheckPrediction} className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5">
          Check Prediction
        </button>
        {predictionResult && (
          <span className="font-medium" style={{ color: "var(--vb-cobalt-action)" }}>{predictionResult}</span>
        )}
      </div>

      {/* Live Motion Tracks */}
      <div className="space-y-3">
        {renderTrackVehicle(posMain, mass, "#087F68", false)}
        {compareMass && renderTrackVehicle(posHeavy, heavyMass, "#BE5424", true)}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (posMain >= 100 || simTime >= 6) {
              setSimTime(0);
              setPosMain(0);
              setPosHeavy(0);
            }
            setRunning((r) => !r);
          }}
          className="vb-btn-primary text-sm"
        >
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{running ? "Pause" : "Run Simulation"}</span>
        </button>
        <button type="button" onClick={handleReset} className="vb-btn-secondary text-sm">
          <RotateCcw className="w-4 h-4" /> Reset
        </button>
        <span className="text-xs font-mono-tech tabular-nums" style={{ color: "var(--vb-ink-muted)" }}>
          t = {simTime.toFixed(1)} s
        </span>
      </div>

      {showFbd && (
        <FreeBodyDiagram
          showTelugu={lang !== "en"}
          spec={{
            objectLabel: objLabel,
            objectLabelTe: objLabelTe,
            massKg: mass,
            surfaceLabel: "Horizontal road / floor",
            forces: [
              { id: "ap", label: "Applied", labelTe: "నెట్టే బలం", magnitudeN: appliedForce, direction: pushDir, kind: "applied" },
              { id: "op", label: "Opposing", labelTe: "ఘర్షణ బలం", magnitudeN: opposingForce, direction: oppDir, kind: "friction" },
            ],
          }}
        />
      )}

      {/* Bilingual takeaway */}
      <div className="text-xs space-y-1 leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
        {lang !== "te" && (
          <p>
            <strong>Physics takeaway:</strong> Acceleration increases with net force and decreases as mass grows (<code>a = F_net / m</code>). A loaded {objLabel.toLowerCase()} ({heavyMass} kg) accelerates at half the rate of the {mass} kg one under the same push.
          </p>
        )}
        {lang !== "en" && (
          <p className="font-telugu" lang="te">
            <strong>సారాంశం:</strong> ఒకే ఫలిత బలానికి ద్రవ్యరాశి రెట్టింపు అయితే త్వరణం సగం అవుతుంది. వ్యతిరేక ఘర్షణ బలం ఎప్పుడూ నెట్టే బలాన్ని తగ్గిస్తుంది.
          </p>
        )}
      </div>
    </div>
  );
}
