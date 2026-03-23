import { Hono } from 'hono';
import { login, changePassword, adminCreateUser, adminResetPassword, refreshToken } from './auth.controller.js';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware.js';
import { rateLimit } from '../middleware/rateLimit.js'; 

export const authRouter = new Hono();

// Public routes with strict rate limiting
authRouter.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 5 }), login);
authRouter.post('/refresh', rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }), refreshToken);

// Authenticated routes
authRouter.post('/change-password', authMiddleware, changePassword);

// Admin‑only routes (also rate limited)
authRouter.post('/users', authMiddleware, adminMiddleware, rateLimit({ windowMs: 60 * 60 * 1000, max: 10 }), adminCreateUser);
authRouter.post('/users/:userId/reset-password', authMiddleware, adminMiddleware, rateLimit({ windowMs: 60 * 60 * 1000, max: 5 }), adminResetPassword);