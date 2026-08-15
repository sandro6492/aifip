/**
 * In-memory sliding-window rate limiter.
 *
 * Sufficient for a single-node deployment; swap the store for Redis when scaling
 * horizontally (the interface is intentionally tiny).
 */

interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();

// Periodically drop stale buckets so memory stays bounded.
const CLEANUP_INTERVAL = 60_000;
let lastCleanup = Date.now();

function cleanup(windowMs: number) {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;
  lastCleanup = now;
  for (const [key, bucket] of buckets) {
    bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
    if (bucket.hits.length === 0) buckets.delete(key);
  }
}

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetAt: number;
}

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  cleanup(windowMs);
  const now = Date.now();
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);

  if (bucket.hits.length >= limit) {
    buckets.set(key, bucket);
    return { success: false, remaining: 0, resetAt: bucket.hits[0] + windowMs };
  }

  bucket.hits.push(now);
  buckets.set(key, bucket);
  return { success: true, remaining: limit - bucket.hits.length, resetAt: now + windowMs };
}

/** Common presets. */
export const LIMITS = {
  auth: { limit: 8, window: 60_000 },
  bet: { limit: 60, window: 60_000 },
  claim: { limit: 10, window: 60_000 },
  chat: { limit: 12, window: 60_000 },
  general: { limit: 120, window: 60_000 },
} as const;

/** Extract a stable client identifier from a request. */
export function clientKey(req: Request, prefix: string, userId?: string): string {
  if (userId) return `${prefix}:user:${userId}`;
  const forwarded = req.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0].trim() ?? 'unknown';
  return `${prefix}:ip:${ip}`;
}
