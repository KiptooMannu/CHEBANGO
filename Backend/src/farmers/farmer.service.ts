import { eq } from 'drizzle-orm';
import { db } from '../db/db.js';
import { farmers } from '../db/schema.js';
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';

// ✅ Derive types from schema
type Farmer = InferSelectModel<typeof farmers>;
type NewFarmer = InferInsertModel<typeof farmers>;

// Auto-generate farmer code: FRM-YYYY-NNNN
async function generateFarmerCode(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await db.query.farmers.findMany();
  const nextNum = String(count.length + 1).padStart(4, '0');
  return `FRM-${year}-${nextNum}`;
}

// ✅ Create Farmer
export const createFarmerService = async (
  data: NewFarmer
): Promise<Farmer[]> => {
  const farmerCode = await generateFarmerCode();
  return db.insert(farmers).values({ ...data, farmerCode }).returning();
};

// ✅ Get Farmers
export const getFarmersService = async (filters?: {
  search?: string;
  supplyStatus?: string;
  loyaltyTier?: string;
  region?: string;
  buyingCenterId?: number;
}): Promise<Farmer[]> => {
  const all = await db.query.farmers.findMany({
    orderBy: (f, { desc }: any) => [desc(f.createdAt)],
    with: { buyingCenter: true, registeredBy: true },
  });

  if (!filters) return all;

  return all.filter((f: Farmer) => {
    if (filters.search) {
      const q = filters.search.toLowerCase();
      const match =
        f.fullName.toLowerCase().includes(q) ||
        f.farmerCode.toLowerCase().includes(q) ||
        f.phone.includes(q) ||
        (f.village?.toLowerCase().includes(q) ?? false) ||
        (f.route?.toLowerCase().includes(q) ?? false);

      if (!match) return false;
    }

    if (filters.supplyStatus && f.supplyStatus !== filters.supplyStatus) return false;
    if (filters.loyaltyTier && f.loyaltyTier !== filters.loyaltyTier) return false;
    if (filters.region && f.region !== filters.region) return false;
    if (filters.buyingCenterId && f.buyingCenterId !== filters.buyingCenterId) return false;

    return true;
  });
};

// ✅ Get Farmer by ID
export const getFarmerByIdService = async (
  farmerId: number
): Promise<Farmer | undefined> => {
  return db.query.farmers.findFirst({
    where: eq(farmers.farmerId, farmerId),
    with: {
      buyingCenter: true,
      registeredBy: true,
      deliveries: true,
      complaints: true,
      extensionVisits: true,
      challenges: true,
      incentives: true,
    },
  });
};

// ✅ Update Farmer
export const updateFarmerService = async (
  farmerId: number,
  data: Partial<NewFarmer>
): Promise<Farmer[]> => {
  return db
    .update(farmers)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(farmers.farmerId, farmerId))
    .returning();
};

// ✅ Delete Farmer
export const deleteFarmerService = async (
  farmerId: number
): Promise<Farmer[]> => {
  return db.delete(farmers).where(eq(farmers.farmerId, farmerId)).returning();
};

// ✅ Risk Flag
export const setFarmerRiskFlagService = async (
  farmerId: number,
  riskFlag: boolean,
  riskReason?: string
): Promise<Farmer[]> => {
  return db
    .update(farmers)
    .set({
      riskFlag,
      riskReason: riskReason ?? null,
      updatedAt: new Date(),
    })
    .where(eq(farmers.farmerId, farmerId))
    .returning();
};