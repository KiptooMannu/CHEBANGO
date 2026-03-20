import { Context } from 'hono';
import {
  createBuyingCenterService,
  getBuyingCentersService,
  getBuyingCenterByIdService,
  updateBuyingCenterService,
  deleteBuyingCenterService,
} from './buyingCenter.service'; // Removed .js for TS development

export const createBuyingCenter = async (c: Context) => {
  try {
    const data = await c.req.json();
    const [center] = await createBuyingCenterService(data);
    return c.json(center, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const getBuyingCenters = async (c: Context) => {
  try {
    const data = await getBuyingCentersService();
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};

export const getBuyingCenterById = async (c: Context) => {
  try {
    const centerId = Number(c.req.param('centerId'));
    const data = await getBuyingCenterByIdService(centerId);
    if (!data) return c.json({ error: 'Buying center not found' }, 404);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const updateBuyingCenter = async (c: Context) => {
  try {
    const centerId = Number(c.req.param('centerId'));
    const updates = await c.req.json();
    const [updated] = await updateBuyingCenterService(centerId, updates);
    if (!updated) return c.json({ error: 'Buying center not found' }, 404);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const deleteBuyingCenter = async (c: Context) => {
  try {
    const centerId = Number(c.req.param('centerId'));
    const deleted = await deleteBuyingCenterService(centerId);
    if (!deleted.length) return c.json({ error: 'Buying center not found' }, 404);
    return c.json({ message: 'Buying center deleted' }, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};