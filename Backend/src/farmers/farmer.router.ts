import { Hono } from 'hono';
import {
  createFarmer, getFarmers, getFarmerById, updateFarmer, deleteFarmer, setRiskFlag,
} from './farmer.controller.js';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware.js';

export const farmerRouter = new Hono();

farmerRouter.use('*', authMiddleware);

farmerRouter.get('/', getFarmers);
farmerRouter.post('/', createFarmer);
farmerRouter.get('/:farmerId', getFarmerById);
farmerRouter.put('/:farmerId', updateFarmer);
farmerRouter.delete('/:farmerId', adminMiddleware, deleteFarmer);
farmerRouter.patch('/:farmerId/risk-flag', adminMiddleware, setRiskFlag);
