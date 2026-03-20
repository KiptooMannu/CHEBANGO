import { eq } from 'drizzle-orm';
import { db } from '../db/db';
import { extensionVisits } from '../db/schema';

export const createExtensionVisitService = async (data: any) => {
  return db.insert(extensionVisits).values(data).returning();
};

export const getExtensionVisitsService = async (filters?: {
  farmerId?: number;
  officerId?: number;
  purpose?: string;
  followUpRequired?: boolean;
}) => {
  const all = await db.query.extensionVisits.findMany({
    orderBy: (v, { desc }) => [desc(v.createdAt)],
    with: { farmer: true, officer: true },
  });
  if (!filters) return all;
  return all.filter((v) => {
    if (filters.farmerId && v.farmerId !== filters.farmerId) return false;
    if (filters.officerId && v.officerId !== filters.officerId) return false;
    if (filters.purpose && v.purpose !== filters.purpose) return false;
    if (filters.followUpRequired !== undefined && v.followUpRequired !== filters.followUpRequired) return false;
    return true;
  });
};

export const getExtensionVisitByIdService = async (visitId: number) => {
  return db.query.extensionVisits.findFirst({
    where: eq(extensionVisits.visitId, visitId),
    with: { farmer: true, officer: true },
  });
};

export const updateExtensionVisitService = async (visitId: number, data: any) => {
  return db
    .update(extensionVisits)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(extensionVisits.visitId, visitId))
    .returning();
};

export const deleteExtensionVisitService = async (visitId: number) => {
  return db.delete(extensionVisits).where(eq(extensionVisits.visitId, visitId)).returning();
};

export const completeFollowUpService = async (visitId: number, outcome: string) => {
  return db
    .update(extensionVisits)
    .set({ followUpCompleted: true, followUpOutcome: outcome, updatedAt: new Date() })
    .where(eq(extensionVisits.visitId, visitId))
    .returning();
};
