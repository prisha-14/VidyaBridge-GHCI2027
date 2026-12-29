import { NextResponse } from "next/server";
import { store } from "@/lib/db/store";
import { generateClassroomActionWithAI } from "@/lib/ai/gemini";
import { ALL_BARRIERS, type BarrierType } from "@/types/domain";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const originParam = searchParams.get("origin") ?? "all";
  const origin: "real_learner" | "demo_persona" | "all" =
    originParam === "real_learner" || originParam === "demo_persona" ? originParam : "all";

  const [allLearners, allSessions, reviews, glossary] = await Promise.all([
    store.listLearners(),
    store.listSessions({ origin }),
    store.listReviews(),
    store.listGlossary(),
  ]);

  const learnerMap = new Map(allLearners.map((l) => [l.id, l]));

  // Respect learner consent for real learners on the anonymized teacher dashboard
  const visibleSessions = allSessions.filter((s) => {
    if (s.dataOrigin === "demo_persona") return true;
    const learner = learnerMap.get(s.learnerId);
    return learner?.shareAnonymizedConsent === true;
  });

  const barrierCounts: Record<BarrierType, number> = {
    VOCAB: 0,
    LANG: 0,
    CONCEPT: 0,
    MATH: 0,
    Q_COMP: 0,
    VISUAL: 0,
  };

  let completedCount = 0;
  let improvedCount = 0;
  let ambiguousCount = 0;
  let baselineWrongCount = 0;

  for (const s of visibleSessions) {
    if (s.baselineCorrect === false) baselineWrongCount++;
    if (s.primaryBarrier && ALL_BARRIERS.includes(s.primaryBarrier) && s.diagnosisStatus !== "ambiguous") {
      barrierCounts[s.primaryBarrier]++;
    }
    if (s.diagnosisStatus === "ambiguous") ambiguousCount++;
    if (s.status === "completed") completedCount++;
    if (s.baselineCorrect === false && s.reassessmentCorrect === true) improvedCount++;
  }

  const originLabel =
    origin === "real_learner"
      ? "Consented Real Learners"
      : origin === "demo_persona"
        ? "Demo Walkthrough Scenarios"
        : "Combined (Demo + Consented Real)";

  const action = await generateClassroomActionWithAI(barrierCounts, originLabel);

  const realCount = (await store.listSessions({ origin: "real_learner" })).filter(
    (s) => learnerMap.get(s.learnerId)?.shareAnonymizedConsent
  ).length;
  const demoCount = (await store.listSessions({ origin: "demo_persona" })).length;

  return NextResponse.json({
    origin,
    totalConsentedSessions: visibleSessions.length,
    baselineWrongCount,
    completedCount,
    improvedCount,
    ambiguousCount,
    realConsentedCount: realCount,
    demoSessionCount: demoCount,
    barrierCounts,
    pendingReviewsCount: reviews.filter((r) => r.status === "pending").length,
    glossaryDraftCount: glossary.filter((g) => g.reviewStatus === "ai_draft").length,
    glossaryReviewedCount: glossary.filter((g) => g.reviewStatus !== "ai_draft").length,
    classroomAction: action,
    note:
      origin === "real_learner"
        ? "Includes ONLY real_learner sessions where the student opted in to anonymized classroom sharing."
        : "Demo Walkthrough rows are clearly separated simulated response patterns running through the live diagnostic engine.",
  });
}
