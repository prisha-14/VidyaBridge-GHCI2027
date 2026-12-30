export type ReadinessLevel = 1 | 2 | 3 | 4 | 5;

export interface ReadinessLevelMeta {
  level: ReadinessLevel;
  labelEn: string;
  labelTe: string;
  description: string;
  preferredMode: "te" | "te_with_en" | "bilingual" | "simple_en" | "exam_en";
}

export const READINESS_LEVELS: ReadinessLevelMeta[] = [
  {
    level: 1,
    labelEn: "Level 1 · Telugu",
    labelTe: "స్థాయి 1 · తెలుగు",
    description: "Full concepts explained clearly in Telugu.",
    preferredMode: "te",
  },
  {
    level: 2,
    labelEn: "Level 2 · Telugu with English Terms",
    labelTe: "స్థాయి 2 · తెలుగు + ఇంగ్లీష్ పదాలు",
    description: "Telugu explanations introducing core English technical vocabulary.",
    preferredMode: "te_with_en",
  },
  {
    level: 3,
    labelEn: "Level 3 · Bilingual",
    labelTe: "స్థాయి 3 · ద్విభాషా విధానం",
    description: "Side-by-side English and Telugu scaffolding.",
    preferredMode: "bilingual",
  },
  {
    level: 4,
    labelEn: "Level 4 · Simplified English",
    labelTe: "స్థాయి 4 · సులభ ఇంగ్లీష్",
    description: "Short, active-voice English sentences with technical terms intact.",
    preferredMode: "simple_en",
  },
  {
    level: 5,
    labelEn: "Level 5 · Examination English",
    labelTe: "స్థాయి 5 · పరీక్షా స్థాయి ఇంగ్లీష్",
    description: "Standard textbook & university exam wording without scaffolding.",
    preferredMode: "exam_en",
  },
];

export interface ReadinessState {
  learnerId: string;
  currentLevel: ReadinessLevel;
  recommendedLevel: ReadinessLevel;
  manualOverride: boolean;
  demonstratedStreak: number;
  updatedAt: string;
}

/**
 * Pure progression helper: recommends stepping up ONLY after repeated independent
 * understanding (>= 2 consecutive independent passes) and steps down gently on
 * language-related misses — NEVER forces a student out of their manual choice.
 */
export function computeNextReadiness(
  prev: ReadinessState,
  event: { independentPass: boolean; languageBarrierDetected?: boolean }
): ReadinessState {
  let streak = prev.demonstratedStreak;
  let recommended = prev.recommendedLevel;

  if (event.independentPass && !event.languageBarrierDetected) {
    streak += 1;
    if (streak >= 2 && recommended < 5) {
      recommended = (recommended + 1) as ReadinessLevel;
      streak = 0;
    }
  } else if (event.languageBarrierDetected) {
    streak = 0;
    if (recommended > 1) {
      recommended = (recommended - 1) as ReadinessLevel;
    }
  } else {
    streak = 0;
  }

  return {
    ...prev,
    recommendedLevel: recommended,
    currentLevel: prev.manualOverride ? prev.currentLevel : recommended,
    demonstratedStreak: streak,
    updatedAt: new Date().toISOString(),
  };
}

export function getReadinessMeta(level: ReadinessLevel): ReadinessLevelMeta {
  return READINESS_LEVELS.find((l) => l.level === level) ?? READINESS_LEVELS[1];
}
