import crypto from "node:crypto";
import { NextResponse } from "next/server";

/**
 * Timing-safe server-side Teacher RBAC check.
 * Production writes FAIL CLOSED (403) when TEACHER_STUDIO_KEY is not configured.
 * Isolated Demo Workspace stays accessible so judges can experiment safely.
 */
export function isTeacherKeyConfigured(): boolean {
  return Boolean(process.env.TEACHER_STUDIO_KEY?.trim());
}

export function verifyTeacherKeyHeader(req: Request): boolean {
  const expected = process.env.TEACHER_STUDIO_KEY?.trim();
  const provided = req.headers.get("x-teacher-key")?.trim();
  if (!expected || !provided) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function requireTeacherForProduction(
  req: Request,
  workspaceMode: "demo" | "production"
): NextResponse | null {
  if (workspaceMode === "demo") return null;
  if (!verifyTeacherKeyHeader(req)) {
    return NextResponse.json(
      {
        error: isTeacherKeyConfigured()
          ? "Invalid or missing x-teacher-key for production changes."
          : "Production modifications require TEACHER_STUDIO_KEY configured on the server. Use the isolated Demo Workspace to experiment freely.",
      },
      { status: 403 }
    );
  }
  return null;
}

/**
 * Protects real-learner review overrides & private classroom operations
 * whenever TEACHER_STUDIO_KEY is configured in the deployment environment.
 */
export function requireTeacherForRealData(
  req: Request,
  dataOrigin?: "demo_persona" | "real_learner"
): NextResponse | null {
  if (dataOrigin === "demo_persona") return null;
  if (!isTeacherKeyConfigured()) return null;
  if (!verifyTeacherKeyHeader(req)) {
    return NextResponse.json(
      { error: "Teacher authorization required (x-teacher-key) for real learner modifications." },
      { status: 403 }
    );
  }
  return null;
}
