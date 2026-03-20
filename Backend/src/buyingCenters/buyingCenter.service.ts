import { eq } from 'drizzle-orm';
import { db } from '../db/db';
import { buyingCenters } from '../db/schema';

export const createBuyingCenterService = async (data: any) => {
  return db.insert(buyingCenters).values(data).returning();
};

export const getBuyingCentersService = async () => {
  return db.query.buyingCenters.findMany({
    orderBy: (b, { asc }) => [asc(b.name)],
    with: { manager: true, farmers: true },
  });
};

export const getBuyingCenterByIdService = async (centerId: number) => {
  return db.query.buyingCenters.findFirst({
    where: eq(buyingCenters.centerId, centerId),
    with: { manager: true, farmers: true, userAssignments: { with: { user: true } } },
  });
};

export const updateBuyingCenterService = async (centerId: number, data: any) => {
  return db
    .update(buyingCenters)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(buyingCenters.centerId, centerId))
    .returning();
};

export const deleteBuyingCenterService = async (centerId: number) => {
  return db.delete(buyingCenters).where(eq(buyingCenters.centerId, centerId)).returning();
};
