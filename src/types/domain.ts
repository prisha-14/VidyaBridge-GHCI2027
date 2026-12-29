export type BarrierType =
  | "VOCAB"
  | "LANG"
  | "CONCEPT"
  | "MATH"
  | "Q_COMP"
  | "VISUAL";

export const ALL_BARRIERS: BarrierType[] = [
  "VOCAB",
  "LANG",
  "CONCEPT",
  "MATH",
  "Q_COMP",
  "VISUAL",
];

export type VariantType =
  | "base_en"
  | "telugu_parallel"
  | "glossary_scaffold"
  | "simplified_en"
  | "visual_fbd"
  | "step_decomposed"
  | "math_isolated"
  | "concept_contrast";

export type QuestionRole =
  | "baseline"
  | "counterfactual_probe"
  | "reassessment"
  | "pre_test"
  | "post_test";

export type QuestionFamily =
  | "net_force_accel"
  | "inertia_qual"
  | "friction_threshold"
  | "action_reaction";

export type DataOrigin = "demo_persona" | "real_learner";
export type GenerationOrigin = "curated" | "gemini_live" | "offline_cache";
export type LanguageCode = "en" | "te" | "bilingual";

export type DiagnosisStatus =
  | "insufficient"
  | "tentative"
  | "probable"
  | "ambiguous"
  | "no_barrier";

export type SessionStatus =
  | "baseline"
  | "probing"
  | "intervention"
  | "reassessing"
  | "completed"
  | "needs_teacher_review";

export type VerifierStatus = "passed" | "rejected" | "needs_check";
export type ReviewStatus = "ai_draft" | "native_reviewed" | "teacher_verified";

export interface AccessibilityPrefs {
  fontScale: 100 | 115 | 130 | 150 | 175 | 200;
  theme: "light" | "dark" | "system";
  highContrast: boolean;
  dyslexiaSpacing: boolean;
  reducedMotion: boolean;
  ttsRate: number;
  captionsEnabled: boolean;
}

export interface Learner {
  id: string;
  displayName: string;
  role: "student" | "teacher";
  dataOrigin: DataOrigin;
  priorSchoolLang: "te" | "en" | "bilingual" | "other";
  preferredSupportLang: LanguageCode;
  accessibilityPrefs: AccessibilityPrefs;
  shareAnonymizedConsent: boolean;
  createdAt: string;
}

export interface LanguagePack {
  code: string;
  nativeName: string;
  englishName: string;
  fontFamily: string;
  lineHeight: number;
  isActive: boolean;
  reviewStatus: "draft" | "community_reviewed" | "verified";
}

export interface CourseMaterial {
  id: string;
  subjectSlug: string;
  title: string;
  authorAttribution: string;
  license: string;
  sourceType: "curated_openstax" | "uploaded_pdf";
  fileName?: string;
  pageCount: number;
  ingestionStatus: "ready" | "processing" | "failed";
  uploadedByLearnerId?: string;
  createdAt: string;
}

export interface DocumentChunk {
  id: string;
  materialId: string;
  chapter: string;
  section: string;
  pageLabel: string;
  heading: string;
  contentEn: string;
  contentLocalized: Record<string, string>;
  conceptTags: string[];
  tokenCount: number;
  similarity?: number;
}

export interface Lesson {
  id: string;
  materialId: string;
  slug: string;
  titleEn: string;
  titleTe: string;
  summaryEn: string;
  summaryTe: string;
  chapterRef: string;
  conceptKey: QuestionFamily;
  prerequisiteKeys: string[];
  sourceChunkIds: string[];
  difficulty: 1 | 2 | 3;
  offlinePackVersion: number;
  createdAt: string;
}

export interface GlossaryTerm {
  id: string;
  subjectSlug: string;
  termEn: string;
  termTe: string;
  transliterationTe?: string;
  symbol?: string;
  unit?: string;
  definitionEn: string;
  definitionTe: string;
  exampleEn: string;
  exampleTe: string;
  sourceChunkId?: string;
  reviewStatus: ReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface ForceVector {
  id: string;
  label: string;
  labelTe?: string;
  magnitudeN: number;
  direction: "right" | "left" | "up" | "down";
  kind: "applied" | "friction" | "normal" | "gravity";
}

export interface DiagramSpec {
  objectLabel: string;
  objectLabelTe?: string;
  massKg?: number;
  surfaceLabel?: string;
  forces: ForceVector[];
  showNetForcePlaceholder?: boolean;
  caption?: string;
  captionTe?: string;
}

export interface QuestionOption {
  id: string;
  labelEn: string;
  labelTe?: string;
  numericValue?: number;
  unit?: string;
  errorSignature?: string | null;
}

export interface InlineGloss {
  termEn: string;
  termTe: string;
  shortHintTe?: string;
}

export interface VerifierCheck {
  name: string;
  passed: boolean;
  expected?: string;
  actual?: string;
  note?: string;
}

export interface QuestionParams {
  family: QuestionFamily;
  massKg?: number;
  pushForceN?: number;
  frictionForceN?: number;
  pushDirection?: "right" | "left";
  secondMassKg?: number;
  coefficientMu?: number;
  expectedAccelMs2?: number;
  expectedNetForceN?: number;
  qualitativeCorrectId?: string;
  [key: string]: unknown;
}

export interface QuestionTemplate {
  id: string;
  lessonId: string;
  conceptKey: QuestionFamily;
  questionFamily: QuestionFamily;
  role: QuestionRole;
  variantType: VariantType;
  parentTemplateId?: string;
  params: QuestionParams;
  stemEn: string;
  stemLocalized: Record<string, string>;
  glossaryGlosses: InlineGloss[];
  stepPrompts?: { step: number; promptEn: string; promptTe?: string }[];
  diagramSpec?: DiagramSpec;
  options: QuestionOption[];
  correctOptionId: string;
  numericAnswer?: number;
  unit?: string;
  verifierStatus: VerifierStatus;
  verifierLog: VerifierCheck[];
  teacherReviewStatus: "unreviewed" | "approved" | "flagged";
  sourceChunkId?: string;
  generationOrigin: GenerationOrigin;
  createdAt: string;
}

export type BeliefVector = Record<BarrierType, number>;

export interface BeliefStep {
  step: number;
  label: string;
  trigger: string;
  variantType?: VariantType;
  isCorrect?: boolean;
  belief: BeliefVector;
  deltaNote: string;
}

export interface BeliefState {
  current: BeliefVector;
  probesCompleted: number;
  usedVariants: VariantType[];
  history: BeliefStep[];
  contradictoryFlag: boolean;
}

export interface ObservableEvidence {
  id: string;
  source: "baseline" | "probe" | "reasoning_cue" | "reassessment";
  summaryEn: string;
  summaryTe?: string;
  quote?: string;
  effect: string;
}

export interface ExtractedCue {
  kind:
    | "explicit_term_confusion"
    | "syntax_confusion"
    | "misconception_statement"
    | "math_difficulty"
    | "visual_difficulty"
    | "goal_confusion";
  phrase: string;
  barrier: BarrierType;
  weightMultiplier: number;
  origin: "deterministic" | "gemini_live";
}

export interface AttemptEvent {
  id: string;
  idempotencyKey: string;
  sessionId: string;
  questionId: string;
  stage: "baseline" | "probe" | "intervention_check" | "reassessment";
  probeNumber?: number;
  variantType?: VariantType;
  selectedOptionId: string;
  numericInput?: number;
  isCorrect: boolean;
  errorSignature?: string | null;
  confidenceRating: 1 | 2 | 3 | 4 | 5;
  reasoningText?: string;
  reasoningLang: "en" | "te" | "mixed";
  extractedCues: ExtractedCue[];
  timeSpentMs: number;
  inputMode: "pointer" | "keyboard" | "voice";
  servedOffline: boolean;
  priorBelief: BeliefVector;
  posteriorBelief: BeliefVector;
  createdAt: string;
}

export interface InterventionContent {
  barrierType: BarrierType;
  titleEn: string;
  titleTe: string;
  whySelectedEn: string;
  whySelectedTe: string;
  explanationEn: string;
  explanationTe: string;
  workedSteps: { labelEn: string; labelTe: string; equation?: string }[];
  interactiveType:
    | "term_bridge"
    | "sentence_chunker"
    | "cart_simulator"
    | "algebra_stepper"
    | "dissection_checklist"
    | "fbd_builder";
  bridgeTerms?: { termEn: string; termTe: string; intuitionEn: string; intuitionTe: string; symbol?: string; unit?: string }[];
  sentenceChunks?: { clauseEn: string; plainEn: string; clauseTe: string; tag: string }[];
  fbdTarget?: { massKg: number; pushForceN: number; frictionForceN: number; pushDirection: "right" | "left" };
  citationLabels: string[];
  generationOrigin: GenerationOrigin;
}

export interface InterventionRecord {
  id: string;
  sessionId: string;
  barrierType: BarrierType;
  content: InterventionContent;
  citedChunkIds: string[];
  generationOrigin: GenerationOrigin;
  completedAt?: string;
}

export interface DiagnosticSession {
  id: string;
  learnerId: string;
  lessonId: string;
  mode: "practice" | "pre_test" | "post_test" | "demo_walkthrough";
  dataOrigin: DataOrigin;
  status: SessionStatus;
  baseQuestionId: string;
  baselineCorrect?: boolean;
  beliefState: BeliefState;
  diagnosisStatus: DiagnosisStatus;
  primaryBarrier: BarrierType | null;
  secondaryBarrier: BarrierType | null;
  diagnosisConfidence: number;
  evidenceSummary: ObservableEvidence[];
  interventionType: BarrierType | null;
  reassessmentQuestionId?: string;
  reassessmentCorrect?: boolean;
  retryCycle: number;
  activeProbeQuestionId?: string;
  startedAt: string;
  completedAt?: string;
}

export interface LearningDnaRecord {
  learnerId: string;
  dimension: BarrierType;
  masteryScore: number; // 0..100
  evidenceCount: number;
  lastSessionId?: string;
  updatedAt: string;
}

export interface TeacherReview {
  id: string;
  sessionId?: string;
  questionId?: string;
  glossaryTermId?: string;
  triggerReason:
    | "ambiguous_evidence"
    | "student_challenge"
    | "reassessment_failed"
    | "variant_check"
    | "glossary_check";
  studentNote?: string;
  status: "pending" | "resolved";
  overrideBarrier?: BarrierType;
  teacherNote?: string;
  reviewedAt?: string;
  createdAt: string;
  // Hydrated context
  learnerName?: string;
  dataOrigin?: DataOrigin;
  lessonTitle?: string;
  currentBarrier?: BarrierType | null;
}

export interface TutorMessage {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  language: LanguageCode;
  citedChunkIds: string[];
  citationLabels?: string[];
  generationOrigin: GenerationOrigin;
  createdAt: string;
}

export interface OfflineLessonPack {
  packVersion: number;
  downloadedAt: string;
  lesson: Lesson;
  material: CourseMaterial;
  chunks: DocumentChunk[];
  glossary: GlossaryTerm[];
  questions: QuestionTemplate[];
  curatedInterventions: Partial<Record<BarrierType, InterventionContent>>;
}

export interface SystemStatus {
  geminiConfigured: boolean;
  geminiModel: string;
  supabaseConfigured: boolean;
  storageMode: "supabase" | "local_file" | "memory";
}

export interface DemoPersonaSpec {
  learnerId: string;
  displayName: string;
  roleSummaryEn: string;
  roleSummaryTe: string;
  expectedStoryEn: string;
  baselineOptionId: string;
  baselineReasoning: string;
  baselineReasoningLang: "en" | "te" | "mixed";
  baselineConfidence: 1 | 2 | 3 | 4 | 5;
  probeResponses: Partial<
    Record<
      VariantType,
      {
        optionId: string;
        reasoning: string;
        reasoningLang: "en" | "te" | "mixed";
        confidence: 1 | 2 | 3 | 4 | 5;
      }
    >
  >;
  reassessmentOptionId: string;
}

export interface WhyDiagnosisReport {
  supportingEvidence: string[];
  contradictoryEvidence: string[];
  alternativeExplanations: string[];
  remainingUncertainty: string;
  recommendedNextAction: string;
  confidenceLabel: "Insufficient" | "Uncertain / Mixed" | "Moderate" | "Strong (Heuristic)";
}

export interface TeachBackEvaluation {
  conceptsMentioned: string[];
  missingRelationships: string[];
  possibleMisconceptions: string[];
  correctReasoning: string[];
  suggestedImprovementEn: string;
  suggestedImprovementTe: string;
  fluencyNotice: string;
  speechUncertaintyNote?: string;
  generationOrigin: GenerationOrigin;
}

export interface DoubtAnswer {
  id: string;
  authorLabel: string;
  role: "student" | "teacher" | "ai";
  labelKind: "ai_generated" | "community_answer" | "teacher_verified";
  content: string;
  language: LanguageCode;
  verifiedBy?: string;
  createdAt: string;
}

export interface DoubtItem {
  id: string;
  lessonId: string;
  topic: string;
  authorLearnerId?: string;
  anonymousToClassmates: boolean;
  questionText: string;
  language: LanguageCode;
  sameDoubtCount: number;
  sameDoubtVoterIds: string[];
  answers: DoubtAnswer[];
  status: "open" | "verified" | "merged" | "hidden";
  mergedIntoId?: string;
  isSample?: boolean;
  createdAt: string;
}
