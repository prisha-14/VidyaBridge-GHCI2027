import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";
import { requireTeacherForRealData } from "@/lib/security/teacher-auth";
import { escapeCsvCell } from "@/lib/utils";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format") === "csv" ? "csv" : "json";

  const [learner, dna, sessions] = await Promise.all([
    store.getLearner(id),
    store.listDna(id),
    store.listSessions({ learnerId: id }),
  ]);
  if (!learner) return NextResponse.json({ error: "Learner not found" }, { status: 404 });
  const authErr = requireTeacherForRealData(req, learner.dataOrigin);
  if (authErr) return authErr;

  if (format === "csv") {
    const header = [
      "session_id",
      "data_origin",
      "lesson_id",
      "mode",
      "status",
      "baseline_correct",
      "probes_completed",
      "diagnosis_status",
      "primary_barrier",
      "diagnosis_confidence",
      "reassessment_correct",
      "started_at",
    ].join(",");
    const rows = sessions.map((s) =>
      [
        s.id,
        s.dataOrigin,
        s.lessonId,
        s.mode,
        s.status,
        s.baselineCorrect ?? "",
        s.beliefState.probesCompleted,
        s.diagnosisStatus,
        s.primaryBarrier ?? "",
        (s.diagnosisConfidence * 100).toFixed(1) + "%",
        s.reassessmentCorrect ?? "",
        s.startedAt,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    return new NextResponse([header, ...rows].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="vidyabridge-${learner.id}.csv"`,
      },
    });
  }

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    learner: {
      id: learner.id,
      displayName: learner.displayName,
      dataOrigin: learner.dataOrigin,
      priorSchoolLang: learner.priorSchoolLang,
    },
    learningDna: dna,
    sessions,
  });
}
