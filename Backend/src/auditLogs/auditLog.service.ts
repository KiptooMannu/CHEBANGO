import { eq, and, gte, lte } from 'drizzle-orm';
import { db } from '../db/db';
import { auditLogs } from '../db/schema';

export const createAuditLogService = async (data: {
  performedById?: number;
  action: 'login' | 'logout' | 'create' | 'update' | 'delete' | 'password_reset' | 'account_lock' | 'account_activate' | 'account_deactivate';
  tableName?: string;
  recordId?: string;
  previousValues?: object;
  newValues?: object;
  ipAddress?: string;
  userAgent?: string;
}) => {
  return db
    .insert(auditLogs)
    .values({
      ...data,
      previousValues: data.previousValues ? JSON.stringify(data.previousValues) : undefined,
      newValues: data.newValues ? JSON.stringify(data.newValues) : undefined,
    })
    .returning();
};

export const getAuditLogsService = async (filters?: {
  performedById?: number;
  action?: string;
  tableName?: string;
  startDate?: Date;
  endDate?: Date;
}) => {
  const all = await db.query.auditLogs.findMany({
    orderBy: (l, { desc }) => [desc(l.createdAt)],
    with: { performedBy: true },
  });
  if (!filters) return all;
  return all.filter((l) => {
    if (filters.performedById && l.performedById !== filters.performedById) return false;
    if (filters.action && l.action !== filters.action) return false;
    if (filters.tableName && l.tableName !== filters.tableName) return false;
    if (filters.startDate && l.createdAt && l.createdAt < filters.startDate) return false;
    if (filters.endDate && l.createdAt && l.createdAt > filters.endDate) return false;
    return true;
  });
};
