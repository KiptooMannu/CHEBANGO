import { Context } from 'hono';
import { createAuditLogService, getAuditLogsService } from './auditLog.service.js';

export const getAuditLogs = async (c: Context) => {
  try {
    const { performedById, action, tableName, startDate, endDate } = c.req.query();
    const data = await getAuditLogsService({
      performedById: performedById ? Number(performedById) : undefined,
      action,
      tableName,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};
