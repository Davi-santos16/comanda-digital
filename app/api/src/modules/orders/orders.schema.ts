import { z } from 'zod';
import { tabResponseSchema } from '../tabs/tabs.schema';

export const orderTabIdParamSchema = z.object({
  tabId: z.string().uuid(),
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

export { tabResponseSchema };

export type OrderTabIdParam = z.infer<typeof orderTabIdParamSchema>;
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;
export type AddOrderItemsInput = z.infer<typeof addOrderItemsBodySchema>;
