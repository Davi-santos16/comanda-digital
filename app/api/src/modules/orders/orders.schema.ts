import { z } from 'zod';
import {
  orderItemStatusSchema,
  tabResponseSchema,
  tabStatusSchema,
  tabTypeSchema,
} from '../tabs/tabs.schema';

export const orderTabIdParamSchema = z.object({
  tabId: z
    .string({ required_error: 'ID da comanda não informado.' })
    .uuid('ID da comanda inválido.'),
});

export const orderItemIdParamSchema = z.object({
  itemId: z
    .string({ required_error: 'ID do item não informado.' })
    .uuid('ID do item inválido.'),
});

export const orderItemInputSchema = z.object({
  productId: z
    .string({ required_error: 'Selecione um produto.' })
    .uuid('ID do produto inválido.'),
  quantity: z.coerce
    .number({ invalid_type_error: 'Informe uma quantidade válida.' })
    .int('A quantidade deve ser um número inteiro.')
    .positive('A quantidade deve ser de pelo menos 1 unidade.')
    .default(1),
  notes: z
    .string({ invalid_type_error: 'A observação deve ser um texto.' })
    .trim()
    .max(255, 'A observação pode ter no máximo 255 caracteres.')
    .nullable()
    .optional(),
  addonIds: z
    .array(z.string().uuid('ID do adicional inválido.'))
    .optional(),
  sendToKitchen: z
    .boolean({
      invalid_type_error:
        'O campo enviar para cozinha deve ser verdadeiro ou falso.',
    })
    .optional(),
});

export const addOrderItemsBodySchema = z.object({
  items: z
    .array(orderItemInputSchema, {
      required_error: 'Adicione pelo menos um item ao pedido.',
    })
    .min(1, 'Adicione pelo menos um item ao pedido.'),
});

export const listKitchenQueueQuerySchema = z.object({
  status: orderItemStatusSchema.optional(),
});

export const updateOrderItemStatusBodySchema = z.object({
  status: z.enum(['PENDING', 'PREPARING', 'READY', 'DELIVERED']),
});

export const batchUpdateOrderItemsStatusBodySchema = z.object({
  itemIds: z
    .array(z.string().uuid('ID de item inválido.'), {
      required_error: 'Selecione pelo menos um item.',
    })
    .min(1, 'Selecione pelo menos um item.'),
  status: z.enum(['PENDING', 'PREPARING', 'READY', 'DELIVERED'], {
    errorMap: () => ({ message: 'Status do item inválido.' }),
  }),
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
    customerPhone: z.string().nullable(),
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

