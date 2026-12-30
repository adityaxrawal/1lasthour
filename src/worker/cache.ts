interface MemEntry<T> {
  value: T;
  expiresAt: number;
  lastAccess: number;
}

export interface IsolateCache {
  get: <T>(key: string) => T | null;
  set: <T>(key: string, value: T, ttlSeconds: number) => void;
  getOrSet: <T>(key: string, fetcher: () => Promise<T>, ttlSeconds: number) => Promise<T>;
  size: () => number;
  clear: () => void;
}

/**
 * Creates a bounded per-isolate LRU cache with in-flight promise coalescing.
 * IMPORTANT: Only store raw DB results BEFORE watermarking/encryption!
 */
export function createIsolateCache(maxEntries: number): IsolateCache {
  const memCache = new Map<string, MemEntry<unknown>>();
  const inFlight = new Map<string, Promise<unknown>>();

  const get = <T>(key: string): T | null => {
    const entry = memCache.get(key) as MemEntry<T> | undefined;
    if (!entry) return null;
    const now = Date.now();
    if (now > entry.expiresAt) {
      memCache.delete(key);
      return null;
    }
    entry.lastAccess = now;
    return entry.value;
  };

  const set = <T>(key: string, value: T, ttlSeconds: number): void => {
    const now = Date.now();
    if (memCache.size >= maxEntries && !memCache.has(key)) {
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
  };

  const getOrSet = async <T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlSeconds: number,
  ): Promise<T> => {
    const cached = get<T>(key);
    if (cached !== null) return cached;

    const existing = inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const promise = fetcher()
      .then((value) => {
        if (value !== null && value !== undefined) {
          set(key, value, ttlSeconds);
        }
        return value;
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, promise);
    return promise;
  };

  return {
    get,
    set,
    getOrSet,
    size: () => memCache.size,
    clear: () => {
      memCache.clear();
      inFlight.clear();
    },
  };
}

/**
 * Separate bounded pools so high-cardinality search queries can NEVER evict
 * cached topics and modules (10 + 97 + 1 = 108 Level 1 keys fit permanently).
 */
export const contentCache = createIsolateCache(200);
export const searchCache = createIsolateCache(100);
export const flashcardCache = createIsolateCache(150);
