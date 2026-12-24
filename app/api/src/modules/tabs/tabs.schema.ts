import { z } from 'zod';

export const tabStatusSchema = z.enum(['OPEN', 'CLOSING', 'CLOSED', 'CANCELED']);
export const tabTypeSchema = z.enum(['TABLE', 'COUNTER', 'TAKEOUT']);
export const nonTableTabTypeSchema = z.enum(['COUNTER', 'TAKEOUT']);
export const orderItemStatusSchema = z.enum([
  'PENDING',
  'PREPARING',
  'READY',
  'DELIVERED',
  'CANCELED',
]);
export const tableStatusEnumSchema = z.enum(['FREE', 'OCCUPIED', 'CLOSING']);
export const paymentMethodSchema = z.enum(['PIX', 'CARD', 'CASH']);

export const listCounterTabsQuerySchema = z.object({
  type: z.enum(['ALL', 'COUNTER', 'TAKEOUT']).optional().default('ALL'),
});

export const tabIdParamSchema = z.object({
  id: z
    .string({ required_error: 'ID da comanda não informado.' })
    .uuid('ID da comanda inválido.'),
});

export const tabItemParamSchema = z.object({
  id: z
    .string({ required_error: 'ID da comanda não informado.' })
    .uuid('ID da comanda inválido.'),
  itemId: z
    .string({ required_error: 'ID do item não informado.' })
    .uuid('ID do item inválido.'),
});

export const openTabBodySchema = z.object({
  tableId: z
    .string({ required_error: 'Selecione uma mesa.' })
    .uuid('ID da mesa inválido.'),
});

export const counterSaleItemInputSchema = z.object({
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

export const splitPaymentInputSchema = z.object({
  method: paymentMethodSchema,
  amount: z.coerce
    .number({
      required_error: 'Informe o valor do pagamento.',
      invalid_type_error: 'Informe um valor de pagamento válido.',
    })
    .positive('O valor do pagamento deve ser maior que zero.'),
});

export const openCounterTabBodySchema = z
  .object({
    type: nonTableTabTypeSchema.default('COUNTER'),
    customerName: z
      .string({ invalid_type_error: 'O nome do cliente deve ser um texto.' })
      .trim()
      .max(120, 'O nome do cliente pode ter no máximo 120 caracteres.')
      .nullable()
      .optional(),
    customerPhone: z
      .string({ invalid_type_error: 'O telefone do cliente deve ser um texto.' })
      .trim()
      .max(30, 'O telefone do cliente pode ter no máximo 30 caracteres.')
      .nullable()
      .optional(),
    serviceFeeApplied: z
      .boolean({
        invalid_type_error:
          'O campo taxa de serviço deve ser verdadeiro ou falso.',
      })
      .default(false),
    items: z.array(counterSaleItemInputSchema).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.type === 'TAKEOUT' &&
      (!data.customerName || data.customerName.trim().length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customerName'],
        message:
          'Informe o nome do cliente (mínimo 2 caracteres) para pedidos de retirada.',
      });
    }
  });

export const updateTabCustomerBodySchema = z.object({
  type: nonTableTabTypeSchema.optional(),
  customerName: z
    .string({ invalid_type_error: 'O nome do cliente deve ser um texto.' })
    .trim()
    .max(120, 'O nome do cliente pode ter no máximo 120 caracteres.')
    .nullable()
    .optional(),
  customerPhone: z
    .string({ invalid_type_error: 'O telefone do cliente deve ser um texto.' })
    .trim()
    .max(30, 'O telefone do cliente pode ter no máximo 30 caracteres.')
    .nullable()
    .optional(),
});

export const transferTableBodySchema = z.object({
  targetTableId: z
    .string({ required_error: 'Selecione a mesa de destino.' })
    .uuid('ID da mesa de destino inválido.'),
});

export const createCounterSaleBodySchema = z
  .object({
    type: nonTableTabTypeSchema.default('COUNTER'),
    customerName: z
      .string({ invalid_type_error: 'O nome do cliente deve ser um texto.' })
      .trim()
      .max(120, 'O nome do cliente pode ter no máximo 120 caracteres.')
      .nullable()
      .optional(),
    customerPhone: z
      .string({ invalid_type_error: 'O telefone do cliente deve ser um texto.' })
      .trim()
      .max(30, 'O telefone do cliente pode ter no máximo 30 caracteres.')
      .nullable()
      .optional(),
    serviceFeeApplied: z
      .boolean({
        invalid_type_error:
          'O campo taxa de serviço deve ser verdadeiro ou falso.',
      })
      .default(false),
    discountPercent: z.coerce
      .number({
        invalid_type_error: 'Informe uma porcentagem de desconto válida.',
      })
      .min(0, 'O desconto não pode ser negativo.')
      .max(100, 'O desconto não pode ser maior que 100%.')
      .default(0),
    sendToKitchen: z
      .boolean({
        invalid_type_error:
          'O envio para cozinha deve ser verdadeiro ou falso.',
      })
      .default(true),
    paymentMethod: paymentMethodSchema.optional(),
    payments: z
      .array(splitPaymentInputSchema)
      .min(1, 'Informe pelo menos uma forma de pagamento.')
      .optional(),
    items: z
      .array(counterSaleItemInputSchema, {
        required_error: 'Adicione pelo menos um item ao pedido.',
      })
      .min(1, 'Adicione pelo menos um item ao pedido.'),
  })
  .superRefine((data, ctx) => {
    if (
      data.type === 'TAKEOUT' &&
      (!data.customerName || data.customerName.trim().length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customerName'],
        message:
          'Informe o nome do cliente (mínimo 2 caracteres) para pedidos de retirada.',
      });
    }
  });

export const closeTabBodySchema = z.object({
  paid: z
    .boolean({
      invalid_type_error: 'O campo pago deve ser verdadeiro ou falso.',
    })
    .default(true),
  paymentMethod: paymentMethodSchema.optional(),
  // Pagamento dividido: quando informado, a soma deve ser igual ao total da comanda
  payments: z
    .array(splitPaymentInputSchema)
    .min(1, 'Informe pelo menos uma forma de pagamento.')
    .optional(),
  serviceFeeApplied: z
    .boolean({
      invalid_type_error: 'O campo taxa de serviço deve ser verdadeiro ou falso.',
    })
    .optional(),
  discountPercent: z.coerce
    .number({
      invalid_type_error: 'Informe uma porcentagem de desconto válida.',
    })
    .min(0, 'O desconto não pode ser negativo.')
    .max(100, 'O desconto não pode ser maior que 100%.')
    .optional(),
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
    sendToKitchen: z.boolean().nullable().optional(),
    category: z
      .object({
        id: z.string().uuid(),
        name: z.string(),
        sendToKitchen: z.boolean(),
      })
      .optional(),
  }),
  goesToKitchen: z.boolean().optional(),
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
  customerPhone: z.string().nullable(),
  openedById: z.string().uuid().nullable(),
  closedById: z.string().uuid().nullable(),
  status: tabStatusSchema,
  serviceFeeApplied: z.boolean(),
  subtotal: z.number(),
  serviceFee: z.number(),
  discount: z.number(),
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
  customerPhone: z.string().nullable(),
  status: z.enum(['OPEN', 'CLOSING']),
  subtotal: z.number(),
  total: z.number(),
  openedAt: z.date(),
  openedByName: z.string().nullable(),
  itemsCount: z.number().int(),
  readyItemsCount: z.number().int(),
  kitchenPendingCount: z.number().int(),
});

export const cashierClosedTabSchema = z.object({
  id: z.string().uuid(),
  tabType: tabTypeSchema,
  tableNumber: z.number().int().nullable(),
  customerName: z.string().nullable(),
  customerPhone: z.string().nullable(),
  closedAt: z.date().nullable(),
  closedByName: z.string().nullable(),
  subtotal: z.number(),
  serviceFee: z.number(),
  discount: z.number(),
  total: z.number(),
  payments: z.array(
    z.object({
      id: z.string().uuid(),
      method: paymentMethodSchema,
      amount: z.number(),
    }),
  ),
});

export const cashMovementTypeSchema = z.enum(['SUPPLY', 'WITHDRAWAL']);
export const cashierSummaryScopeSchema = z.enum(['day', 'shift']);

export const cashierSummaryQuerySchema = z.object({
  scope: cashierSummaryScopeSchema.default('day'),
});

export const openCashSessionBodySchema = z.object({
  openingBalance: z.coerce
    .number({ invalid_type_error: 'Informe um fundo de troco válido.' })
    .min(0, 'O fundo de troco não pode ser negativo.')
    .default(0),
});

export const createCashMovementBodySchema = z.object({
  type: cashMovementTypeSchema,
  amount: z.coerce
    .number({
      required_error: 'Informe o valor da movimentação.',
      invalid_type_error: 'Informe um valor válido.',
    })
    .positive('O valor da movimentação deve ser maior que zero.'),
  description: z
    .string({ invalid_type_error: 'A descrição deve ser um texto.' })
    .trim()
    .max(200, 'A descrição pode ter no máximo 200 caracteres.')
    .nullable()
    .optional(),
});

export const closeCashSessionBodySchema = z.object({
  closingBalance: z.coerce
    .number({
      invalid_type_error: 'Informe um valor contado na gaveta válido.',
    })
    .min(0, 'O valor em gaveta não pode ser negativo.')
    .nullable()
    .optional(),
  closingNotes: z
    .string({ invalid_type_error: 'A observação deve ser um texto.' })
    .trim()
    .max(255, 'A observação pode ter no máximo 255 caracteres.')
    .nullable()
    .optional(),
});

export const cashMovementResponseSchema = z.object({
  id: z.string().uuid(),
  type: cashMovementTypeSchema,
  amount: z.number(),
  description: z.string().nullable(),
  createdAt: z.date(),
  createdByName: z.string().nullable(),
});

export const cashSessionResponseSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['OPEN', 'CLOSED']),
  openingBalance: z.number(),
  closingBalance: z.number().nullable(),
  closingNotes: z.string().nullable(),
  openedAt: z.date(),
  closedAt: z.date().nullable(),
  openedByName: z.string().nullable(),
  closedByName: z.string().nullable(),
  totalSupplies: z.number(),
  totalWithdrawals: z.number(),
  shiftTotalsByMethod: z.object({
    PIX: z.number(),
    CARD: z.number(),
    CASH: z.number(),
  }),
  shiftTotalReceived: z.number(),
  shiftClosedTabsCount: z.number().int(),
  expectedDrawerCash: z.number(),
  movements: z.array(cashMovementResponseSchema),
});

export const cashierSummaryResponseSchema = z.object({
  date: z.string(),
  scope: cashierSummaryScopeSchema,
  totalReceived: z.number(),
  closedTabsCount: z.number().int(),
  totalsByMethod: z.object({
    PIX: z.number(),
    CARD: z.number(),
    CASH: z.number(),
  }),
  closedTabs: z.array(cashierClosedTabSchema),
  activeSession: cashSessionResponseSchema.nullable(),
});

export type ListCounterTabsQuery = z.infer<typeof listCounterTabsQuerySchema>;
export type TabIdParam = z.infer<typeof tabIdParamSchema>;
export type TabItemParam = z.infer<typeof tabItemParamSchema>;
export type OpenTabInput = z.infer<typeof openTabBodySchema>;
export type TransferTableInput = z.infer<typeof transferTableBodySchema>;
export type OpenCounterTabInput = z.infer<typeof openCounterTabBodySchema>;
export type UpdateTabCustomerInput = z.infer<typeof updateTabCustomerBodySchema>;
export type CreateCounterSaleInput = z.infer<typeof createCounterSaleBodySchema>;
export type SplitPaymentInput = z.infer<typeof splitPaymentInputSchema>;
export type CloseTabInput = z.infer<typeof closeTabBodySchema>;
export type TabOrderItemResponse = z.infer<typeof tabOrderItemResponseSchema>;
export type TabResponse = z.infer<typeof tabResponseSchema>;
export type ActiveCounterTabSummary = z.infer<typeof activeCounterTabSummarySchema>;
export type CashierClosedTab = z.infer<typeof cashierClosedTabSchema>;
export type CashierSummaryScope = z.infer<typeof cashierSummaryScopeSchema>;
export type CashierSummaryQuery = z.infer<typeof cashierSummaryQuerySchema>;
export type OpenCashSessionInput = z.infer<typeof openCashSessionBodySchema>;
export type CreateCashMovementInput = z.infer<typeof createCashMovementBodySchema>;
export type CloseCashSessionInput = z.infer<typeof closeCashSessionBodySchema>;
export type CashMovementResponse = z.infer<typeof cashMovementResponseSchema>;
export type CashSessionResponse = z.infer<typeof cashSessionResponseSchema>;
export type CashierSummaryResponse = z.infer<typeof cashierSummaryResponseSchema>;
