import { Context, Next } from 'hono';
import { verifyAccessToken } from '../auth/auth.service.js';

export const authMiddleware = async (c: Context, next: Next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Missing or invalid Authorization header' }, 401);
  }
  const token = authHeader.slice(7);
  try {
    const payload = verifyAccessToken(token);
    c.set('userId', payload.userId);
    c.set('userRole', payload.role);
    await next();
  } catch {
    return c.json({ error: 'Invalid or expired access token' }, 401);
  }
};

export const adminMiddleware = async (c: Context, next: Next) => {
  const role = c.get('userRole') as string;
  if (role !== 'admin') {
    return c.json({ error: 'Access denied: Admin only' }, 403);
  }
  await next();
};

export const adminOrOfficerMiddleware = async (c: Context, next: Next) => {
  const role = c.get('userRole') as string;
  if (role !== 'admin' && role !== 'extension_officer') {
    return c.json({ error: 'Access denied: Insufficient permissions' }, 403);
  }
  await next();
};
