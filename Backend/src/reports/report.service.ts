import { db } from '../db/db';
import { sql } from 'drizzle-orm';

export const reportService = {
  /**
   * Farmer monthly report with full trend classification (matches Excel):
   * - New_Farmer  : first ever delivery (no previous month record)
   * - Activated   : delivered this month, had zero last month
   * - Stopped     : delivered last month, zero this month
   * - Inactive    : zero this month, and last month also zero (or no previous)
   * - Improved    : this month's kg > last month's kg (both >0)
   * - Declined    : this month's kg < last month's kg (both >0)
   * - Consistent  : this month's kg within 5% of last month's kg (both >0)
   */
  async getFarmerMonthly(year: number, month: number) {
    const result = await db.execute(sql`
      WITH monthly AS (
        SELECT
          f.farmer_id,
          f.farmer_code,
          f.full_name,
          f.route,
          f.buying_center_id,
          s.year,
          s.month,
          COALESCE(s.total_kg, 0) AS total_kg,
          s.deliveries_count,
          LAG(COALESCE(s.total_kg, 0)) OVER (
            PARTITION BY f.farmer_id
            ORDER BY s.year, s.month
          ) AS prev_total
        FROM farmers f
        LEFT JOIN farmer_performance_summary s
          ON f.farmer_id = s.farmer_id
      )
      SELECT
        farmer_id,
        farmer_code,
        full_name,
        route,
        buying_center_id,
        year,
        month,
        total_kg,
        deliveries_count,
        prev_total,
        CASE
          WHEN total_kg > 0 AND prev_total IS NULL THEN 'New_Farmer'
          WHEN total_kg > 0 AND prev_total = 0 THEN 'Activated'
          WHEN total_kg = 0 AND prev_total > 0 THEN 'Stopped'
          WHEN total_kg = 0 AND (prev_total IS NULL OR prev_total = 0) THEN 'Inactive'
          WHEN total_kg > prev_total AND prev_total > 0 THEN 'Improved'
          WHEN total_kg < prev_total AND prev_total > 0 THEN 'Declined'
          WHEN prev_total > 0 AND ABS(total_kg - prev_total) <= (prev_total * 0.05) THEN 'Consistent'
          ELSE 'Consistent'
        END AS trend_status
      FROM monthly
      WHERE (year = ${year} AND month = ${month})
      ORDER BY route, full_name
    `);
    return result.rows;
  },

  /**
   * Route analysis – aggregates for a given month,
   * comparing with the previous month.
   */
  async getRouteAnalysis(year: number, month: number) {
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;

    const result = await db.execute(sql`
      WITH current_month AS (
        SELECT 
          f.route,
          f.farmer_id,
          s.total_kg AS current_kg
        FROM farmers f
        JOIN farmer_performance_summary s ON f.farmer_id = s.farmer_id
        WHERE s.year = ${year} AND s.month = ${month}
      ),
      prev_month AS (
        SELECT 
          f.route,
          f.farmer_id,
          s.total_kg AS prev_kg
        FROM farmers f
        JOIN farmer_performance_summary s ON f.farmer_id = s.farmer_id
        WHERE s.year = ${prevYear} AND s.month = ${prevMonth}
      ),
      all_farmers AS (
        SELECT 
          f.farmer_id,
          f.route,
          COALESCE(c.current_kg, 0) AS current_kg,
          COALESCE(p.prev_kg, 0) AS prev_kg
        FROM farmers f
        LEFT JOIN current_month c ON f.farmer_id = c.farmer_id
        LEFT JOIN prev_month p ON f.farmer_id = p.farmer_id
      )
      SELECT 
        route,
        COUNT(CASE WHEN current_kg > 0 THEN 1 END) AS active_farmers,
        SUM(current_kg) AS total_kg,
        COUNT(CASE WHEN current_kg > 0 AND prev_kg = 0 THEN 1 END) AS new_farmers,
        COUNT(CASE WHEN current_kg > prev_kg AND prev_kg > 0 THEN 1 END) AS improved,
        COUNT(CASE WHEN current_kg < prev_kg AND prev_kg > 0 THEN 1 END) AS declined,
        COUNT(CASE WHEN current_kg = 0 AND prev_kg > 0 THEN 1 END) AS stopped,
        ROUND(
          (COUNT(CASE WHEN current_kg > 0 THEN 1 END) - COUNT(CASE WHEN prev_kg > 0 THEN 1 END))::numeric 
          / NULLIF(COUNT(CASE WHEN prev_kg > 0 THEN 1 END), 0) * 100, 2
        ) AS pct_change
      FROM all_farmers
      GROUP BY route
      ORDER BY route
    `);
    return result.rows;
  },

  /**
   * Buying center analysis – similar to route analysis,
   * but grouped by buying center.
   */
  async getBuyingCenterAnalysis(year: number, month: number) {
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;

    const result = await db.execute(sql`
      WITH current_month AS (
        SELECT 
          f.buying_center_id,
          f.farmer_id,
          s.total_kg AS current_kg
        FROM farmers f
        JOIN farmer_performance_summary s ON f.farmer_id = s.farmer_id
        WHERE s.year = ${year} AND s.month = ${month}
      ),
      prev_month AS (
        SELECT 
          f.buying_center_id,
          f.farmer_id,
          s.total_kg AS prev_kg
        FROM farmers f
        JOIN farmer_performance_summary s ON f.farmer_id = s.farmer_id
        WHERE s.year = ${prevYear} AND s.month = ${prevMonth}
      ),
      all_farmers AS (
        SELECT 
          f.farmer_id,
          f.buying_center_id,
          COALESCE(c.current_kg, 0) AS current_kg,
          COALESCE(p.prev_kg, 0) AS prev_kg
        FROM farmers f
        LEFT JOIN current_month c ON f.farmer_id = c.farmer_id
        LEFT JOIN prev_month p ON f.farmer_id = p.farmer_id
      )
      SELECT 
        bc.center_id,
        bc.name AS buying_center_name,
        bc.region,
        COUNT(CASE WHEN current_kg > 0 THEN 1 END) AS active_farmers,
        SUM(current_kg) AS total_kg,
        COUNT(CASE WHEN current_kg > 0 AND prev_kg = 0 THEN 1 END) AS new_farmers,
        COUNT(CASE WHEN current_kg > prev_kg AND prev_kg > 0 THEN 1 END) AS improved,
        COUNT(CASE WHEN current_kg < prev_kg AND prev_kg > 0 THEN 1 END) AS declined,
        COUNT(CASE WHEN current_kg = 0 AND prev_kg > 0 THEN 1 END) AS stopped,
        ROUND(
          (COUNT(CASE WHEN current_kg > 0 THEN 1 END) - COUNT(CASE WHEN prev_kg > 0 THEN 1 END))::numeric 
          / NULLIF(COUNT(CASE WHEN prev_kg > 0 THEN 1 END), 0) * 100, 2
        ) AS pct_change
      FROM all_farmers a
      JOIN buying_centers bc ON a.buying_center_id = bc.center_id
      GROUP BY bc.center_id, bc.name, bc.region
      ORDER BY bc.region, bc.name
    `);
    return result.rows;
  },

  /**
   * Dashboard for a specific month (total farmers and total kg).
   */
  async getDashboard(year: number, month: number) {
    const result = await db.execute(sql`
      SELECT 
        COUNT(DISTINCT farmer_id) AS total_farmers,
        SUM(total_kg) AS total_kg
      FROM farmer_performance_summary
      WHERE year = ${year} AND month = ${month}
    `);
    return result.rows[0];
  },

  /**
   * Global dashboard (all time) – matches your Excel dashboard totals.
   */
  async getGlobalDashboard() {
    const result = await db.execute(sql`
      SELECT 
        COUNT(DISTINCT farmer_id) AS total_farmers,
        SUM(total_kg) AS total_kg,
        AVG(total_kg) AS avg_monthly_kg
      FROM farmer_performance_summary
    `);
    return result.rows[0];
  },
};