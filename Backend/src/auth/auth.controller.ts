import { Context } from 'hono';
import {
  loginService,
  adminCreateUserService,
  changePasswordService,
  adminResetPasswordService,
  refreshTokenService,
} from './auth.service.js';

export const login = async (c: Context) => {
  try {
    const { email, password } = await c.req.json();
    if (!email || !password) return c.json({ error: 'Email and password are required' }, 400);
    const data = await loginService(email, password);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 401);
  }
};

export const changePassword = async (c: Context) => {
  try {
    const { currentPassword, newPassword } = await c.req.json();
    const userId = c.get('userId') as number;
    if (!currentPassword || !newPassword)
      return c.json({ error: 'currentPassword and newPassword are required' }, 400);
    const data = await changePasswordService(userId, currentPassword, newPassword);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const adminCreateUser = async (c: Context) => {
  try {
    const body = await c.req.json();
    const { fullName, email, role, region, contactPhone } = body;
    if (!fullName || !email || !role)
      return c.json({ error: 'fullName, email, and role are required' }, 400);
    const data = await adminCreateUserService({ fullName, email, role, region, contactPhone });
    return c.json(data, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const adminResetPassword = async (c: Context) => {
  try {
    const userId = Number(c.req.param('userId'));
    if (!userId) return c.json({ error: 'userId is required' }, 400);
    const data = await adminResetPasswordService(userId);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const refreshToken = async (c: Context) => {
  try {
    const { refreshToken: token } = await c.req.json();
    if (!token) return c.json({ error: 'refreshToken is required' }, 400);
    const data = await refreshTokenService(token);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 401);
  }
};
