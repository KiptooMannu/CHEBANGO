import { eq } from 'drizzle-orm';
import { db } from '../db/db.js';
import { buyingCenters } from '../db/schema.js';
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';

type BuyingCenter = InferSelectModel<typeof buyingCenters>;
type NewBuyingCenter = InferInsertModel<typeof buyingCenters>;

export const createBuyingCenterService = async (
  data: NewBuyingCenter
): Promise<BuyingCenter[]> => {
  return db.insert(buyingCenters).values(data).returning();
};

export const getBuyingCentersService = async (): Promise<BuyingCenter[]> => {
  return db.select().from(buyingCenters);
};

export const getBuyingCenterByIdService = async (
  centerId: number
): Promise<BuyingCenter | undefined> => {
  const [center] = await db
    .select()
    .from(buyingCenters)
    .where(eq(buyingCenters.centerId, centerId))
    .limit(1);
  return center;
};

export const updateBuyingCenterService = async (
  centerId: number,
  data: Partial<NewBuyingCenter>
): Promise<BuyingCenter[]> => {
  return db
    .update(buyingCenters)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(buyingCenters.centerId, centerId))
    .returning();
};

export const deleteBuyingCenterService = async (
  centerId: number
): Promise<BuyingCenter[]> => {
  return db
    .delete(buyingCenters)
    .where(eq(buyingCenters.centerId, centerId))
    .returning();
};