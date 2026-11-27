/**
 * Instance-local, best-effort rate limiter and concurrency limiter.
 *
 * IMPORTANT: On Vercel Serverless Functions, in-memory state is scoped to a single
 * warm function instance and resets on cold starts. It is NOT a globally shared
 * rate limit across concurrent instances.
 */

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
    private readonly maxTrackedKeys = 2_000
  ) {}

  consume(key: string, now = Date.now()): { allowed: boolean; retryAfterMs: number } {
    const cutoff = now - this.windowMs;
    const timestamps = (this.hits.get(key) ?? []).filter((t) => t > cutoff);

    if (timestamps.length >= this.maxRequests) {
      const oldest = timestamps[0] ?? now;
      this.hits.set(key, timestamps);
      return {
        allowed: false,
        retryAfterMs: Math.max(1_000, oldest + this.windowMs - now),
      };
    }

    timestamps.push(now);
    this.hits.delete(key);
    this.hits.set(key, timestamps);

    if (this.hits.size > this.maxTrackedKeys) {
      const oldestKey = this.hits.keys().next().value;
      if (oldestKey !== undefined) this.hits.delete(oldestKey);
    }

    return { allowed: true, retryAfterMs: 0 };
  }
}

export class ConcurrencyLimitError extends Error {
  constructor() {
    super("Server busy: concurrency limit reached");
    this.name = "ConcurrencyLimitError";
  }
}

export class ConcurrencyLimiter {
  private active = 0;

  constructor(private readonly maxConcurrent: number) {}

  get currentActive(): number {
    return this.active;
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      throw new ConcurrencyLimitError();
    }
    this.active++;
    try {
      return await task();
    } finally {
      this.active--;
    }
  }
}

/** Extracts a best-effort client identifier from request headers without trusting spoofed chains blindly. */
export function getClientKey(headers: Headers, scope: string): string {
  const forwarded = headers.get("x-forwarded-for");
  const ip =
    headers.get("x-real-ip")?.trim() ||
    forwarded?.split(",")[0]?.trim() ||
    "unknown";
  return `${scope}:${ip}`;
}
