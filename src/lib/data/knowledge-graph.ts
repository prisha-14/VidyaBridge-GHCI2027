import type { BarrierType } from "@/types/domain";

export type NodeState = "mastered" | "needs_practice" | "learning" | "unassessed";

export interface ConceptNode {
  id: string;
  labelEn: string;
  labelTe: string;
  tier: number; // 0..5 horizontal column in dependency graph
  lane: number; // 0..2 vertical row
  prerequisites: string[];
  alternateBranchFrom?: string[];
  explanationEn: string;
  explanationTe: string;
  glossaryIds: string[];
  sourceRef: string;
  lessonId?: string;
  linkedBarrier: BarrierType;
  interventionHintEn: string;
  practicePromptEn: string;
  practicePromptTe: string;
}

export const KNOWLEDGE_GRAPH_NODES: ConceptNode[] = [
  {
    id: "basic_math",
    labelEn: "Basic Mathematics",
    labelTe: "ప్రాథమిక గణితం",
    tier: 0,
    lane: 1,
    prerequisites: [],
    explanationEn: "Signed addition/subtraction (+30 − 10 = +20), rearranging a = F/m, and checking SI units (N ÷ kg = m/s²).",
    explanationTe: "ధన/ఋణ సంఖ్యల సంకలనం–వ్యవకలనం, a = F/m సమీకరణ మార్పు మరియు SI ప్రమాణాల తనిఖీ.",
    glossaryIds: ["glo_magnitude", "glo_acceleration"],
    sourceRef: "OpenStax Ch. 5 · §5.3 · p. 201",
    linkedBarrier: "MATH",
    interventionHintEn: "Step-by-step algebra isolation & SI unit cancellation check.",
    practicePromptEn: "Solve for a: if F = 30 − 10 and F = 5 × a, what is a?",
    practicePromptTe: "F = 30 − 10 మరియు F = 5 × a అయితే, a విలువ ఎంత?",
  },
  {
    id: "vocab_terms",
    labelEn: "Physics Terms (EN↔తె)",
    labelTe: "సాంకేతిక పదజాలం",
    tier: 1,
    lane: 0,
    prerequisites: [],
    explanationEn: "Mapping English textbook terms (net force, friction, inertia, magnitude) to Telugu AP/TS Intermediate equivalents.",
    explanationTe: "ఇంగ్లీష్ భౌతికశాస్త్ర పదాలను (net force, friction, inertia) తెలుగు పదాలతో అనుసంధానం చేయడం.",
    glossaryIds: ["glo_net_force", "glo_friction", "glo_inertia"],
    sourceRef: "OpenStax Ch. 5 · Glossary",
    lessonId: "lesson_newton_2nd",
    linkedBarrier: "VOCAB",
    interventionHintEn: "Bilingual Term Bridge with contextual examples and pronunciation.",
    practicePromptEn: "Which Telugu term matches 'Net Force'?",
    practicePromptTe: "'Net Force' కి సరైన తెలుగు పదం ఏది?",
  },
  {
    id: "vectors",
    labelEn: "Vectors & Signs",
    labelTe: "సదిశ రాశులు & గుర్తులు",
    tier: 1,
    lane: 1,
    prerequisites: ["basic_math"],
    explanationEn: "Representing quantities with both magnitude and direction (+ right, − left) along a single axis.",
    explanationTe: "పరిమాణం మరియు దిశ రెండూ ఉన్న రాశులను (+ కుడి, − ఎడమ) సూచించడం.",
    glossaryIds: ["glo_magnitude", "glo_opposing"],
    sourceRef: "OpenStax Ch. 5 · §5.1 · p. 193",
    lessonId: "lesson_newton_2nd",
    linkedBarrier: "VISUAL",
    interventionHintEn: "Draw proportional horizontal arrows before writing any number.",
    practicePromptEn: "Assign + to right: how do you write 10 N acting to the left?",
    practicePromptTe: "కుడివైపు ధన (+) అయితే, ఎడమవైపు 10 N ను ఎలా రాస్తాము?",
  },
  {
    id: "force_direction",
    labelEn: "Force & Direction",
    labelTe: "బలం & దిశ",
    tier: 2,
    lane: 1,
    prerequisites: ["vectors", "vocab_terms"],
    explanationEn: "Distinguishing applied push from opposing kinetic friction, normal force, and weight on a Free-Body Diagram.",
    explanationTe: "నెట్టే బలం, వ్యతిరేక ఘర్షణ బలం, సాధారణ బలం మరియు బరువులను స్వేచ్ఛా వస్తు పటంలో గుర్తించడం.",
    glossaryIds: ["glo_friction", "glo_fbd", "glo_normal"],
    sourceRef: "OpenStax Ch. 5 · §5.7 · p. 214",
    lessonId: "lesson_newton_2nd",
    linkedBarrier: "VISUAL",
    interventionHintEn: "Interactive Free-Body Diagram Force-Arrow Builder.",
    practicePromptEn: "If a cart is pushed right, which way does kinetic friction point?",
    practicePromptTe: "బండిని కుడివైపుకు నెడితే, ఘర్షణ బలం ఏ దిశలో పనిచేస్తుంది?",
  },
  {
    id: "newton_1st",
    labelEn: "Newton’s 1st Law (Inertia)",
    labelTe: "న్యూటన్ 1వ నియమం (జడత్వం)",
    tier: 2,
    lane: 2,
    prerequisites: ["vectors"],
    explanationEn: "When external forces balance (ΣF = 0), an object stays at rest or continues at constant velocity.",
    explanationTe: "ఫలిత బలం సున్నా అయితే, వస్తువు నిశ్చలంగా లేదా స్థిర వేగంతో కొనసాగుతుంది.",
    glossaryIds: ["glo_inertia", "glo_equilibrium"],
    sourceRef: "OpenStax Ch. 5 · §5.2 · p. 198",
    lessonId: "lesson_newton_1st",
    linkedBarrier: "CONCEPT",
    interventionHintEn: "Balanced-force intuition check comparing constant velocity vs acceleration.",
    practicePromptEn: "A box glides at constant 4 m/s on a smooth floor. What is F_net?",
    practicePromptTe: "నునుపైన నేలపై పెట్టె 4 మీ/సె స్థిర వేగంతో కదులుతోంది. F_net ఎంత?",
  },
  {
    id: "net_force",
    labelEn: "Net Force (ΣF)",
    labelTe: "ఫలిత బలం (ΣF)",
    tier: 3,
    lane: 1,
    prerequisites: ["force_direction"],
    alternateBranchFrom: ["newton_1st"],
    explanationEn: "Combining opposing forces by subtracting their magnitudes along the motion axis before dividing by mass.",
    explanationTe: "ద్రవ్యరాశితో భాగించే ముందు వ్యతిరేక బలాలను తీసివేసి ఫలిత బలాన్ని కనుగొనడం.",
    glossaryIds: ["glo_net_force", "glo_opposing"],
    sourceRef: "OpenStax Ch. 5 · §5.3 · p. 203",
    lessonId: "lesson_newton_2nd",
    linkedBarrier: "CONCEPT",
    interventionHintEn: "Physics Playground: test opposing push vs friction sliders.",
    practicePromptEn: "30 N right and 10 N left combine into what net force?",
    practicePromptTe: "కుడివైపు 30 N మరియు ఎడమవైపు 10 N కలిపితే ఫలిత బలం ఎంత?",
  },
  {
    id: "newton_2nd",
    labelEn: "Newton’s 2nd Law",
    labelTe: "న్యూటన్ 2వ నియమం",
    tier: 4,
    lane: 1,
    prerequisites: ["net_force", "basic_math"],
    explanationEn: "Acceleration is directly proportional to net force and inversely proportional to mass: a = F_net / m.",
    explanationTe: "త్వరణం ఫలిత బలానికి అనులోమానుపాతంలోనూ, ద్రవ్యరాశికి విలోమానుపాతంలోనూ ఉంటుంది: a = F_net / m.",
    glossaryIds: ["glo_acceleration", "glo_mass", "glo_net_force"],
    sourceRef: "OpenStax Ch. 5 · §5.3 · p. 201",
    lessonId: "lesson_newton_2nd",
    linkedBarrier: "CONCEPT",
    interventionHintEn: "Autorickshaw / Loaded Cart Physics Playground + fresh reassessment.",
    practicePromptEn: "Same 20 N net force pushes 5 kg vs 10 kg. Which accelerates faster?",
    practicePromptTe: "ఒకే 20 N ఫలిత బలం 5 kg, 10 kg వస్తువులపై పనిచేస్తే ఏది ఎక్కువ త్వరణం పొందుతుంది?",
  },
  {
    id: "applications",
    labelEn: "Applications & 3rd Law",
    labelTe: "అనువర్తనాలు & 3వ నియమం",
    tier: 5,
    lane: 1,
    prerequisites: ["newton_2nd"],
    explanationEn: "Applying F = m·a to real vehicles, shopping carts, and distinguishing action–reaction pairs on two bodies.",
    explanationTe: "వాహనాలు, ట్రాలీలలో F = m·a ను ఉపయోగించడం మరియు చర్య–ప్రతిచర్య బల జతలను గుర్తించడం.",
    glossaryIds: ["glo_mass", "glo_friction"],
    sourceRef: "OpenStax Ch. 5 · §5.5 · p. 209",
    lessonId: "lesson_newton_3rd",
    linkedBarrier: "Q_COMP",
    interventionHintEn: "Problem dissection checklist separating object A and object B.",
    practicePromptEn: "Why don't equal and opposite action–reaction forces cancel each other?",
    practicePromptTe: "సమాన వ్యతిరేక చర్య–ప్రతిచర్య బలాలు ఎందుకు రద్దు కావు?",
  },
];
