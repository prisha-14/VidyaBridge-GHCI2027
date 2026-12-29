"use client";

import React, { useState } from "react";
import { Check, Minus } from "lucide-react";

const COMPARISON_ROWS = [
  { label: "Translation", conv: true, generic: true, vb: true },
  { label: "Concept explanation", conv: false, generic: true, vb: true },
  { label: "Controlled single-factor diagnostic checks", conv: false, generic: false, vb: true },
  { label: "Language vs. concept differentiation", conv: false, generic: false, vb: true },
  { label: "Prerequisite identification", conv: false, generic: false, vb: true },
  { label: "Evidence-based uncertainty & humility", conv: false, generic: false, vb: true },
  { label: "Teacher escalation on mixed evidence", conv: false, generic: false, vb: true },
  { label: "Fresh unhinted independent reassessment", conv: false, generic: false, vb: true },
];

const RESPONSES = {
  conv: {
    title: "Conventional translation workflow",
    body: "Translates the entire paragraph word-for-word into Telugu. Does not check whether the student lacked vocabulary, misread the sentence, held a physics misconception, or struggled with algebra.",
    note: "Helpful for access, blind to root cause.",
  },
  generic: {
    title: "Generic AI tutoring workflow",
    body: "Immediately explains “Friction opposes push, so (30 − 10) / 5 = 4 m/s².” Gives the right procedure, yet cannot tell whether a student understood or just memorized the worked solution.",
    note: "Explains before diagnosing.",
  },
  vb: {
    title: "VidyaBridge diagnostic workflow",
    body: "Holds back corrective feedback, runs 2–3 verified single-factor probes (Telugu parallel, glossary-only, diagram, concept check), updates Bayesian evidence, routes mixed cases to a teacher, teaches the matched barrier, then confirms with fresh numbers and zero hints.",
    note: "Diagnose before teaching.",
  },
};

export function WhyVidyaBridge() {
  const [selected, setSelected] = useState<keyof typeof RESPONSES>("vb");

  return (
    <section
      aria-labelledby="why-vb-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 space-y-6"
    >
      <div className="space-y-2 max-w-[68ch]">
        <h2 id="why-vb-heading" className="font-editorial text-3xl sm:text-4xl font-medium">
          Why VidyaBridge?
        </h2>
        <p className="text-sm sm:text-base" style={{ color: "var(--vb-ink-muted)" }}>
          Comparing demonstrated workflow designs — not making blanket claims about every product on the market.
        </p>
      </div>

      {/* Interactive 8 m/s² response switcher */}
      <div className="vb-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">
            How each workflow responds to the same wrong answer (<code className="font-mono-tech">8 m/s²</code>):
          </p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select workflow example">
            {(
              [
                ["conv", "Translation"],
                ["generic", "Generic AI Tutor"],
                ["vb", "VidyaBridge"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                aria-pressed={selected === k}
                onClick={() => setSelected(k)}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected === k ? "var(--vb-cobalt-action)" : "var(--vb-surface-muted)",
                  color: selected === k ? "#FFFFFF" : "var(--vb-ink)",
                  borderColor: selected === k ? "var(--vb-cobalt-action)" : "var(--vb-border)",
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="vb-card-muted p-4 space-y-1.5 vb-paper-margin">
          <h3 className="text-sm font-semibold">{RESPONSES[selected].title}</h3>
          <p className="text-sm leading-relaxed">{RESPONSES[selected].body}</p>
          <p className="text-xs font-semibold" style={{ color: "var(--vb-terracotta)" }}>
            {RESPONSES[selected].note}
          </p>
        </div>
      </div>

      {/* Accessible comparison table */}
      <div className="vb-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <caption className="visually-hidden">
              Workflow capability comparison across translation, generic AI tutoring, and VidyaBridge
            </caption>
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wide"
                style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink-muted)" }}
              >
                <th scope="col" className="py-3 px-4">Workflow Capability</th>
                <th scope="col" className="py-3 px-4 text-center">Translation Workflow</th>
                <th scope="col" className="py-3 px-4 text-center">Generic AI Tutor</th>
                <th scope="col" className="py-3 px-4 text-center" style={{ color: "var(--vb-cobalt-action)" }}>
                  VidyaBridge
                </th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.label} className="border-b last:border-b-0" style={{ borderColor: "var(--vb-border)" }}>
                  <th scope="row" className="py-3 px-4 font-medium">{row.label}</th>
                  {[row.conv, row.generic, row.vb].map((ok, i) => (
                    <td key={i} className="py-3 px-4 text-center">
                      {ok ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: "var(--vb-sage)" }}>
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Included</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs" style={{ color: "var(--vb-ink-muted)" }}>
                          <Minus className="w-4 h-4" aria-hidden="true" />
                          <span>Not typical</span>
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
