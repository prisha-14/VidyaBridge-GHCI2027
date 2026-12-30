import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { computeNextReadiness, type ReadinessLevel, type ReadinessState } from "@/lib/readiness/english-readiness";
import { safeId } from "@/lib/utils";

function getAdminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const PatchSchema = z.object({
  manualLevel: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
  manualOverride: z.boolean().optional(),
  recordEvent: z
    .object({
      canonicalConceptId: z.string().min(1),
      subjectName: z.string().min(1),
      dimension: z.string().min(1),
      outcome: z.enum(["pass", "fail", "mixed", "uncertain"]),
      isIndependent: z.boolean().default(false),
      languageBarrierDetected: z.boolean().optional(),
      evidenceNote: z.string().max(400).default(""),
    })
    .optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const fallback: ReadinessState = {
    learnerId: id,
    currentLevel: 2,
    recommendedLevel: 2,
    manualOverride: false,
    demonstratedStreak: 0,
    updatedAt: new Date().toISOString(),
  };

  const db = getAdminDb();
  if (!db) return NextResponse.json({ readiness: fallback, conceptEvidence: [] });

  const [{ data: row }, { data: ev }] = await Promise.all([
    db.from("learner_readiness").select("*").eq("learner_id", id).maybeSingle(),
    db.from("concept_evidence").select("*").eq("learner_id", id).order("created_at", { ascending: false }).limit(40),
  ]);

  const readiness: ReadinessState = row
    ? {
        learnerId: row.learner_id,
        currentLevel: row.current_level as ReadinessLevel,
        recommendedLevel: row.recommended_level as ReadinessLevel,
        manualOverride: Boolean(row.manual_override),
        demonstratedStreak: Number(row.demonstrated_streak ?? 0),
        updatedAt: row.updated_at,
      }
    : fallback;

  return NextResponse.json({ readiness, conceptEvidence: ev ?? [] });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });

  try {
    const body = PatchSchema.parse(await req.json());
    const { data: existing } = await db
      .from("learner_readiness")
      .select("*")
      .eq("learner_id", id)
      .maybeSingle();

    let state: ReadinessState = existing
      ? {
          learnerId: existing.learner_id,
          currentLevel: existing.current_level as ReadinessLevel,
          recommendedLevel: existing.recommended_level as ReadinessLevel,
          manualOverride: Boolean(existing.manual_override),
          demonstratedStreak: Number(existing.demonstrated_streak ?? 0),
          updatedAt: existing.updated_at,
        }
      : {
          learnerId: id,
          currentLevel: 2,
          recommendedLevel: 2,
          manualOverride: false,
          demonstratedStreak: 0,
          updatedAt: new Date().toISOString(),
        };

    if (body.recordEvent) {
      await db.from("concept_evidence").insert({
        id: safeId("cev"),
        learner_id: id,
        canonical_concept_id: body.recordEvent.canonicalConceptId,
        subject_name: body.recordEvent.subjectName,
        dimension: body.recordEvent.dimension,
        outcome: body.recordEvent.outcome,
        is_independent: body.recordEvent.isIndependent,
        evidence_note: body.recordEvent.evidenceNote,
      });
      // NEVER mark mastered just from displaying an explanation — only independent pass increments streak!
      if (body.recordEvent.isIndependent) {
        state = computeNextReadiness(state, {
          independentPass: body.recordEvent.outcome === "pass",
          languageBarrierDetected: body.recordEvent.languageBarrierDetected,
        });
      }
    }

    if (body.manualLevel !== undefined) {
      state = {
        ...state,
        currentLevel: body.manualLevel,
        manualOverride: body.manualOverride ?? true,
        updatedAt: new Date().toISOString(),
      };
    }

    await db.from("learner_readiness").upsert(
      {
        learner_id: id,
        current_level: state.currentLevel,
        recommended_level: state.recommendedLevel,
        manual_override: state.manualOverride,
        demonstrated_streak: state.demonstratedStreak,
        updated_at: state.updatedAt,
      },
      { onConflict: "learner_id" }
    );

    return NextResponse.json({ readiness: state });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid readiness update." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not update readiness." }, { status: 500 });
  }
}
