import { z } from 'zod';

export const productIdParamSchema = z.object({
  id: z
    .string({ required_error: 'ID do produto não informado.' })
    .uuid('ID do produto inválido.'),
});

export const productAddonInputSchema = z.object({
  id: z.string().uuid('ID do adicional inválido.').optional(),
  name: z
    .string({
      required_error: 'Informe o nome do adicional.',
      invalid_type_error: 'O nome do adicional deve ser um texto.',
    })
    .trim()
    .min(1, 'Informe o nome do adicional.')
    .max(80, 'O nome do adicional pode ter no máximo 80 caracteres.'),
  price: z.coerce
    .number({
      required_error: 'Informe o preço do adicional.',
      invalid_type_error: 'Informe um preço válido para o adicional.',
    })
    .min(0, 'O preço do adicional não pode ser negativo.'),
  active: z
    .boolean({
      invalid_type_error: 'O status do adicional deve ser verdadeiro ou falso.',
    })
    .default(true),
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
  showInMenu: z
    .boolean({
      invalid_type_error:
        'O campo exibir no cardápio deve ser verdadeiro ou falso.',
    })
    .default(true),
  featured: z
    .boolean({
      invalid_type_error: 'O campo destaque deve ser verdadeiro ou falso.',
    })
    .default(false),
  sortOrder: z.coerce
    .number({ invalid_type_error: 'A ordem de exibição deve ser um número.' })
    .int('A ordem de exibição deve ser um número inteiro.')
    .default(0),
  addons: z.array(productAddonInputSchema).optional(),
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
  showInMenu: z
    .boolean({
      invalid_type_error:
        'O campo exibir no cardápio deve ser verdadeiro ou falso.',
    })
    .optional(),
  featured: z
    .boolean({
      invalid_type_error: 'O campo destaque deve ser verdadeiro ou falso.',
    })
    .optional(),
  sortOrder: z.coerce
    .number({ invalid_type_error: 'A ordem de exibição deve ser um número.' })
    .int('A ordem de exibição deve ser um número inteiro.')
    .optional(),
  addons: z.array(productAddonInputSchema).optional(),
});

export const updateProductAvailabilityBodySchema = z.object({
  available: z.boolean().optional(),
});

export const listProductsQuerySchema = z.object({
  categoryId: z.string().uuid('ID da categoria inválido.').optional(),
  onlyAvailable: z.coerce.boolean().optional(),
});

export const productAddonResponseSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  name: z.string(),
  price: z.number(),
  active: z.boolean(),
});

export const productResponseSchema = z.object({
  id: z.string().uuid(),
  categoryId: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  price: z.number(),
  imageUrl: z.string().nullable(),
  available: z.boolean(),
  sendToKitchen: z.boolean().nullable(),
  showInMenu: z.boolean(),
  featured: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: z.date(),
  updatedAt: z.date(),
  category: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
      sendToKitchen: z.boolean(),
    })
    .optional(),
  addons: z.array(productAddonResponseSchema),
});

export type ProductIdParam = z.infer<typeof productIdParamSchema>;
export type ProductAddonInput = z.infer<typeof productAddonInputSchema>;
export type CreateProductInput = z.infer<typeof createProductBodySchema>;
export type UpdateProductInput = z.infer<typeof updateProductBodySchema>;
export type UpdateProductAvailabilityInput = z.infer<
  typeof updateProductAvailabilityBodySchema
>;
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
export type ProductAddonResponse = z.infer<typeof productAddonResponseSchema>;
export type ProductResponse = z.infer<typeof productResponseSchema>;
