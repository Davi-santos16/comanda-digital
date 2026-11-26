import { z } from 'zod';

export const productIdParamSchema = z.object({
  id: z
    .string({ required_error: 'ID do produto não informado.' })
    .uuid('ID do produto inválido.'),
});

export const createProductBodySchema = z.object({
  categoryId: z
    .string({
      required_error: 'Selecione uma categoria.',
      invalid_type_error: 'ID da categoria inválido.',
    })
    .uuid('ID da categoria inválido.'),
  name: z
    .string({
      required_error: 'Informe o nome do produto.',
      invalid_type_error: 'O nome do produto deve ser um texto.',
    })
    .min(1, 'Informe o nome do produto.'),
  description: z
    .string({ invalid_type_error: 'A descrição deve ser um texto.' })
    .nullable()
    .optional(),
  price: z.coerce
    .number({
      required_error: 'Informe o preço do produto.',
      invalid_type_error: 'Informe um preço válido.',
    })
    .positive('O preço do produto deve ser maior que zero.'),
  available: z
    .boolean({
      invalid_type_error: 'O campo disponível deve ser verdadeiro ou falso.',
    })
    .default(true),
  sendToKitchen: z
    .boolean({
      invalid_type_error: 'O envio para cozinha deve ser verdadeiro ou falso.',
    })
    .nullable()
    .optional(),
});

export const updateProductBodySchema = z.object({
  categoryId: z
    .string({ invalid_type_error: 'ID da categoria inválido.' })
    .uuid('ID da categoria inválido.')
    .optional(),
  name: z
    .string({ invalid_type_error: 'O nome do produto deve ser um texto.' })
    .min(1, 'Informe o nome do produto.')
    .optional(),
  description: z
    .string({ invalid_type_error: 'A descrição deve ser um texto.' })
    .nullable()
    .optional(),
  price: z.coerce
    .number({ invalid_type_error: 'Informe um preço válido.' })
    .positive('O preço do produto deve ser maior que zero.')
    .optional(),
  available: z
    .boolean({
      invalid_type_error: 'O campo disponível deve ser verdadeiro ou falso.',
    })
    .optional(),
  sendToKitchen: z
    .boolean({
      invalid_type_error: 'O envio para cozinha deve ser verdadeiro ou falso.',
    })
    .nullable()
    .optional(),
});

export const updateProductAvailabilityBodySchema = z.object({
  available: z.boolean().optional(),
});

export const listProductsQuerySchema = z.object({
  categoryId: z.string().uuid('ID da categoria inválido.').optional(),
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
