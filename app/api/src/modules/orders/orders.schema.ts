import { z } from 'zod';
import {
  orderItemStatusSchema,
  tabResponseSchema,
  tabStatusSchema,
  tabTypeSchema,
} from '../tabs/tabs.schema';

export const orderTabIdParamSchema = z.object({
  tabId: z.string().uuid(),
});

export const orderItemIdParamSchema = z.object({
  itemId: z.string().uuid(),
});

export const orderItemInputSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce
    .number()
    .int()
    .positive('Quantity must be at least 1')
    .default(1),
  notes: z.string().trim().max(255).nullable().optional(),
});

export const addOrderItemsBodySchema = z.object({
  items: z
    .array(orderItemInputSchema)
    .min(1, 'At least one item must be provided'),
});

export const listKitchenQueueQuerySchema = z.object({
  status: orderItemStatusSchema.optional(),
});

export const updateOrderItemStatusBodySchema = z.object({
  status: z.enum(['PENDING', 'PREPARING', 'READY', 'DELIVERED']),
});

export const batchUpdateOrderItemsStatusBodySchema = z.object({
  itemIds: z
    .array(z.string().uuid())
    .min(1, 'At least one item ID must be provided'),
  status: z.enum(['PENDING', 'PREPARING', 'READY', 'DELIVERED']),
});

export const kitchenOrderItemResponseSchema = z.object({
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
    category: z.object({
      id: z.string().uuid(),
      name: z.string(),
    }),
  }),
  waiter: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
    })
    .nullable(),
  tab: z.object({
    id: z.string().uuid(),
    type: tabTypeSchema,
    customerName: z.string().nullable(),
    status: tabStatusSchema,
    table: z
      .object({
        id: z.string().uuid(),
        number: z.number().int(),
      })
      .nullable(),
  }),
});

export { tabResponseSchema };

export type OrderTabIdParam = z.infer<typeof orderTabIdParamSchema>;
export type OrderItemIdParam = z.infer<typeof orderItemIdParamSchema>;
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;
export type AddOrderItemsInput = z.infer<typeof addOrderItemsBodySchema>;
export type ListKitchenQueueQuery = z.infer<typeof listKitchenQueueQuerySchema>;
export type UpdateOrderItemStatusInput = z.infer<
  typeof updateOrderItemStatusBodySchema
>;
export type BatchUpdateOrderItemsStatusInput = z.infer<
  typeof batchUpdateOrderItemsStatusBodySchema
>;
export type KitchenOrderItemResponse = z.infer<
  typeof kitchenOrderItemResponseSchema
>;

