import { z } from 'zod';

export const roleSchema = z.enum([
  'MASTER',
  'ADMIN',
  'WAITER',
  'KITCHEN',
  'CASHIER',
]);

export const createUserBodySchema = z.object({
  companyId: z.string().uuid().optional(),
  name: z.string().min(1),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  pin: z
    .string()
    .regex(/^\d{4}$/, 'PIN must contain exactly 4 numeric digits')
    .optional(),
  role: roleSchema.default('WAITER'),
});

export const userResponseSchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid().nullable(),
  name: z.string(),
  email: z.string().email().nullable(),
  pin: z.string().nullable(),
  role: roleSchema,
  active: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const createSessionBodySchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  companySlug: z.string().min(1).optional(),
  pin: z
    .string()
    .regex(/^\d{4}$/, 'PIN must contain exactly 4 numeric digits')
    .optional(),
});

export const sessionResponseSchema = z.object({
  token: z.string(),
  user: userResponseSchema,
});

export const userIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const updateUserStatusBodySchema = z.object({
  active: z.boolean(),
});

export type CreateUserInput = z.infer<typeof createUserBodySchema>;
export type UserResponse = z.infer<typeof userResponseSchema>;
export type CreateSessionInput = z.infer<typeof createSessionBodySchema>;
export type SessionResponse = z.infer<typeof sessionResponseSchema>;
export type UserIdParam = z.infer<typeof userIdParamSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusBodySchema>;
