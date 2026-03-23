import { createMiddleware } from 'hono/factory';
import { redis } from '../utils/redis.js';

// Simple in‑memory store (fallback)
const memoryStore = new Map<string, { count: number; resetAt: number }>();

export const rateLimit = (options: { windowMs: number; max: number }) => {
  const { windowMs, max } = options;

  return createMiddleware(async (c, next) => {
    // Get client IP (respect proxies)
    const ip = c.req.header('x-forwarded-for') || c.req.header('cf-connecting-ip') || 'global';
    const key = `rate-limit:${ip}`;

    let remaining: number;
    let resetTime: Date;

    if (redis) {
      // Redis implementation
      const current = await redis.incr(key);
      if (current === 1) {
        await redis.expire(key, Math.ceil(windowMs / 1000));
      }
      remaining = Math.max(0, max - current);
      resetTime = new Date(Date.now() + windowMs);
    } else {
      // In‑memory fallback (for development only)
      const now = Date.now();
      const record = memoryStore.get(key);
      if (!record || record.resetAt <= now) {
        memoryStore.set(key, { count: 1, resetAt: now + windowMs });
        remaining = max - 1;
        resetTime = new Date(now + windowMs);
      } else {
        record.count++;
        memoryStore.set(key, record);
        remaining = Math.max(0, max - record.count);
        resetTime = new Date(record.resetAt);
      }
    }

    // Set rate limit headers
    c.header('X-RateLimit-Limit', max.toString());
    c.header('X-RateLimit-Remaining', remaining.toString());
    c.header('X-RateLimit-Reset', Math.ceil(resetTime.getTime() / 1000).toString());

    if (remaining < 0) {
      return c.json({ error: 'Too many requests, please try again later.' }, 429);
    }

    await next();
  });
};