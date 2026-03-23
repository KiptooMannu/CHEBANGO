import Redis from 'ioredis';

const redisUrl = process.env.REDIS_URL;
if (!redisUrl) {
  console.warn('REDIS_URL not set, rate limiting will fall back to in‑memory store (not recommended for production)');
}

export const redis = redisUrl ? new Redis(redisUrl) : null;