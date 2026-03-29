/**
 * apiCache.ts
 *
 * In-memory + AsyncStorage two-tier cache for API responses.
 * Prevents redundant API calls by:
 *  - Serving data from memory if not stale (fastest)
 *  - Falling back to AsyncStorage if in-memory is empty
 *  - Only actually hitting the network when cache is expired
 *
 * Usage:
 *   const data = await cachedFetch('weather', () => api.getWeather(lat, lng), { ttl: 20 * 60 * 1000 });
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number; // ms
}

// ─── Stores ───────────────────────────────────────────────────────────────────
const memCache = new Map<string, CacheEntry<any>>();
const inFlightPromises = new Map<string, Promise<any>>();

/** Is a cache entry still valid? */
const isValid = <T>(entry: CacheEntry<T> | null | undefined): boolean =>
  !!entry && Date.now() - entry.timestamp < entry.ttl;

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Fetch with a cache and in-flight request deduplication.
 * Only calls `fetcher` if cache is expired and no identical request is currently in-flight.
 * @param key    Unique cache key
 * @param fetcher Async function that returns fresh data
 * @param options ttl in ms (default 20 min), forceRefresh bypasses cache
 */
export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { ttl?: number; forceRefresh?: boolean },
): Promise<T> {
  const ttl = options?.ttl ?? 20 * 60 * 1000;
  const forceRefresh = options?.forceRefresh ?? false;

  // 1. Memory cache (instant return)
  if (!forceRefresh) {
    const mem = memCache.get(key);
    if (isValid(mem)) return mem!.data as T;
  }

  // 2. In-flight request deduplication — reuse pending promise if already running
  if (!forceRefresh && inFlightPromises.has(key)) {
    return inFlightPromises.get(key)! as Promise<T>;
  }

  // 3. Network fetch wrapper
  const promise = (async () => {
    try {
      // Check AsyncStorage cache if not present in memory
      if (!forceRefresh) {
        const raw = await AsyncStorage.getItem(`cache:${key}`);
        if (raw) {
          const stored: CacheEntry<T> = JSON.parse(raw);
          if (isValid(stored)) {
            memCache.set(key, stored);
            return stored.data;
          }
        }
      }

      // Execute network fetcher
      try {
        const data = await fetcher();
        const entry: CacheEntry<T> = { data, timestamp: Date.now(), ttl };

        // Persist to both memory and storage caches
        memCache.set(key, entry);
        await AsyncStorage.setItem(`cache:${key}`, JSON.stringify(entry)).catch(() => {});

        return data;
      } catch (networkErr) {
        // ─── Village Offline Fallback ──────────────────────────────────────────
        // If network request fails (no connection / weak village network),
        // gracefully serve stale cached data from memory or storage instead of crashing!
        const mem = memCache.get(key);
        if (mem) {
          if (__DEV__) console.log(`[apiCache] Network unavailable for '${key}'. Serving offline memory cache.`);
          return mem.data as T;
        }

        const raw = await AsyncStorage.getItem(`cache:${key}`).catch(() => null);
        if (raw) {
          try {
            const stored: CacheEntry<T> = JSON.parse(raw);
            memCache.set(key, stored);
            if (__DEV__) console.log(`[apiCache] Network unavailable for '${key}'. Serving offline storage cache.`);
            return stored.data;
          } catch {}
        }

        // Re-throw network error if no offline data exists
        throw networkErr;
      }
    } finally {
      // Always remove from in-flight map when request completes or fails
      inFlightPromises.delete(key);
    }
  })();

  inFlightPromises.set(key, promise);
  return promise;
}

/**
 * Invalidate a specific cache key (both memory and storage).
 */
export async function invalidateCache(key: string): Promise<void> {
  memCache.delete(key);
  try {
    await AsyncStorage.removeItem(`cache:${key}`);
  } catch {}
}

/**
 * Invalidate all cache keys that start with a given prefix.
 */
export async function invalidateCacheByPrefix(prefix: string): Promise<void> {
  for (const key of memCache.keys()) {
    if (key.startsWith(prefix)) memCache.delete(key);
  }
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const toRemove = allKeys.filter((k) => k.startsWith(`cache:${prefix}`));
    if (toRemove.length > 0) await AsyncStorage.multiRemove(toRemove);
  } catch {}
}

/**
 * Clear all cache (on logout).
 */
export async function clearAllCache(): Promise<void> {
  memCache.clear();
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const cacheKeys = allKeys.filter((k) => k.startsWith('cache:'));
    if (cacheKeys.length > 0) await AsyncStorage.multiRemove(cacheKeys);
  } catch {}
}
