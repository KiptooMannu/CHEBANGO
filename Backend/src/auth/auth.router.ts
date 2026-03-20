import { Hono } from 'hono';
import { login, changePassword, adminCreateUser, adminResetPassword, refreshToken } from './auth.controller';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware';

export const authRouter = new Hono();

// Public routes
authRouter.post('/login', login);
authRouter.post('/refresh', refreshToken);

// Authenticated routes (any logged-in user)
authRouter.post('/change-password', authMiddleware, changePassword);

// Admin-only routes
authRouter.post('/users', authMiddleware, adminMiddleware, adminCreateUser);
authRouter.post('/users/:userId/reset-password', authMiddleware, adminMiddleware, adminResetPassword);
