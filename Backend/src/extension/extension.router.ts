import { Hono } from 'hono';
import {
  createExtensionVisit, getExtensionVisits, getExtensionVisitById,
  updateExtensionVisit, deleteExtensionVisit, completeFollowUp,
} from './extension.controller.js';
import { authMiddleware, adminOrOfficerMiddleware } from '../middleware/authMiddleware.js';

export const extensionRouter = new Hono();

extensionRouter.use('*', authMiddleware);

extensionRouter.get('/', getExtensionVisits);
extensionRouter.post('/', adminOrOfficerMiddleware, createExtensionVisit);
extensionRouter.get('/:visitId', getExtensionVisitById);
extensionRouter.put('/:visitId', adminOrOfficerMiddleware, updateExtensionVisit);
extensionRouter.delete('/:visitId', adminOrOfficerMiddleware, deleteExtensionVisit);
extensionRouter.patch('/:visitId/complete-follow-up', adminOrOfficerMiddleware, completeFollowUp);
