import { db } from '../db/db';
import { farmers, farmerPerformanceSummary } from '../db/schema';
import { eq, and } from 'drizzle-orm';

/**
 * Recalculates all derived fields for a farmer based on monthly summaries.
 * Call this after any change that affects monthly totals (delivery added, edited, or deleted).
 */
export async function recalculateFarmerDerivedFields(
  farmerId: number,
  year: number = new Date().getFullYear()
) {
  // 1. Fetch monthly data for the specified year
  const monthlyData = await db.select({
    month: farmerPerformanceSummary.month,
    kg: farmerPerformanceSummary.totalKg,
    deliveries: farmerPerformanceSummary.deliveriesCount,
  })
  .from(farmerPerformanceSummary)
  .where(and(
    eq(farmerPerformanceSummary.farmerId, farmerId),
    eq(farmerPerformanceSummary.year, year)
  ))
  .orderBy(farmerPerformanceSummary.month);

  // 2. If no data, set defaults and exit
  if (monthlyData.length === 0) {
    await db.update(farmers)
      .set({
        avgMonthlySupply: 0,
        supplyConsistencyScore: 0,
        totalDeliveriesThisYear: 0,
        seasonalPattern: 'none',
        lastDeliveryDate: null,
        supplyStatus: 'inactive',
        riskFlag: false,
        riskReason: null,
        loyaltyTier: 'bronze',
        updatedAt: new Date(),
      })
      .where(eq(farmers.farmerId, farmerId));
    return;
  }

  // 3. Convert to numbers, filter out invalid months
  const validData = monthlyData
    .map(m => ({
      month: m.month ?? 0,
      kg: parseFloat(m.kg ?? '0'),
      deliveries: m.deliveries ?? 0,
    }))
    .filter(m => m.month > 0);

  if (validData.length === 0) return;

  const kgValues = validData.map(m => m.kg);
  const avgMonthlySupply = kgValues.reduce((a,b) => a+b,0) / kgValues.length;
  const totalDeliveries = validData.reduce((sum, m) => sum + m.deliveries, 0);

  // 4. Consistency score (coefficient of variation)
  const mean = avgMonthlySupply;
  const variance = kgValues.reduce((a,b) => a + Math.pow(b-mean,2),0) / kgValues.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean === 0 ? 1 : stdDev / mean;
  const consistencyScore = Math.max(0, 1 - Math.min(1, cv));

  // 5. Seasonal pattern: months with >20% above yearly average
  const yearlyAvg = mean;
  const peakMonths = validData
    .filter(m => m.kg > yearlyAvg * 1.2)
    .map(m => m.month);
  const seasonalPattern = peakMonths.length ? peakMonths.join(',') : 'none';

  // 6. Last delivery date (first day of the month)
  const lastDelivery = validData.filter(m => m.kg > 0).pop();
  const lastDeliveryDate = lastDelivery
    ? new Date(year, lastDelivery.month - 1, 1).toISOString().slice(0,10)
    : null;

  // 7. Supply status based on last 3 months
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

  // 8. Risk flag & reason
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

  // 9. Loyalty tier based on total annual kg
  const totalKg = kgValues.reduce((a,b)=>a+b,0);
  let loyaltyTier: 'bronze' | 'silver' | 'gold' | 'platinum' = 'bronze';
  if (totalKg >= 5000) loyaltyTier = 'platinum';
  else if (totalKg >= 2000) loyaltyTier = 'gold';
  else if (totalKg >= 1000) loyaltyTier = 'silver';

  // 10. Update farmer record
  await db.update(farmers)
    .set({
      avgMonthlySupply,
      supplyConsistencyScore: consistencyScore,
      totalDeliveriesThisYear: totalDeliveries,
      seasonalPattern,
      lastDeliveryDate,
      supplyStatus,
      riskFlag,
      riskReason,
      loyaltyTier,
      updatedAt: new Date(),
    })
    .where(eq(farmers.farmerId, farmerId));
}