import { Context } from 'hono';
import {
  loginService,
  adminCreateUserService,
  changePasswordService,
  adminResetPasswordService,
  refreshTokenService,
} from './auth.service.js';
import { loginSchema, changePasswordSchema, createUserSchema, refreshTokenSchema, resetPasswordParams } from '../validators/validators.js';
import { logger } from '../utils/logger.js';

export const login = async (c: Context) => {
  try {
    const body = await c.req.json();
    const { email, password } = loginSchema.parse(body);
    const data = await loginService(email, password);
    logger.info({ email, userId: data.user.userId }, 'User logged in');
    return c.json(data, 200);
  } catch (error: any) {
    logger.warn({ error: error.message, path: '/login' }, 'Login failed');
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation failed', details: error.errors }, 400);
    }
    return c.json({ error: error.message }, 401);
  }
};

export const changePassword = async (c: Context) => {
  try {
    const body = await c.req.json();
    const { currentPassword, newPassword } = changePasswordSchema.parse(body);
    const userId = c.get('userId') as number;
    const data = await changePasswordService(userId, currentPassword, newPassword);
    logger.info({ userId }, 'Password changed');
    return c.json(data, 200);
  } catch (error: any) {
    logger.warn({ error: error.message, userId: c.get('userId') }, 'Password change failed');
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation failed', details: error.errors }, 400);
    }
    return c.json({ error: error.message }, 400);
  }
};

export const adminCreateUser = async (c: Context) => {
  try {
    const body = await c.req.json();
    const data = createUserSchema.parse(body);
    const result = await adminCreateUserService(data);
    logger.info({ email: data.email, role: data.role, adminId: c.get('userId') }, 'Admin created user');
    return c.json(result, 201);
  } catch (error: any) {
    logger.warn({ error: error.message, adminId: c.get('userId') }, 'Admin create user failed');
    if (error.name === 'ZodError') {
      return c.json({ error: 'Validation failed', details: error.errors }, 400);
    }
    return c.json({ error: error.message }, 400);
  }
};

export const adminResetPassword = async (c: Context) => {
  try {
    const params = resetPasswordParams.parse(c.req.param());
    const result = await adminResetPasswordService(params.userId);
    logger.info({ targetUserId: params.userId, adminId: c.get('userId') }, 'Admin reset password');
    return c.json(result, 200);
  } catch (error: any) {
    logger.warn({ error: error.message, targetUserId: c.req.param('userId'), adminId: c.get('userId') }, 'Admin reset password failed');
    if (error.name === 'ZodError') {
      return c.json({ error: 'Invalid user ID' }, 400);
    }
    return c.json({ error: error.message }, 400);
  }
};

export const refreshToken = async (c: Context) => {
  try {
    const body = await c.req.json();
    const { refreshToken: token } = refreshTokenSchema.parse(body);
    const data = await refreshTokenService(token);
    return c.json(data, 200);
  } catch (error: any) {
    logger.warn({ error: error.message }, 'Refresh token failed');
    if (error.name === 'ZodError') {
      return c.json({ error: 'Invalid request body' }, 400);
    }
    return c.json({ error: error.message }, 401);
  }
};