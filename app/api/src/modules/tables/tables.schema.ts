import { z } from 'zod';

export const tableStatusSchema = z.enum(['FREE', 'OCCUPIED', 'CLOSING']);

export const tableIdParamSchema = z.object({
  id: z
    .string({ required_error: 'ID da mesa não informado.' })
    .uuid('ID da mesa inválido.'),
});

export const createTableBodySchema = z.object({
  number: z.coerce
    .number({
      required_error: 'Informe o número da mesa.',
      invalid_type_error: 'Informe um número de mesa válido.',
    })
    .int('O número da mesa deve ser um número inteiro.')
    .positive('O número da mesa deve ser maior que zero.'),
  active: z
    .boolean({
      invalid_type_error: 'O campo ativo deve ser verdadeiro ou falso.',
    })
    .default(true),
});

export const batchCreateTablesBodySchema = z.object({
  startNumber: z.coerce
    .number({ invalid_type_error: 'Informe um número inicial válido.' })
    .int('O número inicial deve ser um número inteiro.')
    .positive('O número inicial deve ser maior que zero.')
    .default(1),
  endNumber: z.coerce
    .number({
      required_error: 'Informe o número final.',
      invalid_type_error: 'Informe um número final válido.',
    })
    .int('O número final deve ser um número inteiro.')
    .positive('O número final deve ser maior que zero.')
    .max(200, 'O número máximo permitido para criação em lote é 200.'),
});

export const updateTableBodySchema = z.object({
  number: z.coerce
    .number({ invalid_type_error: 'Informe um número de mesa válido.' })
    .int('O número da mesa deve ser um número inteiro.')
    .positive('O número da mesa deve ser maior que zero.')
    .optional(),
  status: tableStatusSchema.optional(),
  active: z
    .boolean({
      invalid_type_error: 'O campo ativo deve ser verdadeiro ou falso.',
    })
    .optional(),
});

export const updateTableActiveBodySchema = z.object({
  active: z.boolean().optional(),
});

export const listTablesQuerySchema = z.object({
  onlyActive: z.coerce.boolean().optional(),
  status: tableStatusSchema.optional(),
});

export const activeTabSummarySchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['OPEN', 'CLOSING']),
  subtotal: z.number(),
  total: z.number(),
  openedAt: z.date(),
  openedByName: z.string().nullable(),
  itemsCount: z.number().int(),
});

export const tableResponseSchema = z.object({
  id: z.string().uuid(),
  number: z.number().int(),
  qrToken: z.string(),
  status: tableStatusSchema,
  active: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
  activeTab: activeTabSummarySchema.nullable().optional(),
});

export const batchCreateTablesResponseSchema = z.object({
  createdCount: z.number().int(),
  skippedCount: z.number().int(),
  tables: z.array(tableResponseSchema),
});

export type TableIdParam = z.infer<typeof tableIdParamSchema>;
export type CreateTableInput = z.infer<typeof createTableBodySchema>;
export type BatchCreateTablesInput = z.infer<
  typeof batchCreateTablesBodySchema
>;
export type UpdateTableInput = z.infer<typeof updateTableBodySchema>;
export type UpdateTableActiveInput = z.infer<
  typeof updateTableActiveBodySchema
>;
export type ListTablesQuery = z.infer<typeof listTablesQuerySchema>;
export type ActiveTabSummary = z.infer<typeof activeTabSummarySchema>;
export type TableResponse = z.infer<typeof tableResponseSchema>;
export type BatchCreateTablesResponse = z.infer<
  typeof batchCreateTablesResponseSchema
>;
