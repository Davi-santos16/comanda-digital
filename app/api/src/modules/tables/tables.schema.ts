import { z } from 'zod';

export const tableStatusSchema = z.enum(['FREE', 'OCCUPIED', 'CLOSING']);

export const tableIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const createTableBodySchema = z.object({
  number: z.coerce
    .number()
    .int()
    .positive('Table number must be a positive integer'),
  active: z.boolean().default(true),
});

export const updateTableBodySchema = z.object({
  number: z.coerce
    .number()
    .int()
    .positive('Table number must be a positive integer')
    .optional(),
  status: tableStatusSchema.optional(),
  active: z.boolean().optional(),
});

export const updateTableActiveBodySchema = z.object({
  active: z.boolean().optional(),
});

export const listTablesQuerySchema = z.object({
  onlyActive: z.coerce.boolean().optional(),
  status: tableStatusSchema.optional(),
});

export const tableResponseSchema = z.object({
  id: z.string().uuid(),
  number: z.number().int(),
  status: tableStatusSchema,
  active: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type TableIdParam = z.infer<typeof tableIdParamSchema>;
export type CreateTableInput = z.infer<typeof createTableBodySchema>;
export type UpdateTableInput = z.infer<typeof updateTableBodySchema>;
export type UpdateTableActiveInput = z.infer<
  typeof updateTableActiveBodySchema
>;
export type ListTablesQuery = z.infer<typeof listTablesQuerySchema>;
export type TableResponse = z.infer<typeof tableResponseSchema>;
