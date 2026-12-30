export type NarrationLang = "en-IN" | "te-IN" | "te-en";

const EN_UNITS: Array<[RegExp, string]> = [
  [/\b(\d+(?:\.\d+)?)\s*m\/s(?:²|\^2|2)(?![a-zA-Z0-9])/gi, "$1 metres per second squared"],
  [/\bm\/s(?:²|\^2|2)(?![a-zA-Z0-9])/gi, "metres per second squared"],
  [/\b(\d+(?:\.\d+)?)\s*m\/s(?![a-zA-Z0-9/²^])/gi, "$1 metres per second"],
  [/\b(\d+(?:\.\d+)?)\s*kg\b/gi, "$1 kilograms"],
  [/\b(\d+(?:\.\d+)?)\s*N\b/g, "$1 newtons"],
  [/\b(\d+(?:\.\d+)?)\s*s\b/g, "$1 seconds"],
];

const TE_UNITS: Array<[RegExp, string]> = [
  [/\b(\d+(?:\.\d+)?)\s*m\/s(?:²|\^2|2)(?![a-zA-Z0-9])/gi, "$1 మీటర్లు ప్రతి సెకను స్క్వేర్"],
  [/\bm\/s(?:²|\^2|2)(?![a-zA-Z0-9])/gi, "మీటర్లు ప్రతి సెకను స్క్వేర్"],
  [/\b(\d+(?:\.\d+)?)\s*m\/s(?![a-zA-Z0-9/²^])/gi, "$1 మీటర్లు ప్రతి సెకను"],
  [/\b(\d+(?:\.\d+)?)\s*kg\b/gi, "$1 కిలోగ్రాములు"],
  [/\b(\d+(?:\.\d+)?)\s*N\b/g, "$1 న్యూటన్లు"],
  [/మీ\/సె²/g, "మీటర్లు ప్రతి సెకను స్క్వేర్"],
];

const EN_SMALL_NUMS: Record<string, string> = {
  "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five",
  "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten",
  "11": "eleven", "12": "twelve", "15": "fifteen", "18": "eighteen",
  "20": "twenty", "25": "twenty five", "30": "thirty", "40": "forty",
  "50": "fifty", "60": "sixty", "80": "eighty", "100": "one hundred",
};

const TE_SMALL_NUMS: Record<string, string> = {
  "0": "సున్నా", "1": "ఒకటి", "2": "రెండు", "3": "మూడు", "4": "నాలుగు", "5": "ఐదు",
  "6": "ఆరు", "7": "ఏడు", "8": "ఎనిమిది", "9": "తొమ్మిది", "10": "పది",
  "15": "పదిహేను", "20": "ఇరవై", "30": "ముప్పై", "40": "నలభై", "50": "యాభై",
};

function verbalizeNumber(numStr: string, lang: NarrationLang): string {
  if (lang === "te-IN" && TE_SMALL_NUMS[numStr]) return TE_SMALL_NUMS[numStr];
  if (lang !== "te-IN" && EN_SMALL_NUMS[numStr]) return EN_SMALL_NUMS[numStr];
  return numStr;
}

/**
 * Normalises textbook prose, Markdown, LaTeX, units, symbols, and physics equations
 * into natural spoken text suitable for neural TTS in en-IN, te-IN, or mixed te-en.
 */
export function normalizeForSpeech(raw: string, lang: NarrationLang = "en-IN"): string {
  if (!raw) return "";
  let s = raw;

  // Strip citations, internal IDs, Markdown, HTML tags, and LaTeX syntax
  s = s.replace(/\[(?:Ch\.|OpenStax|Source)[^\]]*\]/gi, " ");
  s = s.replace(/\((?:Source|మూలం):[^)]*\)/gi, " ");
  s = s.replace(/§\s*\d+(?:\.\d+)*/g, " ");
  s = s.replace(/\b(?:lesson|mat|chunk|q|sess|learner)_[a-z0-9_]+\b/gi, " ");
  s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 / $2");
  s = s.replace(/\\text\{([^}]+)\}/g, "$1");
  s = s.replace(/\\(?:left|right|,|;|cdot|times)/g, " ");
  s = s.replace(/\$\$/g, " ").replace(/\$/g, " ");
  s = s.replace(/[*`#>~]+/g, " ");
  s = s.replace(/[↔→←]/g, lang === "te-IN" ? " నుండి " : " to ");

  // Common physics formulas BEFORE stripping underscores
  if (lang === "te-IN") {
    s = s.replace(/\bF_net\s*=\s*m\s*[·*×]?\s*a\b/gi, "ఫలిత బలం అనేది ద్రవ్యరాశి మరియు త్వరణం లబ్ధానికి సమానం");
    s = s.replace(/\bF\s*=\s*m\s*[·*×]?\s*a\b/gi, "బలం అనేది ద్రవ్యరాశి మరియు త్వరణం లబ్ధానికి సమానం");
    s = s.replace(/\ba\s*=\s*F(?:_net)?\s*[/÷]\s*m\b/gi, "త్వరణం అనేది ఫలిత బలాన్ని ద్రవ్యరాశితో భాగించడానికి సమానం");
    s = s.replace(/\bF_net\b/gi, "ఫలిత బలం");
  } else {
    s = s.replace(/\bF_net\s*=\s*m\s*[·*×]?\s*a\b/gi, "net force equals mass times acceleration");
    s = s.replace(/\bF\s*=\s*m\s*[·*×]?\s*a\b/gi, "force equals mass times acceleration");
    s = s.replace(/\ba\s*=\s*F(?:_net)?\s*[/÷]\s*m\b/gi, "acceleration equals force divided by mass");
    s = s.replace(/\bF_net\b/gi, "net force");
  }

  // Remaining underscores become spaces (never read "underscore" aloud)
  s = s.replace(/_/g, " ");

  // Units (verbalize numbers for clean Indian English / Telugu speech)
  const unitRules = lang === "te-IN" ? TE_UNITS : EN_UNITS;
  for (const [re, rep] of unitRules) {
    s = s.replace(re, (_, num) => {
      if (num === undefined) return rep;
      return rep.replace("$1", verbalizeNumber(String(num), lang));
    });
  }

  // Arithmetic operators between quantities
  if (lang === "te-IN") {
    s = s.replace(/(\d+|\p{L}+)\s*[-−]\s*(\d+|\p{L}+)/gu, "$1 మైనస్ $2");
    s = s.replace(/(\d+|\p{L}+)\s*\+\s*(\d+|\p{L}+)/gu, "$1 ప్లస్ $2");
    s = s.replace(/(\d+|\p{L}+)\s*[÷/]\s*(\d+|\p{L}+)/gu, "$1 భాగించగా $2");
    s = s.replace(/(\d+|\p{L}+)\s*=\s*(\d+|\p{L}+)/gu, "$1 సమానం $2");
  } else {
    s = s.replace(/(\d+)\s*[-−]\s*(\d+)/g, (_, a, b) => `${verbalizeNumber(a, lang)} minus ${verbalizeNumber(b, lang)}`);
    s = s.replace(/(\d+)\s*\+\s*(\d+)/g, (_, a, b) => `${verbalizeNumber(a, lang)} plus ${verbalizeNumber(b, lang)}`);
    s = s.replace(/(\d+)\s*[÷/]\s*(\d+)/g, (_, a, b) => `${verbalizeNumber(a, lang)} divided by ${verbalizeNumber(b, lang)}`);
    s = s.replace(/(\d+)\s*[×*]\s*(\d+)/g, (_, a, b) => `${verbalizeNumber(a, lang)} times ${verbalizeNumber(b, lang)}`);
    s = s.replace(/\s*=\s*/g, " equals ");
  }

  // Common standalone equations/phrases
  s = s.replace(/\b(\d+)\b/g, (match) => verbalizeNumber(match, lang));
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

/**
 * Splits display text into readable sentences for synchronized caption highlighting.
 */
export function splitIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const parts = cleaned.match(/[^.!?।]+[.!?।]*/g) ?? [cleaned];
  return parts.map((p) => p.trim()).filter(Boolean);
}
