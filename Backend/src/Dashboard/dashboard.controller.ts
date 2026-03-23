import { Context } from 'hono';
import { dashboardService } from './dashboard.service'; 

export const getFarmerSupplyTrend = async (c: Context) => {
  const farmerId = c.req.query('farmerId') ? parseInt(c.req.query('farmerId')!) : undefined;
  const months = c.req.query('months') ? parseInt(c.req.query('months')!) : 12;
  const data = await dashboardService.getFarmerSupplyTrend(farmerId, months);
  return c.json(data);
};

export const getStaffPerformanceTrend = async (c: Context) => {
  const userIdParam = c.req.param('userId');
  if (!userIdParam) {
    return c.json({ error: 'User ID is required' }, 400);
  }
  const userId = parseInt(userIdParam);
  if (isNaN(userId)) {
    return c.json({ error: 'Invalid user ID' }, 400);
  }
  const metricType = c.req.query('metricType');
  const weeks = c.req.query('weeks') ? parseInt(c.req.query('weeks')!) : 12;
  const data = await dashboardService.getStaffPerformanceTrend(userId, metricType, weeks);
  return c.json(data);
};

export const getTopFarmers = async (c: Context) => {
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : 10;
  const sortBy = c.req.query('sortBy') || 'total_supply';
  const data = await dashboardService.getTopFarmers(limit, sortBy);
  return c.json(data);
};

export const getFarmerSegmentation = async (c: Context) => {
  const data = await dashboardService.getFarmerSegmentation();
  return c.json(data);
};

export const getComplaintMetrics = async (c: Context) => {
  const data = await dashboardService.getComplaintMetrics();
  return c.json(data);
};

export const getExtensionImpact = async (c: Context) => {
  const data = await dashboardService.getExtensionImpact();
  return c.json(data);
};

export const getAlertsSummary = async (c: Context) => {
  const data = await dashboardService.getAlertsSummary();
  return c.json(data);
};

export const getSeasonalityTrend = async (c: Context) => {
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : new Date().getFullYear();
  const data = await dashboardService.getSeasonalityTrend(year);
  return c.json(data);
};