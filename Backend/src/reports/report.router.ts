import { Hono } from 'hono';
import { authMiddleware } from '../middleware/authMiddleware';
import {
  getFarmerMonthly,
  getRouteAnalysis,
  getBuyingCenterAnalysis,
  getDashboard,
} from './report.controller';

export const reportRouter = new Hono();

reportRouter.get('/farmer-monthly', authMiddleware, getFarmerMonthly);
reportRouter.get('/route-analysis', authMiddleware, getRouteAnalysis);
reportRouter.get('/buying-center-analysis', authMiddleware, getBuyingCenterAnalysis);
reportRouter.get('/dashboard', authMiddleware, getDashboard);