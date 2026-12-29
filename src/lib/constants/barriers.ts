import type { BarrierType } from "@/types/domain";

export interface BarrierMeta {
  id: BarrierType;
  shortLabel: string;
  labelEn: string;
  labelTe: string;
  descriptionEn: string;
  descriptionTe: string;
  interventionTitleEn: string;
  interventionTitleTe: string;
  color: string;
  bgTint: string;
  borderStyle: "solid" | "dashed" | "dotted" | "double";
  iconKey:
    | "book-open"
    | "languages"
    | "atom"
    | "calculator"
    | "file-search"
    | "compass";
}

export const BARRIER_META: Record<BarrierType, BarrierMeta> = {
  VOCAB: {
    id: "VOCAB",
    shortLabel: "Vocabulary",
    labelEn: "Technical Vocabulary Gap",
    labelTe: "సాంకేతిక పదజాలం లోపం",
    descriptionEn:
      "Understands the physics logic when key terms are known, but lacks the English-to-Telugu mapping for domain words like 'net force' or 'friction'.",
    descriptionTe:
      "కీలక పదాలు తెలిసినప్పుడు భౌతికశాస్త్ర తర్కాన్ని అర్థం చేసుకుంటారు; కానీ 'net force' లేదా 'friction' వంటి ఇంగ్లీష్ పదాల అర్థంలో ఇబ్బంది పడతారు.",
    interventionTitleEn: "Bilingual Term Bridge",
    interventionTitleTe: "ద్విభాషా పద వంతెన",
    color: "#B45309",
    bgTint: "#FEF3C7",
    borderStyle: "solid",
    iconKey: "book-open",
  },
  LANG: {
    id: "LANG",
    shortLabel: "Language",
    labelEn: "Language Comprehension Barrier",
    labelTe: "భాషా అవగాహన అడ్డంకి",
    descriptionEn:
      "Knows individual physics terms, yet loses meaning in multi-clause English sentence structure, passive voice, or opposing-direction phrasing.",
    descriptionTe:
      "విడివిడి సాంకేతిక పదాలు తెలిసినప్పటికీ, పొడవైన ఇంగ్లీష్ వాక్య నిర్మాణం వల్ల అర్థాన్ని కోల్పోతారు.",
    interventionTitleEn: "Sentence-Chunked Reading Guide",
    interventionTitleTe: "వాక్య విభజన మార్గదర్శిని",
    color: "#4338CA",
    bgTint: "#E0E7FF",
    borderStyle: "dashed",
    iconKey: "languages",
  },
  CONCEPT: {
    id: "CONCEPT",
    shortLabel: "Conceptual",
    labelEn: "Conceptual Misunderstanding",
    labelTe: "భావనాత్మక అపార్థం",
    descriptionEn:
      "Holds an alternative mental model of the physics law (for example, adding opposing forces or believing heavier objects accelerate faster under the same push).",
    descriptionTe:
      "వ్యతిరేక బలాలను కలపడం లేదా ఎక్కువ బరువు ఉన్న వస్తువు వేగంగా త్వరణం చెందుతుందని అనుకోవడం వంటి భౌతికశాస్త్ర భావనలో అపార్థం.",
    interventionTitleEn: "Empty vs. Loaded Cart Simulator",
    interventionTitleTe: "ఖాళీ vs బరువైన బండి అనుకరణ",
    color: "#B91C1C",
    bgTint: "#FEE2E2",
    borderStyle: "double",
    iconKey: "atom",
  },
  MATH: {
    id: "MATH",
    shortLabel: "Maths",
    labelEn: "Mathematical Prerequisite Gap",
    labelTe: "గణిత ప్రాథమిక లోపం",
    descriptionEn:
      "Understands the physical setup but makes errors rearranging F = m·a, handling subtraction signs, dividing, or checking SI units.",
    descriptionTe:
      "భౌతికశాస్త్ర పరిస్థితిని అర్థం చేసుకున్నా, F = m·a సమీకరణాన్ని మార్చడం, విభజన లేదా SI యూనిట్లలో తప్పులు చేస్తారు.",
    interventionTitleEn: "Step-by-Step Algebra Isolation",
    interventionTitleTe: "దశలవారీ బీజగణిత సాధన",
    color: "#0F766E",
    bgTint: "#CCFBF1",
    borderStyle: "dotted",
    iconKey: "calculator",
  },
  Q_COMP: {
    id: "Q_COMP",
    shortLabel: "Question Read",
    labelEn: "Question Comprehension Difficulty",
    labelTe: "ప్రశ్నను చదవడంలో ఇబ్బంది",
    descriptionEn:
      "Understands concepts and math, yet misreads what the prompt asks for (such as stopping at net force instead of finding acceleration).",
    descriptionTe:
      "భావన మరియు గణితం తెలిసినా, ప్రశ్న ఏమి అడుగుతుందో తప్పుగా గుర్తిస్తారు (ఉదా: త్వరణానికి బదులు ఫలిత బలంతో ఆగిపోవడం).",
    interventionTitleEn: "Problem-Dissection Checklist",
    interventionTitleTe: "ప్రశ్న విశ్లేషణ జాబితా",
    color: "#7E22CE",
    bgTint: "#F3E8FF",
    borderStyle: "dashed",
    iconKey: "file-search",
  },
  VISUAL: {
    id: "VISUAL",
    shortLabel: "Visualisation",
    labelEn: "Presentation / Visualisation Difficulty",
    labelTe: "దృశ్యీకరణ ఇబ్బంది",
    descriptionEn:
      "Struggles to picture opposing force vectors from written text alone, but solves the exact same physics question once a diagram is shown.",
    descriptionTe:
      "వచనం మాత్రమే చదివి బలాల దిశలను ఊహించడం కష్టమవుతుంది; కానీ పటం చూసిన వెంటనే సరిగ్గా సాధిస్తారు.",
    interventionTitleEn: "Interactive Force-Arrow Builder",
    interventionTitleTe: "బల బాణాల పటం నిర్మాణం",
    color: "#0369A1",
    bgTint: "#E0F2FE",
    borderStyle: "solid",
    iconKey: "compass",
  },
};

export const VARIANT_LABELS: Record<
  string,
  { labelEn: string; labelTe: string; singleChange: string }
> = {
  base_en: {
    labelEn: "Original English Item",
    labelTe: "మూల ఇంగ్లీష్ ప్రశ్న",
    singleChange: "Baseline (no support)",
  },
  telugu_parallel: {
    labelEn: "Telugu Equivalent",
    labelTe: "తెలుగు సమాన ప్రశ్న",
    singleChange: "Changed only: Language → Telugu (values, units & reasoning unchanged)",
  },
  glossary_scaffold: {
    labelEn: "English + Term Glosses",
    labelTe: "ఇంగ్లీష్ + పదార్థాలు",
    singleChange: "Changed only: Added inline Telugu glosses for technical terms (syntax unchanged)",
  },
  simplified_en: {
    labelEn: "Plain Short English",
    labelTe: "సరళ ఇంగ్లీష్",
    singleChange: "Changed only: Simplified English sentence structure (technical terms kept)",
  },
  visual_fbd: {
    labelEn: "English + Force Diagram",
    labelTe: "ఇంగ్లీష్ + బల పటం",
    singleChange: "Changed only: Added labelled Free-Body Diagram (same English wording, no formula hints)",
  },
  step_decomposed: {
    labelEn: "Step-Decomposed Prompt",
    labelTe: "దశలవారీ ప్రశ్న",
    singleChange: "Changed only: Split prompt into Target → Relationship sub-questions",
  },
  math_isolated: {
    labelEn: "Isolated Algebra Check",
    labelTe: "స్వతంత్ర గణిత తనిఖీ",
    singleChange: "Isolated check: Pure arithmetic/algebra twin with zero physics prose",
  },
  concept_contrast: {
    labelEn: "Conceptual Contrast Check",
    labelTe: "భావనాత్మక పోలిక తనిఖీ",
    singleChange: "Isolated check: Qualitative same-force, different-mass intuition check",
  },
};
