import { Hono } from 'hono';
import { getAuditLogs } from './auditLog.controller.js';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware.js';

export const auditLogRouter = new Hono();

// Audit logs are admin-only, read-only
auditLogRouter.use('*', authMiddleware, adminMiddleware);
auditLogRouter.get('/', getAuditLogs);
