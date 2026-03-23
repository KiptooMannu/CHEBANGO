import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string(),
  newPassword: z.string().min(8).regex(/[A-Z]/, 'Must contain uppercase').regex(/[0-9]/, 'Must contain number'),
});

export const createUserSchema = z.object({
  fullName: z.string().min(3),
  email: z.string().email(),
  role: z.enum(['clerk', 'extension_officer', 'admin']),
  region: z.string().optional(),
  contactPhone: z.string().optional(),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string(),
});

export const resetPasswordParams = z.object({
  userId: z.string().regex(/^\d+$/).transform(Number),
});