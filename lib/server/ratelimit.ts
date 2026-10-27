// Sliding-window limiter keyed by caller. In-memory, so on serverless hosts it only limits
// per instance. It is a first line of defence; per-user quotas in the database are the real cap.

interface Bucket {
  hits: number[];
}

const globalStore = globalThis as unknown as {
  __scriptmatrixLimits?: Map<string, Bucket>;
};

export interface LimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function rateLimit(
  key: string,
  max: number,
  windowMs: number,
  now = Date.now()
): LimitResult {
  globalStore.__scriptmatrixLimits ??= new Map();
  const buckets = globalStore.__scriptmatrixLimits;

  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);

  if (bucket.hits.length >= max) {
    buckets.set(key, bucket);
    const retryAfterSec = Math.max(1, Math.ceil((bucket.hits[0] + windowMs - now) / 1000));
    return { ok: false, remaining: 0, retryAfterSec };
  }

  bucket.hits.push(now);
  buckets.set(key, bucket);

  // Opportunistic cleanup so the map cannot grow without bound.
  if (buckets.size > 5_000) {
    for (const [k, b] of buckets) {
      if (b.hits.every((t) => now - t >= windowMs)) buckets.delete(k);
    }
  }
  return { ok: true, remaining: max - bucket.hits.length, retryAfterSec: 0 };
}

export function clientKey(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "local";
}
