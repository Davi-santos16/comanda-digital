import { z } from 'zod';

export const categoryIdParamSchema = z.object({
  id: z
    .string({ required_error: 'ID da categoria não informado.' })
    .uuid('ID da categoria inválido.'),
});

export const createCategoryBodySchema = z.object({
  name: z
    .string({
      required_error: 'Informe o nome da categoria.',
      invalid_type_error: 'O nome da categoria deve ser um texto.',
    })
    .min(1, 'Informe o nome da categoria.'),
  sortOrder: z
    .number({ invalid_type_error: 'A ordem de exibição deve ser um número.' })
    .int('A ordem de exibição deve ser um número inteiro.')
    .default(0),
  sendToKitchen: z
    .boolean({
      invalid_type_error: 'O envio para cozinha deve ser verdadeiro ou falso.',
    })
    .default(true),
  showInMenu: z
    .boolean({
      invalid_type_error:
        'O campo exibir no cardápio deve ser verdadeiro ou falso.',
    })
    .default(true),
  active: z
    .boolean({
      invalid_type_error: 'O campo ativo deve ser verdadeiro ou falso.',
    })
    .default(true),
});

export const updateCategoryBodySchema = z.object({
  name: z
    .string({
      invalid_type_error: 'O nome da categoria deve ser um texto.',
    })
    .min(1, 'Informe o nome da categoria.')
    .optional(),
  sortOrder: z
    .number({ invalid_type_error: 'A ordem de exibição deve ser um número.' })
    .int('A ordem de exibição deve ser um número inteiro.')
    .optional(),
  sendToKitchen: z
    .boolean({
      invalid_type_error: 'O envio para cozinha deve ser verdadeiro ou falso.',
    })
    .optional(),
  showInMenu: z
    .boolean({
      invalid_type_error:
        'O campo exibir no cardápio deve ser verdadeiro ou falso.',
    })
    .optional(),
  active: z
    .boolean({
      invalid_type_error: 'O campo ativo deve ser verdadeiro ou falso.',
    })
    .optional(),
});

export const listCategoriesQuerySchema = z.object({
  onlyActive: z.coerce.boolean().optional(),
});

export const categoryResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  sortOrder: z.number().int(),
  sendToKitchen: z.boolean(),
  showInMenu: z.boolean(),
  active: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type CategoryIdParam = z.infer<typeof categoryIdParamSchema>;
export type CreateCategoryInput = z.infer<typeof createCategoryBodySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategoryBodySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
export type CategoryResponse = z.infer<typeof categoryResponseSchema>;
