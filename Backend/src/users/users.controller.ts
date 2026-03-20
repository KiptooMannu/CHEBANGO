import { Context } from 'hono';
import {
  getAllUsersService,
  getUserByIdService,
  updateUserService,
  deactivateUserService,
  activateUserService,
  assignBuyingCenterService,
  removeBuyingCenterService,
} from './users.service.js';

export const getAllUsers = async (c: Context) => {
  try {
    const role = c.req.query('role');
    const accountStatus = c.req.query('accountStatus');
    const data = await getAllUsersService({ role, accountStatus });
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};

export const getUserById = async (c: Context) => {
  try {
    const userId = Number(c.req.param('userId'));
    const data = await getUserByIdService(userId);
    if (!data) return c.json({ error: 'User not found' }, 404);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const updateUser = async (c: Context) => {
  try {
    const userId = Number(c.req.param('userId'));
    const body = await c.req.json();
    const existing = await getUserByIdService(userId);
    if (!existing) return c.json({ error: 'User not found' }, 404);
    const [updated] = await updateUserService(userId, body);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const deactivateUser = async (c: Context) => {
  try {
    const userId = Number(c.req.param('userId'));
    const [updated] = await deactivateUserService(userId);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const activateUser = async (c: Context) => {
  try {
    const userId = Number(c.req.param('userId'));
    const [updated] = await activateUserService(userId);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const assignBuyingCenter = async (c: Context) => {
  try {
    const userId = Number(c.req.param('userId'));
    const { centerId } = await c.req.json();
    const data = await assignBuyingCenterService(userId, centerId);
    return c.json(data, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const removeBuyingCenter = async (c: Context) => {
  try {
    const userId = Number(c.req.param('userId'));
    const centerId = Number(c.req.param('centerId'));
    await removeBuyingCenterService(userId, centerId);
    return c.json({ message: 'Buying center removed from user' }, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};
