"use client";

import React, { useEffect, useRef, useState } from "react";
import { Eye, Pause, Play, RotateCcw } from "lucide-react";
import { FreeBodyDiagram } from "@/components/physics/FreeBodyDiagram";
import { MathFormula } from "@/components/physics/MathFormula";
import { AudioPlayer } from "@/components/speech/AudioPlayer";

type VehicleKind = "auto" | "cart";

function StreetVehicleSvg({
  vehicle,
  isHeavy,
}: {
  vehicle: VehicleKind;
  isHeavy?: boolean;
}) {
  if (vehicle === "auto") {
    // Detailed classic Indian autorickshaw (green & yellow)
    return (
      <svg width="96" height="62" viewBox="0 0 96 62" aria-hidden="true">
        {/* Canopy roof */}
        <path d="M16 26 Q22 6 48 6 L72 6 Q78 6 79 14 L79 26 Z" fill="#1E293B" />
        {/* Lower yellow band */}
        <path d="M14 26 L79 26 L86 38 L86 48 L12 48 Z" fill="#FACC15" />
        {/* Classic emerald green lower body */}
        <path d="M12 36 L86 36 L86 48 L12 48 Z" fill="#087F5B" />
        {/* Windshield */}
        <path d="M58 12 L73 12 L77 26 L58 26 Z" fill="#E0F2FE" stroke="#15172B" strokeWidth="1.5" />
        {/* Side passenger cutout */}
        <rect x="24" y="13" width="28" height="13" rx="3" fill="#EFEDFF" opacity="0.88" />
        {/* Heavy cargo boxes if loaded */}
        {isHeavy && (
          <g>
            <rect x="24" y="18" width="13" height="10" rx="2" fill="#8B5CF6" stroke="#15172B" strokeWidth="1.2" />
            <rect x="38" y="15" width="12" height="13" rx="2" fill="#5B4CF0" stroke="#15172B" strokeWidth="1.2" />
          </g>
        )}
        {/* Headlight */}
        <circle cx="86" cy="39" r="3" fill="#FEF08A" stroke="#15172B" strokeWidth="1" />
        {/* Wheels */}
        <circle cx="24" cy="50" r="8" fill="#15172B" />
        <circle cx="24" cy="50" r="3.5" fill="#CBD5E1" />
        <circle cx="72" cy="50" r="8" fill="#15172B" />
        <circle cx="72" cy="50" r="3.5" fill="#CBD5E1" />
      </svg>
    );
  }

  // Detailed loaded shopping cart
  return (
    <svg width="90" height="62" viewBox="0 0 90 62" aria-hidden="true">
      {/* Handle */}
      <path d="M12 14 L22 14 L28 42 L74 42" fill="none" stroke="#15172B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Basket */}
      <path d="M24 18 L80 18 L73 42 L28 42 Z" fill="#5B4CF0" fillOpacity="0.16" stroke="#5B4CF0" strokeWidth="3" strokeLinejoin="round" />
      <line x1="36" y1="18" x2="38" y2="42" stroke="#5B4CF0" strokeWidth="1.6" />
      <line x1="50" y1="18" x2="50" y2="42" stroke="#5B4CF0" strokeWidth="1.6" />
      <line x1="64" y1="18" x2="62" y2="42" stroke="#5B4CF0" strokeWidth="1.6" />
      <line x1="26" y1="30" x2="77" y2="30" stroke="#5B4CF0" strokeWidth="1.6" />
      {isHeavy ? (
        <g>
          <rect x="30" y="10" width="22" height="16" rx="3" fill="#8B5CF6" stroke="#15172B" strokeWidth="1.2" />
          <rect x="53" y="13" width="20" height="13" rx="3" fill="#087F5B" stroke="#15172B" strokeWidth="1.2" />
        </g>
      ) : (
        <rect x="38" y="24" width="20" height="16" rx="3" fill="#5B4CF0" opacity="0.85" />
      )}
      <circle cx="34" cy="50" r="7" fill="#15172B" />
      <circle cx="34" cy="50" r="2.8" fill="#CBD5E1" />
      <circle cx="67" cy="50" r="7" fill="#15172B" />
      <circle cx="67" cy="50" r="2.8" fill="#CBD5E1" />
    </svg>
  );
}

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
  const [vehicle, setVehicle] = useState<VehicleKind>("auto");
  const [mass, setMass] = useState(initialMass);
  const [appliedForce, setAppliedForce] = useState(initialPush);
  const [opposingForce, setOpposingForce] = useState(initialFriction);
  const [pushDir, setPushDir] = useState<"right" | "left">("right");
  const [showFbd, setShowFbd] = useState(true);
  const [lang, setLang] = useState<"en" | "te" | "bilingual">("bilingual");
  const [compareMass, setCompareMass] = useState(true);

  // Prediction gate — HIDE calculated acceleration until predicted or revealed!
  const [prediction, setPrediction] = useState<string>("");
  const [predictionResult, setPredictionResult] = useState<string | null>(null);
  const [answerRevealed, setAnswerRevealed] = useState(false);

  const [running, setRunning] = useState(false);
  const [simTime, setSimTime] = useState(0);
  const [posMain, setPosMain] = useState(0);
  const [posHeavy, setPosHeavy] = useState(0);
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

  // Reset reveal state when user edits physics parameters (keeps challenge fresh!)
  const updateParams = (fn: () => void) => {
    fn();
    setRunning(false);
    setSimTime(0);
    setPosMain(0);
    setPosHeavy(0);
    setPredictionResult(null);
    setAnswerRevealed(false);
  };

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
    setAnswerRevealed(false);
  };

  const handleCheckPrediction = () => {
    const val = Number(prediction);
    if (Number.isNaN(val) || prediction.trim() === "") return;
    setAnswerRevealed(true);
    const diff = Math.abs(val - accelMain);
    if (diff <= 0.15) {
      setPredictionResult(`Spot on! Acceleration is ${accelMain.toFixed(2)} m/s² (${magNet} N ÷ ${mass} kg).`);
    } else {
      setPredictionResult(`Close — actual acceleration is ${accelMain.toFixed(2)} m/s² = (${appliedForce} − ${opposingForce}) ÷ ${mass}. Run the vehicle to see it move!`);
    }
  };

  const oppDir: "right" | "left" = pushDir === "right" ? "left" : "right";
  const objLabel = vehicle === "auto" ? "Model Autorickshaw" : "Model Cart";
  const objLabelTe = vehicle === "auto" ? "ఆటోరిక్షా నమూనా" : "బండి నమూనా";

  const renderLane = (posPct: number, mLabel: number, isHeavy = false) => {
    const leftPct = pushDir === "right" ? 5 + posPct * 0.68 : 73 - posPct * 0.68;
    const laneAccel = magNet / mLabel;
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-heading font-semibold px-1" style={{ color: "#15172B" }}>
          <span>{isHeavy ? `Loaded ${objLabel} (${mLabel} kg)` : `${objLabel} (${mLabel} kg)`}</span>
          <span className="font-mono-tech tabular-nums" style={{ color: answerRevealed ? (isHeavy ? "#5B4CF0" : "#087F5B") : "#596078" }}>
            {answerRevealed ? `a = ${laneAccel.toFixed(2)} m/s²` : "a = ? (predict first)"}
          </span>
        </div>

        {/* Asphalt street lane */}
        <div className="relative h-28 rounded-2xl overflow-hidden" style={{ backgroundColor: "#334155" }}>
          {/* Sidewalk strip */}
          <div className="absolute top-0 inset-x-0 h-5" style={{ backgroundColor: "#CBD5E1" }} />
          {/* Dashed road markings */}
          <div className="absolute bottom-8 inset-x-4 border-t-2 border-dashed border-white/60" />
          {/* Distance markers */}
          <div className="absolute bottom-1 inset-x-4 flex justify-between text-[10px] font-mono-tech text-white/75">
            {["0 m", "5 m", "10 m", "15 m", "20 m"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          {/* Vehicle + Force Arrows */}
          <div
            className="absolute bottom-4 flex items-center gap-1 transition-none"
            style={{ left: `${leftPct}%`, transform: pushDir === "left" ? "scaleX(-1)" : undefined }}
          >
            {/* Opposing friction arrow */}
            <div className="flex flex-col items-center shrink-0">
              <span
                className="text-[10px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-white/95 text-[#C2273D] mb-0.5 whitespace-nowrap"
                style={{ transform: pushDir === "left" ? "scaleX(-1)" : undefined }}
              >
                {opposingForce} N
              </span>
              <svg width="42" height="14" viewBox="0 0 42 14" aria-hidden="true">
                <line x1="40" y1="7" x2="10" y2="7" stroke="#F43F5E" strokeWidth="4" strokeLinecap="round" />
                <polygon points="2,7 13,1 13,13" fill="#F43F5E" />
              </svg>
            </div>

            <div style={{ transform: pushDir === "left" ? "scaleX(1)" : undefined }}>
              <StreetVehicleSvg vehicle={vehicle} isHeavy={isHeavy} />
            </div>

            {/* Applied push arrow */}
            <div className="flex flex-col items-center shrink-0">
              <span
                className="text-[10px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-white/95 text-[#087F5B] mb-0.5 whitespace-nowrap"
                style={{ transform: pushDir === "left" ? "scaleX(-1)" : undefined }}
              >
                {appliedForce} N
              </span>
              <svg width="48" height="14" viewBox="0 0 48 14" aria-hidden="true">
                <line x1="2" y1="7" x2="36" y2="7" stroke="#34D399" strokeWidth="4" strokeLinecap="round" />
                <polygon points="46,7 35,1 35,13" fill="#34D399" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`grid gap-6 items-start ${compact ? "grid-cols-1" : "lg:grid-cols-12"}`}>
      {/* MAIN ILLUSTRATED STREET SIMULATION CANVAS */}
      <div className={`${compact ? "" : "lg:col-span-8"} space-y-5`}>
        <div
          className="rounded-[28px] overflow-hidden p-5 sm:p-6 space-y-5"
          style={{
            background: "linear-gradient(180deg, #E8EEFF 0%, #F8F9FE 48%, #EEF2F6 100%)",
            boxShadow: "var(--vb-shadow)",
          }}
        >
          {/* Indian street skyline & trees backdrop */}
          <div className="relative h-24 rounded-2xl overflow-hidden bg-gradient-to-b from-[#DCE6FF] to-[#EEF2FF]">
            <svg viewBox="0 0 800 120" className="w-full h-full" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
              {/* Warm morning sun */}
              <circle cx="710" cy="34" r="18" fill="#FDE68A" />
              {/* Subtle stylized Indian buildings */}
              <rect x="30" y="54" width="68" height="66" rx="4" fill="#C7D2FE" />
              <rect x="44" y="66" width="12" height="12" rx="2" fill="#FFFFFF" opacity="0.8" />
              <rect x="68" y="66" width="12" height="12" rx="2" fill="#FFFFFF" opacity="0.8" />
              <rect x="110" y="42" width="54" height="78" rx="4" fill="#DDD6FE" />
              <rect x="122" y="56" width="10" height="10" rx="2" fill="#FFFFFF" opacity="0.8" />
              <rect x="142" y="56" width="10" height="10" rx="2" fill="#FFFFFF" opacity="0.8" />
              <rect x="250" y="60" width="84" height="60" rx="4" fill="#CBD5E1" opacity="0.65" />
              <rect x="460" y="48" width="62" height="72" rx="4" fill="#C7D2FE" opacity="0.85" />
              <rect x="536" y="64" width="90" height="56" rx="4" fill="#DDD6FE" opacity="0.7" />
              {/* Trees */}
              <rect x="200" y="88" width="8" height="32" fill="#64748B" />
              <circle cx="204" cy="76" r="22" fill="#34D399" />
              <rect x="380" y="92" width="8" height="28" fill="#64748B" />
              <circle cx="384" cy="80" r="18" fill="#10B981" opacity="0.85" />
              <rect x="655" y="86" width="9" height="34" fill="#64748B" />
              <circle cx="659" cy="72" r="24" fill="#34D399" />
            </svg>
            <div className="absolute top-3 left-4 flex items-center gap-2">
              <span className="vb-badge bg-white/90 text-[#15172B] shadow-sm">
                t = {simTime.toFixed(1)} s
              </span>
              <span className="vb-badge bg-white/90 text-[#5B4CF0] shadow-sm">
                {objLabel} ({objLabelTe})
              </span>
            </div>
          </div>

          {/* Street tracks */}
          <div className="space-y-4">
            {renderLane(posMain, mass, false)}
            {compareMass && renderLane(posHeavy, heavyMass, true)}
          </div>

          {/* Playback bar */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                if (posMain >= 100) handleReset();
                setRunning((r) => !r);
              }}
              className="vb-btn-primary px-6"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? "Pause" : "Run Simulation"}
            </button>
            <button type="button" onClick={handleReset} className="vb-btn-secondary">
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
          </div>
          <AudioPlayer
            compact
            label={`${objLabel} explanation`}
            allowExplainMode
            allowHints={answerRevealed}
            textEn={
              answerRevealed
                ? `A ${mass} kg ${objLabel.toLowerCase()} is pushed with ${appliedForce} N ${pushDir}, opposed by ${opposingForce} N friction. Net force is ${magNet} N, so acceleration is ${accelMain.toFixed(2)} m/s².`
                : `A ${mass} kg ${objLabel.toLowerCase()} is pushed with ${appliedForce} N ${pushDir}, opposed by ${opposingForce} N friction. Predict the acceleration first before running the simulation.`
            }
            textTe={
              answerRevealed
                ? `${mass} కిలోగ్రాముల ${objLabelTe} పై ${appliedForce} న్యూటన్ల బలం మరియు ${opposingForce} న్యూటన్ల ఘర్షణ పనిచేస్తున్నాయి. ఫలిత బలం ${magNet} న్యూటన్లు. త్వరణం ${accelMain.toFixed(2)} మీటర్లు ప్రతి సెకను స్క్వేర్.`
                : `${mass} కిలోగ్రాముల ${objLabelTe} పై ${appliedForce} న్యూటన్ల బలం మరియు ${opposingForce} న్యూటన్ల ఘర్షణ పనిచేస్తున్నాయి. ముందుగా త్వరణాన్ని ఊహించండి.`
            }
            textMixed={
              answerRevealed
                ? `ఈ ${mass} kg ${objLabel} పై ${appliedForce} N push మరియు ${opposingForce} N opposing friction ఉంది. కాబట్టి net force equals ${magNet} N, acceleration equals ${accelMain.toFixed(2)} m/s².`
                : `ఈ ${mass} kg ${objLabel} పై ${appliedForce} N push మరియు ${opposingForce} N friction ఉంది. ముందుగా acceleration ఎంత ఉంటుందో guess చేయండి.`
            }
          />
        </div>

        {/* Bilingual explanation + Free-body diagram */}
        <div className="grid sm:grid-cols-12 gap-4 items-stretch">
          <div className="sm:col-span-6 vb-card p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading font-bold text-sm" style={{ color: "var(--vb-ink)" }}>
                Dynamic Equation
              </h2>
              <div className="flex gap-1">
                {(["en", "bilingual", "te"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setLang(m)}
                    aria-pressed={lang === m}
                    className="px-2 py-1 rounded-lg text-[11px] font-heading font-semibold cursor-pointer"
                    style={{
                      backgroundColor: lang === m ? "var(--vb-primary)" : "var(--vb-surface-muted)",
                      color: lang === m ? "#FFFFFF" : "var(--vb-ink-muted)",
                    }}
                  >
                    {m === "en" ? "EN" : m === "te" ? "తెలుగు" : "EN+తె"}
                  </button>
                ))}
              </div>
            </div>

            <div className="py-1">
              <MathFormula tex={`F_{\\text{net}} = ${appliedForce} - ${opposingForce} = ${magNet}\\,\\text{N}`} />
            </div>
            {answerRevealed ? (
              <div className="py-1 text-[#087F5B]">
                <MathFormula tex={`a = \\frac{${magNet}}{${mass}} = ${accelMain.toFixed(2)}\\,\\text{m/s}^2`} />
              </div>
            ) : (
              <p className="text-sm font-medium py-2 px-3 rounded-xl" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                Predict acceleration in the panel before revealing <em>a</em>.
              </p>
            )}

            {(lang === "te" || lang === "bilingual") && (
              <p className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
                ఫలిత బలం = ప్రయోగించిన బలం − వ్యతిరేక ఘర్షణ బలం. త్వరణం = ఫలిత బలం ÷ ద్రవ్యరాశి.
              </p>
            )}
          </div>

          {showFbd && (
            <div className="sm:col-span-6 vb-card p-5">
              <FreeBodyDiagram
                showTelugu={lang === "te" || lang === "bilingual"}
                spec={{
                  objectLabel: objLabel,
                  objectLabelTe: objLabelTe,
                  massKg: mass,
                  surfaceLabel: "Horizontal road surface",
                  forces: [
                    {
                      id: "push",
                      label: "Applied",
                      labelTe: "ప్రయోగించిన బలం",
                      magnitudeN: appliedForce,
                      direction: pushDir,
                      kind: "applied",
                    },
                    ...(opposingForce > 0
                      ? [
                          {
                            id: "fric",
                            label: "Friction",
                            labelTe: "ఘర్షణ",
                            magnitudeN: opposingForce,
                            direction: oppDir,
                            kind: "friction" as const,
                          },
                        ]
                      : []),
                  ],
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* DEDICATED SIDE CONTROL PANEL */}
      <aside className={`${compact ? "" : "lg:col-span-4"} vb-card p-6 space-y-6 lg:sticky lg:top-24`}>
        {/* Vehicle switcher */}
        <div className="space-y-2">
          <span className="text-xs font-heading font-semibold uppercase tracking-wide" style={{ color: "var(--vb-ink-muted)" }}>
            Vehicle
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["auto", "Model Auto"],
                ["cart", "Model Cart"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                aria-pressed={vehicle === k}
                onClick={() => updateParams(() => setVehicle(k))}
                className="py-2.5 px-3 rounded-xl text-sm font-heading font-semibold cursor-pointer transition-all"
                style={{
                  backgroundColor: vehicle === k ? "var(--vb-primary)" : "var(--vb-surface-muted)",
                  color: vehicle === k ? "#FFFFFF" : "var(--vb-ink)",
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Custom sliders */}
        <div className="space-y-5">
          <label className="block space-y-2">
            <span className="flex justify-between text-sm font-heading font-semibold">
              <span>Mass (m)</span>
              <span className="font-mono-tech" style={{ color: "var(--vb-primary)" }}>{mass} kg</span>
            </span>
            <input
              type="range"
              min={2}
              max={20}
              step={1}
              value={mass}
              onChange={(e) => updateParams(() => setMass(Number(e.target.value)))}
              className="vb-slider"
            />
          </label>

          <label className="block space-y-2">
            <span className="flex justify-between text-sm font-heading font-semibold">
              <span>Applied Force</span>
              <span className="font-mono-tech" style={{ color: "var(--vb-success)" }}>{appliedForce} N</span>
            </span>
            <input
              type="range"
              min={10}
              max={80}
              step={5}
              value={appliedForce}
              onChange={(e) => updateParams(() => setAppliedForce(Number(e.target.value)))}
              className="vb-slider"
            />
          </label>

          <label className="block space-y-2">
            <span className="flex justify-between text-sm font-heading font-semibold">
              <span>Opposing Force</span>
              <span className="font-mono-tech" style={{ color: "var(--vb-crimson)" }}>{opposingForce} N</span>
            </span>
            <input
              type="range"
              min={0}
              max={50}
              step={5}
              value={opposingForce}
              onChange={(e) => updateParams(() => setOpposingForce(Number(e.target.value)))}
              className="vb-slider"
            />
          </label>
        </div>

        {/* Direction & toggles */}
        <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: "var(--vb-border)" }}>
          <button
            type="button"
            onClick={() => updateParams(() => setPushDir((d) => (d === "right" ? "left" : "right")))}
            className="vb-btn-secondary w-full text-sm"
          >
            Direction: {pushDir === "right" ? "Right →" : "← Left"}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={compareMass}
              onClick={() => setCompareMass((v) => !v)}
              className="py-2 px-3 rounded-xl text-xs font-heading font-semibold cursor-pointer border transition-colors"
              style={{
                backgroundColor: compareMass ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                color: compareMass ? "var(--vb-primary)" : "var(--vb-ink-muted)",
                borderColor: compareMass ? "var(--vb-primary)" : "var(--vb-border)",
              }}
            >
              Compare 2× mass
            </button>
            <button
              type="button"
              aria-pressed={showFbd}
              onClick={() => setShowFbd((v) => !v)}
              className="py-2 px-3 rounded-xl text-xs font-heading font-semibold cursor-pointer border transition-colors"
              style={{
                backgroundColor: showFbd ? "var(--vb-lavender)" : "var(--vb-surface-muted)",
                color: showFbd ? "var(--vb-primary)" : "var(--vb-ink-muted)",
                borderColor: showFbd ? "var(--vb-primary)" : "var(--vb-border)",
              }}
            >
              Force diagram
            </button>
          </div>
        </div>

        {/* Prediction box (keeps acceleration hidden until submitted or revealed!) */}
        <div className="rounded-2xl p-4 space-y-3" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
          <label htmlFor="pg-predict" className="block font-heading font-bold text-sm" style={{ color: "var(--vb-ink)" }}>
            Predict acceleration (m/s²)
          </label>
          <div className="flex gap-2">
            <input
              id="pg-predict"
              type="number"
              step="0.1"
              value={prediction}
              onChange={(e) => setPrediction(e.target.value)}
              placeholder="e.g., 4"
              className="flex-1 min-w-0 rounded-xl border px-3 py-2 text-sm font-mono-tech"
              style={{ borderColor: "var(--vb-border-strong)", backgroundColor: "var(--vb-surface)" }}
            />
            <button type="button" onClick={handleCheckPrediction} className="vb-btn-primary text-xs px-4 min-h-10">
              Check Prediction
            </button>
          </div>
          {!answerRevealed && (
            <button
              type="button"
              onClick={() => setAnswerRevealed(true)}
              className="inline-flex items-center gap-1.5 text-xs font-heading font-semibold cursor-pointer"
              style={{ color: "var(--vb-primary)" }}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              Reveal answer
            </button>
          )}
          {predictionResult && (
            <p className="text-xs font-medium leading-relaxed" style={{ color: "var(--vb-ink)" }}>
              {predictionResult}
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
