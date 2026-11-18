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

export const batchCreateTablesBodySchema = z.object({
  startNumber: z.coerce
    .number()
    .int()
    .positive('Start number must be a positive integer')
    .default(1),
  endNumber: z.coerce
    .number()
    .int()
    .positive('End number must be a positive integer')
    .max(200, 'Maximum table number in batch is 200'),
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
