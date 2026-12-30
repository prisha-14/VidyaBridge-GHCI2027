import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { safeId } from "@/lib/utils";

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

const PatchSchema = z.object({
  action: z.enum(["edit", "approve", "publish", "archive", "restore_version"]),
  title: z.string().min(2).max(200).optional(),
  bodyEn: z.string().max(4000).optional(),
  bodyTe: z.string().max(4000).optional(),
  expectedAnswer: z.string().max(300).optional(),
  prerequisites: z.array(z.string()).optional(),
  restoreVersionNumber: z.number().int().positive().optional(),
  updatedBy: z.string().min(1).max(80).default("Instructor"),
  changesSummary: z.string().max(240).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });

  const { id } = await params;
  const { data: existing } = await db.from("studio_items").select("*").eq("id", id).single();
  if (!existing) return NextResponse.json({ error: "Item not found." }, { status: 404 });

  if (existing.workspace_mode === "production" && !isProductionTeacherAuthorized(req)) {
    return NextResponse.json(
      { error: "Authorized teacher key required to modify production content." },
      { status: 403 }
    );
  }

  try {
    const body = PatchSchema.parse(await req.json());
    const nextVersion = Number(existing.version ?? 1) + 1;

    let patch: Record<string, unknown> = {
      version: nextVersion,
      updated_by: body.updatedBy,
      updated_at: new Date().toISOString(),
    };
    let summary = body.changesSummary ?? body.action;

    if (body.action === "edit") {
      patch = {
        ...patch,
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.bodyEn !== undefined ? { body_en: body.bodyEn } : {}),
        ...(body.bodyTe !== undefined ? { body_te: body.bodyTe } : {}),
        ...(body.expectedAnswer !== undefined ? { expected_answer: body.expectedAnswer } : {}),
        ...(body.prerequisites !== undefined ? { prerequisites: body.prerequisites } : {}),
      };
      summary = body.changesSummary ?? "Edited content / translations";
    } else if (body.action === "approve") {
      patch = { ...patch, status: "approved", validation_status: "teacher_verified" };
      summary = "Marked teacher-verified & approved";
    } else if (body.action === "publish") {
      patch = { ...patch, status: "published" };
      summary = "Published live for students (zero redeploy)";
    } else if (body.action === "archive") {
      patch = { ...patch, status: "archived" };
      summary = "Archived item";
    } else if (body.action === "restore_version" && body.restoreVersionNumber) {
      const { data: ver } = await db
        .from("studio_versions")
        .select("snapshot")
        .eq("item_id", id)
        .eq("version", body.restoreVersionNumber)
        .single();
      if (!ver?.snapshot) return NextResponse.json({ error: "Version snapshot not found." }, { status: 404 });
      const snap = ver.snapshot as Record<string, unknown>;
      patch = {
        ...patch,
        title: snap.title,
        body_en: snap.body_en,
        body_te: snap.body_te,
        expected_answer: snap.expected_answer,
        prerequisites: snap.prerequisites,
        status: snap.status ?? "draft",
      };
      summary = `Restored version v${body.restoreVersionNumber}`;
    }

    const { data: updated, error } = await db
      .from("studio_items")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await db.from("studio_versions").insert({
      id: safeId("stv"),
      item_id: id,
      version: nextVersion,
      status: updated.status,
      changes_summary: summary,
      updated_by: body.updatedBy,
      snapshot: updated,
    });

    return NextResponse.json({ item: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid patch." }, { status: 400 });
    }
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}
