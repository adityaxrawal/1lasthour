interface MemEntry<T> {
  value: T;
  expiresAt: number;
  lastAccess: number;
}

const MAX_ENTRIES = 150;
const memCache = new Map<string, MemEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

function memGet<T>(key: string): T | null {
  const entry = memCache.get(key) as MemEntry<T> | undefined;
  if (!entry) return null;
  const now = Date.now();
  if (now > entry.expiresAt) {
    memCache.delete(key);
    return null;
  }
  entry.lastAccess = now;
  return entry.value;
}

function memSet<T>(key: string, value: T, ttlSeconds: number): void {
  const now = Date.now();
  if (memCache.size >= MAX_ENTRIES && !memCache.has(key)) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [k, v] of memCache) {
      if (v.lastAccess < oldestTime) {
        oldestTime = v.lastAccess;
        oldestKey = k;
      }
    }
    if (oldestKey !== null) memCache.delete(oldestKey);
  }
  memCache.set(key, {
    value,
    expiresAt: now + ttlSeconds * 1000,
    lastAccess: now,
  });
}

/**
 * Bounded per-isolate LRU cache with in-flight promise coalescing.
 * IMPORTANT: Only store raw DB results BEFORE watermarking/encryption!
 * (caches.default is a silent no-op on *.workers.dev, and KV Free caps writes at 1,000/day.)
 */
export const isolateCache = {
  get<T>(key: string): T | null {
    return memGet<T>(key);
  },

  set<T>(key: string, value: T, ttlSeconds: number): void {
    memSet(key, value, ttlSeconds);
  },

  async getOrSet<T>(key: string, fetcher: () => Promise<T>, ttlSeconds: number): Promise<T> {
    const cached = memGet<T>(key);
    if (cached !== null) return cached;

    const existing = inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const promise = fetcher()
      .then((value) => {
        if (value !== null && value !== undefined) {
          memSet(key, value, ttlSeconds);
        }
        return value;
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, promise);
    return promise;
  },

  clear(): void {
    memCache.clear();
    inFlight.clear();
  },
};
