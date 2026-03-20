import { Context } from 'hono';
import {
  createComplaintService,
  getComplaintsService,
  getComplaintByIdService,
  updateComplaintService,
  deleteComplaintService,
  addCommentService,
} from './complaint.service.js';

export const createComplaint = async (c: Context) => {
  try {
    const data = await c.req.json();
    const loggedById = c.get('userId') as number;
    const [complaint] = await createComplaintService({ ...data, loggedById });
    return c.json(complaint, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const getComplaints = async (c: Context) => {
  try {
    const { farmerId, status, priority, issueType, assignedToId } = c.req.query();
    const data = await getComplaintsService({
      farmerId: farmerId ? Number(farmerId) : undefined,
      status,
      priority,
      issueType,
      assignedToId: assignedToId ? Number(assignedToId) : undefined,
    });
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
};

export const getComplaintById = async (c: Context) => {
  try {
    const complaintId = Number(c.req.param('complaintId'));
    const data = await getComplaintByIdService(complaintId);
    if (!data) return c.json({ error: 'Complaint not found' }, 404);
    return c.json(data, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const updateComplaint = async (c: Context) => {
  try {
    const complaintId = Number(c.req.param('complaintId'));
    const updates = await c.req.json();
    const existing = await getComplaintByIdService(complaintId);
    if (!existing) return c.json({ error: 'Complaint not found' }, 404);
    const [updated] = await updateComplaintService(complaintId, updates);
    return c.json(updated, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const deleteComplaint = async (c: Context) => {
  try {
    const complaintId = Number(c.req.param('complaintId'));
    const existing = await getComplaintByIdService(complaintId);
    if (!existing) return c.json({ error: 'Complaint not found' }, 404);
    await deleteComplaintService(complaintId);
    return c.json({ message: 'Complaint deleted' }, 200);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};

export const addComment = async (c: Context) => {
  try {
    const complaintId = Number(c.req.param('complaintId'));
    const authorId = c.get('userId') as number;
    const { comment } = await c.req.json();
    if (!comment) return c.json({ error: 'comment is required' }, 400);
    const [newComment] = await addCommentService(complaintId, authorId, comment);
    return c.json(newComment, 201);
  } catch (error: any) {
    return c.json({ error: error.message }, 400);
  }
};
