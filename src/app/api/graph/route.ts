import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { KNOWLEDGE_GRAPH_NODES } from "@/lib/data/knowledge-graph";
import { slugifyConceptId } from "@/lib/subjects/registry";
import { safeId } from "@/lib/utils";

function getAdminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const UpsertNodeSchema = z.object({
  subjectName: z.string().min(1).max(100),
  topic: z.string().max(120).optional().default("General"),
  labelEn: z.string().min(2).max(120),
  labelTe: z.string().max(120).optional().default(""),
  explanationEn: z.string().max(1000).optional().default(""),
  explanationTe: z.string().max(1000).optional().default(""),
  prerequisites: z.array(z.string().min(1).max(120)).optional().default([]),
  sourceRef: z.string().max(200).optional().default("Added dynamically"),
});

export async function GET() {
  const seeded = KNOWLEDGE_GRAPH_NODES.map((n) => ({
    id: `physics::${n.id}`,
    subjectName: "Physics",
    topic: "Newton's Laws of Motion",
    labelEn: n.labelEn,
    labelTe: n.labelTe,
    explanationEn: n.explanationEn,
    explanationTe: n.explanationTe,
    sourceRef: n.sourceRef,
    reviewStatus: "teacher_verified",
    origin: "curated",
    prerequisites: n.prerequisites.map((p) => `physics::${p}`),
  }));

  const db = getAdminDb();
  if (!db) return NextResponse.json({ nodes: seeded, edges: [], storage: "curated_only" });

  const [{ data: nodes }, { data: edges }] = await Promise.all([
    db.from("concept_nodes").select("*").order("created_at", { ascending: false }).limit(100),
    db.from("concept_edges").select("*").limit(200),
  ]);

  const dynNodes = (nodes ?? []).map((n) => ({
    id: n.id as string,
    subjectName: n.subject_name as string,
    topic: n.topic as string,
    labelEn: n.label_en as string,
    labelTe: n.label_te as string,
    explanationEn: n.explanation_en as string,
    explanationTe: n.explanation_te as string,
    sourceRef: n.source_ref as string,
    reviewStatus: n.review_status as string,
    origin: "dynamic",
    prerequisites: (edges ?? [])
      .filter((e) => e.target_id === n.id)
      .map((e) => e.source_id as string),
  }));

  return NextResponse.json({
    nodes: [...seeded, ...dynNodes],
    dynamicCount: dynNodes.length,
    edges: edges ?? [],
    storage: "supabase",
  });
}

export async function POST(req: Request) {
  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });

  try {
    const body = UpsertNodeSchema.parse(await req.json());
    // Canonical slug ID prevents duplicate concepts across subjects!
    const canonicalId = slugifyConceptId(body.subjectName, body.labelEn);

    const { data: node, error } = await db
      .from("concept_nodes")
      .upsert(
        {
          id: canonicalId,
          subject_name: body.subjectName,
          topic: body.topic,
          label_en: body.labelEn,
          label_te: body.labelTe,
          explanation_en: body.explanationEn,
          explanation_te: body.explanationTe,
          source_ref: body.sourceRef,
          review_status: "ai_draft",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    for (const prereq of body.prerequisites.slice(0, 6)) {
      const pId = slugifyConceptId(body.subjectName, prereq);
      if (pId === canonicalId) continue;
      await db.from("concept_nodes").upsert(
        {
          id: pId,
          subject_name: body.subjectName,
          topic: body.topic,
          label_en: prereq,
          review_status: "ai_draft",
        },
        { onConflict: "id", ignoreDuplicates: true }
      );
      await db.from("concept_edges").upsert(
        {
          id: safeId("edge"),
          source_id: pId,
          target_id: canonicalId,
          edge_kind: "prerequisite",
        },
        { onConflict: "source_id,target_id", ignoreDuplicates: true }
      );
    }

    return NextResponse.json({ node, canonicalId }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid concept node." }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to persist concept node." }, { status: 500 });
  }
}
