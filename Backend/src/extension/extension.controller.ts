import { Context } from 'hono';
import {
  createExtensionVisitService,
  getExtensionVisitsService,
  getExtensionVisitByIdService,
  updateExtensionVisitService,
  deleteExtensionVisitService,
  completeFollowUpService,
} from './extension.service.js';

export const createExtensionVisit = async (c: Context) => {
  try {
    const data = await c.req.json();
    const officerId = c.get('userId') as number;
    const [visit] = await createExtensionVisitService({ ...data, officerId });
    return c.json(visit, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const getExtensionVisits = async (c: Context) => {
  try {
    const { farmerId, officerId, purpose, followUpRequired } = c.req.query();
    const data = await getExtensionVisitsService({
      farmerId: farmerId ? Number(farmerId) : undefined,
      officerId: officerId ? Number(officerId) : undefined,
      purpose,
      followUpRequired: followUpRequired !== undefined ? followUpRequired === 'true' : undefined,
    });
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};

export const getExtensionVisitById = async (c: Context) => {
  try {
    const visitId = Number(c.req.param('visitId'));
    const data = await getExtensionVisitByIdService(visitId);
    if (!data) return c.json({ error: 'Visit not found' }, 404);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const updateExtensionVisit = async (c: Context) => {
  try {
    const visitId = Number(c.req.param('visitId'));
    const updates = await c.req.json();
    const existing = await getExtensionVisitByIdService(visitId);
    if (!existing) return c.json({ error: 'Visit not found' }, 404);
    const [updated] = await updateExtensionVisitService(visitId, updates);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const deleteExtensionVisit = async (c: Context) => {
  try {
    const visitId = Number(c.req.param('visitId'));
    const existing = await getExtensionVisitByIdService(visitId);
    if (!existing) return c.json({ error: 'Visit not found' }, 404);
    await deleteExtensionVisitService(visitId);
    return c.json({ message: 'Visit deleted' }, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const completeFollowUp = async (c: Context) => {
  try {
    const visitId = Number(c.req.param('visitId'));
    const { outcome } = await c.req.json();
    if (!outcome) return c.json({ error: 'outcome is required' }, 400);
    const [updated] = await completeFollowUpService(visitId, outcome);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};
