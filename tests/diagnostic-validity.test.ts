import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { gradeNumericAnswer } from "../src/lib/subjects/answer-grader";
import { POST as understandPOST } from "../src/app/api/diagnose/understand/route";
import { POST as stepPOST } from "../src/app/api/diagnose/step/route";
import { POST as reassessPOST } from "../src/app/api/diagnose/reassess/route";
import { POST as retentionCheckPOST } from "../src/app/api/retention/check/route";
import { GET as continueGET } from "../src/app/api/profile/[id]/continue/route";
import { GET as reviewsGET } from "../src/app/api/teacher/reviews/route";
import { store } from "../src/lib/db/store";
import { listRevisionItems } from "../src/lib/db/diagnose-store";

describe("Diagnostic Validity & Anti-Spoofing End-to-End Suite (Issues 1–7)", () => {
  let tmpDir = "";
  const prevSbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevSbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevDataDir = process.env.VIDYABRIDGE_DATA_DIR;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vb-validity-"));
    process.env.VIDYABRIDGE_DATA_DIR = tmpDir;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.GEMINI_API_KEY;
  });

  afterAll(() => {
    if (prevSbUrl) process.env.NEXT_PUBLIC_SUPABASE_URL = prevSbUrl;
    if (prevSbKey) process.env.SUPABASE_SERVICE_ROLE_KEY = prevSbKey;
    if (prevGemini) process.env.GEMINI_API_KEY = prevGemini;
    if (prevDataDir) process.env.VIDYABRIDGE_DATA_DIR = prevDataDir;
    else delete process.env.VIDYABRIDGE_DATA_DIR;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("grades numeric precision, equivalent units, fractions, equations, and rejects invalid units", () => {
    expect(gradeNumericAnswer("4000 mA", { expectedAnswer: 4, expectedUnit: "A" }).isCorrect).toBe(true);
    expect(gradeNumericAnswer("20 / 5 A", { expectedAnswer: 4, expectedUnit: "A" }).isCorrect).toBe(true);
    expect(gradeNumericAnswer("I = 4.0 amps", { expectedAnswer: 4, expectedUnit: "A" }).isCorrect).toBe(true);
    expect(gradeNumericAnswer("500 g", { expectedAnswer: 0.5, expectedUnit: "kg" }).isCorrect).toBe(true);
    expect(gradeNumericAnswer("20 m/s", { expectedAnswer: 72, expectedUnit: "km/h" }).isCorrect).toBe(true);
    expect(gradeNumericAnswer("4 elephants", { expectedAnswer: 4, expectedUnit: "A" }).isCorrect).toBe(false);
    expect(gradeNumericAnswer("4 V", { expectedAnswer: 4, expectedUnit: "A" }).isCorrect).toBe(false);
    expect(gradeNumericAnswer("I understand now", { expectedAnswer: 4, expectedUnit: "A" }).isCorrect).toBe(false);
  });

  it("1 & 2: incorrect answer is NEVER marked correct via clarity, and client isCorrect boolean is REJECTED (400)", async () => {
    const uRes = await understandPOST(
      new Request("http://localhost/api/diagnose/understand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          learnerId: "learner_lakshmi_demo",
          mode: "diagnose",
          questionText: "24 V battery and 6 Ω resistor. Find current.",
          studentAttempt: "144",
          useAi: false,
        }),
      })
    );
    expect(uRes.status).toBe(200);
    const uData = await uRes.json();

    // Expected answer MUST NOT leak in active diagnose mode!
    expect(uData.understood.expectedAnswer).toBeUndefined();
    expect(uData.nextProbe.expectedAnswer).toBeUndefined();
    expect(uData.initialDiagnosis.reassessment.expectedAnswer).toBeUndefined();

    // Spoofed client-side isCorrect boolean MUST be rejected with 400 (.strict())!
    const spoofRes = await stepPOST(
      new Request("http://localhost/api/diagnose/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: uData.sessionId,
          variantId: uData.nextProbe.id,
          studentAnswer: "999",
          isCorrect: true,
        }),
      })
    );
    expect(spoofRes.status).toBe(400);

    // Wrong answer + perceivedClarity="clear" MUST STILL BE GRADED FALSE!
    const wrongClearRes = await stepPOST(
      new Request("http://localhost/api/diagnose/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: uData.sessionId,
          variantId: uData.nextProbe.id,
          studentAnswer: "144",
          perceivedClarity: "clear",
          confidence: 5,
        }),
      })
    );
    expect(wrongClearRes.status).toBe(200);
    const wcData = await wrongClearRes.json();
    expect(wcData.attemptGraded.isCorrect).toBe(false);
    expect(wcData.attemptGraded.perceivedClarityRecorded).toBe("clear");
    expect(wcData.outcome.status).toBe("insufficient"); // never diagnose from 1 probe!
  });

  it("3 & 7: two students answering same question incorrectly get distinct paths; mixed evidence creates REAL teacher review record", async () => {
    // Student A: gets language + vocab checks RIGHT with actual numeric answer 4 A
    const sA = await (
      await understandPOST(
        new Request("http://localhost/api/diagnose/understand", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            learnerId: "learner_lakshmi_demo",
            mode: "diagnose",
            questionText: "24 V battery and 6 Ω resistor. Find current.",
            studentAttempt: "144",
            useAi: false,
          }),
        })
      )
    ).json();

    const a1 = await (
      await stepPOST(
        new Request("http://localhost/api/diagnose/step", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: sA.sessionId, variantId: "var_ohms_law_lang", studentAnswer: "4000 mA", confidence: 4 }),
        })
      )
    ).json();
    expect(a1.attemptGraded.isCorrect).toBe(true);
    expect(a1.attemptGraded.unitConversionApplied).toBe(true);

    const a2 = await (
      await stepPOST(
        new Request("http://localhost/api/diagnose/step", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: sA.sessionId, variantId: "var_ohms_law_vocab", studentAnswer: "4 A", confidence: 5 }),
        })
      )
    ).json();
    expect(a2.attemptGraded.isCorrect).toBe(true);

    // Student B: passes language check (4 A) yet skips math/vocab check -> conflicting signals -> REAL TeacherReview created!
    const sB = await (
      await understandPOST(
        new Request("http://localhost/api/diagnose/understand", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            learnerId: "learner_ananya_demo",
            mode: "diagnose",
            questionText: "24 V battery and 6 Ω resistor. Find current.",
            studentAttempt: "144",
            useAi: false,
          }),
        })
      )
    ).json();

    await stepPOST(
      new Request("http://localhost/api/diagnose/step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: sB.sessionId, variantId: "var_ohms_law_lang", studentAnswer: "4 A", confidence: 4 }),
      })
    );
    const b2 = await (
      await stepPOST(
        new Request("http://localhost/api/diagnose/step", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId: sB.sessionId, variantId: "var_ohms_law_vocab", skipped: true, confidence: 2 }),
        })
      )
    ).json();

    expect(a2.outcome.intervention.title).not.toBe(b2.outcome.intervention.title);
    expect(b2.outcome.needsTeacherReview).toBe(true);
    expect(b2.teacherReviewId).toBeTruthy();

    // Verify REAL persistent teacher review record is returned by /api/teacher/reviews!
    const revs = await (await reviewsGET(new Request("http://localhost/api/teacher/reviews"))).json();
    expect(revs.reviews.some((r: { id: string }) => r.id === b2.teacherReviewId)).toBe(true);
  });

  it("4, 5 & 6: unfamiliar Telugu question → server reassessment → DNA persistence + 1d/3d/7d spaced revision + retention check", async () => {
    const u = await (
      await understandPOST(
        new Request("http://localhost/api/diagnose/understand", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            learnerId: "learner_rahul_demo",
            mode: "diagnose",
            questionText: "30 వోల్ట్ల బ్యాటరీకి 5 ఓమ్ల నిరోధం కనెక్ట్ చేస్తే విద్యుత్ ప్రవాహం ఎంత?",
            studentAttempt: "150",
            useAi: false,
          }),
        })
      )
    ).json();
    expect(u.understood.originalLanguage).toBe("te");
    expect(u.understood.adapterId).toBe("ohms_law");
    expect(u.understood.expectedAnswer).toBeUndefined(); // hidden in diagnose mode!

    // Submit genuine reassessment (fresh Ohms Law item: 24 V / 6 Ω = 4 A, submitted as equivalent 4000 mA!)
    const re = await (
      await reassessPOST(
        new Request("http://localhost/api/diagnose/reassess", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: u.sessionId,
            studentAnswer: "4000 mA",
            confidence: 4,
            isGuessed: false,
          }),
        })
      )
    ).json();

    expect(re.isCorrect).toBe(true);
    expect(re.genuineIndependentPass).toBe(true);
    expect(re.spacedRevisionScheduled).toEqual(["1d", "3d", "7d"]);

    // Verify Learning DNA actually updated & persisted
    const dna = await store.listDna("learner_rahul_demo");
    expect(dna.some((d) => d.evidenceCount > 0)).toBe(true);

    // Verify Continue Learning returns persisted revisionQueue separating immediate vs retention!
    const cont = await (
      await continueGET(new Request("http://localhost/api/profile/learner_rahul_demo/continue"), {
        params: Promise.resolve({ id: "learner_rahul_demo" }),
      })
    ).json();
    expect(cont.independentProgress.immediateReassessment.passed).toBeGreaterThanOrEqual(1);
    expect(cont.revisionQueue.length).toBeGreaterThanOrEqual(3);

    // Grade one long-term retention check separately!
    const revItems = await listRevisionItems("learner_rahul_demo");
    const ret = await (
      await retentionCheckPOST(
        new Request("http://localhost/api/retention/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            learnerId: "learner_rahul_demo",
            revisionId: revItems[0].id,
            studentAnswer: "4 A",
          }),
        })
      )
    ).json();
    expect(ret.retained).toBe(true);
    expect(ret.status).toBe("completed_retained");
  });

  it("8 & 9: unsupported subject retains honest explanation_only & missing info asks clarification without inventing answers", async () => {
    const bio = await (
      await understandPOST(
        new Request("http://localhost/api/diagnose/understand", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionText: "Explain how enzymes lower activation energy.",
            useAi: false,
          }),
        })
      )
    ).json();
    expect(bio.understood.adapterId).toBeNull();
    expect(bio.understood.validationStatus).toBe("explanation_only");

    const inc = await (
      await understandPOST(
        new Request("http://localhost/api/diagnose/understand", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionText: "A 10 kg object moves along a road. Find acceleration.",
            useAi: false,
          }),
        })
      )
    ).json();
    expect(inc.understood.validationStatus).toBe("requires_review");
    expect(inc.understood.clarificationQuestions.length).toBeGreaterThan(0);
    expect(inc.understood.expectedAnswer).toBeUndefined();
  });
});
