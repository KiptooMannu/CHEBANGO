import { Hono } from 'hono';
import {
  createComplaint, getComplaints, getComplaintById,
  updateComplaint, deleteComplaint, addComment,
} from './complaint.controller';
import { authMiddleware, adminMiddleware } from '../middleware/authMiddleware.js';

export const complaintRouter = new Hono();

complaintRouter.use('*', authMiddleware);

complaintRouter.get('/', getComplaints);
complaintRouter.post('/', createComplaint);
complaintRouter.get('/:complaintId', getComplaintById);
complaintRouter.put('/:complaintId', updateComplaint);
complaintRouter.delete('/:complaintId', adminMiddleware, deleteComplaint);
complaintRouter.post('/:complaintId/comments', addComment);
