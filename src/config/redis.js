'use strict';
const Redis = require('ioredis');
const logger = require('../utils/logger');

const REDIS_URL = process.env.REDIS_URL || '';
const isRedisEnabled = Boolean(
  REDIS_URL && !(process.env.NODE_ENV === 'production' && REDIS_URL.includes('localhost')),
);

let redis;
let errorLoggedOnce = false;

if (isRedisEnabled) {
  const redisConfig = {
    maxRetriesPerRequest: null, // Required for BullMQ
    enableReadyCheck: true,
    retryStrategy(times) {
      if (process.env.NODE_ENV === 'test') return null;
      return Math.min(times * 500, 15_000);
    },
  };

  redis = new Redis(REDIS_URL, redisConfig);

  redis.on('connect', () => {
    errorLoggedOnce = false;
    logger.info('🚀 Redis connected');
  });

  redis.on('error', (err) => {
    if (!errorLoggedOnce) {
      errorLoggedOnce = true;
      logger.warn('⚠️ Redis connection unavailable (falling back gracefully):', err.message);
    }
  });
} else {
  // Lightweight in-memory fallback when REDIS_URL is not configured (e.g., Render free tier)
  const memStore = new Map();
  const expiryTimers = new Map();

  const clearKey = (k) => {
    memStore.delete(k);
    const t = expiryTimers.get(k);
    if (t) {
      clearTimeout(t);
      expiryTimers.delete(k);
    }
  };

  const setExpiry = (k, seconds) => {
    const prev = expiryTimers.get(k);
    if (prev) clearTimeout(prev);
    const t = setTimeout(() => memStore.delete(k), seconds * 1000);
    if (typeof t.unref === 'function') t.unref();
    expiryTimers.set(k, t);
  };

  redis = {
    status: 'ready',
    async get(k) {
      return memStore.has(k) ? memStore.get(k) : null;
    },
    async set(k, v, ...args) {
      if (args.includes('NX') && memStore.has(k)) return null;
      memStore.set(k, String(v));
      const exIdx = args.indexOf('EX');
      if (exIdx !== -1 && args[exIdx + 1]) setExpiry(k, Number(args[exIdx + 1]));
      return 'OK';
    },
    async del(...keys) {
      let count = 0;
      for (const k of keys) {
        if (memStore.has(k)) count += 1;
        clearKey(k);
      }
      return count;
    },
    async exists(k) {
      return memStore.has(k) ? 1 : 0;
    },
    async incr(k) {
      const next = (Number(memStore.get(k)) || 0) + 1;
      memStore.set(k, String(next));
      return next;
    },
    async expire(k, seconds) {
      if (!memStore.has(k)) return 0;
      setExpiry(k, seconds);
      return 1;
    },
    async ttl() {
      return 60;
    },
    async hincrby(hashKey, field, inc) {
      const map = memStore.get(hashKey) || new Map();
      const next = (Number(map.get(field)) || 0) + Number(inc);
      map.set(field, next);
      memStore.set(hashKey, map);
      return next;
    },
    async quit() {
      return 'OK';
    },
    on() {},
  };

  if (process.env.NODE_ENV !== 'test') {
    logger.info('ℹ️ REDIS_URL not set — using in-memory store (no local Redis required)');
  }
}

// Helper for caching
const cache = {
  set: async (key, value, ttlSeconds) => {
    try {
      return await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
      return null;
    }
  },
  get: async (key) => {
    try {
      const data = await redis.get(key);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },
  del: async (key) => {
    try {
      return await redis.del(key);
    } catch {
      return 0;
    }
  },
};

module.exports = { redis, cache, REDIS_URL, isRedisEnabled };
