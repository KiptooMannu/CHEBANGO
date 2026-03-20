import { Hono } from 'hono';
import { getAuditLogs } from './auditLog.controller';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware';

export const auditLogRouter = new Hono();

// Audit logs are admin-only, read-only
auditLogRouter.use('*', authMiddleware, adminMiddleware);
auditLogRouter.get('/', getAuditLogs);
