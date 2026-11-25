import { z } from 'zod';

export const productIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const createProductBodySchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().min(1, 'Product name is required'),
  description: z.string().nullable().optional(),
  price: z.coerce.number().positive('Price must be greater than zero'),
  available: z.boolean().default(true),
  sendToKitchen: z.boolean().nullable().optional(),
});

export const updateProductBodySchema = z.object({
  categoryId: z.string().uuid().optional(),
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  price: z.coerce.number().positive('Price must be greater than zero').optional(),
  available: z.boolean().optional(),
  sendToKitchen: z.boolean().nullable().optional(),
});

export const updateProductAvailabilityBodySchema = z.object({
  available: z.boolean().optional(),
});

export const listProductsQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
  onlyAvailable: z.coerce.boolean().optional(),
});

export const productResponseSchema = z.object({
  id: z.string().uuid(),
  categoryId: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  price: z.number(),
  available: z.boolean(),
  sendToKitchen: z.boolean().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  category: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
      sendToKitchen: z.boolean(),
    })
    .optional(),
});

export type ProductIdParam = z.infer<typeof productIdParamSchema>;
export type CreateProductInput = z.infer<typeof createProductBodySchema>;
export type UpdateProductInput = z.infer<typeof updateProductBodySchema>;
export type UpdateProductAvailabilityInput = z.infer<
  typeof updateProductAvailabilityBodySchema
>;
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
export type ProductResponse = z.infer<typeof productResponseSchema>;
