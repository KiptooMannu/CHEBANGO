// src/Dashboard/dashboard.router.ts
import { Hono } from 'hono';
import { authMiddleware } from '../middleware/authMiddleware';
import {
  getFarmerSupplyTrend,
  getStaffPerformanceTrend,
  getTopFarmers,
  getFarmerSegmentation,
  getComplaintMetrics,
  getExtensionImpact,
  getAlertsSummary,
  getSeasonalityTrend,
} from './dashboard.controller';

export const dashboardRouter = new Hono();

// All dashboard routes require authentication
dashboardRouter.get('/farmer-trend', authMiddleware, getFarmerSupplyTrend);
dashboardRouter.get('/staff-trend/:userId', authMiddleware, getStaffPerformanceTrend);
dashboardRouter.get('/top-farmers', authMiddleware, getTopFarmers);
dashboardRouter.get('/farmer-segmentation', authMiddleware, getFarmerSegmentation);
dashboardRouter.get('/complaint-metrics', authMiddleware, getComplaintMetrics);
dashboardRouter.get('/extension-impact', authMiddleware, getExtensionImpact);
dashboardRouter.get('/alerts-summary', authMiddleware, getAlertsSummary);
dashboardRouter.get('/seasonality', authMiddleware, getSeasonalityTrend);