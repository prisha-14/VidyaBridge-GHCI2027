import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { safeId } from "@/lib/utils";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import { processDynamicQuestion } from "@/lib/questions/pipeline";

function getAdminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function isProductionTeacherAuthorized(req: Request): boolean {
  const configured = process.env.TEACHER_STUDIO_KEY?.trim();
  if (!configured) return false;
  return req.headers.get("x-teacher-key")?.trim() === configured;
}

const CreateSchema = z.object({
  workspaceMode: z.enum(["demo", "production"]).default("demo"),
  itemType: z.enum(["subject", "chapter", "concept", "question", "variant"]),
  parentId: z.string().nullable().optional(),
  subjectName: z.string().min(1).max(100),
  title: z.string().min(2).max(200),
  bodyEn: z.string().max(4000).default(""),
  bodyTe: z.string().max(4000).default(""),
  prerequisites: z.array(z.string()).default([]),
  expectedAnswer: z.string().max(300).optional(),
  updatedBy: z.string().min(1).max(80).default("Demo Instructor"),
  autoGenerateVariants: z.boolean().optional().default(false),
});

export async function GET(req: Request) {
  const db = getAdminDb();
  if (!db) return NextResponse.json({ items: [], versions: [], storage: "unconfigured" });

  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope") ?? "all"; // 'published' | 'demo' | 'production' | 'all'

  let query = db.from("studio_items").select("*").order("updated_at", { ascending: false }).limit(120);
  if (scope === "published") {
    query = query.eq("workspace_mode", "production").eq("status", "published");
  } else if (scope === "demo" || scope === "production") {
    query = query.eq("workspace_mode", scope);
  }

  const [{ data: items, error }, { data: versions }] = await Promise.all([
    query,
    db.from("studio_versions").select("*").order("created_at", { ascending: false }).limit(150),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    items: items ?? [],
    versions: versions ?? [],
    teacherKeyConfigured: Boolean(process.env.TEACHER_STUDIO_KEY?.trim()),
  });
}

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.attempt);
  if (!rl.allowed) return rateLimitResponse(rl);

  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });

  try {
    const body = CreateSchema.parse(await req.json());

    if (body.workspaceMode === "production" && !isProductionTeacherAuthorized(req)) {
      return NextResponse.json(
        {
          error:
            "Production Content Studio changes require an authorized teacher key (x-teacher-key matching TEACHER_STUDIO_KEY). Use the isolated Demo Workspace to experiment freely.",
        },
        { status: 403 }
      );
    }

    let variants: unknown[] = [];
    let validationStatus: string = "ai_draft";
    let expectedAnswer = body.expectedAnswer;
    let bodyTe = body.bodyTe;
    let prerequisites = body.prerequisites;

    if (body.itemType === "question" && body.autoGenerateVariants && (body.bodyEn || body.bodyTe)) {
      const processed = await processDynamicQuestion({
        questionText: body.bodyEn || body.bodyTe,
        preferredSubject: body.subjectName,
        useAi: true,
      });
      variants = processed.questionVariants;
      validationStatus = processed.validationStatus;
      if (!expectedAnswer && processed.expectedAnswer !== undefined) {
        expectedAnswer = `${processed.expectedAnswer}${processed.expectedUnit ? ` ${processed.expectedUnit}` : ""}`;
      }
      const teVar = processed.questionVariants.find((v) => v.kind === "telugu_equivalent");
      if (!bodyTe && teVar) bodyTe = teVar.prompt;
      if (prerequisites.length === 0) prerequisites = processed.prerequisites;
    }

    const id = safeId("st");
    const row = {
      id,
      workspace_mode: body.workspaceMode,
      item_type: body.itemType,
      parent_id: body.parentId ?? null,
      subject_name: body.subjectName,
      title: body.title,
      body_en: body.bodyEn,
      body_te: bodyTe,
      prerequisites,
      expected_answer: expectedAnswer ?? null,
      validation_status: validationStatus,
      variants,
      status: "draft",
      version: 1,
      updated_by: body.updatedBy,
    };

    const { data, error } = await db.from("studio_items").insert(row).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await db.from("studio_versions").insert({
      id: safeId("stv"),
      item_id: id,
      version: 1,
      status: "draft",
      changes_summary: `Created ${body.itemType}: ${body.title}`,
      updated_by: body.updatedBy,
      snapshot: data,
    });

    return NextResponse.json({ item: data }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid item." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not create item." }, { status: 500 });
  }
}
