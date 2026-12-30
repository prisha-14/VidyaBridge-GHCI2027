import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";
import { processDynamicQuestion } from "@/lib/questions/pipeline";

const ProcessSchema = z.object({
  questionText: z.string().min(4, "Please enter a complete question (at least 4 characters).").max(2000),
  preferredSubject: z.string().max(80).optional(),
  mode: z.enum(["diagnose", "explain", "practise"]).optional().default("diagnose"),
  useAi: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.ragAsk);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = ProcessSchema.parse(await req.json());
    const result = await processDynamicQuestion(body);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid question." }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Could not process question right now. Please try again." },
      { status: 500 }
    );
  }
}
