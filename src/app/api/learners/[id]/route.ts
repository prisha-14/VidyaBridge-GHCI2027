import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/db/store";

const PatchLearnerSchema = z.object({
  displayName: z.string().min(1).max(60).optional(),
  priorSchoolLang: z.enum(["te", "en", "bilingual", "other"]).optional(),
  preferredSupportLang: z.enum(["te", "en", "bilingual"]).optional(),
  shareAnonymizedConsent: z.boolean().optional(),
  accessibilityPrefs: z
    .object({
      fontScale: z.union([
        z.literal(100),
        z.literal(115),
        z.literal(130),
        z.literal(150),
        z.literal(175),
        z.literal(200),
      ]),
      theme: z.enum(["light", "dark", "system"]),
      highContrast: z.boolean(),
      dyslexiaSpacing: z.boolean(),
      reducedMotion: z.boolean(),
      ttsRate: z.number().min(0.6).max(1.6),
      captionsEnabled: z.boolean(),
    })
    .optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const learner = await store.getLearner(id);
  if (!learner) return NextResponse.json({ error: "Learner not found" }, { status: 404 });
  return NextResponse.json({ learner });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = await store.getLearner(id);
  if (!existing) return NextResponse.json({ error: "Learner not found" }, { status: 404 });
  try {
    const patch = PatchLearnerSchema.parse(await req.json());
    const updated = { ...existing, ...patch };
    await store.upsertLearner(updated);
    return NextResponse.json({ learner: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid update" },
      { status: 400 }
    );
  }
}
