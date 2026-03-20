import { Hono } from 'hono';
import {
  createBuyingCenter,
  getBuyingCenters,
  getBuyingCenterById,
  updateBuyingCenter,
  deleteBuyingCenter,
} from './buyingCenter.controller.js';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware.js';

export const buyingCenterRouter = new Hono();

// Apply authentication to all routes in this router
buyingCenterRouter.use('*', authMiddleware);

// Public (Authenticated) routes
buyingCenterRouter.get('/', getBuyingCenters);
buyingCenterRouter.get('/:centerId', getBuyingCenterById);

// Admin-only routes
buyingCenterRouter.post('/', adminMiddleware, createBuyingCenter);
buyingCenterRouter.put('/:centerId', adminMiddleware, updateBuyingCenter);
buyingCenterRouter.delete('/:centerId', adminMiddleware, deleteBuyingCenter);