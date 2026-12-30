import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimitStore } from "@/lib/security/rate-limit";
import { createInitialBeliefState } from "@/lib/diagnostic/engine";

let tmpDir = "";

beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vidyabridge-api-test-"));
  process.env.VIDYABRIDGE_DATA_DIR = tmpDir;
  // Force deterministic local mode (no external network calls during unit/integration tests)
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.GEMINI_API_KEY;
  resetRateLimitStore();
});

afterAll(() => {
  if (tmpDir && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  delete process.env.VIDYABRIDGE_DATA_DIR;
});

function jsonReq(url: string, method: string, body?: unknown, ip = "127.0.0.1"): Request {
  return new Request(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Phase 1 API Integration & Rate Limiting", () => {
  it("enforces sliding-window rate limits per client and resets after window", () => {
    resetRateLimitStore();
    const cfg = { bucket: "test_bucket", limit: 2, windowMs: 1000 };
    const req = jsonReq("http://localhost/api/test", "POST", {}, "10.0.0.1");
    expect(checkRateLimit(req, cfg, 1000).allowed).toBe(true);
    expect(checkRateLimit(req, cfg, 1100).allowed).toBe(true);
    const blocked = checkRateLimit(req, cfg, 1200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    // Different client IP is independent
    const other = jsonReq("http://localhost/api/test", "POST", {}, "10.0.0.2");
    expect(checkRateLimit(other, cfg, 1200).allowed).toBe(true);
    // Window expires
    expect(checkRateLimit(req, cfg, 2100).allowed).toBe(true);
  });

  it("supports session creation, active-session resume, full diagnostic loop, and DNA update", async () => {
    const { POST: createSession, GET: listSessions } = await import("@/app/api/sessions/route");
    const { GET: getSession } = await import("@/app/api/sessions/[id]/route");
    const { POST: submitAttempt } = await import("@/app/api/sessions/[id]/attempt/route");

    const createRes = await createSession(
      jsonReq("http://localhost/api/sessions", "POST", {
        learnerId: "learner_guest_real",
        lessonId: "lesson_newton_2nd",
        mode: "practice",
      })
    );
    expect(createRes.status).toBe(201);
    const { session, baseQuestion } = await createRes.json();
    expect(session.dataOrigin).toBe("real_learner");

    // Baseline wrong answer (8 m/s²)
    const baseRes = await submitAttempt(
      jsonReq(`http://localhost/api/sessions/${session.id}/attempt`, "POST", {
        questionId: baseQuestion.id,
        stage: "baseline",
        selectedOptionId: "opt_b",
        confidenceRating: 2,
        reasoningText: "net force మరియు friction అర్థం కాలేదు",
        reasoningLang: "mixed",
        useLiveAiVariants: false,
      }),
      { params: Promise.resolve({ id: session.id }) }
    );
    expect(baseRes.status).toBe(200);
    const baseData = await baseRes.json();
    expect(baseData.session.status).toBe("probing");
    expect(baseData.nextProbe.variantType).toBe("telugu_parallel");

    // Active-session resume endpoint returns this in-progress session
    const resumeListRes = await listSessions(
      new Request(
        "http://localhost/api/sessions?learnerId=learner_guest_real&lessonId=lesson_newton_2nd&mode=practice&status=active"
      )
    );
    const resumeList = await resumeListRes.json();
    expect(resumeList.sessions.some((s: { id: string }) => s.id === session.id)).toBe(true);

    const detailRes = await getSession(new Request(`http://localhost/api/sessions/${session.id}`), {
      params: Promise.resolve({ id: session.id }),
    });
    const detail = await detailRes.json();
    expect(detail.activeProbeQuestion.id).toBe(baseData.nextProbe.id);
    expect(detail.attempts).toHaveLength(1);

    // Probe 1: Telugu parallel pass
    const p1Res = await submitAttempt(
      jsonReq(`http://localhost/api/sessions/${session.id}/attempt`, "POST", {
        questionId: baseData.nextProbe.id,
        stage: "probe",
        selectedOptionId: "opt_a",
        confidenceRating: 4,
        useLiveAiVariants: false,
      }),
      { params: Promise.resolve({ id: session.id }) }
    );
    const p1Data = await p1Res.json();
    expect(p1Data.nextProbe.variantType).toBe("glossary_scaffold");

    // Probe 2: Glossary scaffold pass → probable VOCAB + intervention + fresh reassessment
    const p2Res = await submitAttempt(
      jsonReq(`http://localhost/api/sessions/${session.id}/attempt`, "POST", {
        questionId: p1Data.nextProbe.id,
        stage: "probe",
        selectedOptionId: "opt_a",
        confidenceRating: 5,
        useLiveAiVariants: false,
      }),
      { params: Promise.resolve({ id: session.id }) }
    );
    const p2Data = await p2Res.json();
    expect(p2Data.session.primaryBarrier).toBe("VOCAB");
    expect(p2Data.session.status).toBe("intervention");
    expect(p2Data.reassessmentQuestion).toBeTruthy();

    // Fresh reassessment pass → completed + DNA incremented
    const reRes = await submitAttempt(
      jsonReq(`http://localhost/api/sessions/${session.id}/attempt`, "POST", {
        questionId: p2Data.reassessmentQuestion.id,
        stage: "reassessment",
        selectedOptionId: p2Data.reassessmentQuestion.correctOptionId,
        confidenceRating: 5,
        useLiveAiVariants: false,
      }),
      { params: Promise.resolve({ id: session.id }) }
    );
    const reData = await reRes.json();
    expect(reData.session.status).toBe("completed");
    expect(reData.session.reassessmentCorrect).toBe(true);
    const vocabDna = reData.learningDna.find((d: { dimension: string }) => d.dimension === "VOCAB");
    expect(vocabDna.masteryScore).toBe(64);
    expect(vocabDna.evidenceCount).toBe(1);

    // Completed session no longer returned by status=active
    const afterListRes = await listSessions(
      new Request(
        "http://localhost/api/sessions?learnerId=learner_guest_real&lessonId=lesson_newton_2nd&mode=practice&status=active"
      )
    );
    const afterList = await afterListRes.json();
    expect(afterList.sessions.some((s: { id: string }) => s.id === session.id)).toBe(false);
  });

  it("syncs offline bundles idempotently, preserves provenance, and keeps DNA monotonic", async () => {
    const { POST: syncOffline } = await import("@/app/api/sync/offline/route");
    const { GET: getSession } = await import("@/app/api/sessions/[id]/route");
    const { GET: getPack } = await import("@/app/api/lessons/[id]/pack/route");

    const packRes = await getPack(new Request("http://localhost/api/lessons/lesson_newton_2nd/pack"), {
      params: Promise.resolve({ id: "lesson_newton_2nd" }),
    });
    expect(packRes.status).toBe(200);
    const pack = await packRes.json();
    expect(pack.questions.length).toBeGreaterThanOrEqual(8);
    expect(pack.glossary.length).toBeGreaterThanOrEqual(10);

    const belief = createInitialBeliefState();
    const payload = {
      sessions: [
        {
          id: "sess_off_test_1",
          learnerId: "learner_lakshmi_demo",
          lessonId: "lesson_newton_2nd",
          mode: "practice",
          // Attempt to spoof real_learner on a demo_persona account — server MUST override!
          dataOrigin: "real_learner",
          status: "completed",
          baseQuestionId: "q_n2_base",
          baselineCorrect: false,
          beliefState: belief,
          diagnosisStatus: "probable",
          primaryBarrier: "VOCAB",
          secondaryBarrier: "LANG",
          diagnosisConfidence: 0.83,
          evidenceSummary: [{ id: "ev1", source: "baseline", summaryEn: "Offline", effect: "Test" }],
          interventionType: "VOCAB",
          reassessmentCorrect: true,
          retryCycle: 0,
          startedAt: "2026-12-29T10:00:00.000Z",
          completedAt: "2026-12-29T10:05:00.000Z",
        },
      ],
      attempts: [
        {
          id: "att_off_test_1",
          idempotencyKey: "idem_off_unique_1",
          sessionId: "sess_off_test_1",
          questionId: "q_n2_base",
          stage: "baseline",
          variantType: "base_en",
          selectedOptionId: "opt_b",
          isCorrect: false,
          confidenceRating: 2,
          reasoningLang: "en",
          extractedCues: [],
          timeSpentMs: 4200,
          inputMode: "pointer",
          servedOffline: true,
          priorBelief: belief.current,
          posteriorBelief: belief.current,
          createdAt: "2026-12-29T10:01:00.000Z",
        },
      ],
      interventions: [
        {
          id: "int_off_test_1",
          sessionId: "sess_off_test_1",
          barrierType: "VOCAB",
          content: pack.curatedInterventions.VOCAB,
          citedChunkIds: [],
          generationOrigin: "offline_cache",
        },
      ],
      dna: [
        {
          learnerId: "learner_lakshmi_demo",
          dimension: "VOCAB",
          masteryScore: 68,
          evidenceCount: 3,
          lastSessionId: "sess_off_test_1",
          updatedAt: "2026-12-29T10:05:00.000Z",
        },
      ],
      reviews: [
        {
          id: "rev_off_test_1",
          sessionId: "sess_off_test_1",
          questionId: "q_n2_base",
          triggerReason: "student_challenge",
          studentNote: "Testing offline challenge sync",
          status: "pending",
          createdAt: "2026-12-29T10:04:00.000Z",
        },
      ],
    };

    const res1 = await syncOffline(jsonReq("http://localhost/api/sync/offline", "POST", payload));
    expect(res1.status).toBe(200);
    const d1 = await res1.json();
    expect(d1.counts).toEqual({
      sessions: 1,
      attempts: 1,
      interventions: 1,
      dna: 1,
      reviews: 1,
    });

    // Verify server forced demo_persona provenance
    const sessRes = await getSession(new Request("http://localhost/api/sessions/sess_off_test_1"), {
      params: Promise.resolve({ id: "sess_off_test_1" }),
    });
    const sessData = await sessRes.json();
    expect(sessData.session.dataOrigin).toBe("demo_persona");
    expect(sessData.attempts).toHaveLength(1);
    expect(sessData.reviews).toHaveLength(1);

    // Replaying exact same bundle + stale lower-evidenceCount DNA must not duplicate or regress
    const replayPayload = {
      ...payload,
      dna: [
        {
          learnerId: "learner_lakshmi_demo",
          dimension: "VOCAB",
          masteryScore: 40,
          evidenceCount: 1,
          updatedAt: "2026-12-29T10:02:00.000Z",
        },
      ],
    };
    const res2 = await syncOffline(
      jsonReq("http://localhost/api/sync/offline", "POST", replayPayload)
    );
    const d2 = await res2.json();
    expect(d2.counts.attempts).toBe(0);
    expect(d2.counts.sessions).toBe(0);
    expect(d2.counts.dna).toBe(0);
    expect(d2.counts.reviews).toBe(0);
    expect(d2.skipped).toBeGreaterThanOrEqual(4);
  });

  it("handles teacher override on a pending review item", async () => {
    const { GET: listReviews } = await import("@/app/api/teacher/reviews/route");
    const { PATCH: resolveReview } = await import("@/app/api/teacher/reviews/[id]/route");

    const listRes = await listReviews(new Request("http://localhost/api/teacher/reviews"));
    const listData = await listRes.json();
    expect(listData.reviews.some((r: { id: string }) => r.id === "rev_off_test_1")).toBe(true);

    const patchRes = await resolveReview(
      jsonReq("http://localhost/api/teacher/reviews/rev_off_test_1", "PATCH", {
        overrideBarrier: "MATH",
        teacherNote: "Verified student knew vocabulary; algebra slip.",
      }),
      { params: Promise.resolve({ id: "rev_off_test_1" }) }
    );
    expect(patchRes.status).toBe(200);
    const patchData = await patchRes.json();
    expect(patchData.review.status).toBe("resolved");
    expect(patchData.review.overrideBarrier).toBe("MATH");
  });

  it("supports Doubt Commons creation, upvote deduplication, verification, and Teach-It-Back consent", async () => {
    const { GET: listDoubts, POST: postDoubt } = await import("@/app/api/doubts/route");
    const { PATCH: patchDoubt } = await import("@/app/api/doubts/[id]/route");
    const { POST: teachBack } = await import("@/app/api/teach-back/route");

    const seedRes = await listDoubts();
    const seedJson = await seedRes.json();
    expect(seedJson.doubts.length).toBeGreaterThanOrEqual(3);

    const createRes = await postDoubt(
      jsonReq("http://localhost/api/doubts", "POST", {
        topic: "Net Force & Friction",
        questionText: "Why do opposing forces subtract instead of adding?",
        language: "en",
        authorLearnerId: "learner_guest_real",
      })
    );
    expect(createRes.status).toBe(201);
    const { doubt } = await createRes.json();

    // Upvote twice from same voter should only increment once
    const u1 = await patchDoubt(
      jsonReq(`http://localhost/api/doubts/${doubt.id}`, "PATCH", { action: "upvote", voterId: "v1" }),
      { params: Promise.resolve({ id: doubt.id }) }
    );
    const u1Json = await u1.json();
    expect(u1Json.doubt.sameDoubtCount).toBe(2);

    const u2 = await patchDoubt(
      jsonReq(`http://localhost/api/doubts/${doubt.id}`, "PATCH", { action: "upvote", voterId: "v1" }),
      { params: Promise.resolve({ id: doubt.id }) }
    );
    const u2Json = await u2.json();
    expect(u2Json.doubt.sameDoubtCount).toBe(2);

    // Teacher-verified answer
    const vRes = await patchDoubt(
      jsonReq(`http://localhost/api/doubts/${doubt.id}`, "PATCH", {
        action: "answer",
        role: "teacher",
        authorLabel: "Prof. Rao",
        content: "Because vectors pointing in opposite directions cancel each other.",
      }),
      { params: Promise.resolve({ id: doubt.id }) }
    );
    const vJson = await vRes.json();
    expect(vJson.doubt.status).toBe("verified");
    expect(vJson.doubt.answers[0].labelKind).toBe("teacher_verified");

    // Teach It Back requires explicit consent for voice mode
    const denyRes = await teachBack(
      jsonReq("http://localhost/api/teach-back", "POST", {
        transcript: "Heavier cart accelerates slower",
        inputMode: "voice",
        voiceConsentConfirmed: false,
      })
    );
    expect(denyRes.status).toBe(400);

    const okRes = await teachBack(
      jsonReq("http://localhost/api/teach-back", "POST", {
        transcript: "Same force on a heavier object causes smaller acceleration because a = F/m",
        inputMode: "voice",
        voiceConsentConfirmed: true,
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.evaluation.possibleMisconceptions).toHaveLength(0);
    expect(okJson.evaluation.speechUncertaintyNote).toBeTruthy();
  });
});
