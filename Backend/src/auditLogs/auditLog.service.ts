import { db } from '../db/db.js';
import { auditLogs } from '../db/schema.js';
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';

type AuditLog = InferSelectModel<typeof auditLogs>;
type NewAuditLog = InferInsertModel<typeof auditLogs>;

export const createAuditLogService = async (
  data: {
    performedById?: number;
    action:
    | 'login'
    | 'logout'
    | 'create'
    | 'update'
    | 'delete'
    | 'password_reset'
    | 'account_lock'
    | 'account_activate'
    | 'account_deactivate';
    tableName?: string;
    recordId?: string;
    previousValues?: unknown;
    newValues?: unknown;
    ipAddress?: string;
    userAgent?: string;
  }
): Promise<AuditLog[]> => {
  return db
    .insert(auditLogs)
    .values({
      ...data,
      previousValues: data.previousValues
        ? JSON.stringify(data.previousValues)
        : undefined,
      newValues: data.newValues
        ? JSON.stringify(data.newValues)
        : undefined,
    })
    .returning();
};

export const getAuditLogsService = async (filters?: {
  performedById?: number;
  action?: string;
  tableName?: string;
  startDate?: Date;
  endDate?: Date;
}): Promise<AuditLog[]> => {
  const all = await db.query.auditLogs.findMany({
    orderBy: (l, { desc }: any) => [desc(l.createdAt)],
    with: { performedBy: true },
  });

  if (!filters) return all;

  return all.filter((l: AuditLog) => {
    if (
      filters.performedById &&
      l.performedById !== filters.performedById
    )
      return false;

    if (filters.action && l.action !== filters.action) return false;

    if (filters.tableName && l.tableName !== filters.tableName)
      return false;

    if (
      filters.startDate &&
      l.createdAt &&
      l.createdAt < filters.startDate
    )
      return false;

    if (filters.endDate && l.createdAt && l.createdAt > filters.endDate)
      return false;

    return true;
  });
};