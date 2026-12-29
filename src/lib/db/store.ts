import fs from "fs";
import path from "path";
import type {
  AttemptEvent,
  CourseMaterial,
  DiagnosticSession,
  DocumentChunk,
  DoubtItem,
  GlossaryTerm,
  InterventionRecord,
  Learner,
  LearningDnaRecord,
  Lesson,
  QuestionTemplate,
  SystemStatus,
  TeacherReview,
  TutorMessage,
} from "@/types/domain";
import {
  SEED_CHUNKS,
  SEED_GLOSSARY,
  SEED_INITIAL_DNA,
  SEED_LEARNERS,
  SEED_LESSONS,
  SEED_MATERIALS,
  SEED_QUESTIONS,
} from "@/lib/data/seed";
import { SEED_DOUBTS } from "@/lib/data/doubts-seed";
import { isGeminiConfigured, getGeminiModelName } from "@/lib/ai/gemini";
import { isSupabaseConfigured, supabaseStore } from "@/lib/db/supabase-store";

interface LocalDbSnapshot {
  learners: Learner[];
  materials: CourseMaterial[];
  chunks: DocumentChunk[];
  lessons: Lesson[];
  glossary: GlossaryTerm[];
  questions: QuestionTemplate[];
  sessions: DiagnosticSession[];
  attempts: AttemptEvent[];
  interventions: InterventionRecord[];
  dna: LearningDnaRecord[];
  reviews: TeacherReview[];
  tutorMessages: TutorMessage[];
  doubts?: DoubtItem[];
}

function getDataPaths() {
  const dir = process.env.VIDYABRIDGE_DATA_DIR?.trim() || path.join(process.cwd(), ".data");
  return { dir, file: path.join(dir, "vidyabridge-store.json") };
}

let memCache: LocalDbSnapshot | null = null;
let memCacheFile: string | null = null;
let storageKind: "local_file" | "memory" = "local_file";

function createSeedSnapshot(): LocalDbSnapshot {
  return {
    learners: structuredClone(SEED_LEARNERS),
    materials: structuredClone(SEED_MATERIALS),
    chunks: structuredClone(SEED_CHUNKS),
    lessons: structuredClone(SEED_LESSONS),
    glossary: structuredClone(SEED_GLOSSARY),
    questions: structuredClone(SEED_QUESTIONS),
    sessions: [],
    attempts: [],
    interventions: [],
    dna: structuredClone(SEED_INITIAL_DNA),
    reviews: [],
    tutorMessages: [],
    doubts: structuredClone(SEED_DOUBTS),
  };
}

function loadLocal(): LocalDbSnapshot {
  const { file } = getDataPaths();
  if (memCache && memCacheFile === file) return memCache;
  try {
    if (fs.existsSync(/*turbopackIgnore: true*/ file)) {
      const raw = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as LocalDbSnapshot;
      memCache = raw;
      memCacheFile = file;
      storageKind = "local_file";
      return raw;
    }
  } catch {
    // ignore corrupt/unreadable file and re-seed
  }
  const fresh = createSeedSnapshot();
  memCache = fresh;
  memCacheFile = file;
  saveLocal(fresh);
  return fresh;
}

function saveLocal(snap: LocalDbSnapshot): void {
  const { dir, file } = getDataPaths();
  memCache = snap;
  memCacheFile = file;
  try {
    if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) {
      fs.mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
    }
    fs.writeFileSync(/*turbopackIgnore: true*/ file, JSON.stringify(snap, null, 2), "utf8");
    storageKind = "local_file";
  } catch {
    // Read-only serverless filesystem fallback
    storageKind = "memory";
  }
}

export function getSystemStatus(): SystemStatus {
  const sb = isSupabaseConfigured();
  if (!sb) loadLocal();
  return {
    geminiConfigured: isGeminiConfigured(),
    geminiModel: getGeminiModelName(),
    supabaseConfigured: sb,
    storageMode: sb ? "supabase" : storageKind,
  };
}

/**
 * Single unified data store facade.
 * Uses Supabase Postgres (+ pgvector) when configured via .env.local;
 * seamlessly persists locally in .data/vidyabridge-store.json out-of-the-box.
 */
export const store = {
  async listLearners(): Promise<Learner[]> {
    if (isSupabaseConfigured()) return supabaseStore.listLearners();
    return loadLocal().learners;
  },
  async getLearner(id: string): Promise<Learner | null> {
    if (isSupabaseConfigured()) return supabaseStore.getLearner(id);
    return loadLocal().learners.find((l) => l.id === id) ?? null;
  },
  async upsertLearner(l: Learner): Promise<Learner> {
    if (isSupabaseConfigured()) return supabaseStore.upsertLearner(l);
    const db = loadLocal();
    const idx = db.learners.findIndex((x) => x.id === l.id);
    if (idx >= 0) db.learners[idx] = l;
    else db.learners.push(l);
    saveLocal(db);
    return l;
  },

  async listMaterials(): Promise<CourseMaterial[]> {
    if (isSupabaseConfigured()) return supabaseStore.listMaterials();
    return [...loadLocal().materials].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async insertMaterial(m: CourseMaterial): Promise<CourseMaterial> {
    if (isSupabaseConfigured()) return supabaseStore.insertMaterial(m);
    const db = loadLocal();
    const idx = db.materials.findIndex((x) => x.id === m.id);
    if (idx >= 0) db.materials[idx] = m;
    else db.materials.unshift(m);
    saveLocal(db);
    return m;
  },

  async listChunks(materialId?: string): Promise<DocumentChunk[]> {
    if (isSupabaseConfigured()) return supabaseStore.listChunks(materialId);
    const all = loadLocal().chunks;
    return materialId ? all.filter((c) => c.materialId === materialId) : all;
  },
  async insertChunks(chunks: DocumentChunk[], embeddings?: Array<number[] | null>): Promise<void> {
    if (isSupabaseConfigured()) return supabaseStore.insertChunks(chunks, embeddings);
    const db = loadLocal();
    for (const c of chunks) {
      const idx = db.chunks.findIndex((x) => x.id === c.id);
      if (idx >= 0) db.chunks[idx] = c;
      else db.chunks.push(c);
    }
    saveLocal(db);
  },

  async listLessons(): Promise<Lesson[]> {
    if (isSupabaseConfigured()) return supabaseStore.listLessons();
    return loadLocal().lessons;
  },
  async getLesson(id: string): Promise<Lesson | null> {
    const all = await this.listLessons();
    return all.find((l) => l.id === id || l.slug === id) ?? null;
  },

  async listGlossary(): Promise<GlossaryTerm[]> {
    if (isSupabaseConfigured()) return supabaseStore.listGlossary();
    return [...loadLocal().glossary].sort((a, b) => a.termEn.localeCompare(b.termEn));
  },
  async upsertGlossaryTerm(g: GlossaryTerm): Promise<GlossaryTerm> {
    if (isSupabaseConfigured()) return supabaseStore.upsertGlossaryTerm(g);
    const db = loadLocal();
    const idx = db.glossary.findIndex((x) => x.id === g.id);
    if (idx >= 0) db.glossary[idx] = g;
    else db.glossary.push(g);
    saveLocal(db);
    return g;
  },

  async listQuestions(lessonId?: string): Promise<QuestionTemplate[]> {
    if (isSupabaseConfigured()) return supabaseStore.listQuestions(lessonId);
    const all = loadLocal().questions;
    return lessonId ? all.filter((q) => q.lessonId === lessonId) : all;
  },
  async getQuestion(id: string): Promise<QuestionTemplate | null> {
    if (isSupabaseConfigured()) return supabaseStore.getQuestion(id);
    return loadLocal().questions.find((q) => q.id === id) ?? null;
  },
  async upsertQuestion(qt: QuestionTemplate): Promise<QuestionTemplate> {
    if (isSupabaseConfigured()) return supabaseStore.upsertQuestion(qt);
    const db = loadLocal();
    const idx = db.questions.findIndex((x) => x.id === qt.id);
    if (idx >= 0) db.questions[idx] = qt;
    else db.questions.push(qt);
    saveLocal(db);
    return qt;
  },

  async listSessions(filter?: { learnerId?: string; origin?: "real_learner" | "demo_persona" | "all" }): Promise<DiagnosticSession[]> {
    if (isSupabaseConfigured()) return supabaseStore.listSessions(filter);
    let list = [...loadLocal().sessions];
    if (filter?.learnerId) list = list.filter((s) => s.learnerId === filter.learnerId);
    if (filter?.origin && filter.origin !== "all") {
      list = list.filter((s) => s.dataOrigin === filter.origin);
    }
    return list.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  },
  async getSession(id: string): Promise<DiagnosticSession | null> {
    if (isSupabaseConfigured()) return supabaseStore.getSession(id);
    return loadLocal().sessions.find((s) => s.id === id) ?? null;
  },
  async upsertSession(s: DiagnosticSession): Promise<DiagnosticSession> {
    if (isSupabaseConfigured()) return supabaseStore.upsertSession(s);
    const db = loadLocal();
    const idx = db.sessions.findIndex((x) => x.id === s.id);
    if (idx >= 0) db.sessions[idx] = s;
    else db.sessions.unshift(s);
    saveLocal(db);
    return s;
  },

  async listAttempts(sessionId: string): Promise<AttemptEvent[]> {
    if (isSupabaseConfigured()) return supabaseStore.listAttempts(sessionId);
    return loadLocal()
      .attempts.filter((a) => a.sessionId === sessionId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },
  async insertAttempt(a: AttemptEvent): Promise<AttemptEvent> {
    if (isSupabaseConfigured()) return supabaseStore.insertAttempt(a);
    const db = loadLocal();
    const existing = db.attempts.find((x) => x.idempotencyKey === a.idempotencyKey);
    if (existing) return existing;
    db.attempts.push(a);
    saveLocal(db);
    return a;
  },

  async upsertIntervention(rec: InterventionRecord): Promise<InterventionRecord> {
    if (isSupabaseConfigured()) return supabaseStore.upsertIntervention(rec);
    const db = loadLocal();
    const idx = db.interventions.findIndex((x) => x.id === rec.id);
    if (idx >= 0) db.interventions[idx] = rec;
    else db.interventions.push(rec);
    saveLocal(db);
    return rec;
  },
  async getInterventionForSession(sessionId: string): Promise<InterventionRecord | null> {
    if (isSupabaseConfigured()) return supabaseStore.getInterventionForSession(sessionId);
    const matches = loadLocal().interventions.filter((i) => i.sessionId === sessionId);
    return matches[matches.length - 1] ?? null;
  },

  async listDna(learnerId: string): Promise<LearningDnaRecord[]> {
    if (isSupabaseConfigured()) return supabaseStore.listDna(learnerId);
    return loadLocal().dna.filter((d) => d.learnerId === learnerId);
  },
  async upsertDnaBatch(records: LearningDnaRecord[]): Promise<void> {
    if (isSupabaseConfigured()) return supabaseStore.upsertDnaBatch(records);
    const db = loadLocal();
    for (const rec of records) {
      const idx = db.dna.findIndex(
        (d) => d.learnerId === rec.learnerId && d.dimension === rec.dimension
      );
      if (idx >= 0) db.dna[idx] = rec;
      else db.dna.push(rec);
    }
    saveLocal(db);
  },

  async listReviews(): Promise<TeacherReview[]> {
    if (isSupabaseConfigured()) return supabaseStore.listReviews();
    return [...loadLocal().reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async upsertReview(rev: TeacherReview): Promise<TeacherReview> {
    if (isSupabaseConfigured()) return supabaseStore.upsertReview(rev);
    const db = loadLocal();
    const idx = db.reviews.findIndex((x) => x.id === rev.id);
    if (idx >= 0) db.reviews[idx] = rev;
    else db.reviews.unshift(rev);
    saveLocal(db);
    return rev;
  },

  async listTutorMessages(sessionId: string): Promise<TutorMessage[]> {
    if (isSupabaseConfigured()) return supabaseStore.listTutorMessages(sessionId);
    return loadLocal()
      .tutorMessages.filter((m) => m.sessionId === sessionId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },
  async insertTutorMessage(m: TutorMessage): Promise<TutorMessage> {
    if (isSupabaseConfigured()) return supabaseStore.insertTutorMessage(m);
    const db = loadLocal();
    db.tutorMessages.push(m);
    saveLocal(db);
    return m;
  },

  async listDoubts(): Promise<DoubtItem[]> {
    if (isSupabaseConfigured()) return supabaseStore.listDoubts();
    const db = loadLocal();
    if (!db.doubts || db.doubts.length === 0) {
      db.doubts = structuredClone(SEED_DOUBTS);
      saveLocal(db);
    }
    return [...db.doubts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async upsertDoubt(d: DoubtItem): Promise<DoubtItem> {
    if (isSupabaseConfigured()) return supabaseStore.upsertDoubt(d);
    const db = loadLocal();
    if (!db.doubts) db.doubts = structuredClone(SEED_DOUBTS);
    const idx = db.doubts.findIndex((x) => x.id === d.id);
    if (idx >= 0) db.doubts[idx] = d;
    else db.doubts.unshift(d);
    saveLocal(db);
    return d;
  },
};
