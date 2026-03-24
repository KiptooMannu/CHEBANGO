import { db } from '../db/db';
import { sql } from 'drizzle-orm';

export const reportService = {
  // Farmer monthly report (with trends)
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
          s.total_kg,
          s.deliveries_count,
          LAG(s.total_kg) OVER (PARTITION BY f.farmer_id ORDER BY s.year, s.month) AS prev_total,
          LAG(s.year || '-' || s.month) OVER (PARTITION BY f.farmer_id ORDER BY s.year, s.month) AS prev_period
        FROM farmers f
        LEFT JOIN farmer_performance_summary s ON f.farmer_id = s.farmer_id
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
          WHEN prev_total IS NULL AND total_kg IS NULL THEN 'No Data'
          WHEN prev_total IS NULL AND total_kg > 0 THEN 'New'
          WHEN total_kg IS NULL THEN 'Inactive'
          WHEN total_kg > prev_total THEN 'Improved'
          WHEN total_kg < prev_total THEN 'Declined'
          ELSE 'Stable'
        END AS trend_status
      FROM monthly
      WHERE (year = ${year} AND month = ${month}) OR (year IS NULL AND month IS NULL)
      ORDER BY route, full_name
    `);
    return result.rows;
  },

  // Route analysis (monthly) – full version with correct stopped farmers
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

  // Buying center analysis (similar to route)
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

  // Dashboard: total farmers and total kg for current month/year
  async getDashboard() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    const result = await db.execute(sql`
      SELECT 
        COUNT(DISTINCT farmer_id) AS total_farmers,
        SUM(total_kg) AS total_kg
      FROM farmer_performance_summary
      WHERE year = ${year} AND month = ${month}
    `);
    return result.rows[0];
  },
};