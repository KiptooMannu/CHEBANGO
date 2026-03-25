import { db } from './../db/db';
import { farmers, farmerPerformanceSummary } from './../db/schema';
import { eq, and } from 'drizzle-orm';
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';
import { alertService } from './../alerts/alert.service';

type Farmer = InferSelectModel<typeof farmers>;
type NewFarmer = InferInsertModel<typeof farmers>;

/**
 * Recalculates all derived fields for a farmer based on monthly summaries.
 * Call this after any change that affects monthly totals (delivery added, edited, or deleted).
 */
export async function recalculateFarmerDerivedFields(
  farmerId: number,
  year: number = new Date().getFullYear()
) {
  // Fetch monthly data for the specified year
  const monthlyData = await db.select({
    month: farmerPerformanceSummary.month,
    kg: farmerPerformanceSummary.totalKg,
    deliveries: farmerPerformanceSummary.deliveriesCount,
    avgQuality: farmerPerformanceSummary.avgQuality,
  })
  .from(farmerPerformanceSummary)
  .where(and(
    eq(farmerPerformanceSummary.farmerId, farmerId),
    eq(farmerPerformanceSummary.year, year)
  ))
  .orderBy(farmerPerformanceSummary.month);

  // If no data, set defaults
  if (monthlyData.length === 0) {
    await db.update(farmers)
      .set({
        avgMonthlySupply: 0,
        supplyConsistencyScore: 0,
        totalDeliveriesThisYear: 0,
        seasonalPattern: 'none',
        lastDeliveryDate: null,
        supplyStatus: 'inactive',
        qualityGradeTrend: 'stable',
        riskFlag: false,
        riskReason: null,
        loyaltyTier: 'bronze',
        updatedAt: new Date(),
      })
      .where(eq(farmers.farmerId, farmerId));
    return;
  }

  // Convert to numbers, filter out invalid months
  const validData = monthlyData
    .map(m => ({
      month: m.month ?? 0,
      kg: parseFloat(m.kg ?? '0'),
      deliveries: m.deliveries ?? 0,
      avgQuality: m.avgQuality,
    }))
    .filter(m => m.month > 0);

  if (validData.length === 0) return;

  const kgValues = validData.map(m => m.kg);
  const avgMonthlySupply = kgValues.reduce((a,b) => a+b,0) / kgValues.length;
  const totalDeliveries = validData.reduce((sum, m) => sum + m.deliveries, 0);

  // Consistency score (coefficient of variation)
  const mean = avgMonthlySupply;
  const variance = kgValues.reduce((a,b) => a + Math.pow(b-mean,2),0) / kgValues.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean === 0 ? 1 : stdDev / mean;
  const consistencyScore = Math.max(0, 1 - Math.min(1, cv));

  // Quality grade trend: compare current vs previous months
  let qualityGradeTrend: 'improving' | 'stable' | 'declining' = 'stable';
  const qualityValues = validData
    .map(m => (m.avgQuality !== null ? parseFloat(String(m.avgQuality)) : null))
    .filter((q): q is number => q !== null);

  if (qualityValues.length >= 2) {
    const midPoint = Math.ceil(qualityValues.length / 2);
    const firstHalf = qualityValues.slice(0, midPoint);
    const secondHalf = qualityValues.slice(midPoint);

    const avgFirstHalf = firstHalf.reduce((a,b) => a+b, 0) / firstHalf.length;
    const avgSecondHalf = secondHalf.reduce((a,b) => a+b, 0) / secondHalf.length;

    const qualityChange = avgSecondHalf - avgFirstHalf;
    const changeThreshold = 0.3; // tolerance threshold

    if (qualityChange > changeThreshold) {
      qualityGradeTrend = 'improving';
    } else if (qualityChange < -changeThreshold) {
      qualityGradeTrend = 'declining';
    } else {
      qualityGradeTrend = 'stable';
    }
  }

  // Seasonal pattern: months with >20% above yearly average
  const yearlyAvg = mean;
  const peakMonths = validData
    .filter(m => m.kg > yearlyAvg * 1.2)
    .map(m => m.month);
  const seasonalPattern = peakMonths.length ? peakMonths.join(',') : 'none';

  // Last delivery date (first day of the month)
  const lastDelivery = validData.filter(m => m.kg > 0).pop();
  const lastDeliveryDate = lastDelivery
    ? new Date(year, lastDelivery.month - 1, 1).toISOString().slice(0,10)
    : null;

  // Supply status based on last 3 months
  const last3Months = validData.slice(-3);
  const recentDeliveries = last3Months.filter(m => m.deliveries > 0).length;
  let supplyStatus: 'active' | 'seasonal' | 'declining' | 'inactive' = 'inactive';
  if (recentDeliveries >= 2) {
    if (last3Months.length >= 2) {
      const firstKg = last3Months[0].kg;
      const lastKg = last3Months[last3Months.length-1].kg;
      if (firstKg > lastKg) supplyStatus = 'declining';
      else supplyStatus = 'active';
    } else {
      supplyStatus = 'active';
    }
  } else if (recentDeliveries === 1) {
    supplyStatus = 'seasonal';
  } else {
    supplyStatus = 'inactive';
  }

  // Risk flag & reason
  let riskFlag = false;
  let riskReason: string | null = null;
  const lastTwoMonths = validData.slice(-2);
  if (lastTwoMonths.length === 2 && lastTwoMonths.every(m => m.kg === 0)) {
    riskFlag = true;
    riskReason = 'No deliveries in the last two months.';
  } else {
    const prevMonth = validData.length >= 2 ? validData[validData.length-2] : null;
    const currMonth = validData[validData.length-1];
    if (prevMonth && prevMonth.kg > 0) {
      const drop = (prevMonth.kg - currMonth.kg) / prevMonth.kg;
      if (drop > 0.3) {
        riskFlag = true;
        riskReason = `Supply dropped by ${(drop*100).toFixed(1)}% from month ${prevMonth.month} to ${currMonth.month}.`;
      }
    }
  }

  // Enhanced risk assessment: low consistency score (high variability) increases risk
  if (!riskFlag && consistencyScore < 0.4) {
    riskFlag = true;
    riskReason = `Highly inconsistent supply (consistency score: ${consistencyScore.toFixed(2)}). Recommend targeted farming support.`;
  }

  // Loyalty tier based on total annual kg
  const totalKg = kgValues.reduce((a,b)=>a+b,0);
  let loyaltyTier: 'bronze' | 'silver' | 'gold' | 'platinum' = 'bronze';
  if (totalKg >= 5000) loyaltyTier = 'platinum';
  else if (totalKg >= 2000) loyaltyTier = 'gold';
  else if (totalKg >= 1000) loyaltyTier = 'silver';

  // Update farmer record – capture affected rows
  const updated = await db.update(farmers)
    .set({
      avgMonthlySupply,
      supplyConsistencyScore: consistencyScore,
      totalDeliveriesThisYear: totalDeliveries,
      seasonalPattern,
      lastDeliveryDate,
      supplyStatus,
      qualityGradeTrend,
      riskFlag,
      riskReason,
      loyaltyTier,
      updatedAt: new Date(),
    })
    .where(eq(farmers.farmerId, farmerId))
    .returning({ id: farmers.farmerId });

  if (updated.length === 0) {
    console.error(`[FARMER-SERVICE] ✗ recalculateFarmerDerivedFields: Farmer ${farmerId} not found.`);
  } else {
    console.log(`[FARMER-SERVICE] ✓ Farmer ${farmerId} (${avgMonthlySupply.toFixed(2)} kg/month, status: ${supplyStatus}) metrics updated`);
    console.log(`[FARMER-SERVICE] Quality trend: ${qualityGradeTrend}, Loyalty: ${loyaltyTier}, Risk: ${riskFlag ? '⚠️' : '✓'}`);

    // Generate alerts based on updated farmer status
    try {
      console.log(`[FARMER-SERVICE] → Triggering alert generation for farmer ${farmerId}`);
      const generatedAlerts = await alertService.generateAlertsForFarmer(farmerId);
      if (generatedAlerts.length > 0) {
        console.log(`[FARMER-SERVICE] ✓ Generated ${generatedAlerts.length} alert(s): ${generatedAlerts.map(a => a.alertType).join(', ')}`);
      } else {
        console.log(`[FARMER-SERVICE] ℹ No new alerts generated (conditions not met)`);
      }
    } catch (error) {
      console.error(`[FARMER-SERVICE] ✗ Alert generation failed for farmer ${farmerId}:`, error);
    }
  }
}

// ---------- CRUD functions ----------
export async function createFarmerService(data: NewFarmer): Promise<Farmer[]> {
  // Auto‑generate farmer code if not provided
  if (!data.farmerCode) {
    const year = new Date().getFullYear();
    const count = await db.select().from(farmers);
    const nextNum = String(count.length + 1).padStart(4, '0');
    data.farmerCode = `FRM-${year}-${nextNum}`;
  }
  return db.insert(farmers).values(data).returning();
}

export async function getFarmersService(filters?: {
  search?: string;
  supplyStatus?: string;
  loyaltyTier?: string;
  region?: string;
  buyingCenterId?: number;
}): Promise<Farmer[]> {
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
}

export async function getFarmerByIdService(farmerId: number): Promise<Farmer | undefined> {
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
}

export async function updateFarmerService(farmerId: number, data: Partial<NewFarmer>): Promise<Farmer[]> {
  return db
    .update(farmers)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(farmers.farmerId, farmerId))
    .returning();
}

export async function deleteFarmerService(farmerId: number): Promise<Farmer[]> {
  return db.delete(farmers).where(eq(farmers.farmerId, farmerId)).returning();
}

export async function setFarmerRiskFlagService(farmerId: number, riskFlag: boolean, riskReason?: string): Promise<Farmer[]> {
  return db
    .update(farmers)
    .set({
      riskFlag,
      riskReason: riskReason ?? null,
      updatedAt: new Date(),
    })
    .where(eq(farmers.farmerId, farmerId))
    .returning();
}