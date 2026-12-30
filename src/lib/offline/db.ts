import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  AttemptEvent,
  DiagnosticSession,
  InterventionRecord,
  LearningDnaRecord,
  OfflineLessonPack,
  TeacherReview,
} from "@/types/domain";

export interface OfflineActiveSnapshot {
  key: string; // `${learnerId}::${lessonId}`
  session: DiagnosticSession;
  attempts: AttemptEvent[];
  activeQuestionId: string;
  intervention: InterventionRecord | null;
  reassessmentQuestionId: string | null;
  updatedAt: string;
}

export interface CachedAudioEntry {
  cacheKey: string;
  mimeType: string;
  audioData: ArrayBuffer;
  bytes: number;
  language: string;
  voiceId: string;
  mode: string;
  label?: string;
  text: string;
  createdAt: string;
}

interface VidyaBridgeDb extends DBSchema {
  lessonPacks: {
    key: string;
    value: OfflineLessonPack;
  };
  pendingAttempts: {
    key: string;
    value: AttemptEvent;
  };
  pendingSessions: {
    key: string;
    value: DiagnosticSession;
  };
  pendingInterventions: {
    key: string;
    value: InterventionRecord;
  };
  pendingDna: {
    key: string; // `${learnerId}::${dimension}`
    value: LearningDnaRecord & { key: string };
  };
  pendingReviews: {
    key: string;
    value: TeacherReview;
  };
  activeSessions: {
    key: string; // `${learnerId}::${lessonId}`
    value: OfflineActiveSnapshot;
  };
  audioCache: {
    key: string;
    value: CachedAudioEntry;
  };
}

let dbPromise: Promise<IDBPDatabase<VidyaBridgeDb>> | null = null;

function getDb() {
  if (typeof window === "undefined") return null;
  if (!dbPromise) {
    dbPromise = openDB<VidyaBridgeDb>("vidyabridge-offline-v1", 3, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("lessonPacks")) {
          db.createObjectStore("lessonPacks", { keyPath: "lesson.id" });
        }
        if (!db.objectStoreNames.contains("pendingAttempts")) {
          db.createObjectStore("pendingAttempts", { keyPath: "idempotencyKey" });
        }
        if (!db.objectStoreNames.contains("pendingSessions")) {
          db.createObjectStore("pendingSessions", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("pendingInterventions")) {
          db.createObjectStore("pendingInterventions", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("pendingDna")) {
          db.createObjectStore("pendingDna", { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains("pendingReviews")) {
          db.createObjectStore("pendingReviews", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("activeSessions")) {
          db.createObjectStore("activeSessions", { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains("audioCache")) {
          db.createObjectStore("audioCache", { keyPath: "cacheKey" });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveOfflinePack(pack: OfflineLessonPack): Promise<void> {
  const db = getDb();
  if (!db) return;
  await (await db).put("lessonPacks", pack);
}

export async function getOfflinePack(lessonId: string): Promise<OfflineLessonPack | null> {
  const db = getDb();
  if (!db) return null;
  return (await (await db).get("lessonPacks", lessonId)) ?? null;
}

export async function listOfflinePacks(): Promise<OfflineLessonPack[]> {
  const db = getDb();
  if (!db) return [];
  return (await db).getAll("lessonPacks");
}

export async function deleteOfflinePack(lessonId: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await (await db).delete("lessonPacks", lessonId);
}

export async function queueOfflineAttempt(attempt: AttemptEvent): Promise<void> {
  const db = getDb();
  if (!db) return;
  await (await db).put("pendingAttempts", attempt);
}

export async function queueOfflineSession(session: DiagnosticSession): Promise<void> {
  const db = getDb();
  if (!db) return;
  await (await db).put("pendingSessions", session);
}

export async function queueOfflineIntervention(rec: InterventionRecord): Promise<void> {
  const db = getDb();
  if (!db) return;
  await (await db).put("pendingInterventions", rec);
}

export async function queueOfflineDnaBatch(records: LearningDnaRecord[]): Promise<void> {
  const db = getDb();
  if (!db || records.length === 0) return;
  const tx = (await db).transaction("pendingDna", "readwrite");
  for (const r of records) {
    await tx.store.put({ ...r, key: `${r.learnerId}::${r.dimension}` });
  }
  await tx.done;
}

export async function queueOfflineReview(review: TeacherReview): Promise<void> {
  const db = getDb();
  if (!db) return;
  await (await db).put("pendingReviews", review);
}

export async function getLocalDnaForLearner(learnerId: string): Promise<LearningDnaRecord[]> {
  const db = getDb();
  if (!db) return [];
  const all = await (await db).getAll("pendingDna");
  return all
    .filter((r) => r.learnerId === learnerId)
    .map((r) => ({
      learnerId: r.learnerId,
      dimension: r.dimension,
      masteryScore: r.masteryScore,
      evidenceCount: r.evidenceCount,
      lastSessionId: r.lastSessionId,
      updatedAt: r.updatedAt,
    }));
}

export async function saveOfflineActiveSession(
  snapshot: Omit<OfflineActiveSnapshot, "key" | "updatedAt">
): Promise<void> {
  const db = getDb();
  if (!db) return;
  const key = `${snapshot.session.learnerId}::${snapshot.session.lessonId}`;
  await (await db).put("activeSessions", {
    ...snapshot,
    key,
    updatedAt: new Date().toISOString(),
  });
}

export async function getOfflineActiveSession(
  learnerId: string,
  lessonId: string
): Promise<OfflineActiveSnapshot | null> {
  const db = getDb();
  if (!db) return null;
  return (await (await db).get("activeSessions", `${learnerId}::${lessonId}`)) ?? null;
}

export async function clearOfflineActiveSession(
  learnerId: string,
  lessonId: string
): Promise<void> {
  const db = getDb();
  if (!db) return;
  await (await db).delete("activeSessions", `${learnerId}::${lessonId}`);
}

export async function getQueuedAttempts(): Promise<AttemptEvent[]> {
  const db = getDb();
  if (!db) return [];
  return (await db).getAll("pendingAttempts");
}

export async function getPendingSyncCount(): Promise<number> {
  const db = getDb();
  if (!db) return 0;
  const conn = await db;
  const [attempts, sessions, reviews] = await Promise.all([
    conn.count("pendingAttempts"),
    conn.count("pendingSessions"),
    conn.count("pendingReviews"),
  ]);
  return attempts + sessions + reviews;
}

export async function flushOfflineQueue(): Promise<{ synced: number }> {
  const db = getDb();
  if (!db) return { synced: 0 };
  const conn = await db;
  const [sessions, attempts, interventions, dnaRows, reviews] = await Promise.all([
    conn.getAll("pendingSessions"),
    conn.getAll("pendingAttempts"),
    conn.getAll("pendingInterventions"),
    conn.getAll("pendingDna"),
    conn.getAll("pendingReviews"),
  ]);

  if (
    sessions.length === 0 &&
    attempts.length === 0 &&
    interventions.length === 0 &&
    dnaRows.length === 0 &&
    reviews.length === 0
  ) {
    return { synced: 0 };
  }

  const dna: LearningDnaRecord[] = dnaRows.map((r) => ({
    learnerId: r.learnerId,
    dimension: r.dimension,
    masteryScore: r.masteryScore,
    evidenceCount: r.evidenceCount,
    lastSessionId: r.lastSessionId,
    updatedAt: r.updatedAt,
  }));

  const res = await fetch("/api/sync/offline", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessions, attempts, interventions, dna, reviews }),
  });
  if (!res.ok) throw new Error("Sync endpoint returned an error");
  const data = (await res.json()) as { synced: number };

  const tx = conn.transaction(
    ["pendingSessions", "pendingAttempts", "pendingInterventions", "pendingDna", "pendingReviews"],
    "readwrite"
  );
  for (const s of sessions) await tx.objectStore("pendingSessions").delete(s.id);
  for (const a of attempts) await tx.objectStore("pendingAttempts").delete(a.idempotencyKey);
  for (const i of interventions) await tx.objectStore("pendingInterventions").delete(i.id);
  for (const d of dnaRows) await tx.objectStore("pendingDna").delete(d.key);
  for (const r of reviews) await tx.objectStore("pendingReviews").delete(r.id);
  await tx.done;

  return { synced: data.synced };
}

/** Backward-compatible alias for older callers. */
export const flushOfflineAttempts = flushOfflineQueue;

export async function getCachedAudio(cacheKey: string): Promise<CachedAudioEntry | null> {
  const db = getDb();
  if (!db) return null;
  return (await (await db).get("audioCache", cacheKey)) ?? null;
}

export async function saveCachedAudio(entry: CachedAudioEntry): Promise<void> {
  const db = getDb();
  if (!db) return;
  await (await db).put("audioCache", entry);
}

export async function listCachedAudio(): Promise<CachedAudioEntry[]> {
  const db = getDb();
  if (!db) return [];
  return (await db).getAll("audioCache");
}

export async function deleteCachedAudio(cacheKey: string): Promise<void> {
  const db = getDb();
  if (!db) return;
  await (await db).delete("audioCache", cacheKey);
}

export async function getAudioCacheStats(): Promise<{ count: number; totalBytes: number }> {
  const entries = await listCachedAudio();
  return {
    count: entries.length,
    totalBytes: entries.reduce((sum, e) => sum + (e.bytes ?? e.audioData.byteLength), 0),
  };
}
