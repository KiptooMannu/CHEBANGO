import { db } from '../db/db';
import { buyingCenters, farmers, farmerPerformanceSummary } from '../db/schema';
import { eq, sql, and } from 'drizzle-orm';
import { reportService } from './../reports/report.service';
import 'dotenv/config';
import fs from 'fs';

interface ExcelRow {
  FarmerID: number | string;
  FarmerName: string;
  Route: string;
  BuyingCenter: string;
  DateOfRegistration: string;
  Avg_Monthly_Kgs: number;
  Jan_2026: number;
  Feb_2026: number;
  Mar_2026: number;
}

const centerCache = new Map<string, number>();

async function withRetry<T>(fn: () => Promise<T>, retries = 3): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err: any) {
      if (err.message?.includes('fetch failed') || err.message?.includes('connection')) {
        console.warn(`Attempt ${i + 1} failed: ${err.message}`);
        if (i === retries - 1) throw err;
        await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
      } else {
        throw err;
      }
    }
  }
  throw new Error('Unreachable');
}

async function ensureBuyingCenter(name: string): Promise<number> {
  const trimmedName = name.trim();
  if (centerCache.has(trimmedName)) return centerCache.get(trimmedName)!;

  const existing = await withRetry(() =>
    db.select().from(buyingCenters).where(eq(buyingCenters.name, trimmedName)).limit(1)
  );
  if (existing.length > 0) {
    centerCache.set(trimmedName, existing[0].centerId);
    return existing[0].centerId;
  }

  const [newCenter] = await withRetry(() =>
    db.insert(buyingCenters).values({ name: trimmedName, region: 'Unknown' }).returning()
  );
  centerCache.set(trimmedName, newCenter.centerId);
  console.log(`  ➕ Created buying center: ${trimmedName} (ID: ${newCenter.centerId})`);
  return newCenter.centerId;
}

async function cleanupGhostRecords() {
  console.log('🧹 Cleaning up orphaned performance records...');
  const ghost = await db
    .delete(farmerPerformanceSummary)
    .where(
      sql`NOT EXISTS (SELECT 1 FROM farmers WHERE farmers.farmer_id = ${farmerPerformanceSummary.farmerId})`
    )
    .returning({ id: farmerPerformanceSummary.id });
  if (ghost.length > 0) {
    console.log(`  Removed ${ghost.length} orphaned performance records.`);
  } else {
    console.log('  No orphaned records found.');
  }
}

async function updateFarmerDerivedFields(farmerId: number, year: number = 2026) {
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

  const mean = avgMonthlySupply;
  const variance = kgValues.reduce((a,b) => a + Math.pow(b-mean,2),0) / kgValues.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean === 0 ? 1 : stdDev / mean;
  const consistencyScore = Math.max(0, 1 - Math.min(1, cv));

  const yearlyAvg = mean;
  const peakMonths = validData
    .filter(m => m.kg > yearlyAvg * 1.2)
    .map(m => m.month);
  const seasonalPattern = peakMonths.length ? peakMonths.join(',') : 'none';

  const lastDelivery = validData.filter(m => m.kg > 0).pop();
  const lastDeliveryDate = lastDelivery
    ? new Date(year, lastDelivery.month - 1, 1).toISOString().slice(0,10)
    : null;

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

  const totalKg = kgValues.reduce((a,b)=>a+b,0);
  let loyaltyTier: 'bronze' | 'silver' | 'gold' | 'platinum' = 'bronze';
  if (totalKg >= 5000) loyaltyTier = 'platinum';
  else if (totalKg >= 2000) loyaltyTier = 'gold';
  else if (totalKg >= 1000) loyaltyTier = 'silver';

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

async function importAndValidate() {
  console.log('\n📥 === STARTING IMPORT ===');

  await cleanupGhostRecords();

  const XLSX = (await import('xlsx')).default;
  const files = fs.readdirSync('.').filter(f => f.endsWith('.xlsx'));
  if (files.length === 0) {
    console.error('❌ No .xlsx file found in current directory.');
    return;
  }
  const filePath = files[0];
  console.log(`📁 Using file: ${filePath}`);

  const workbook = XLSX.readFile(filePath);
  const sheet = workbook.Sheets['Farmer_Monthly'];
  if (!sheet) {
    console.error('❌ Sheet "Farmer_Monthly" not found.');
    return;
  }
  const rows = XLSX.utils.sheet_to_json<ExcelRow>(sheet);
  console.log(`📊 Found ${rows.length} rows in Excel.`);

  let importedCount = 0;
  for (const row of rows) {
    try {
      const farmerCode = row.FarmerID?.toString();
      if (!farmerCode) continue;

      const centerId = await ensureBuyingCenter(row.BuyingCenter);

      let regDate: Date | null = null;
      if (row.DateOfRegistration && row.DateOfRegistration !== '1752-12-31') {
        const d = new Date(row.DateOfRegistration);
        if (!isNaN(d.getTime())) regDate = d;
      }

      const avgSupply = typeof row.Avg_Monthly_Kgs === 'number'
        ? row.Avg_Monthly_Kgs
        : parseFloat(row.Avg_Monthly_Kgs) || 0;

      const upsertResult = await withRetry(() =>
        db.insert(farmers)
          .values({
            farmerCode,
            fullName: row.FarmerName,
            nationalId: `NID-${farmerCode}`,
            phone: `PH-${farmerCode}`,
            route: row.Route,
            buyingCenterId: centerId,
            avgMonthlySupply: avgSupply,
            createdAt: regDate || new Date(),
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: farmers.farmerCode,
            set: {
              route: row.Route,
              buyingCenterId: centerId,
              updatedAt: new Date(),
            },
          })
          .returning({ farmerId: farmers.farmerId })
      );

      let farmerId: number;
      if (upsertResult && upsertResult.length > 0) {
        farmerId = upsertResult[0].farmerId;
      } else {
        const existing = await withRetry(() =>
          db.select().from(farmers).where(eq(farmers.farmerCode, farmerCode)).limit(1)
        );
        if (existing.length === 0) {
          throw new Error(`Failed to retrieve farmer after upsert: ${farmerCode}`);
        }
        farmerId = existing[0].farmerId;
      }

      const performanceData = [
        { month: 1, kg: row.Jan_2026 || 0 },
        { month: 2, kg: row.Feb_2026 || 0 },
        { month: 3, kg: row.Mar_2026 || 0 },
      ].map(m => ({
        farmerId: farmerId,
        year: 2026,
        month: m.month,
        totalKg: m.kg.toString(),
        deliveriesCount: m.kg > 0 ? 1 : 0,
        avgQuality: null,
      }));

      await withRetry(() =>
        db.insert(farmerPerformanceSummary)
          .values(performanceData)
          .onConflictDoUpdate({
            target: [
              farmerPerformanceSummary.farmerId,
              farmerPerformanceSummary.year,
              farmerPerformanceSummary.month,
            ],
            set: {
              totalKg: sql`excluded.total_kg`,
              deliveriesCount: sql`excluded.deliveries_count`,
              updatedAt: new Date(),
            },
          })
      );

      importedCount++;
      if (importedCount % 100 === 0) {
        console.log(`  ✅ Imported ${importedCount} / ${rows.length} farmers...`);
      }
    } catch (err) {
      console.error(`❌ Error on farmer ${row.FarmerID}:`, err);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log(`✅ Import completed. Total farmers processed: ${importedCount}`);

  // ---------- Update derived fields ----------
  console.log('\n🔄 === UPDATING DERIVED FIELDS ===');
  const allFarmers = await db.select().from(farmers);
  console.log(`📋 Found ${allFarmers.length} farmers in database.`);

  let updatedCount = 0;
  for (const farmer of allFarmers) {
    try {
      await updateFarmerDerivedFields(farmer.farmerId);
      updatedCount++;
      if (updatedCount % 100 === 0) {
        console.log(`  ✅ Updated ${updatedCount} / ${allFarmers.length} farmers...`);
      }
    } catch (err) {
      console.error(`❌ Error updating farmer ${farmer.farmerCode}:`, err);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  console.log(`✅ Derived fields update completed. Total farmers updated: ${updatedCount}`);

  // ---------- Enhanced sanity check – fixes ALL mismatches ----------
  console.log('\n🔍 === RUNNING SANITY CHECK ===');
  const mismatched = await db.execute(sql`
    WITH actual AS (
      SELECT 
        farmer_id,
        SUM(deliveries_count) AS actual_deliveries,
        AVG(CAST(total_kg AS NUMERIC)) AS actual_avg
      FROM farmer_performance_summary
      WHERE year = 2026
      GROUP BY farmer_id
    )
    UPDATE farmers f
    SET 
      total_deliveries_this_year = a.actual_deliveries,
      avg_monthly_supply = a.actual_avg,
      updated_at = NOW()
    FROM actual a
    WHERE f.farmer_id = a.farmer_id
      AND (f.total_deliveries_this_year IS DISTINCT FROM a.actual_deliveries
           OR ROUND(CAST(f.avg_monthly_supply AS numeric), 2) != ROUND(a.actual_avg, 2))
    RETURNING f.farmer_code, f.total_deliveries_this_year AS old_deliveries, a.actual_deliveries AS new_deliveries,
              f.avg_monthly_supply AS old_avg, a.actual_avg AS new_avg
  `);
  if (mismatched.rows.length > 0) {
    console.log(`⚠️ Fixed ${mismatched.rows.length} farmers with incorrect derived fields.`);
    for (const farmer of mismatched.rows) {
      console.log(`  ✅ Fixed farmer ${farmer.farmer_code}: deliveries ${farmer.old_deliveries} → ${farmer.new_deliveries}, avg ${farmer.old_avg} → ${farmer.new_avg}`);
    }
  } else {
    console.log('✅ No issues found. All farmers have correct derived fields.');
  }

  // ---------- Validation: generate reports ----------
  console.log('\n📊 === VALIDATING REPORTS ===');
  try {
    const year = 2026;
    const month = 3;

    console.log(`\n📈 Farmer Monthly Report (${year}-${month}) – first 10 rows:`);
    const farmerMonthly = await reportService.getFarmerMonthly(year, month);
    console.table(farmerMonthly.slice(0, 10));

    console.log(`\n🚜 Route Analysis (${year}-${month}):`);
    const routeAnalysis = await reportService.getRouteAnalysis(year, month);
    console.table(routeAnalysis.slice(0, 10));

    console.log(`\n🏢 Buying Center Analysis (${year}-${month}) – first 10 rows:`);
    const centerAnalysis = await reportService.getBuyingCenterAnalysis(year, month);
    console.table(centerAnalysis.slice(0, 10));

    console.log(`\n📊 Global Dashboard (all time):`);
    const globalDashboard = await reportService.getGlobalDashboard();
    console.log(globalDashboard);

    console.log('\n✅ Validation complete. All reports generated successfully.');
  } catch (err) {
    console.error('❌ Error generating reports:', err);
  }
}

importAndValidate().catch(console.error);