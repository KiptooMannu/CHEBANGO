import { Hono } from 'hono';
import {
  createDelivery,
  getDeliveries,
  getDeliveryById,
  updateDelivery,
  deleteDelivery,
  markDeliveryPaid,
  getDailyDeliveries,
  getFarmerSummary,
} from './delivery.controller.js';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware.js';

export const deliveryRouter = new Hono();

deliveryRouter.use('*', authMiddleware);

deliveryRouter.get('/', getDeliveries);
deliveryRouter.post('/', createDelivery);
deliveryRouter.get('/:deliveryId', getDeliveryById);
deliveryRouter.put('/:deliveryId', updateDelivery);
deliveryRouter.delete('/:deliveryId', adminMiddleware, deleteDelivery);
deliveryRouter.patch('/:deliveryId/mark-paid', markDeliveryPaid);

// NEW: Daily aggregated deliveries for a farmer (query: ?farmerId=123&year=2026&month=3)
deliveryRouter.get('/daily', getDailyDeliveries);

// NEW: Monthly summary for a farmer (path: /api/deliveries/farmers/:farmerId/summary?year=2026)
deliveryRouter.get('/farmers/:farmerId/summary', getFarmerSummary);