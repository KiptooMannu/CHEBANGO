import { db } from '../db/db';
import { sql } from 'drizzle-orm';
import { farmers, deliveries, staffPerformanceMetrics, users, extensionVisits } from '../db/schema';

export const dashboardService = {
  async getFarmerSupplyTrend(farmerId?: number, months = 12) {
    const result = await db.execute(sql`
      SELECT 
        date_trunc('month', delivery_date) as month,
        SUM(kg) as total_kg,
        AVG(kg) as avg_kg,
        COUNT(*) as deliveries_count,
        AVG(CAST(quality_grade AS integer)) as avg_quality
      FROM deliveries
      ${farmerId ? sql`WHERE farmer_id = ${farmerId}` : sql``}
      GROUP BY month
      ORDER BY month DESC
      LIMIT ${months}
    `);
    return result.rows;
  },

  async getStaffPerformanceTrend(userId: number, metricType?: string, weeks = 12) {
    const result = await db.execute(sql`
      SELECT 
        period_start,
        metric_type,
        metric_value
      FROM staff_performance_metrics
      WHERE user_id = ${userId}
        ${metricType ? sql`AND metric_type = ${metricType}::performance_metric_type` : sql``}
      ORDER BY period_start DESC
      LIMIT ${weeks}
    `);
    return result.rows;
  },

  async getTopFarmers(limit = 10, sortBy = 'total_supply') {
    const orderBy = sortBy === 'avg_quality' ? 'avg_quality DESC' : 'total_supply DESC';
    const result = await db.execute(sql`
      SELECT 
        f.farmer_id,
        f.full_name,
        f.route,
        f.village,
        f.supply_status,
        f.loyalty_tier,
        COALESCE(SUM(d.kg), 0) as total_supply,
        COALESCE(AVG(d.kg), 0) as avg_delivery,
        COALESCE(AVG(CAST(d.quality_grade AS integer)), 0) as avg_quality,
        COUNT(d.delivery_id) as deliveries_count
      FROM farmers f
      LEFT JOIN deliveries d ON f.farmer_id = d.farmer_id
      GROUP BY f.farmer_id, f.full_name, f.route, f.village, f.supply_status, f.loyalty_tier
      ORDER BY ${sql.raw(orderBy)}
      LIMIT ${limit}
    `);
    return result.rows;
  },

  async getFarmerSegmentation() {
    const result = await db.execute(sql`
      SELECT 
        supply_status,
        COUNT(*) as count
      FROM farmers
      GROUP BY supply_status
    `);
    const loyalty = await db.execute(sql`
      SELECT 
        loyalty_tier,
        COUNT(*) as count
      FROM farmers
      GROUP BY loyalty_tier
    `);
    const qualityTrend = await db.execute(sql`
      SELECT 
        quality_grade_trend,
        COUNT(*) as count
      FROM farmers
      GROUP BY quality_grade_trend
    `);
    return { supplyStatus: result.rows, loyaltyTier: loyalty.rows, qualityTrend: qualityTrend.rows };
  },

  async getComplaintMetrics() {
    const overall = await db.execute(sql`
      SELECT 
        COUNT(*) as total,
        AVG(resolution_time_hours) as avg_resolution_hours,
        COUNT(CASE WHEN status = 'resolved' THEN 1 END) as resolved
      FROM complaints
    `);
    const perStaff = await db.execute(sql`
      SELECT 
        u.user_id,
        u.full_name,
        COUNT(c.complaint_id) as assigned,
        AVG(c.resolution_time_hours) as avg_resolution_hours
      FROM users u
      LEFT JOIN complaints c ON u.user_id = c.assigned_to_id
      GROUP BY u.user_id, u.full_name
      HAVING COUNT(c.complaint_id) > 0
    `);
    return { overall: overall.rows[0], perStaff: perStaff.rows };
  },

  async getExtensionImpact() {
    const result = await db.execute(sql`
      SELECT 
        officer_id,
        COUNT(*) as visits,
        AVG(gap_score_after - gap_score_before) as avg_gap_improvement,
        COUNT(CASE WHEN gap_score_after > gap_score_before THEN 1 END) as improved_count,
        COUNT(CASE WHEN follow_up_completed = true THEN 1 END) as follow_ups_completed
      FROM extension_visits
      WHERE gap_score_before IS NOT NULL AND gap_score_after IS NOT NULL
      GROUP BY officer_id
    `);
    return result.rows;
  },

  async getAlertsSummary() {
    const result = await db.execute(sql`
      SELECT 
        alert_type,
        severity,
        status,
        COUNT(*) as count
      FROM alerts
      GROUP BY alert_type, severity, status
    `);
    return result.rows;
  },

  async getSeasonalityTrend(year: number = new Date().getFullYear()) {
    const result = await db.execute(sql`
      SELECT 
        EXTRACT(MONTH FROM delivery_date) as month,
        SUM(kg) as total_kg,
        COUNT(*) as deliveries_count
      FROM deliveries
      WHERE EXTRACT(YEAR FROM delivery_date) = ${year}
      GROUP BY month
      ORDER BY month
    `);
    return result.rows;
  },
};