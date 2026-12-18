interface Entry {
  value: unknown;
  expires: number;
}

/**
 * Tiny in-memory TTL cache with in-flight de-duplication.
 * Per server instance only. On serverless hosts each instance has its own copy, which is
 * fine for short-lived caching, and the lifetime is kept to minutes on purpose
 * (Google's terms do not allow keeping Places content for long).
 */
export class TtlCache {
  private store = new Map<string, Entry>();
  private inflight = new Map<string, Promise<unknown>>();

  constructor(private readonly maxEntries = 200) {}

  async getOrSet<T>(key: string, ttlMs: number, loader: () => Promise<T>, now: () => number = Date.now): Promise<T> {
    const hit = this.store.get(key);
    if (hit && hit.expires > now()) return hit.value as T;

    const pending = this.inflight.get(key);
    if (pending) return pending as Promise<T>;

    const promise = loader()
      .then((value) => {
        this.set(key, value, ttlMs, now);
        return value;
      })
      .finally(() => this.inflight.delete(key));
    this.inflight.set(key, promise);
    return promise;
  }

  private set(key: string, value: unknown, ttlMs: number, now: () => number) {
    if (this.store.size >= this.maxEntries) {
      // Drop expired entries first, then the oldest one.
      for (const [k, e] of this.store) if (e.expires <= now()) this.store.delete(k);
      if (this.store.size >= this.maxEntries) {
        const oldest = this.store.keys().next().value;
        if (oldest !== undefined) this.store.delete(oldest);
      }
    }
    this.store.set(key, { value, expires: now() + ttlMs });
  }

  clear() {
    this.store.clear();
    this.inflight.clear();
  }
}

// Survive hot reloads in development.
const globalForCache = globalThis as unknown as { __chiyaCache?: TtlCache };
export const placesCache = (globalForCache.__chiyaCache ??= new TtlCache());
