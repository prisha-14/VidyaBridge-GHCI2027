import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { createInitialBeliefState } from "@/lib/diagnostic/engine";
import { safeId } from "@/lib/utils";
import type { DiagnosticSession } from "@/types/domain";

const CreateSessionSchema = z.object({
  learnerId: z.string().min(1),
  lessonId: z.string().min(1),
  mode: z.enum(["practice", "pre_test", "post_test", "demo_walkthrough"]).default("practice"),
});

const ACTIVE_STATUSES = new Set(["baseline", "probing", "intervention", "reassessing"]);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const learnerId = searchParams.get("learnerId") ?? undefined;
  const lessonId = searchParams.get("lessonId") ?? undefined;
  const modeParam = searchParams.get("mode") ?? undefined;
  const statusParam = searchParams.get("status") ?? undefined;
  const originParam = searchParams.get("origin");
  const origin =
    originParam === "real_learner" || originParam === "demo_persona" || originParam === "all"
      ? originParam
      : undefined;

  let sessions = await store.listSessions({ learnerId, origin });
  if (lessonId) sessions = sessions.filter((s) => s.lessonId === lessonId);
  if (modeParam) sessions = sessions.filter((s) => s.mode === modeParam);
  if (statusParam === "active") {
    sessions = sessions.filter((s) => ACTIVE_STATUSES.has(s.status));
  } else if (statusParam) {
    sessions = sessions.filter((s) => s.status === statusParam);
  }
  return NextResponse.json({ sessions });
}

export async function POST(req: Request) {
  try {
    const body = CreateSessionSchema.parse(await req.json());
    const [learner, lesson, questions] = await Promise.all([
      store.getLearner(body.learnerId),
      store.getLesson(body.lessonId),
      store.listQuestions(body.lessonId),
    ]);

    if (!learner) return NextResponse.json({ error: "Learner not found" }, { status: 404 });
    if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

    const baseQuestion =
      questions.find((q) => q.role === "baseline") ?? questions[0];
    if (!baseQuestion) {
      return NextResponse.json({ error: "No baseline question found for this lesson." }, { status: 400 });
    }

    const session: DiagnosticSession = {
      id: safeId("sess"),
      learnerId: learner.id,
      lessonId: lesson.id,
      mode: body.mode,
      // Strict provenance: NEVER let demo_persona masquerade as real_learner
      dataOrigin: learner.dataOrigin,
      status: "baseline",
      baseQuestionId: baseQuestion.id,
      beliefState: createInitialBeliefState(),
      diagnosisStatus: "insufficient",
      primaryBarrier: null,
      secondaryBarrier: null,
      diagnosisConfidence: 0,
      evidenceSummary: [],
      interventionType: null,
      retryCycle: 0,
      startedAt: new Date().toISOString(),
    };

    await store.upsertSession(session);
    return NextResponse.json({ session, baseQuestion }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid session request" },
      { status: 400 }
    );
  }
}
