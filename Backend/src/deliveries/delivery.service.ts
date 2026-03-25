import { eq, sql,and } from 'drizzle-orm';
import { db } from '../db/db.js';
import { deliveries, farmers, farmerPerformanceSummary } from '../db/schema.js';
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';
import { recalculateFarmerDerivedFields } from './../farmers/farmer.service.js';

type Delivery = InferSelectModel<typeof deliveries>;
type NewDelivery = InferInsertModel<typeof deliveries>;

export const createDeliveryService = async (
  data: NewDelivery
): Promise<Delivery[]> => {
  // Idempotency check
  if (data.idempotencyKey) {
    const existing = await db.select().from(deliveries)
      .where(eq(deliveries.idempotencyKey, data.idempotencyKey))
      .limit(1);
    if (existing.length) {
      return existing;
    }
  }

  // Insert delivery
  const result = await db.insert(deliveries).values(data).returning();
  const delivery = result[0];

  // Update farmer's last delivery date
  await db
    .update(farmers)
    .set({
      lastDeliveryDate: data.deliveryDate,
      updatedAt: new Date(),
    })
    .where(eq(farmers.farmerId, data.farmerId));

  // Update monthly summary
  const deliveryDate = new Date(data.deliveryDate);
  const year = deliveryDate.getFullYear();
  const month = deliveryDate.getMonth() + 1;
  const kg = parseFloat(data.kg as string);

  await db
    .insert(farmerPerformanceSummary)
    .values({
      farmerId: data.farmerId,
      year,
      month,
      totalKg: kg.toString(),
      deliveriesCount: 1,
    })
    .onConflictDoUpdate({
      target: [farmerPerformanceSummary.farmerId, farmerPerformanceSummary.year, farmerPerformanceSummary.month],
      set: {
        totalKg: sql`${farmerPerformanceSummary.totalKg} + ${kg}`,
        deliveriesCount: sql`${farmerPerformanceSummary.deliveriesCount} + 1`,
        updatedAt: new Date(),
      },
    });

  // Recompute all derived fields for this farmer (using the delivery's year)
  await recalculateFarmerDerivedFields(data.farmerId, year);

  return result;
};

// ====================
// Existing functions (unchanged, but shown for completeness)
// ====================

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
    if (filters.buyingCenterId && d.buyingCenterId !== filters.buyingCenterId) return false;
    if (filters.paymentStatus && d.paymentStatus !== filters.paymentStatus) return false;
    if (filters.qualityGrade && d.qualityGrade !== filters.qualityGrade) return false;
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
  // Update delivery
  const result = await db
    .update(deliveries)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(deliveries.deliveryId, deliveryId))
    .returning();

  // If kg or date changed, we must recompute monthly summary and derived fields.
  // For simplicity, we assume any update requires a full recalculation.
  // You could optimize by checking what changed, but here we simply recalc.
  if (result.length) {
    const delivery = result[0];
    const year = new Date(delivery.deliveryDate).getFullYear();
    const month = new Date(delivery.deliveryDate).getMonth() + 1;

    // Re‑aggregate monthly summary from all deliveries (better than incremental)
    const agg = await db
      .select({
        totalKg: sql<number>`SUM(${deliveries.kg})`,
        deliveriesCount: sql<number>`COUNT(*)`,
      })
      .from(deliveries)
      .where(and(
        eq(deliveries.farmerId, delivery.farmerId),
        sql`EXTRACT(YEAR FROM ${deliveries.deliveryDate}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${deliveries.deliveryDate}) = ${month}`
      ));

    await db
      .update(farmerPerformanceSummary)
      .set({
        totalKg: agg[0]?.totalKg.toString() ?? '0',
        deliveriesCount: agg[0]?.deliveriesCount ?? 0,
        updatedAt: new Date(),
      })
      .where(and(
        eq(farmerPerformanceSummary.farmerId, delivery.farmerId),
        eq(farmerPerformanceSummary.year, year),
        eq(farmerPerformanceSummary.month, month)
      ));

    await recalculateFarmerDerivedFields(delivery.farmerId, year);
  }

  return result;
};

export const deleteDeliveryService = async (
  deliveryId: number
): Promise<Delivery[]> => {
  const result = await db
    .delete(deliveries)
    .where(eq(deliveries.deliveryId, deliveryId))
    .returning();

  if (result.length) {
    const delivery = result[0];
    const year = new Date(delivery.deliveryDate).getFullYear();
    const month = new Date(delivery.deliveryDate).getMonth() + 1;

    // Re‑aggregate monthly summary from remaining deliveries
    const agg = await db
      .select({
        totalKg: sql<number>`SUM(${deliveries.kg})`,
        deliveriesCount: sql<number>`COUNT(*)`,
      })
      .from(deliveries)
      .where(and(
        eq(deliveries.farmerId, delivery.farmerId),
        sql`EXTRACT(YEAR FROM ${deliveries.deliveryDate}) = ${year}`,
        sql`EXTRACT(MONTH FROM ${deliveries.deliveryDate}) = ${month}`
      ));

    await db
      .update(farmerPerformanceSummary)
      .set({
        totalKg: agg[0]?.totalKg.toString() ?? '0',
        deliveriesCount: agg[0]?.deliveriesCount ?? 0,
        updatedAt: new Date(),
      })
      .where(and(
        eq(farmerPerformanceSummary.farmerId, delivery.farmerId),
        eq(farmerPerformanceSummary.year, year),
        eq(farmerPerformanceSummary.month, month)
      ));

    await recalculateFarmerDerivedFields(delivery.farmerId, year);
  }

  return result;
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