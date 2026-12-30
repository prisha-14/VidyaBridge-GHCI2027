"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Compass, List, Network } from "lucide-react";
import { KNOWLEDGE_GRAPH_NODES, type ConceptNode, type NodeState } from "@/lib/data/knowledge-graph";
import { AudioPlayer } from "@/components/speech/AudioPlayer";
import type { GlossaryTerm, LearningDnaRecord } from "@/types/domain";

function stateMeta(state: NodeState) {
  if (state === "mastered") {
    return { label: "Demonstrated", bg: "#DDF8EF", fg: "#087F5B", border: "#087F5B", Icon: CheckCircle2 };
  }
  if (state === "needs_practice") {
    return { label: "Needs Practice", bg: "#FFF0E5", fg: "#9A5205", border: "#D97706", Icon: AlertTriangle };
  }
  if (state === "learning") {
    return { label: "Learning Now", bg: "#EFEDFF", fg: "#5B4CF0", border: "#5B4CF0", Icon: Compass };
  }
  return { label: "Not Assessed", bg: "#F2F3FB", fg: "#596078", border: "#CFD3E7", Icon: Circle };
}

function inferNodeState(node: ConceptNode, dna: LearningDnaRecord[]): NodeState {
  const rec = dna.find((d) => d.dimension === node.linkedBarrier);
  if (node.id === "newton_2nd" && (!rec || rec.evidenceCount === 0)) return "learning";
  if (!rec || rec.evidenceCount === 0) return "unassessed";
  if (rec.masteryScore >= 65) return "mastered";
  if (rec.masteryScore < 55) return "needs_practice";
  return "learning";
}

export function KnowledgeGraph({
  dna = [],
  glossary = [],
}: {
  dna?: LearningDnaRecord[];
  glossary?: GlossaryTerm[];
}) {
  const [selectedId, setSelectedId] = useState<string>("newton_2nd");
  const [viewMode, setViewMode] = useState<"graph" | "list">("graph");
  const [dynamicNodes, setDynamicNodes] = useState<
    Array<{ id: string; subjectName: string; topic: string; labelEn: string; labelTe: string; explanationEn: string; reviewStatus: string; prerequisites: string[] }>
  >([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/graph")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { nodes?: Array<{ origin?: string; id: string; subjectName: string; topic: string; labelEn: string; labelTe: string; explanationEn: string; reviewStatus: string; prerequisites: string[] }> } | null) => {
        if (!cancelled && d?.nodes) {
          setDynamicNodes(d.nodes.filter((n) => n.origin === "dynamic"));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const nodeStateMap = new Map<string, NodeState>(
    KNOWLEDGE_GRAPH_NODES.map((n) => [n.id, inferNodeState(n, dna)])
  );
  const selected = KNOWLEDGE_GRAPH_NODES.find((n) => n.id === selectedId) ?? KNOWLEDGE_GRAPH_NODES[0];
  const n2NeedsHelp = nodeStateMap.get("newton_2nd") === "needs_practice";
  const highlightedPrereqs = new Set(
    selected.prerequisites.length > 0
      ? selected.prerequisites
      : n2NeedsHelp
        ? ["basic_math", "vectors", "net_force"]
        : []
  );

  const selectedState = stateMeta(nodeStateMap.get(selected.id) ?? "unassessed");
  const nodeGlossary = glossary.filter((g) => selected.glossaryIds.includes(g.id));

  // Position coordinates for SVG desktop dependency graph (6 tiers x 3 lanes, generous box width)
  const pos = (n: ConceptNode) => ({
    x: 108 + n.tier * 204,
    y: 74 + n.lane * 116,
  });

  return (
    <section className="space-y-4" aria-labelledby="kg-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="kg-heading" className="font-editorial text-2xl font-medium">
            Concept Dependency Graph
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--vb-ink-muted)" }}>
            Explore prerequisites behind Newton’s Second Law. States come strictly from your recorded Learning DNA evidence (no invented mastery).
          </p>
        </div>

        <div className="flex gap-1 p-1 rounded-xl border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }} role="group" aria-label="Knowledge graph view">
          <button
            type="button"
            aria-pressed={viewMode === "graph"}
            onClick={() => setViewMode("graph")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: viewMode === "graph" ? "var(--vb-cobalt-action)" : "transparent",
              color: viewMode === "graph" ? "#FFFFFF" : "var(--vb-ink-muted)",
            }}
          >
            <Network className="w-3.5 h-3.5" aria-hidden="true" /> Graph
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "list"}
            onClick={() => setViewMode("list")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: viewMode === "list" ? "var(--vb-cobalt-action)" : "transparent",
              color: viewMode === "list" ? "#FFFFFF" : "var(--vb-ink-muted)",
            }}
          >
            <List className="w-3.5 h-3.5" aria-hidden="true" /> List View
          </button>
        </div>
      </div>

      {/* Legend (color + icon + text) */}
      <div className="flex flex-wrap gap-2 text-xs">
        {(["mastered", "needs_practice", "learning", "unassessed"] as NodeState[]).map((st) => {
          const m = stateMeta(st);
          const Icon = m.Icon;
          return (
            <span key={st} className="vb-badge border" style={{ backgroundColor: m.bg, color: m.fg, borderColor: m.border }}>
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{m.label}</span>
            </span>
          );
        })}
      </div>

      {/* Visual SVG Graph (desktop / tablet) */}
      {viewMode === "graph" ? (
        <div className="vb-card p-4 overflow-x-auto">
          <svg viewBox="0 0 1240 365" className="w-full min-w-[840px] h-auto" role="group" aria-label="Interactive physics concept dependency graph">
            <defs>
              <marker id="kg-arrow" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
                <polygon points="0 0, 8 3.5, 0 7" fill="#475569" />
              </marker>
              <marker id="kg-arrow-hi" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto">
                <polygon points="0 0, 8 3.5, 0 7" fill="#5B4CF0" />
              </marker>
            </defs>

            {/* Prerequisite edges */}
            {KNOWLEDGE_GRAPH_NODES.map((target) => {
              const tPos = pos(target);
              const allSources = [
                ...target.prerequisites.map((id) => ({ id, alt: false })),
                ...(target.alternateBranchFrom ?? []).map((id) => ({ id, alt: true })),
              ];
              return allSources.map(({ id, alt }) => {
                const src = KNOWLEDGE_GRAPH_NODES.find((n) => n.id === id);
                if (!src) return null;
                const sPos = pos(src);
                const highlight = target.id === selected.id || (n2NeedsHelp && target.id === "newton_2nd");
                return (
                  <line
                    key={`${src.id}-${target.id}`}
                    x1={sPos.x + 88}
                    y1={sPos.y}
                    x2={tPos.x - 92}
                    y2={tPos.y}
                    stroke={highlight ? "#5B4CF0" : "#CBD5E1"}
                    strokeWidth={highlight ? 2.5 : 1.75}
                    strokeDasharray={alt ? "5 4" : undefined}
                    markerEnd={highlight ? "url(#kg-arrow-hi)" : "url(#kg-arrow)"}
                  />
                );
              });
            })}

            {/* Nodes */}
            {KNOWLEDGE_GRAPH_NODES.map((node) => {
              const p = pos(node);
              const st = stateMeta(nodeStateMap.get(node.id) ?? "unassessed");
              const isSelected = node.id === selected.id;
              const isPrereqHi = highlightedPrereqs.has(node.id);
              return (
                <g
                  key={node.id}
                  transform={`translate(${p.x - 88}, ${p.y - 36})`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.labelEn} — ${st.label}`}
                  onClick={() => setSelectedId(node.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(node.id);
                    }
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <rect
                    width="176"
                    height="72"
                    rx="16"
                    fill={st.bg}
                    stroke={isSelected ? "#15172B" : isPrereqHi ? "#5B4CF0" : st.border}
                    strokeWidth={isSelected ? 3.5 : isPrereqHi ? 2.5 : 1.75}
                  />
                  <text x="88" y="24" textAnchor="middle" fontSize="11.2" fontWeight="700" fill="#15172B">
                    {node.labelEn}
                  </text>
                  <text x="88" y="42" textAnchor="middle" fontSize="10" fill="#5B4CF0">
                    {node.labelTe}
                  </text>
                  <text x="88" y="59" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={st.fg}>
                    {st.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        /* Accessible Simplified List View */
        <ol className="space-y-2">
          {KNOWLEDGE_GRAPH_NODES.map((node) => {
            const st = stateMeta(nodeStateMap.get(node.id) ?? "unassessed");
            const Icon = st.Icon;
            const active = node.id === selected.id;
            return (
              <li key={node.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(node.id)}
                  aria-pressed={active}
                  className="w-full text-left p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                  style={{
                    borderColor: active ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                    backgroundColor: active ? "var(--vb-cobalt-soft)" : "var(--vb-surface)",
                  }}
                >
                  <div>
                    <div className="font-semibold text-sm">{node.labelEn}</div>
                    <div className="font-telugu text-xs" lang="te" style={{ color: "var(--vb-terracotta)" }}>{node.labelTe}</div>
                    {node.prerequisites.length > 0 && (
                      <div className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                        Requires: {node.prerequisites.map((id) => KNOWLEDGE_GRAPH_NODES.find((x) => x.id === id)?.labelEn).join(", ")}
                      </div>
                    )}
                  </div>
                  <span className="vb-badge border" style={{ backgroundColor: st.bg, color: st.fg, borderColor: st.border }}>
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    {st.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {/* Selected Node Detail Panel */}
      <article className="vb-card p-5 sm:p-6 space-y-4 vb-paper-margin">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-editorial text-2xl font-medium">{selected.labelEn}</h3>
            <p className="font-telugu text-sm font-semibold" lang="te" style={{ color: "var(--vb-terracotta)" }}>
              {selected.labelTe}
            </p>
          </div>
          <span className="vb-badge border" style={{ backgroundColor: selectedState.bg, color: selectedState.fg, borderColor: selectedState.border }}>
            {selectedState.label}
          </span>
        </div>

        <p className="text-sm leading-relaxed">{selected.explanationEn}</p>
        <p className="font-telugu text-xs leading-relaxed" lang="te" style={{ color: "var(--vb-ink-muted)" }}>
          {selected.explanationTe}
        </p>

        <AudioPlayer
          compact
          label={selected.labelEn}
          textEn={`${selected.labelEn}. ${selected.explanationEn}`}
          textTe={`${selected.labelTe}. ${selected.explanationTe}`}
          textMixed={`${selected.labelEn}, ${selected.labelTe}. ${selected.explanationTe}`}
        />

        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div className="vb-card-muted p-3 space-y-1">
            <strong>Prerequisites:</strong>
            <p style={{ color: "var(--vb-ink-muted)" }}>
              {selected.prerequisites.length === 0
                ? "Entry concept (no earlier prerequisites)."
                : selected.prerequisites.map((id) => KNOWLEDGE_GRAPH_NODES.find((x) => x.id === id)?.labelEn).join(" → ")}
            </p>
          </div>
          <div className="vb-card-muted p-3 space-y-1">
            <strong>Recommended intervention:</strong>
            <p style={{ color: "var(--vb-ink-muted)" }}>{selected.interventionHintEn}</p>
          </div>
          <div className="vb-card-muted p-3 space-y-1">
            <strong>Practice question:</strong>
            <p>{selected.practicePromptEn}</p>
          </div>
          <div className="vb-card-muted p-3 space-y-1">
            <strong>Supporting source:</strong>
            <p className="font-mono-tech" style={{ color: "var(--vb-cobalt-action)" }}>{selected.sourceRef}</p>
          </div>
        </div>

        {nodeGlossary.length > 0 && (
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="font-semibold mr-1">Glossary:</span>
            {nodeGlossary.map((g) => (
              <span key={g.id} className="px-2 py-0.5 rounded border" style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)" }}>
                {g.termEn} · <span className="font-telugu" lang="te">{g.termTe}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-1">
          <Link href={`/learn/${selected.lessonId ?? "lesson_newton_2nd"}`} className="vb-btn-primary text-sm">
            <span>Practise This Concept</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link href="/diagnose" className="vb-btn-secondary text-sm">
            Add Concept via Doubt
          </Link>
        </div>
      </article>

      {/* Dynamically added canonical concept nodes across subjects (persisted in Supabase) */}
      {dynamicNodes.length > 0 && (
        <div className="vb-card p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading font-bold text-lg">Cross-Subject Dynamic Concepts ({dynamicNodes.length})</h3>
            <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
              Canonical IDs · Live DB
            </span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {dynamicNodes.map((dn) => (
              <div key={dn.id} className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-heading font-bold" style={{ color: "var(--vb-primary)" }}>{dn.subjectName}</span>
                  <span className="opacity-70">{dn.reviewStatus.replace(/_/g, " ")}</span>
                </div>
                <div className="font-semibold text-sm">{dn.labelEn}</div>
                {dn.labelTe && <div className="font-telugu" lang="te" style={{ color: "var(--vb-primary)" }}>{dn.labelTe}</div>}
                {dn.prerequisites.length > 0 && (
                  <div style={{ color: "var(--vb-ink-muted)" }}>
                    Prereqs: {dn.prerequisites.map((p) => p.split("::")[1]?.replace(/_/g, " ") ?? p).join(", ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
