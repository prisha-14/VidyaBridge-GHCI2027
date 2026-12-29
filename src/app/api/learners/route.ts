import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";
import { safeId } from "@/lib/utils";
import type { Learner } from "@/types/domain";
import { ALL_BARRIERS } from "@/types/domain";

const CreateLearnerSchema = z.object({
  displayName: z.string().min(1).max(60),
  role: z.enum(["student", "teacher"]).default("student"),
  priorSchoolLang: z.enum(["te", "en", "bilingual", "other"]).default("te"),
  preferredSupportLang: z.enum(["te", "en", "bilingual"]).default("bilingual"),
  shareAnonymizedConsent: z.boolean().default(false),
  accessibilityPrefs: z
    .object({
      fontScale: z
        .union([
          z.literal(100),
          z.literal(115),
          z.literal(130),
          z.literal(150),
          z.literal(175),
          z.literal(200),
        ])
        .default(100),
      theme: z.enum(["light", "dark", "system"]).default("light"),
      highContrast: z.boolean().default(false),
      dyslexiaSpacing: z.boolean().default(false),
      reducedMotion: z.boolean().default(false),
      ttsRate: z.number().min(0.6).max(1.6).default(0.95),
      captionsEnabled: z.boolean().default(true),
    })
    .optional(),
});

export async function GET() {
  const learners = await store.listLearners();
  return NextResponse.json({ learners });
}

export async function POST(req: Request) {
  try {
    const body = CreateLearnerSchema.parse(await req.json());
    const now = new Date().toISOString();
    const learner: Learner = {
      id: safeId("learner"),
      displayName: body.displayName.trim(),
      role: body.role,
      dataOrigin: "real_learner",
      priorSchoolLang: body.priorSchoolLang,
      preferredSupportLang: body.preferredSupportLang,
      shareAnonymizedConsent: body.shareAnonymizedConsent,
      accessibilityPrefs: body.accessibilityPrefs ?? {
        fontScale: 100,
        theme: "light",
        highContrast: false,
        dyslexiaSpacing: false,
        reducedMotion: false,
        ttsRate: 0.95,
        captionsEnabled: true,
      },
      createdAt: now,
    };
    await store.upsertLearner(learner);
    await store.upsertDnaBatch(
      ALL_BARRIERS.map((dim) => ({
        learnerId: learner.id,
        dimension: dim,
        masteryScore: 50,
        evidenceCount: 0,
        updatedAt: now,
      }))
    );
    return NextResponse.json({ learner }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid learner payload" },
      { status: 400 }
    );
  }
}
