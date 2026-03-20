import { Hono } from 'hono';
import {
  createDelivery, getDeliveries, getDeliveryById,
  updateDelivery, deleteDelivery, markDeliveryPaid,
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
