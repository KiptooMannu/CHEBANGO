import { Context, Next } from 'hono';
import { verifyAccessToken } from '../auth/auth.service.js';
import { logger } from '../utils/logger.js';

export const authMiddleware = async (c: Context, next: Next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    logger.warn({ path: c.req.path, ip: c.req.header('x-forwarded-for') }, 'Missing or invalid Authorization header');
    return c.json({ error: 'Missing or invalid Authorization header' }, 401);
  }
  const token = authHeader.slice(7);
  try {
    const payload = verifyAccessToken(token);
    c.set('userId', payload.userId);
    c.set('userRole', payload.role);
    logger.debug({ userId: payload.userId, role: payload.role, path: c.req.path }, 'Auth middleware success');
    await next();
  } catch (error: any) {
    logger.warn({ error: error.message, path: c.req.path }, 'Invalid or expired access token');
    return c.json({ error: 'Invalid or expired access token' }, 401);
  }
};

export const adminMiddleware = async (c: Context, next: Next) => {
  const role = c.get('userRole') as string;
  if (role !== 'admin') {
    logger.warn({ userId: c.get('userId'), role, path: c.req.path }, 'Admin access denied');
    return c.json({ error: 'Access denied: Admin only' }, 403);
  }
  await next();
};

export const adminOrOfficerMiddleware = async (c: Context, next: Next) => {
  const role = c.get('userRole') as string;
  if (role !== 'admin' && role !== 'extension_officer') {
    logger.warn({ userId: c.get('userId'), role, path: c.req.path }, 'Insufficient permissions');
    return c.json({ error: 'Access denied: Insufficient permissions' }, 403);
  }
  await next();
};