import { eq } from 'drizzle-orm';
import { db } from '../db/db.js';
import { extensionVisits } from '../db/schema.js';
import { InferSelectModel, InferInsertModel } from 'drizzle-orm';

// ✅ Types from schema
type ExtensionVisit = InferSelectModel<typeof extensionVisits>;
type NewExtensionVisit = InferInsertModel<typeof extensionVisits>;

// ✅ Create
export const createExtensionVisitService = async (
  data: NewExtensionVisit
): Promise<ExtensionVisit[]> => {
  return db.insert(extensionVisits).values(data).returning();
};

// ✅ Get All
export const getExtensionVisitsService = async (filters?: {
  farmerId?: number;
  officerId?: number;
  purpose?: string;
  followUpRequired?: boolean;
}): Promise<ExtensionVisit[]> => {
  const all = await db.query.extensionVisits.findMany({
    orderBy: (v, { desc }: any) => [desc(v.createdAt)],
    with: { farmer: true, officer: true },
  });

  if (!filters) return all;

  return all.filter((v: ExtensionVisit) => {
    if (filters.farmerId && v.farmerId !== filters.farmerId) return false;
    if (filters.officerId && v.officerId !== filters.officerId) return false;
    if (filters.purpose && v.purpose !== filters.purpose) return false;
    if (
      filters.followUpRequired !== undefined &&
      v.followUpRequired !== filters.followUpRequired
    )
      return false;

    return true;
  });
};

// ✅ Get By ID
export const getExtensionVisitByIdService = async (
  visitId: number
): Promise<ExtensionVisit | undefined> => {
  return db.query.extensionVisits.findFirst({
    where: eq(extensionVisits.visitId, visitId),
    with: { farmer: true, officer: true },
  });
};

// ✅ Update
export const updateExtensionVisitService = async (
  visitId: number,
  data: Partial<NewExtensionVisit>
): Promise<ExtensionVisit[]> => {
  return db
    .update(extensionVisits)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(extensionVisits.visitId, visitId))
    .returning();
};

// ✅ Delete
export const deleteExtensionVisitService = async (
  visitId: number
): Promise<ExtensionVisit[]> => {
  return db
    .delete(extensionVisits)
    .where(eq(extensionVisits.visitId, visitId))
    .returning();
};

// ✅ Complete Follow-up
export const completeFollowUpService = async (
  visitId: number,
  outcome: string
): Promise<ExtensionVisit[]> => {
  return db
    .update(extensionVisits)
    .set({
      followUpCompleted: true,
      followUpOutcome: outcome,
      updatedAt: new Date(),
    })
    .where(eq(extensionVisits.visitId, visitId))
    .returning();
};