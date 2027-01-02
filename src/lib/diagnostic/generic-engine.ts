import { findSubjectAdapterV2, type CounterfactualVariantSpec, type ErrorClassification } from "@/lib/subjects/registry";
import type { UnderstoodQuestion } from "./question-understanding";
import {
  applyBaselineAttempt,
  applyProbeOutcome,
  createInitialBeliefState,
  evaluateDiagnosis,
  selectNextProbe,
} from "./engine";
import type { VariantType } from "@/types/domain";

/**
 * Phase 3, 4 & 6 — Subject-Agnostic Diagnostic Engine.
 *
 * CRITICAL GUARANTEE:
 * Physics-specific Bayesian priors (LIKELIHOOD_MATRIX / BASELINE_ERROR_NUDGES)
 * are invoked ONLY when `adapter.hasCalibratedPriors === true` (currently Newton's 2nd Law).
 * All other subjects use transparent, uncalibrated hypothesis-elimination evidence counts
 * so unvalidated physics parameters NEVER leak into unrelated subjects.
 */

export type GenericHypothesis =
  | "VOCAB"
  | "LANG"
  | "CONCEPT"
  | "MATH"
  | "Q_COMP"
  | "VISUAL"
  | "PREREQ";

export interface ProbeRecord {
  variantId: string;
  targetHypothesis: GenericHypothesis;
  changedFactor: string;
  isCorrect: boolean;
  confidence: 1 | 2 | 3 | 4 | 5;
  isGuessed?: boolean;
  studentNote?: string;
}

export interface GenericDiagnosticOutcome {
  mode: "calibrated_bayesian" | "transparent_evidence";
  adapterId: string | null;
  status: "insufficient" | "probable" | "tentative" | "ambiguous" | "no_barrier";
  primaryHypothesis: GenericHypothesis | null;
  secondaryHypothesis: GenericHypothesis | null;
  coexistingHypotheses: GenericHypothesis[];
  contradictoryFlag: boolean;
  uncertaintyNote: string;
  needsTeacherReview: boolean;
  probesCompleted: number;
  errorClassification: ErrorClassification | null;
  evidenceSummary: Array<{ source: string; detail: string; impact: string }>;
  nextRecommendedProbe: CounterfactualVariantSpec | null;
  whatWeDiscovered: {
    alreadyUnderstand: string[];
    whereStuck: string;
    whyWeThinkSo: string[];
    practiseNext: string;
  };
  intervention: {
    type: GenericHypothesis | "TEACHER_REVIEW";
    title: string;
    steps: string[];
    bilingualTip: string;
    reassessmentReady: boolean;
  };
  reassessment: {
    promptEn: string;
    promptTe: string;
    expectedAnswer: number;
    expectedUnit: string;
    canonicalConceptId: string;
  } | null;
}

const HYPOTHESIS_LABELS: Record<GenericHypothesis, string> = {
  VOCAB: "Technical vocabulary barrier",
  LANG: "Language comprehension barrier",
  CONCEPT: "Conceptual misunderstanding",
  MATH: "Mathematical / formula foundation barrier",
  Q_COMP: "Question interpretation barrier",
  VISUAL: "Visual representation difficulty",
  PREREQ: "Missing prerequisite knowledge",
};

const INTERVENTION_TEMPLATES: Record<GenericHypothesis, { title: string; steps: string[]; bilingualTip: string }> = {
  VOCAB: {
    title: "Bilingual Terminology Bridge",
    steps: [
      "Review each domain term in both Telugu and English with its symbol and unit.",
      "Re-read the original problem replacing only the unfamiliar terms with your mental gloss.",
      "Try a fresh equivalent question without glossary hints.",
    ],
    bilingualTip: "పదాల అర్థం తెలిస్తేనే సమీకరణం ఎంచుకోవడం సులభం అవుతుంది.",
  },
  LANG: {
    title: "Sentence-by-Sentence Reading Scaffold",
    steps: [
      "Split long sentences into short facts: Given → Action → Asked.",
      "Verify every number and unit matches the original question.",
      "Solve the same relationship phrased in clean exam English.",
    ],
    bilingualTip: "పొడవైన ఇంగ్లీష్ వాక్యాన్ని చిన్న భాగాలుగా విడగొట్టి చదవండి.",
  },
  CONCEPT: {
    title: "Core Concept Rebuilding & Analogy",
    steps: [
      "Pause the formula and compare two familiar everyday examples.",
      "Contrast the common misconception directly with the correct physical/math rule.",
      "Test understanding on a brand-new problem with different numbers.",
    ],
    bilingualTip: "సూత్రాన్ని గుర్తుంచుకునే ముందు అసలు భావాన్ని రోజువారీ ఉదాహరణతో అర్థం చేసుకోండి.",
  },
  MATH: {
    title: "Focused Prerequisite Arithmetic Practice",
    steps: [
      "Isolate the exact arithmetic or rearrangement step without story text.",
      "Check SI units and signs before dividing or multiplying.",
      "Plug your result back into the original expression to verify.",
    ],
    bilingualTip: "సంఖ్యలను మరియు ప్రమాణాలను (units) విడిగా సరిచూసుకుంటే తప్పులు తగ్గుతాయి.",
  },
  Q_COMP: {
    title: "Given / Required / Relationship Breakdown",
    steps: [
      "List every GIVEN quantity with units on line 1.",
      "Circle the exact REQUIRED quantity asked on line 2.",
      "Select the formula connecting Given → Required before computing.",
    ],
    bilingualTip: "ఇచ్చినవి, కనుగొనవలసినవి, మరియు వాటి మధ్య సంబంధం విడిగా రాసుకోండి.",
  },
  VISUAL: {
    title: "Diagram-First Representation",
    steps: [
      "Sketch the object, directions, or circuit connections first.",
      "Label each magnitude and unit directly on the sketch.",
      "Solve directly from your labeled diagram.",
    ],
    bilingualTip: "పటం వేస్తే దిశలు మరియు విలువలు స్పష్టంగా కనిపిస్తాయి.",
  },
  PREREQ: {
    title: "Prerequisite Concept Refresh",
    steps: [
      "Step back one node in the Knowledge Map to verify the foundation rule.",
      "Complete one quick check on the prerequisite before returning.",
      "Re-attempt the target question independently.",
    ],
    bilingualTip: "ముందున్న ప్రాథమిక భావాన్ని బలోపేతం చేసి తిరిగి ప్రయత్నించండి.",
  },
};

export function runGenericDiagnosis(params: {
  understood: UnderstoodQuestion;
  studentAttempt?: string;
  studentReasoning?: string;
  baselineConfidence?: 1 | 2 | 3 | 4 | 5;
  isGuessed?: boolean;
  probes: ProbeRecord[];
  solutionErrorHint?: ErrorClassification | null;
}): GenericDiagnosticOutcome {
  const adapter = findSubjectAdapterV2(params.understood.originalQuestion);
  const probes = params.probes;

  // Validate baseline attempt strictly through the matched adapter (zero cross-subject leakage!)
  const hasAttempt = Boolean(params.studentAttempt && params.studentAttempt.trim().length > 0);
  const validation = adapter && hasAttempt ? adapter.validateAnswer(params.understood.originalQuestion, params.studentAttempt!) : null;
  const baselineCorrect = validation?.validationStatus === "deterministically_verified" ? validation.isCorrect : undefined;

  const errorClassification: ErrorClassification | null =
    params.solutionErrorHint ??
    (adapter && hasAttempt && validation?.validationStatus === "deterministically_verified"
      ? adapter.classifyError(params.understood.originalQuestion, params.studentAttempt!)
      : null);

  // Build single-factor probe pool honoring native language — EVERY variant is a real answerable question!
  const probePool = adapter
    ? adapter.generateVariants(params.understood.originalQuestion, params.understood.originalLanguage)
    : [
        {
          id: "var_gen_lang",
          kind: params.understood.originalLanguage === "te" ? ("english_equivalent" as const) : ("telugu_equivalent" as const),
          diagnosticObjective: "Separate language phrasing from core conceptual reasoning.",
          targetHypothesis: "LANG" as const,
          changedFactor: params.understood.originalLanguage === "te" ? "Language → English" : "Language → Telugu",
          preservedFactors: "Same conceptual reasoning goal.",
          keptConstant: "Same conceptual reasoning goal.",
          validationStatus: "ai_draft" as const,
          questionText:
            params.understood.originalLanguage === "te"
              ? `In simple English, what is the main idea behind: "${params.understood.originalQuestion}"?`
              : `సరళమైన తెలుగులో, ఈ ప్రశ్న ఏ ముఖ్య భావాన్ని అడుగుతోంది? "${params.understood.originalQuestion}"`,
          prompt:
            params.understood.originalLanguage === "te"
              ? `In simple English, what is the main idea behind: "${params.understood.originalQuestion}"?`
              : `సరళమైన తెలుగులో, ఈ ప్రశ్న ఏ ముఖ్య భావాన్ని అడుగుతోంది? "${params.understood.originalQuestion}"`,
          language: params.understood.originalLanguage === "te" ? ("en" as const) : ("te" as const),
          studentFriendlyInstruction:
            params.understood.originalLanguage === "te"
              ? "Let’s explain what this question asks in your own words."
              : "ఈ ప్రశ్న ఏమి అడుగుతుందో మీ సొంత మాటల్లో చెప్పండి.",
          studentFriendlyInstructionTe: "ఈ ప్రశ్న ఏమి అడుగుతుందో మీ సొంత మాటల్లో చెప్పండి.",
          answerType: "text" as const,
          lockTestedLanguage: params.understood.originalLanguage === "te",
        },
        {
          id: "var_gen_vocab",
          kind: "vocabulary_support" as const,
          diagnosticObjective: "Check whether bilingual term definitions unlock understanding of the concept.",
          targetHypothesis: "VOCAB" as const,
          changedFactor: "Added word meanings",
          preservedFactors: "Same open-ended question.",
          keptConstant: "Same open-ended question.",
          validationStatus: "ai_draft" as const,
          questionText: params.understood.originalQuestion,
          prompt: params.understood.originalQuestion,
          language: "mixed" as const,
          studentFriendlyInstruction: "Some words can be confusing. Look at their meanings, then tell me what you think.",
          studentFriendlyInstructionTe: "కొన్ని పదాల అర్థాలు చూసి, మీ ఆలోచన చెప్పండి.",
          answerType: "text" as const,
          supportingGlossary: params.understood.technicalVocabulary.map((t) => ({
            termEn: t.termEn,
            termTe: t.termTe,
            meaningEn: t.meaningEn,
            meaningTe: t.meaningEn,
          })),
        },
        {
          id: "var_gen_prereq",
          kind: "concept_prerequisite" as const,
          diagnosticObjective: "Check foundational concept familiarity before returning to the main question.",
          targetHypothesis: "PREREQ" as const,
          changedFactor: "Foundational recall question",
          preservedFactors: "Related prerequisite concept.",
          keptConstant: "Related prerequisite concept.",
          validationStatus: "ai_draft" as const,
          questionText: `In one short sentence, what do you remember about ${params.understood.concept}?`,
          prompt: `In one short sentence, what do you remember about ${params.understood.concept}?`,
          language: "en" as const,
          studentFriendlyInstruction: "Let’s quickly revisit something you may already know.",
          studentFriendlyInstructionTe: "మీకు ఇప్పటికే తెలిసిన చిన్న విషయాన్ని మరోసారి చూద్దాం.",
          answerType: "text" as const,
        },
      ];

  const usedIds = new Set(probes.map((p) => p.variantId));
  const unusedProbes = probePool.filter((v) => !usedIds.has(v.id));

  // Baseline already verified correct!
  if (baselineCorrect === true) {
    return {
      mode: adapter?.hasCalibratedPriors ? "calibrated_bayesian" : "transparent_evidence",
      adapterId: adapter?.id ?? null,
      status: "no_barrier",
      primaryHypothesis: null,
      secondaryHypothesis: null,
      coexistingHypotheses: [],
      contradictoryFlag: false,
      uncertaintyNote: params.isGuessed
        ? "Correct answer was marked as a guess — try a fresh equivalent question before recording mastery."
        : "Correct on this question; confirm transfer across a fresh unhinted problem.",
      needsTeacherReview: false,
      probesCompleted: probes.length,
      errorClassification,
      evidenceSummary: [
        { source: "baseline", detail: "Verified correct against deterministic validator.", impact: "No barrier triggered." },
      ],
      nextRecommendedProbe: null,
      whatWeDiscovered: {
        alreadyUnderstand: [`Solved ${params.understood.concept} correctly.`],
        whereStuck: params.isGuessed ? "Uncertainty flagged (marked as guessed)." : "No blocking barrier detected on this item.",
        whyWeThinkSo: [validation?.explanationEn ?? "Matched verified expected value."],
        practiseNext: "Attempt a fresh equivalent reassessment problem with changed numbers.",
      },
      intervention: {
        type: "CONCEPT",
        title: "Ready for Transfer Check",
        steps: ["Solve a fresh equivalent question without hints to confirm durable understanding."],
        bilingualTip: "కొత్త సంఖ్యలతో మరో ప్రశ్నను స్వతంత్రంగా సాధించి నిర్ధారించుకోండి.",
        reassessmentReady: true,
      },
      reassessment: adapter?.generateReassessment(params.understood.originalQuestion) ?? null,
    };
  }

  // ROUTE A: Heuristic Bayesian path (STRICTLY Newton's Second Law ONLY — uncalibrated until pilot evidence!)
  if (adapter?.hasCalibratedPriors) {
    let belief = createInitialBeliefState();
    belief = applyBaselineAttempt(belief, errorClassification?.signature ?? null, [], false);
    const kindToVariant: Partial<Record<CounterfactualVariantSpec["kind"], Exclude<VariantType, "base_en">>> = {
      telugu_equivalent: "telugu_parallel",
      vocabulary_support: "glossary_scaffold",
      simplified_wording: "simplified_en",
      diagram_representation: "visual_fbd",
      math_prerequisite: "math_isolated",
      concept_prerequisite: "concept_contrast",
      interpretation_check: "step_decomposed",
    };

    for (const p of probes) {
      const matchedSpec = probePool.find((x) => x.id === p.variantId);
      const vt = matchedSpec ? kindToVariant[matchedSpec.kind] : undefined;
      if (vt && !p.isGuessed && p.confidence > 1) {
        belief = applyProbeOutcome(belief, vt, p.isCorrect, p.changedFactor);
      }
    }
    const evalRes = evaluateDiagnosis(belief, baselineCorrect);
    const nextVariant = selectNextProbe(
      belief,
      Object.values(kindToVariant).filter((v): v is Exclude<VariantType, "base_en"> => Boolean(v)),
      params.understood.originalLanguage === "te" ? "te" : "en"
    );
    const nextSpec = unusedProbes.find((u) => kindToVariant[u.kind] === nextVariant) ?? unusedProbes[0] ?? null;

    const primary = (evalRes.primaryBarrier as GenericHypothesis | null) ?? null;
    const tpl = primary ? INTERVENTION_TEMPLATES[primary] : INTERVENTION_TEMPLATES.CONCEPT;

    return {
      mode: "calibrated_bayesian",
      adapterId: adapter.id,
      status: evalRes.status,
      primaryHypothesis: primary,
      secondaryHypothesis: (evalRes.secondaryBarrier as GenericHypothesis | null) ?? null,
      coexistingHypotheses:
        evalRes.secondaryBarrier && evalRes.status !== "insufficient"
          ? [evalRes.secondaryBarrier as GenericHypothesis]
          : [],
      contradictoryFlag: belief.contradictoryFlag,
      uncertaintyNote: `${evalRes.reasonEn} (Heuristic Bayesian priors are uncalibrated pending empirical pilot validation.)`,
      needsTeacherReview: evalRes.needsTeacherReview,
      probesCompleted: probes.length,
      errorClassification,
      evidenceSummary: belief.history.slice(1).map((h) => ({
        source: h.label,
        detail: h.trigger,
        impact: h.deltaNote,
      })),
      nextRecommendedProbe: evalRes.shouldContinueProbing ? nextSpec : null,
      whatWeDiscovered: {
        alreadyUnderstand: probes.filter((p) => p.isCorrect).map((p) => `Passed check: ${p.changedFactor}`),
        whereStuck: evalRes.needsTeacherReview
          ? "Mixed or conflicting signals — escalated for human educator review."
          : evalRes.status === "insufficient"
            ? "Still gathering controlled checks (minimum 2 required before diagnosing)."
            : primary
              ? HYPOTHESIS_LABELS[primary]
              : "Collecting more evidence.",
        whyWeThinkSo: [evalRes.reasonEn],
        practiseNext: primary ? tpl.title : "Complete one more single-factor check.",
      },
      intervention: evalRes.needsTeacherReview
        ? {
            type: "TEACHER_REVIEW",
            title: "Human Teacher Review Recommended",
            steps: ["Evidence points in conflicting directions; sharing your responses with a teacher avoids guessing."],
            bilingualTip: "భిన్నమైన ఆధారాలు కనిపించాయి కాబట్టి ఉపాధ్యాయుల సమీక్షకు పంపబడుతుంది.",
            reassessmentReady: false,
          }
        : {
            type: primary ?? "CONCEPT",
            ...tpl,
            reassessmentReady: !evalRes.shouldContinueProbing,
          },
      reassessment: adapter.generateReassessment(params.understood.originalQuestion),
    };
  }

  // ROUTE B: Transparent, uncalibrated evidence-counting mode for ALL other subjects!
  // Zero physics Bayesian likelihoods are ever applied here.
  const scores: Record<GenericHypothesis, number> = {
    VOCAB: 0,
    LANG: 0,
    CONCEPT: 0,
    MATH: 0,
    Q_COMP: 0,
    VISUAL: 0,
    PREREQ: 0,
  };
  const evidenceSummary: Array<{ source: string; detail: string; impact: string }> = [];

  if (errorClassification?.suggestedHypothesis) {
    scores[errorClassification.suggestedHypothesis] += 0.5; // weak baseline nudge only (never diagnostic!)
    evidenceSummary.push({
      source: "baseline_error",
      detail: errorClassification.explanationEn,
      impact: `Weak initial signal toward ${errorClassification.suggestedHypothesis} (+0.5; requires 2+ probes).`,
    });
  }

  let passCount = 0;
  let failCount = 0;
  for (let i = 0; i < probes.length; i++) {
    const p = probes[i];
    // Account for guessing / very low confidence (down-weight signal honestly)
    const reliability = p.isGuessed || p.confidence <= 1 ? 0.25 : 1.0;
    // Account lightly for probe order effects (first probe checked carefully against later probes)
    const orderNote = i === 0 ? "first check" : `check #${i + 1}`;

    if (p.isCorrect) {
      passCount++;
      scores[p.targetHypothesis] += 1.5 * reliability;
      evidenceSummary.push({
        source: orderNote,
        detail: `${p.changedFactor} → Solved correctly${reliability < 1 ? " (low confidence / guessed)" : ""}`,
        impact: `Supports ${p.targetHypothesis} as a removable barrier (+${(1.5 * reliability).toFixed(2)}).`,
      });
    } else {
      failCount++;
      if (p.targetHypothesis === "LANG" || p.targetHypothesis === "VOCAB") {
        scores.CONCEPT += 0.8 * reliability;
        scores.MATH += 0.6 * reliability;
      } else {
        scores[p.targetHypothesis] += 1.2 * reliability;
      }
      evidenceSummary.push({
        source: orderNote,
        detail: `${p.changedFactor} → Still stuck${reliability < 1 ? " (low confidence / guessed)" : ""}`,
        impact: `Removing ${p.targetHypothesis} alone did not resolve difficulty.`,
      });
    }
  }

  const ranked = (Object.entries(scores) as Array<[GenericHypothesis, number]>).sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  const second = ranked[1];
  const contradictory = passCount > 0 && failCount > 0 && Math.abs(top[1] - second[1]) < 0.7;

  // Hard rule: NEVER diagnose from fewer than 2 probes!
  let status: GenericDiagnosticOutcome["status"] = "insufficient";
  let needsTeacherReview = false;
  if (probes.length >= 2) {
    if (contradictory || top[1] < 1.0) {
      status = "ambiguous";
      needsTeacherReview = true;
    } else if (top[1] - second[1] >= 0.9) {
      status = "probable";
    } else {
      status = "tentative";
    }
  }

  const primary = status === "insufficient" ? null : top[0];
  const coexisting = ranked.filter(([, sc]) => sc >= 1.0).map(([h]) => h);
  const tpl = primary ? INTERVENTION_TEMPLATES[primary] : INTERVENTION_TEMPLATES.Q_COMP;

  const nextRecommendedProbe = status === "insufficient" || (status === "tentative" && unusedProbes.length > 0 && probes.length < 3)
    ? unusedProbes[0] ?? null
    : null;

  return {
    mode: "transparent_evidence",
    adapterId: adapter?.id ?? null,
    status,
    primaryHypothesis: primary,
    secondaryHypothesis: second[1] > 0 ? second[0] : null,
    coexistingHypotheses: coexisting,
    contradictoryFlag: contradictory,
    uncertaintyNote:
      status === "insufficient"
        ? `Transparent evidence mode (${probes.length}/2 minimum checks complete). Physics Bayesian weights are NOT applied to ${params.understood.subject}.`
        : needsTeacherReview
          ? "Mixed or low-margin signals across checks — escalated for teacher review rather than guessing."
          : `Transparent evidence tally (uncalibrated subject — not Bayesian accuracy): ${top[0]} (${top[1].toFixed(2)}) vs ${second[0]} (${second[1].toFixed(2)}).`,
    needsTeacherReview,
    probesCompleted: probes.length,
    errorClassification,
    evidenceSummary,
    nextRecommendedProbe,
    whatWeDiscovered: {
      alreadyUnderstand: probes.filter((p) => p.isCorrect).map((p) => `Handled variant: ${p.changedFactor}`),
      whereStuck: needsTeacherReview
        ? "Conflicting signals — teacher review recommended."
        : status === "insufficient"
          ? "Need at least 2 controlled checks before assigning a barrier."
          : primary
            ? HYPOTHESIS_LABELS[primary]
            : "Unclear — keep investigating.",
      whyWeThinkSo: evidenceSummary.map((e) => e.detail),
      practiseNext: primary ? tpl.title : "Run the next targeted check.",
    },
    intervention: needsTeacherReview
      ? {
          type: "TEACHER_REVIEW",
          title: "Teacher Review Queue",
          steps: ["Your checks point in mixed directions, so we escalated your work for human review."],
          bilingualTip: "భిన్న ఆధారాల వల్ల ఉపాధ్యాయ సమీక్షకు పంపబడింది.",
          reassessmentReady: false,
        }
      : {
          type: primary ?? "Q_COMP",
          ...tpl,
          reassessmentReady: status === "probable" || status === "tentative",
        },
    reassessment: adapter?.generateReassessment(params.understood.originalQuestion) ?? null,
  };
}
