import { eq } from 'drizzle-orm';
import { db } from '../db/db';
import { deliveries, farmers } from '../db/schema';

export const createDeliveryService = async (data: any) => {
  const result = await db.insert(deliveries).values(data).returning();
  // Optionally update farmer's lastDeliveryDate
  await db
    .update(farmers)
    .set({ lastDeliveryDate: data.deliveryDate, updatedAt: new Date() })
    .where(eq(farmers.farmerId, data.farmerId));
  return result;
};

export const getDeliveriesService = async (filters?: {
  farmerId?: number;
  buyingCenterId?: number;
  paymentStatus?: string;
  qualityGrade?: string;
}) => {
  const all = await db.query.deliveries.findMany({
    orderBy: (d, { desc }) => [desc(d.createdAt)],
    with: { farmer: true, buyingCenter: true, recordedBy: true },
  });
  if (!filters) return all;
  return all.filter((d) => {
    if (filters.farmerId && d.farmerId !== filters.farmerId) return false;
    if (filters.buyingCenterId && d.buyingCenterId !== filters.buyingCenterId) return false;
    if (filters.paymentStatus && d.paymentStatus !== filters.paymentStatus) return false;
    if (filters.qualityGrade && d.qualityGrade !== filters.qualityGrade) return false;
    return true;
  });
};

export const getDeliveryByIdService = async (deliveryId: number) => {
  return db.query.deliveries.findFirst({
    where: eq(deliveries.deliveryId, deliveryId),
    with: { farmer: true, buyingCenter: true, recordedBy: true },
  });
};

export const updateDeliveryService = async (deliveryId: number, data: any) => {
  return db
    .update(deliveries)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(deliveries.deliveryId, deliveryId))
    .returning();
};

export const deleteDeliveryService = async (deliveryId: number) => {
  return db.delete(deliveries).where(eq(deliveries.deliveryId, deliveryId)).returning();
};

export const markDeliveryPaidService = async (
  deliveryId: number,
  paymentAmount: number,
  paymentDate: string
) => {
  return db
    .update(deliveries)
    .set({ paymentStatus: 'completed', paymentAmount: String(paymentAmount), paymentDate, updatedAt: new Date() })
    .where(eq(deliveries.deliveryId, deliveryId))
    .returning();
};
