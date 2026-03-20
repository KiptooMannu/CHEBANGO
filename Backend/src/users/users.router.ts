import { Hono } from 'hono';
import {
  getAllUsers, getUserById, updateUser,
  deactivateUser, activateUser, assignBuyingCenter, removeBuyingCenter,
} from './users.controller.js';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware.js';

export const usersRouter = new Hono();

// All users routes require admin access
usersRouter.use('*', authMiddleware, adminMiddleware);

usersRouter.get('/', getAllUsers);
usersRouter.get('/:userId', getUserById);
usersRouter.put('/:userId', updateUser);
usersRouter.patch('/:userId/deactivate', deactivateUser);
usersRouter.patch('/:userId/activate', activateUser);
usersRouter.post('/:userId/buying-centers', assignBuyingCenter);
usersRouter.delete('/:userId/buying-centers/:centerId', removeBuyingCenter);
