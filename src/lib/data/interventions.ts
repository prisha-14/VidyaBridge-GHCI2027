import type { BarrierType, InterventionContent } from "@/types/domain";

export const CURATED_INTERVENTIONS: Record<BarrierType, InterventionContent> = {
  VOCAB: {
    barrierType: "VOCAB",
    titleEn: "Bilingual Term Bridge: Unlocking “Net Force” & “Friction”",
    titleTe: "ద్విభాషా పద వంతెన: “ఫలిత బలం” మరియు “ఘర్షణ బలం”",
    whySelectedEn:
      "You solved the exact same problem in Telugu and with just inline term glosses. That shows your physics reasoning is strong — the bottleneck was mapping English technical terms.",
    whySelectedTe:
      "మీరు అదే ప్రశ్నను తెలుగులో మరియు కేవలం కీలక పదాల అర్థాలతో సరిగ్గా సాధించారు. అంటే మీ భౌతికశాస్త్ర తర్కం బాగానే ఉంది — ఇంగ్లీష్ సాంకేతిక పదాలే అడ్డంకిగా ఉన్నాయి.",
    explanationEn:
      "In English physics problems, “net force” means the combined result AFTER subtracting opposing forces. “Friction” always resists the push. Once you spot those two terms, subtract opposing forces before dividing by mass.",
    explanationTe:
      "ఇంగ్లీష్ భౌతికశాస్త్ర ప్రశ్నలలో “net force” అంటే వ్యతిరేక బలాలను తీసివేసిన తర్వాత వచ్చే ఫలిత బలం. “friction” (ఘర్షణ బలం) ఎల్లప్పుడూ నెట్టే బలాన్ని వ్యతిరేకిస్తుంది. కాబట్టి ద్రవ్యరాశితో భాగించే ముందు బలాలను తీసివేయండి.",
    workedSteps: [
      {
        labelEn: "Identify the push and opposing friction (ఘర్షణ బలం).",
        labelTe: "నెట్టే బలం మరియు వ్యతిరేక ఘర్షణ బలాన్ని గుర్తించండి.",
        equation: "F_{\\text{push}} = 30\\text{ N }(\\rightarrow),\\quad f_k = 10\\text{ N }(\\leftarrow)",
      },
      {
        labelEn: "Combine into net force (ఫలిత బలం) by subtracting opposite directions.",
        labelTe: "వ్యతిరేక దిశలను తీసివేసి ఫలిత బలాన్ని లెక్కించండి.",
        equation: "F_{\\text{net}} = 30\\text{ N} - 10\\text{ N} = 20\\text{ N}",
      },
      {
        labelEn: "Divide by mass to get acceleration (త్వరణం).",
        labelTe: "త్వరణం కోసం ఫలిత బలాన్ని ద్రవ్యరాశితో భాగించండి.",
        equation: "a = \\frac{F_{\\text{net}}}{m} = \\frac{20}{5} = 4\\text{ m/s}^2",
      },
    ],
    interactiveType: "term_bridge",
    bridgeTerms: [
      {
        termEn: "Net Force",
        termTe: "ఫలిత బలం (నికర బలం)",
        symbol: "F_net",
        unit: "N",
        intuitionEn: "Overall push left over after opposite forces cancel out.",
        intuitionTe: "వ్యతిరేక బలాలు పోగా మిగిలిన నికర బలం.",
      },
      {
        termEn: "Friction",
        termTe: "ఘర్షణ బలం",
        symbol: "f_k",
        unit: "N",
        intuitionEn: "Surface resistance that always pulls opposite to motion.",
        intuitionTe: "చలనానికి వ్యతిరేకంగా లాగే తలం యొక్క నిరోధక బలం.",
      },
      {
        termEn: "Acceleration",
        termTe: "త్వరణం",
        symbol: "a",
        unit: "m/s²",
        intuitionEn: "How quickly velocity changes each second (F_net ÷ mass).",
        intuitionTe: "ప్రతి సెకనుకు వేగంలో కలిగే మార్పు (ఫలిత బలం ÷ ద్రవ్యరాశి).",
      },
    ],
    citationLabels: ["OpenStax Ch. 5 · §5.1 · p. 193", "OpenStax Ch. 5 · §5.3 · p. 201"],
    generationOrigin: "curated",
  },

  LANG: {
    barrierType: "LANG",
    titleEn: "Reading English Physics Word Problems Clause by Clause",
    titleTe: "ఇంగ్లీష్ భౌతికశాస్త్ర ప్రశ్నలను చిన్న భాగాలుగా చదవడం",
    whySelectedEn:
      "You missed the glossary-only version but solved the Telugu version, showing English sentence phrasing (not isolated words or physics) added reading load.",
    whySelectedTe:
      "పదార్థాలు ఇచ్చినా పొడవైన ఇంగ్లీష్ వాక్యం అర్థం కాకపోవడం, తెలుగులో మాత్రం సరిగ్గా చేయడం వల్ల వాక్య నిర్మాణమే అడ్డంకిగా ఉందని తెలుస్తోంది.",
    explanationEn:
      "Break every English problem into short Subject → Action → Direction facts before choosing a formula. Never read all three sentences in one breath.",
    explanationTe:
      "సూత్రాన్ని ఎంచుకునే ముందు, ప్రతి ఇంగ్లీష్ ప్రశ్నను వస్తువు → బలం → దిశ అనే చిన్న వాక్యాలుగా విభజించి చదవండి.",
    workedSteps: [
      {
        labelEn: "Pull out one fact per sentence fragment.",
        labelTe: "ప్రతి చిన్న భాగం నుండి ఒకే విలువను వెలికితీయండి.",
      },
      {
        labelEn: "Mark opposing words: 'to the right' vs 'to the left'.",
        labelTe: "'కుడివైపుకు' vs 'ఎడమవైపుకు' వంటి వ్యతిరేక దిశ పదాలను గుర్తించండి.",
      },
      {
        labelEn: "Solve using F_net = m·a once the facts are listed.",
        labelTe: "వివరాలు స్పష్టమయ్యాక F_net = m·a ఉపయోగించి సాధించండి.",
        equation: "a = \\frac{30 - 10}{5} = 4\\text{ m/s}^2",
      },
    ],
    interactiveType: "sentence_chunker",
    sentenceChunks: [
      {
        clauseEn: "“A 5 kg cart”",
        plainEn: "Object mass = 5 kg",
        clauseTe: "బండి ద్రవ్యరాశి m = 5 kg",
        tag: "Mass (m)",
      },
      {
        clauseEn: "“is pushed with a force of 30 N to the right.”",
        plainEn: "Forward push = +30 N",
        clauseTe: "ముందుకు నెట్టే బలం = +30 N (కుడి)",
        tag: "Force 1 (+)",
      },
      {
        clauseEn: "“Friction acts with 10 N to the left.”",
        plainEn: "Opposite pull = −10 N",
        clauseTe: "వ్యతిరేక ఘర్షణ బలం = −10 N (ఎడమ)",
        tag: "Force 2 (−)",
      },
      {
        clauseEn: "“What is the cart’s acceleration?”",
        plainEn: "Find a (in m/s²)",
        clauseTe: "త్వరణం a ను కనుగొనండి (మీ/సె²)",
        tag: "Goal (a)",
      },
    ],
    citationLabels: ["OpenStax Ch. 5 · §5.3 · p. 203"],
    generationOrigin: "curated",
  },

  CONCEPT: {
    barrierType: "CONCEPT",
    titleEn: "Why Opposite Forces Subtract & Heavier Carts Accelerate Slower",
    titleTe: "వ్యతిరేక బలాలు ఎందుకు తీసివేయాలి & బరువైన బండి ఎందుకు నెమ్మదిగా త్వరణం చెందుతుంది",
    whySelectedEn:
      "You missed the same problem in Telugu AND with a force diagram, plus the qualitative mass comparison check. Translation alone won't fix this — let's test the physics model directly.",
    whySelectedTe:
      "తెలుగులో మరియు పటంతో కూడా ఇదే తప్పు వచ్చింది, మరియు ద్రవ్యరాశి పోలికలోనూ అపార్థం కనిపించింది. అనువాదం సరిపోదు — భౌతికశాస్త్ర భావనను ప్రత్యక్షంగా చూద్దాం.",
    explanationEn:
      "Friction works against the push, so it reduces the winning net force (30 − 10 = 20 N, never 30 + 10). And mass is inertia (resistance to speeding up): under the same push, an empty 5 kg cart accelerates TWICE as fast as a loaded 10 kg cart.",
    explanationTe:
      "ఘర్షణ నెట్టే బలాన్ని వ్యతిరేకిస్తుంది కాబట్టి ఫలిత బలాన్ని తగ్గిస్తుంది (30 − 10 = 20 N). అలాగే ద్రవ్యరాశి జడత్వాన్ని సూచిస్తుంది: ఒకే బలానికి ఖాళీ 5 kg బండి, బరువైన 10 kg బండి కంటే రెట్టింపు త్వరణం పొందుతుంది.",
    workedSteps: [
      {
        labelEn: "Tug-of-war rule: opposing forces subtract.",
        labelTe: "తాడు లాగులాట నియమం: వ్యతిరేక బలాలను తీసివేయాలి.",
        equation: "F_{\\text{net}} = (+30) + (-10) = +20\\text{ N}",
      },
      {
        labelEn: "Test with the slider simulator below: double the mass, halve the acceleration.",
        labelTe: "కింది సిమ్యులేటర్‌లో చూడండి: ద్రవ్యరాశి రెట్టింపయితే త్వరణం సగమవుతుంది.",
        equation: "a = \\frac{F_{\\text{net}}}{m}",
      },
    ],
    interactiveType: "cart_simulator",
    citationLabels: ["OpenStax Ch. 5 · §5.3 · p. 201", "OpenStax Ch. 5 · §5.3 · p. 203"],
    generationOrigin: "curated",
  },

  MATH: {
    barrierType: "MATH",
    titleEn: "Isolating “a” in F_net = m · a Step by Step",
    titleTe: "F_net = m · a నుండి త్వరణం ‘a’ ను దశలవారీగా కనుగొనడం",
    whySelectedEn:
      "Your pattern points toward algebraic rearrangement or division rather than language or physics intuition.",
    whySelectedTe:
      "భాష లేదా భావన కంటే సమీకరణం మార్చడం / భాగించడం / యూనిట్లలో ఇబ్బంది కనిపిస్తోంది.",
    explanationEn:
      "To solve for acceleration a, divide BOTH sides of F_net = m · a by mass m. Always check units: 1 N = 1 kg·m/s², so N ÷ kg cleanly leaves m/s².",
    explanationTe:
      "a ను కనుగొనడానికి F_net = m · a సమీకరణాన్ని రెండు వైపులా ద్రవ్యరాశి m తో భాగించాలి. యూనిట్లు: N ÷ kg = m/s².",
    workedSteps: [
      {
        labelEn: "Start from the subtraction step.",
        labelTe: "మొదట వ్యతిరేక బలాలను తీసివేయండి.",
        equation: "F_{\\text{net}} = 30 - 10 = 20\\text{ N}",
      },
      {
        labelEn: "Write Newton’s Second Law.",
        labelTe: "న్యూటన్ రెండవ నియమాన్ని రాయండి.",
        equation: "20 = 5 \\times a",
      },
      {
        labelEn: "Divide both sides by 5 to isolate a.",
        labelTe: "a కోసం రెండు వైపులా 5 తో భాగించండి.",
        equation: "a = \\frac{20\\text{ N}}{5\\text{ kg}} = 4\\text{ m/s}^2",
      },
    ],
    interactiveType: "algebra_stepper",
    citationLabels: ["OpenStax Ch. 5 · §5.3 · p. 201"],
    generationOrigin: "curated",
  },

  Q_COMP: {
    barrierType: "Q_COMP",
    titleEn: "The 4-Box Problem Dissection Checklist",
    titleTe: "ప్రశ్న విశ్లేషణకు 4-గదుల జాబితా",
    whySelectedEn:
      "Your responses suggest you know the physics and math, but skipped or misread what the question specifically asked for (e.g., stopping at net force instead of acceleration).",
    whySelectedTe:
      "మీకు భౌతికశాస్త్రం మరియు గణితం వచ్చినప్పటికీ, ప్రశ్న అడిగిన తుది రాశిని (త్వరణం) చదవడంలో తప్పు జరిగింది.",
    explanationEn:
      "Before touching any numbers, fill four quick mental boxes: Given → Target → Law → Unit Check.",
    explanationTe:
      "లెక్కించే ముందు నాలుగు విషయాలను నిర్ధారించండి: ఇచ్చినవి → కనుగొనవలసినది → నియమం → ప్రమాణం.",
    workedSteps: [
      { labelEn: "Given: m = 5 kg, F_push = 30 N right, f_k = 10 N left", labelTe: "ఇచ్చినవి: m = 5 kg, నెట్టే బలం 30 N, ఘర్షణ 10 N" },
      { labelEn: "Target: Acceleration a (NOT net force F_net!)", labelTe: "లక్ష్యం: త్వరణం a (ఫలిత బలం కాదు!)" },
      { labelEn: "Law & Unit Check: a = F_net / m → m/s²", labelTe: "నియమం & ప్రమాణం: a = F_net / m → మీ/సె²", equation: "a = \\frac{30 - 10}{5} = 4\\text{ m/s}^2" },
    ],
    interactiveType: "dissection_checklist",
    citationLabels: ["OpenStax Ch. 5 · §5.3 · p. 201"],
    generationOrigin: "curated",
  },

  VISUAL: {
    barrierType: "VISUAL",
    titleEn: "Build the Free-Body Diagram from Words",
    titleTe: "వచనం నుండి స్వేచ్ఛా వస్తు పటాన్ని (FBD) గీయడం",
    whySelectedEn:
      "Translating into Telugu did NOT help, yet adding a simple arrow diagram let you solve the exact same English problem right away. Let's practise sketching force arrows yourself!",
    whySelectedTe:
      "తెలుగు అనువాదం సహాయపడలేదు, కానీ బల బాణాల పటం చూసిన వెంటనే అదే ఇంగ్లీష్ ప్రశ్నను సరిగ్గా సాధించారు. ఇప్పుడు మీరే బాణాల పటాన్ని నిర్మిద్దాం!",
    explanationEn:
      "Whenever a physics paragraph mentions directions (left/right, forward/backward, opposing), sketch a quick box with arrows FIRST. Once the arrows oppose on paper, subtracting feels automatic.",
    explanationTe:
      "ప్రశ్నలో దిశలు (కుడి/ఎడమ, వ్యతిరేకం) కనిపించిన వెంటనే ఒక పెట్టె గీసి బాణాలతో బలాలను సూచించండి. వ్యతిరేక బాణాలు కనిపిస్తే తీసివేయడం సులభమవుతుంది.",
    workedSteps: [
      { labelEn: "Draw the cart as a box labelled m = 5 kg.", labelTe: "బండిని m = 5 kg పెట్టెగా గీయండి." },
      { labelEn: "Point the 30 N applied push arrow to the RIGHT.", labelTe: "30 N నెట్టే బల బాణాన్ని కుడివైపుకు గీయండి." },
      { labelEn: "Point the 10 N friction arrow to the LEFT (opposite motion).", labelTe: "10 N ఘర్షణ బాణాన్ని ఎడమవైపుకు గీయండి." },
      { labelEn: "Read net force right off the diagram: 30 − 10 = 20 N right.", labelTe: "పటం నుండి ఫలిత బలం: 30 − 10 = 20 N కుడివైపు.", equation: "a = \\frac{20}{5} = 4\\text{ m/s}^2" },
    ],
    interactiveType: "fbd_builder",
    fbdTarget: {
      massKg: 5,
      pushForceN: 30,
      frictionForceN: 10,
      pushDirection: "right",
    },
    citationLabels: ["OpenStax Ch. 5 · §5.7 · p. 214"],
    generationOrigin: "curated",
  },
};
