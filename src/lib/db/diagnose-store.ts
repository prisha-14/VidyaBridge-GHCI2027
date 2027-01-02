import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { UnderstoodQuestion } from "@/lib/diagnostic/question-understanding";
import type { CounterfactualVariantSpec, ErrorClassification } from "@/lib/subjects/registry";
import type { GenericDiagnosticOutcome } from "@/lib/diagnostic/generic-engine";
import type { DataOrigin } from "@/types/domain";

export interface AuthoritativeProbeAttempt {
  variantId: string;
  targetHypothesis: CounterfactualVariantSpec["targetHypothesis"];
  changedFactor: string;
  submittedAnswer: string;
  skipped: boolean;
  isCorrect: boolean;
  gradeReason: string;
  unitConversionApplied: boolean;
  confidence: 1 | 2 | 3 | 4 | 5;
  isGuessed: boolean;
  /** Separate lower-weight subjective signal — NEVER used as proof of correctness! */
  perceivedClarity?: "clear" | "still_unclear";
  reasoning?: string;
  errorClassification: ErrorClassification | null;
  createdAt: string;
}

export interface ServerReassessmentSpec {
  id: string;
  promptEn: string;
  promptTe: string;
  expectedAnswer: number;
  expectedUnit: string;
  canonicalConceptId: string;
}

export interface ServerDiagnoseSession {
  id: string;
  learnerId: string;
  dataOrigin: DataOrigin;
  mode: "diagnose" | "explain" | "practise";
  status: "active" | "reassessing" | "completed" | "needs_teacher_review";
  questionText: string;
  subjectName: string;
  topic: string;
  canonicalConceptId: string;
  adapterId: string | null;
  understood: UnderstoodQuestion;
  variants: CounterfactualVariantSpec[];
  reassessment: ServerReassessmentSpec | null;
  baselineAttempt: {
    submittedAnswer: string;
    isCorrect: boolean | null;
    gradeReason: string;
    confidence: 1 | 2 | 3 | 4 | 5;
    isGuessed: boolean;
    reasoning?: string;
    errorClassification: ErrorClassification | null;
  } | null;
  probeAttempts: AuthoritativeProbeAttempt[];
  reassessmentAttempt: {
    submittedAnswer: string;
    isCorrect: boolean;
    gradeReason: string;
    unitConversionApplied: boolean;
    confidence: 1 | 2 | 3 | 4 | 5;
    isGuessed: boolean;
    reasoning?: string;
    submittedAt: string;
  } | null;
  solutionSignal: ErrorClassification | null;
  evidenceHistory: Array<{ source: string; detail: string; impact: string }>;
  outcome: GenericDiagnosticOutcome | null;
  teacherReviewId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RevisionScheduleItem {
  id: string;
  learnerId: string;
  canonicalConceptId: string;
  subjectName: string;
  conceptLabel: string;
  sourceSessionId?: string | null;
  stage: "1d" | "3d" | "7d";
  dueAt: string;
  status: "pending" | "completed_retained" | "needs_review";
  promptEn: string;
  promptTe: string;
  expectedAnswer: string;
  expectedUnit: string;
  lastSubmittedAnswer?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

function getAdminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

interface LocalDiagFile {
  sessions: ServerDiagnoseSession[];
  revisions: RevisionScheduleItem[];
}

function localFilePath() {
  const dir = process.env.VIDYABRIDGE_DATA_DIR?.trim() || path.join(process.cwd(), ".data");
  return { dir, file: path.join(dir, "diagnose-sessions.json") };
}

function readLocal(): LocalDiagFile {
  const { file } = localFilePath();
  try {
    if (fs.existsSync(/*turbopackIgnore: true*/ file)) {
      return JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as LocalDiagFile;
    }
  } catch {
    // ignore corrupt
  }
  return { sessions: [], revisions: [] };
}

function writeLocal(data: LocalDiagFile): void {
  const { dir, file } = localFilePath();
  try {
    if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
    fs.writeFileSync(/*turbopackIgnore: true*/ file, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // read-only fs fallback ignored
  }
}

export async function saveDiagnoseSession(s: ServerDiagnoseSession): Promise<ServerDiagnoseSession> {
  const db = getAdminDb();
  if (db) {
    await db.from("dynamic_diagnose_sessions").upsert(
      {
        id: s.id,
        learner_id: s.learnerId,
        data_origin: s.dataOrigin,
        mode: s.mode,
        status: s.status,
        question_text: s.questionText,
        subject_name: s.subjectName,
        topic: s.topic,
        canonical_concept_id: s.canonicalConceptId,
        adapter_id: s.adapterId,
        understood: s.understood,
        variants: s.variants,
        reassessment: s.reassessment,
        baseline_attempt: s.baselineAttempt,
        probe_attempts: s.probeAttempts,
        reassessment_attempt: s.reassessmentAttempt,
        solution_signal: s.solutionSignal,
        evidence_history: s.evidenceHistory,
        outcome: s.outcome,
        teacher_review_id: s.teacherReviewId ?? null,
        updated_at: s.updatedAt,
      },
      { onConflict: "id" }
    );
    return s;
  }
  const local = readLocal();
  const idx = local.sessions.findIndex((x) => x.id === s.id);
  if (idx >= 0) local.sessions[idx] = s;
  else local.sessions.unshift(s);
  writeLocal(local);
  return s;
}

export async function getDiagnoseSession(id: string): Promise<ServerDiagnoseSession | null> {
  const db = getAdminDb();
  if (db) {
    const { data: r } = await db.from("dynamic_diagnose_sessions").select("*").eq("id", id).maybeSingle();
    if (!r) return null;
    return {
      id: r.id,
      learnerId: r.learner_id,
      dataOrigin: r.data_origin,
      mode: r.mode,
      status: r.status,
      questionText: r.question_text,
      subjectName: r.subject_name,
      topic: r.topic,
      canonicalConceptId: r.canonical_concept_id,
      adapterId: r.adapter_id,
      understood: r.understood,
      variants: r.variants ?? [],
      reassessment: r.reassessment ?? null,
      baselineAttempt: r.baseline_attempt ?? null,
      probeAttempts: r.probe_attempts ?? [],
      reassessmentAttempt: r.reassessment_attempt ?? null,
      solutionSignal: r.solution_signal ?? null,
      evidenceHistory: r.evidence_history ?? [],
      outcome: r.outcome ?? null,
      teacherReviewId: r.teacher_review_id ?? null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }
  return readLocal().sessions.find((s) => s.id === id) ?? null;
}

export async function listDiagnoseSessionsForLearner(learnerId: string): Promise<ServerDiagnoseSession[]> {
  const db = getAdminDb();
  if (db) {
    const { data } = await db
      .from("dynamic_diagnose_sessions")
      .select("*")
      .eq("learner_id", learnerId)
      .order("updated_at", { ascending: false })
      .limit(30);
    return (data ?? []).map((r) => ({
      id: r.id,
      learnerId: r.learner_id,
      dataOrigin: r.data_origin,
      mode: r.mode,
      status: r.status,
      questionText: r.question_text,
      subjectName: r.subject_name,
      topic: r.topic,
      canonicalConceptId: r.canonical_concept_id,
      adapterId: r.adapter_id,
      understood: r.understood,
      variants: r.variants ?? [],
      reassessment: r.reassessment ?? null,
      baselineAttempt: r.baseline_attempt ?? null,
      probeAttempts: r.probe_attempts ?? [],
      reassessmentAttempt: r.reassessment_attempt ?? null,
      solutionSignal: r.solution_signal ?? null,
      evidenceHistory: r.evidence_history ?? [],
      outcome: r.outcome ?? null,
      teacherReviewId: r.teacher_review_id ?? null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }
  return readLocal().sessions.filter((s) => s.learnerId === learnerId);
}

export async function upsertRevisionItems(items: RevisionScheduleItem[]): Promise<void> {
  if (items.length === 0) return;
  const db = getAdminDb();
  if (db) {
    await db.from("revision_schedule").upsert(
      items.map((it) => ({
        id: it.id,
        learner_id: it.learnerId,
        canonical_concept_id: it.canonicalConceptId,
        subject_name: it.subjectName,
        concept_label: it.conceptLabel,
        source_session_id: it.sourceSessionId ?? null,
        stage: it.stage,
        due_at: it.dueAt,
        status: it.status,
        prompt_en: it.promptEn,
        prompt_te: it.promptTe,
        expected_answer: it.expectedAnswer,
        expected_unit: it.expectedUnit,
        last_submitted_answer: it.lastSubmittedAnswer ?? null,
        completed_at: it.completedAt ?? null,
      })),
      { onConflict: "id" }
    );
    return;
  }
  const local = readLocal();
  for (const it of items) {
    const idx = local.revisions.findIndex((x) => x.id === it.id);
    if (idx >= 0) local.revisions[idx] = it;
    else local.revisions.push(it);
  }
  writeLocal(local);
}

export async function listRevisionItems(learnerId: string): Promise<RevisionScheduleItem[]> {
  const db = getAdminDb();
  if (db) {
    const { data } = await db
      .from("revision_schedule")
      .select("*")
      .eq("learner_id", learnerId)
      .order("due_at", { ascending: true })
      .limit(50);
    return (data ?? []).map((r) => ({
      id: r.id,
      learnerId: r.learner_id,
      canonicalConceptId: r.canonical_concept_id,
      subjectName: r.subject_name,
      conceptLabel: r.concept_label,
      sourceSessionId: r.source_session_id,
      stage: r.stage,
      dueAt: r.due_at,
      status: r.status,
      promptEn: r.prompt_en,
      promptTe: r.prompt_te,
      expectedAnswer: r.expected_answer,
      expectedUnit: r.expected_unit,
      lastSubmittedAnswer: r.last_submitted_answer,
      completedAt: r.completed_at,
      createdAt: r.created_at,
    }));
  }
  return readLocal().revisions.filter((r) => r.learnerId === learnerId);
}

/**
 * STRICT ZERO-LEAK SANITIZER:
 * Strips expectedAnswer, solution steps, AND internal diagnostic instructions
 * from student-facing probe payloads during active diagnosis!
 */
export function sanitizeProbeForClient(v: CounterfactualVariantSpec | null) {
  if (!v) return null;
  return {
    id: v.id,
    kind: v.kind,
    questionText: v.questionText ?? v.prompt,
    prompt: v.questionText ?? v.prompt,
    language: v.language,
    studentFriendlyInstruction: v.studentFriendlyInstruction,
    studentFriendlyInstructionTe: v.studentFriendlyInstructionTe,
    answerType: v.answerType ?? (typeof v.expectedAnswer === "number" ? "numeric" : "text"),
    options: v.options,
    expectedUnit: v.expectedUnit,
    supportingGlossary: v.supportingGlossary,
    accessibleDescription: v.accessibleDescription,
    diagramData: v.diagramData,
    hint: v.hint,
    lockTestedLanguage: v.lockTestedLanguage,
    // Keep changedFactor strictly inside technicalMeta for the collapsed judge view!
    technicalMeta: {
      changedFactor: v.changedFactor,
      preservedFactors: v.preservedFactors ?? v.keptConstant,
      diagnosticObjective: v.diagnosticObjective,
    },
  };
}

export function sanitizeReassessmentForClient(r: ServerReassessmentSpec | null) {
  if (!r) return null;
  return {
    id: r.id,
    promptEn: r.promptEn,
    promptTe: r.promptTe,
    expectedUnit: r.expectedUnit,
    canonicalConceptId: r.canonicalConceptId,
  };
}

export function sanitizeUnderstoodForClient(u: UnderstoodQuestion, revealSolution: boolean) {
  if (revealSolution) return u;
  const { expectedAnswer: _ea, requiredReasoningSteps: _steps, ...safe } = u;
  void _ea;
  void _steps;
  return {
    ...safe,
    requiredReasoningSteps: [] as string[],
  };
}
