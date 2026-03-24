import { eq } from 'drizzle-orm';
import { db } from '../db/db.js';
import { deliveries, farmers } from '../db/schema.js';
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';

type Delivery = InferSelectModel<typeof deliveries>;
type NewDelivery = InferInsertModel<typeof deliveries>;

export const createDeliveryService = async (
  data: NewDelivery
): Promise<Delivery[]> => {
  // If an idempotency key is provided, check if it already exists
  if (data.idempotencyKey) {
    const existing = await db.select().from(deliveries)
      .where(eq(deliveries.idempotencyKey, data.idempotencyKey))
      .limit(1);
    if (existing.length) {
      return existing; // return existing record
    }
  }

  const result = await db.insert(deliveries).values(data).returning();

  await db
    .update(farmers)
    .set({
      lastDeliveryDate: data.deliveryDate,
      updatedAt: new Date(),
    })
    .where(eq(farmers.farmerId, data.farmerId));

  return result;
};

export const getDeliveriesService = async (filters?: {
  farmerId?: number;
  buyingCenterId?: number;
  paymentStatus?: string;
  qualityGrade?: string;
}): Promise<Delivery[]> => {
  const all = await db.query.deliveries.findMany({
    orderBy: (d, { desc }: any) => [desc(d.createdAt)],
    with: { farmer: true, buyingCenter: true, recordedBy: true },
  });

  if (!filters) return all;

  return all.filter((d: Delivery) => {
    if (filters.farmerId && d.farmerId !== filters.farmerId) return false;
    if (filters.buyingCenterId && d.buyingCenterId !== filters.buyingCenterId)
      return false;
    if (filters.paymentStatus && d.paymentStatus !== filters.paymentStatus)
      return false;
    if (filters.qualityGrade && d.qualityGrade !== filters.qualityGrade)
      return false;

    return true;
  });
};

export const getDeliveryByIdService = async (
  deliveryId: number
): Promise<Delivery | undefined> => {
  return db.query.deliveries.findFirst({
    where: eq(deliveries.deliveryId, deliveryId),
    with: { farmer: true, buyingCenter: true, recordedBy: true },
  });
};

export const updateDeliveryService = async (
  deliveryId: number,
  data: Partial<NewDelivery>
): Promise<Delivery[]> => {
  return db
    .update(deliveries)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(deliveries.deliveryId, deliveryId))
    .returning();
};

export const deleteDeliveryService = async (
  deliveryId: number
): Promise<Delivery[]> => {
  return db
    .delete(deliveries)
    .where(eq(deliveries.deliveryId, deliveryId))
    .returning();
};

export const markDeliveryPaidService = async (
  deliveryId: number,
  paymentAmount: number,
  paymentDate: string
): Promise<Delivery[]> => {
  return db
    .update(deliveries)
    .set({
      paymentStatus: 'completed',
      paymentAmount: String(paymentAmount),
      paymentDate,
      updatedAt: new Date(),
    })
    .where(eq(deliveries.deliveryId, deliveryId))
    .returning();
};