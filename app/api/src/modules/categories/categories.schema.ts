import { z } from 'zod';

export const categoryIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const createCategoryBodySchema = z.object({
  name: z.string().min(1, 'Category name is required'),
  sortOrder: z.number().int().default(0),
  sendToKitchen: z.boolean().default(true),
  active: z.boolean().default(true),
});

export const updateCategoryBodySchema = z.object({
  name: z.string().min(1).optional(),
  sortOrder: z.number().int().optional(),
  sendToKitchen: z.boolean().optional(),
  active: z.boolean().optional(),
});

export const listCategoriesQuerySchema = z.object({
  onlyActive: z.coerce.boolean().optional(),
});

export const categoryResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  sortOrder: z.number().int(),
  sendToKitchen: z.boolean(),
  active: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type CategoryIdParam = z.infer<typeof categoryIdParamSchema>;
export type CreateCategoryInput = z.infer<typeof createCategoryBodySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategoryBodySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
export type CategoryResponse = z.infer<typeof categoryResponseSchema>;
