import { Context } from "hono";
import { computeMetricsService, getMetricsService, getDashboardService } from "./staffPerformanceMetrics.service";

// Admin: trigger recalculation (optionally for a specific user)
export const computeMetrics = async (c: Context) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const userId = body.userId ? parseInt(body.userId) : undefined;
    const result = await computeMetricsService(userId);
    return c.json({ message: result }, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

// Get metrics for a user (current user or if admin, any user)
export const getMetrics = async (c: Context) => {
  try {
    const paramUserId = c.req.param('userId');
    const targetUserId = paramUserId ? parseInt(paramUserId) : c.get('userId');
    if (isNaN(targetUserId)) return c.text("Invalid user ID", 400);

    const metricType = c.req.query('metricType');
    const startDate = c.req.query('startDate') ? new Date(c.req.query('startDate')!) : undefined;
    const endDate = c.req.query('endDate') ? new Date(c.req.query('endDate')!) : undefined;

    // Non-admins can only see their own metrics
    if (c.get('role') !== 'admin' && targetUserId !== c.get('userId')) {
      return c.json({ error: "Forbidden" }, 403);
    }

    const metrics = await getMetricsService(targetUserId, metricType, startDate, endDate);
    if (!metrics.length) {
      return c.json({ message: "No metrics found" }, 404);
    }
    return c.json(metrics, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

// Dashboard aggregated data (admin only)
export const getDashboard = async (c: Context) => {
  try {
    const data = await getDashboardService();
    if (!data.length) {
      return c.json({ message: "No dashboard data found" }, 404);
    }
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};