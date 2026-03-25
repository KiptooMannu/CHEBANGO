import { Context } from 'hono';
import { reportService } from './report.service';

export const getFarmerMonthly = async (c: Context) => {
  try {
    const year = parseInt(c.req.query('year') || new Date().getFullYear().toString());
    const month = parseInt(c.req.query('month') || (new Date().getMonth() + 1).toString());
    const data = await reportService.getFarmerMonthly(year, month);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};

export const getRouteAnalysis = async (c: Context) => {
  try {
    const year = parseInt(c.req.query('year') || new Date().getFullYear().toString());
    const month = parseInt(c.req.query('month') || (new Date().getMonth() + 1).toString());
    const data = await reportService.getRouteAnalysis(year, month);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};

export const getBuyingCenterAnalysis = async (c: Context) => {
  try {
    const year = parseInt(c.req.query('year') || new Date().getFullYear().toString());
    const month = parseInt(c.req.query('month') || (new Date().getMonth() + 1).toString());
    const data = await reportService.getBuyingCenterAnalysis(year, month);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};

export const getDashboard = async (c: Context) => {
  try {
    // Use global dashboard (all-time totals) as shown in the Excel.
    const data = await reportService.getGlobalDashboard();
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};