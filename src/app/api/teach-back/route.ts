import { NextResponse } from "next/server";
import { z } from "zod";
import { evaluateTeachBackDeterministic } from "@/lib/diagnostic/engine";

const TeachBackSchema = z.object({
  transcript: z.string().min(4).max(1500),
  inputMode: z.enum(["text", "voice"]).default("text"),
  voiceConsentConfirmed: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const body = TeachBackSchema.parse(await req.json());
    if (body.inputMode === "voice" && !body.voiceConsentConfirmed) {
      return NextResponse.json(
        { error: "Please confirm voice processing consent before submitting a voice transcript." },
        { status: 400 }
      );
    }
    const evaluation = evaluateTeachBackDeterministic(body.transcript.trim(), body.inputMode);
    return NextResponse.json({ evaluation });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid explanation payload" },
      { status: 400 }
    );
  }
}
