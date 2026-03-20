import { eq } from 'drizzle-orm';
import { db } from '../db/db';
import { complaints, complaintComments } from '../db/schema';

export const createComplaintService = async (data: any) => {
  return db.insert(complaints).values(data).returning();
};

export const getComplaintsService = async (filters?: {
  farmerId?: number;
  status?: string;
  priority?: string;
  issueType?: string;
  assignedToId?: number;
}) => {
  const all = await db.query.complaints.findMany({
    orderBy: (c, { desc }) => [desc(c.createdAt)],
    with: { farmer: true, loggedBy: true, assignedTo: true, comments: true },
  });
  if (!filters) return all;
  return all.filter((c) => {
    if (filters.farmerId && c.farmerId !== filters.farmerId) return false;
    if (filters.status && c.status !== filters.status) return false;
    if (filters.priority && c.priority !== filters.priority) return false;
    if (filters.issueType && c.issueType !== filters.issueType) return false;
    if (filters.assignedToId && c.assignedToId !== filters.assignedToId) return false;
    return true;
  });
};

export const getComplaintByIdService = async (complaintId: number) => {
  return db.query.complaints.findFirst({
    where: eq(complaints.complaintId, complaintId),
    with: { farmer: true, loggedBy: true, assignedTo: true, comments: { with: { author: true } } },
  });
};

export const updateComplaintService = async (complaintId: number, data: any) => {
  // Auto-set resolvedAt if transitioning to resolved/closed
  const extra: Record<string, any> = {};
  if (data.status === 'resolved' || data.status === 'closed') {
    extra.resolvedAt = new Date();
  }
  return db
    .update(complaints)
    .set({ ...data, ...extra, updatedAt: new Date() })
    .where(eq(complaints.complaintId, complaintId))
    .returning();
};

export const deleteComplaintService = async (complaintId: number) => {
  return db.delete(complaints).where(eq(complaints.complaintId, complaintId)).returning();
};

export const addCommentService = async (complaintId: number, authorId: number, comment: string) => {
  return db.insert(complaintComments).values({ complaintId, authorId, comment }).returning();
};
