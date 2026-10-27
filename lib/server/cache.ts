// Small in-process TTL + LRU cache. It lives on globalThis so it survives dev hot reloads.
// On serverless hosts each instance has its own copy, so this is a speed-up, not a source of
// truth: durable caching belongs in the database (see supabase/migrations).

export class TtlCache<V> {
  private store = new Map<string, { value: V; expires: number }>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number
  ) {}

  get(key: string): V | undefined {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh recency.
    this.store.delete(key);
    this.store.set(key, hit);
    return hit.value;
  }

  set(key: string, value: V): void {
    this.store.delete(key);
    this.store.set(key, { value, expires: Date.now() + this.ttlMs });
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }

  get size(): number {
    return this.store.size;
  }
}

const globalStore = globalThis as unknown as {
  __scriptmatrixCaches?: Map<string, TtlCache<unknown>>;
};

/** Get (or create) a named cache that is shared across module reloads. */
export function namedCache<V>(
  name: string,
  maxEntries: number,
  ttlMs: number
): TtlCache<V> {
  globalStore.__scriptmatrixCaches ??= new Map();
  let cache = globalStore.__scriptmatrixCaches.get(name);
  if (!cache) {
    cache = new TtlCache<unknown>(maxEntries, ttlMs);
    globalStore.__scriptmatrixCaches.set(name, cache);
  }
  return cache as TtlCache<V>;
}
