import { NextResponse } from "next/server";
import { z } from "zod";
import { analyseStudentSolution } from "@/lib/diagnostic/solution-analyser";
import { checkRateLimit, RATE_LIMITS, rateLimitResponse } from "@/lib/security/rate-limit";

const SolutionSchema = z.object({
  questionText: z.string().min(3).max(2500),
  workingStepsText: z.string().min(1).max(4000),
  fromOcr: z.boolean().optional().default(false),
  useAi: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(req, RATE_LIMITS.attempt);
  if (!rl.allowed) return rateLimitResponse(rl);

  try {
    const body = SolutionSchema.parse(await req.json());
    const analysis = await analyseStudentSolution(body);
    return NextResponse.json({ analysis });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues[0]?.message ?? "Invalid solution input." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not analyse solution." }, { status: 500 });
  }
}
