import { z } from 'zod';

export const tabStatusSchema = z.enum(['OPEN', 'CLOSING', 'CLOSED', 'CANCELED']);
export const tabTypeSchema = z.enum(['TABLE', 'COUNTER']);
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

export const tabItemParamSchema = z.object({
  id: z.string().uuid(),
  itemId: z.string().uuid(),
});

export const openTabBodySchema = z.object({
  tableId: z.string().uuid(),
});

export const counterSaleItemInputSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce
    .number()
    .int()
    .positive('Quantity must be at least 1')
    .default(1),
  notes: z.string().trim().max(255).nullable().optional(),
});

export const splitPaymentInputSchema = z.object({
  method: paymentMethodSchema,
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
});

export const openCounterTabBodySchema = z.object({
  customerName: z.string().trim().max(120).nullable().optional(),
  serviceFeeApplied: z.boolean().default(false),
  items: z.array(counterSaleItemInputSchema).optional(),
});

export const createCounterSaleBodySchema = z.object({
  customerName: z.string().trim().max(120).nullable().optional(),
  serviceFeeApplied: z.boolean().default(false),
  sendToKitchen: z.boolean().default(true),
  paymentMethod: paymentMethodSchema.optional(),
  payments: z.array(splitPaymentInputSchema).min(1).optional(),
  items: z
    .array(counterSaleItemInputSchema)
    .min(1, 'At least one item must be provided'),
});

export const closeTabBodySchema = z.object({
  paid: z.boolean().default(true),
  paymentMethod: paymentMethodSchema.optional(),
  // Pagamento dividido: quando informado, a soma deve ser igual ao total da comanda
  payments: z.array(splitPaymentInputSchema).min(1).optional(),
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
  type: tabTypeSchema,
  tableId: z.string().uuid().nullable(),
  customerName: z.string().nullable(),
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
  table: z
    .object({
      id: z.string().uuid(),
      number: z.number().int(),
      status: tableStatusEnumSchema,
    })
    .nullable(),
  openedBy: z
    .object({
      id: z.string().uuid(),
      name: z.string(),
    })
    .nullable(),
  items: z.array(tabOrderItemResponseSchema),
});

export const activeCounterTabSummarySchema = z.object({
  id: z.string().uuid(),
  type: tabTypeSchema,
  customerName: z.string().nullable(),
  status: z.enum(['OPEN', 'CLOSING']),
  subtotal: z.number(),
  total: z.number(),
  openedAt: z.date(),
  openedByName: z.string().nullable(),
  itemsCount: z.number().int(),
});

export const cashierClosedTabSchema = z.object({
  id: z.string().uuid(),
  tabType: tabTypeSchema,
  tableNumber: z.number().int().nullable(),
  customerName: z.string().nullable(),
  closedAt: z.date().nullable(),
  closedByName: z.string().nullable(),
  subtotal: z.number(),
  serviceFee: z.number(),
  total: z.number(),
  payments: z.array(
    z.object({
      id: z.string().uuid(),
      method: paymentMethodSchema,
      amount: z.number(),
    }),
  ),
});

export const cashierSummaryResponseSchema = z.object({
  date: z.string(),
  totalReceived: z.number(),
  closedTabsCount: z.number().int(),
  totalsByMethod: z.object({
    PIX: z.number(),
    CARD: z.number(),
    CASH: z.number(),
  }),
  closedTabs: z.array(cashierClosedTabSchema),
});

export type TabIdParam = z.infer<typeof tabIdParamSchema>;
export type TabItemParam = z.infer<typeof tabItemParamSchema>;
export type OpenTabInput = z.infer<typeof openTabBodySchema>;
export type OpenCounterTabInput = z.infer<typeof openCounterTabBodySchema>;
export type CreateCounterSaleInput = z.infer<typeof createCounterSaleBodySchema>;
export type SplitPaymentInput = z.infer<typeof splitPaymentInputSchema>;
export type CloseTabInput = z.infer<typeof closeTabBodySchema>;
export type TabOrderItemResponse = z.infer<typeof tabOrderItemResponseSchema>;
export type TabResponse = z.infer<typeof tabResponseSchema>;
export type ActiveCounterTabSummary = z.infer<typeof activeCounterTabSummarySchema>;
export type CashierClosedTab = z.infer<typeof cashierClosedTabSchema>;
export type CashierSummaryResponse = z.infer<typeof cashierSummaryResponseSchema>;
