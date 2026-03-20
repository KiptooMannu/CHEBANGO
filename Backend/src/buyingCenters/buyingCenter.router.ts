import { Hono } from 'hono';
import {
  createBuyingCenter, getBuyingCenters, getBuyingCenterById,
  updateBuyingCenter, deleteBuyingCenter,
} from './buyingCenter.controller';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware';

export const buyingCenterRouter = new Hono();

buyingCenterRouter.use('*', authMiddleware);

buyingCenterRouter.get('/', getBuyingCenters);
buyingCenterRouter.post('/', adminMiddleware, createBuyingCenter);
buyingCenterRouter.get('/:centerId', getBuyingCenterById);
buyingCenterRouter.put('/:centerId', adminMiddleware, updateBuyingCenter);
buyingCenterRouter.delete('/:centerId', adminMiddleware, deleteBuyingCenter);
