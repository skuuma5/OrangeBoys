/**
 * Instance-local, best-effort TTL cache with in-flight promise deduplication.
 *
 * On Vercel Serverless Functions, cached entries exist only for the lifetime of a
 * warm function instance and are not shared across instances.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class TtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly inflight = new Map<string, Promise<T>>();

  constructor(
    private readonly defaultTtlMs: number,
    private readonly maxEntries = 100
  ) {}

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh insertion order for simple LRU eviction
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs = this.defaultTtlMs, now = Date.now()): void {
    this.store.delete(key);
    this.store.set(key, { value, expiresAt: now + ttlMs });
    if (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
  }

  /**
   * Deduplicates concurrent callers requesting the same key within this instance.
   */
  async getOrCompute(
    key: string,
    compute: () => Promise<T>,
    options?: { ttlMs?: number; shouldCache?: (val: T) => boolean }
  ): Promise<{ value: T; cached: boolean }> {
    const hit = this.get(key);
    if (hit !== undefined) {
      return { value: hit, cached: true };
    }

    const existing = this.inflight.get(key);
    if (existing) {
      return { value: await existing, cached: false };
    }

    const promise = compute()
      .then((val) => {
        if (options?.shouldCache ? options.shouldCache(val) : true) {
          this.set(key, val, options?.ttlMs ?? this.defaultTtlMs);
        }
        return val;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return { value: await promise, cached: false };
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }
}
