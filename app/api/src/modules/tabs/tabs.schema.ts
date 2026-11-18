import { z } from 'zod';

export const tabStatusSchema = z.enum(['OPEN', 'CLOSING', 'CLOSED', 'CANCELED']);
export const orderItemStatusSchema = z.enum([
  'PENDING',
  'PREPARING',
  'READY',
  'DELIVERED',
  'CANCELED',
]);
export const tableStatusEnumSchema = z.enum(['FREE', 'OCCUPIED', 'CLOSING']);
export const paymentMethodSchema = z.enum(['PIX', 'CARD', 'CASH']);

export const tabIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const openTabBodySchema = z.object({
  tableId: z.string().uuid(),
});

export const closeTabBodySchema = z.object({
  paid: z.boolean().default(true),
  paymentMethod: paymentMethodSchema.optional(),
  serviceFeeApplied: z.boolean().optional(),
});

export const tabOrderItemResponseSchema = z.object({
  id: z.string().uuid(),
  tabId: z.string().uuid(),
  productId: z.string().uuid(),
  waiterId: z.string().uuid().nullable(),
  quantity: z.number().int(),
  unitPrice: z.number(),
  notes: z.string().nullable(),
  status: orderItemStatusSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
  product: z.object({
    id: z.string().uuid(),
    name: z.string(),
  }),
  waiter: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
    })
    .nullable(),
});

export const tabResponseSchema = z.object({
  id: z.string().uuid(),
  tableId: z.string().uuid(),
  openedById: z.string().uuid().nullable(),
  closedById: z.string().uuid().nullable(),
  status: tabStatusSchema,
  serviceFeeApplied: z.boolean(),
  subtotal: z.number(),
  serviceFee: z.number(),
  total: z.number(),
  openedAt: z.date(),
  closedAt: z.date().nullable(),
  updatedAt: z.date(),
  table: z.object({
    id: z.string().uuid(),
    number: z.number().int(),
    status: tableStatusEnumSchema,
  }),
  openedBy: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
    })
    .nullable(),
  items: z.array(tabOrderItemResponseSchema),
});

export type TabIdParam = z.infer<typeof tabIdParamSchema>;
export type OpenTabInput = z.infer<typeof openTabBodySchema>;
export type CloseTabInput = z.infer<typeof closeTabBodySchema>;
export type TabOrderItemResponse = z.infer<typeof tabOrderItemResponseSchema>;
export type TabResponse = z.infer<typeof tabResponseSchema>;
