import { db } from "../db/db";
import { sql } from "drizzle-orm";
import { staffPerformanceMetrics, users } from "../db/schema";

// Compute metrics for a specific user or all users (weekly)
export const computeMetricsService = async (userId?: number) => {
  const now = new Date();
  // Current week: Sunday to Saturday
  const periodStart = new Date(now);
  periodStart.setDate(now.getDate() - now.getDay());
  periodStart.setHours(0, 0, 0, 0);
  const periodEnd = new Date(periodStart);
  periodEnd.setDate(periodStart.getDate() + 6);
  periodEnd.setHours(23, 59, 59, 999);

  const startDateStr = periodStart.toISOString().split('T')[0];
  const endDateStr = periodEnd.toISOString().split('T')[0];

  // 1. Volume handled (kg)
  await db.execute(sql`
    INSERT INTO staff_performance_metrics (user_id, metric_type, metric_value, period_start, period_end)
    SELECT 
      recorded_by_id,
      'volume_handled_kg'::performance_metric_type,
      COALESCE(SUM(kg), 0),
      ${startDateStr}::date,
      ${endDateStr}::date
    FROM deliveries
    WHERE recorded_by_id IS NOT NULL
      ${userId ? sql`AND recorded_by_id = ${userId}` : sql``}
    GROUP BY recorded_by_id
    ON CONFLICT (user_id, metric_type, period_start) DO UPDATE
    SET metric_value = EXCLUDED.metric_value,
        calculated_at = NOW();
  `);

  // 2. Complaint resolution time (hours)
  await db.execute(sql`
    INSERT INTO staff_performance_metrics (user_id, metric_type, metric_value, period_start, period_end)
    SELECT 
      assigned_to_id,
      'complaint_resolution_time_hrs'::performance_metric_type,
      COALESCE(AVG(resolution_time_hours), 0),
      ${startDateStr}::date,
      ${endDateStr}::date
    FROM complaints
    WHERE resolved_at IS NOT NULL
      AND assigned_to_id IS NOT NULL
      ${userId ? sql`AND assigned_to_id = ${userId}` : sql``}
    GROUP BY assigned_to_id
    ON CONFLICT (user_id, metric_type, period_start) DO UPDATE
    SET metric_value = EXCLUDED.metric_value,
        calculated_at = NOW();
  `);

  // 3. Visit frequency (days) – average days between visits
  await db.execute(sql`
    WITH visit_gaps AS (
      SELECT 
        officer_id,
        visit_date - lag(visit_date) OVER (PARTITION BY officer_id ORDER BY visit_date) AS gap_days
      FROM extension_visits
      WHERE officer_id IS NOT NULL
        ${userId ? sql`AND officer_id = ${userId}` : sql``}
    )
    INSERT INTO staff_performance_metrics (user_id, metric_type, metric_value, period_start, period_end)
    SELECT 
      officer_id,
      'visit_frequency_days'::performance_metric_type,
      COALESCE(AVG(gap_days), 0),
      ${startDateStr}::date,
      ${endDateStr}::date
    FROM visit_gaps
    WHERE gap_days IS NOT NULL
    GROUP BY officer_id
    ON CONFLICT (user_id, metric_type, period_start) DO UPDATE
    SET metric_value = EXCLUDED.metric_value,
        calculated_at = NOW();
  `);

  // 4. Follow-up completion rate (%)
  await db.execute(sql`
    INSERT INTO staff_performance_metrics (user_id, metric_type, metric_value, period_start, period_end)
    SELECT 
      officer_id,
      'follow_up_completion_rate'::performance_metric_type,
      COALESCE(
        (COUNT(CASE WHEN follow_up_completed = true THEN 1 END) * 100.0) / NULLIF(COUNT(*), 0),
        0
      ),
      ${startDateStr}::date,
      ${endDateStr}::date
    FROM extension_visits
    WHERE officer_id IS NOT NULL
      AND follow_up_required = true
      ${userId ? sql`AND officer_id = ${userId}` : sql``}
    GROUP BY officer_id
    ON CONFLICT (user_id, metric_type, period_start) DO UPDATE
    SET metric_value = EXCLUDED.metric_value,
        calculated_at = NOW();
  `);

  // 5. Farmer improvement rate (%)
  await db.execute(sql`
    INSERT INTO staff_performance_metrics (user_id, metric_type, metric_value, period_start, period_end)
    SELECT 
      officer_id,
      'farmer_improvement_rate'::performance_metric_type,
      COALESCE(
        (COUNT(CASE WHEN gap_score_after > gap_score_before THEN 1 END) * 100.0) / NULLIF(COUNT(*), 0),
        0
      ),
      ${startDateStr}::date,
      ${endDateStr}::date
    FROM extension_visits
    WHERE officer_id IS NOT NULL
      AND gap_score_before IS NOT NULL
      AND gap_score_after IS NOT NULL
      ${userId ? sql`AND officer_id = ${userId}` : sql``}
    GROUP BY officer_id
    ON CONFLICT (user_id, metric_type, period_start) DO UPDATE
    SET metric_value = EXCLUDED.metric_value,
        calculated_at = NOW();
  `);

  return `Metrics updated for ${userId ? `user ${userId}` : 'all users'} (period: ${startDateStr} to ${endDateStr})`;
};

// Get metrics for a specific user
export const getMetricsService = async (userId: number, metricType?: string, startDate?: Date, endDate?: Date) => {
  const conditions = [];
  conditions.push(sql`user_id = ${userId}`);
  if (metricType) conditions.push(sql`metric_type = ${metricType}::performance_metric_type`);
  if (startDate) conditions.push(sql`period_start >= ${startDate.toISOString().split('T')[0]}::date`);
  if (endDate) conditions.push(sql`period_end <= ${endDate.toISOString().split('T')[0]}::date`);

  const whereClause = conditions.length ? sql`WHERE ${sql.join(conditions, ' AND ')}` : sql``;

  const result = await db.execute(sql`
    SELECT * FROM staff_performance_metrics
    ${whereClause}
    ORDER BY period_start DESC
  `);
  return result.rows;
};

// Get aggregated dashboard data (admin only)
export const getDashboardService = async () => {
  const result = await db.execute(sql`
    SELECT 
      u.user_id,
      u.full_name,
      u.role,
      json_agg(json_build_object(
        'metric_type', pm.metric_type,
        'value', pm.metric_value,
        'period_start', pm.period_start,
        'period_end', pm.period_end
      )) as metrics
    FROM users u
    LEFT JOIN staff_performance_metrics pm ON u.user_id = pm.user_id
    WHERE pm.period_start = date_trunc('week', CURRENT_DATE)::date
    GROUP BY u.user_id, u.full_name, u.role
  `);
  return result.rows;
};