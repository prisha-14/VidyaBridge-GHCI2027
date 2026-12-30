import { NextResponse } from "next/server";

/**
 * Lightweight in-memory sliding-window rate limiter.
 * Protects Gemini/PDF/mutation routes from accidental loops or abuse on a single instance.
 * Note: For multi-region serverless deployments, swap the backing Map for Redis / Upstash.
 */

export interface RateLimitConfig {
  bucket: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

const hits = new Map<string, number[]>();
const MAX_TRACKED_KEYS = 1000;

export function getClientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

function pruneStale(now: number, maxWindowMs: number): void {
  if (hits.size < MAX_TRACKED_KEYS) return;
  for (const [k, timestamps] of hits.entries()) {
    const fresh = timestamps.filter((t) => now - t < maxWindowMs);
    if (fresh.length === 0) hits.delete(k);
    else hits.set(k, fresh);
  }
}

export function checkRateLimit(
  req: Request,
  config: RateLimitConfig,
  now = Date.now()
): RateLimitResult {
  pruneStale(now, Math.max(config.windowMs, 10 * 60 * 1000));
  const key = `${config.bucket}:${getClientKey(req)}`;
  const cutoff = now - config.windowMs;
  const recent = (hits.get(key) ?? []).filter((t) => t > cutoff);

  if (recent.length >= config.limit) {
    const oldest = recent[0] ?? now;
    const resetAt = oldest + config.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    hits.set(key, recent);
    return {
      allowed: false,
      limit: config.limit,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  hits.set(key, recent);
  return {
    allowed: true,
    limit: config.limit,
    remaining: Math.max(0, config.limit - recent.length),
    resetAt: (recent[0] ?? now) + config.windowMs,
    retryAfterSeconds: 0,
  };
}

export function rateLimitResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    {
      error: `Too many requests. Please wait ${result.retryAfterSeconds}s and try again.`,
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
      },
    }
  );
}

/** Clears tracked counters (intended for unit tests only). */
export function resetRateLimitStore(): void {
  hits.clear();
}

export const RATE_LIMITS = {
  pdfUpload: { bucket: "pdf_upload", limit: 10, windowMs: 10 * 60 * 1000 },
  ragAsk: { bucket: "rag_ask", limit: 30, windowMs: 60 * 1000 },
  tutor: { bucket: "tutor", limit: 30, windowMs: 60 * 1000 },
  tts: { bucket: "tts", limit: 20, windowMs: 60 * 1000 },
  attempt: { bucket: "attempt", limit: 120, windowMs: 60 * 1000 },
  offlineSync: { bucket: "offline_sync", limit: 30, windowMs: 60 * 1000 },
} as const;
