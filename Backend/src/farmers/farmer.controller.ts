import { Context } from 'hono';
import {
  createFarmerService,
  getFarmersService,
  getFarmerByIdService,
  updateFarmerService,
  deleteFarmerService,
  setFarmerRiskFlagService,
} from './farmer.service.js';

export const createFarmer = async (c: Context) => {
  try {
    const data = await c.req.json();
    const registeredById = c.get('userId') as number;
    const [newFarmer] = await createFarmerService({ ...data, registeredById });
    return c.json(newFarmer, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const getFarmers = async (c: Context) => {
  try {
    const { search, supplyStatus, loyaltyTier, region, buyingCenterId } = c.req.query();
    const data = await getFarmersService({
      search,
      supplyStatus,
      loyaltyTier,
      region,
      buyingCenterId: buyingCenterId ? Number(buyingCenterId) : undefined,
    });
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};

export const getFarmerById = async (c: Context) => {
  try {
    const farmerId = Number(c.req.param('farmerId'));
    if (!farmerId) return c.json({ error: 'Invalid farmerId' }, 400);
    const farmer = await getFarmerByIdService(farmerId);
    if (!farmer) return c.json({ error: 'Farmer not found' }, 404);
    return c.json(farmer, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const updateFarmer = async (c: Context) => {
  try {
    const farmerId = Number(c.req.param('farmerId'));
    const updates = await c.req.json();
    const existing = await getFarmerByIdService(farmerId);
    if (!existing) return c.json({ error: 'Farmer not found' }, 404);
    const [updated] = await updateFarmerService(farmerId, updates);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const deleteFarmer = async (c: Context) => {
  try {
    const farmerId = Number(c.req.param('farmerId'));
    const existing = await getFarmerByIdService(farmerId);
    if (!existing) return c.json({ error: 'Farmer not found' }, 404);
    await deleteFarmerService(farmerId);
    return c.json({ message: 'Farmer deleted' }, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const setRiskFlag = async (c: Context) => {
  try {
    const farmerId = Number(c.req.param('farmerId'));
    const { riskFlag, riskReason } = await c.req.json();
    const [updated] = await setFarmerRiskFlagService(farmerId, riskFlag, riskReason);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};
