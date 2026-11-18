import { z } from 'zod';

export const companyIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const createCompanyBodySchema = z.object({
  name: z.string().min(1, 'Company name is required'),
  slug: z
    .string()
    .min(2, 'Slug must have at least 2 characters')
    .regex(
      /^[a-z0-9-]+$/,
      'Slug must contain only lowercase letters, numbers, and hyphens',
    ),
  active: z.boolean().default(true),
  adminName: z.string().min(1).optional(),
  adminEmail: z.string().email().optional(),
  adminPassword: z.string().min(6).optional(),
});

export const updateCompanyStatusBodySchema = z.object({
  active: z.boolean(),
});

export const companyResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  active: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type CompanyIdParam = z.infer<typeof companyIdParamSchema>;
export type CreateCompanyInput = z.infer<typeof createCompanyBodySchema>;
export type UpdateCompanyStatusInput = z.infer<
  typeof updateCompanyStatusBodySchema
>;
export type CompanyResponse = z.infer<typeof companyResponseSchema>;
