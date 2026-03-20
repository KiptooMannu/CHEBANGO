import { Context } from 'hono';
import {
  createDeliveryService,
  getDeliveriesService,
  getDeliveryByIdService,
  updateDeliveryService,
  deleteDeliveryService,
  markDeliveryPaidService,
} from './delivery.service';

export const createDelivery = async (c: Context) => {
  try {
    const data = await c.req.json();
    const recordedById = c.get('userId') as number;
    const [delivery] = await createDeliveryService({ ...data, recordedById });
    return c.json(delivery, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const getDeliveries = async (c: Context) => {
  try {
    const { farmerId, buyingCenterId, paymentStatus, qualityGrade } = c.req.query();
    const data = await getDeliveriesService({
      farmerId: farmerId ? Number(farmerId) : undefined,
      buyingCenterId: buyingCenterId ? Number(buyingCenterId) : undefined,
      paymentStatus,
      qualityGrade,
    });
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};

export const getDeliveryById = async (c: Context) => {
  try {
    const deliveryId = Number(c.req.param('deliveryId'));
    const data = await getDeliveryByIdService(deliveryId);
    if (!data) return c.json({ error: 'Delivery not found' }, 404);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const updateDelivery = async (c: Context) => {
  try {
    const deliveryId = Number(c.req.param('deliveryId'));
    const updates = await c.req.json();
    const existing = await getDeliveryByIdService(deliveryId);
    if (!existing) return c.json({ error: 'Delivery not found' }, 404);
    const [updated] = await updateDeliveryService(deliveryId, updates);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const deleteDelivery = async (c: Context) => {
  try {
    const deliveryId = Number(c.req.param('deliveryId'));
    const existing = await getDeliveryByIdService(deliveryId);
    if (!existing) return c.json({ error: 'Delivery not found' }, 404);
    await deleteDeliveryService(deliveryId);
    return c.json({ message: 'Delivery deleted' }, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const markDeliveryPaid = async (c: Context) => {
  try {
    const deliveryId = Number(c.req.param('deliveryId'));
    const { paymentAmount, paymentDate } = await c.req.json();
    const [updated] = await markDeliveryPaidService(deliveryId, paymentAmount, paymentDate);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};
