import { z } from 'zod';

export const dashboardPeriodSchema = z
  .enum(['today', '7d', '30d', 'all'])
  .default('7d');

export const getDashboardReportQuerySchema = z.object({
  period: dashboardPeriodSchema.optional().default('7d'),
});

export const salesTabTypeFilterSchema = z
  .enum(['ALL', 'TABLE', 'COUNTER', 'TAKEOUT'])
  .default('ALL');

export const salesPaymentMethodFilterSchema = z
  .enum(['ALL', 'PIX', 'CARD', 'CASH'])
  .default('ALL');

export const salesSortBySchema = z
  .enum(['closedAt_desc', 'closedAt_asc', 'total_desc', 'total_asc'])
  .default('closedAt_desc');

export const getSalesHistoryQuerySchema = z.object({
  period: dashboardPeriodSchema.optional().default('7d'),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(5).max(100).optional().default(10),
  search: z.string().trim().max(100).optional(),
  tabType: salesTabTypeFilterSchema.optional().default('ALL'),
  paymentMethod: salesPaymentMethodFilterSchema.optional().default('ALL'),
  sortBy: salesSortBySchema.optional().default('closedAt_desc'),
});

export const exportReportPeriodSchema = z
  .enum(['today', '7d', '30d', 'month', 'all', 'custom'])
  .default('7d');

export const getCustomReportQuerySchema = z.object({
  period: exportReportPeriodSchema.optional().default('7d'),
  startDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de data inválido (use YYYY-MM-DD)')
    .optional(),
  endDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de data inválido (use YYYY-MM-DD)')
    .optional(),
  waiterId: z.string().trim().max(100).optional().default('ALL'),
  tabType: salesTabTypeFilterSchema.optional().default('ALL'),
  paymentMethod: salesPaymentMethodFilterSchema.optional().default('ALL'),
  categoryId: z.string().trim().max(100).optional().default('ALL'),
  includeSalesList: z.coerce.boolean().optional().default(true),
});

export const topProductItemSchema = z.object({
  productId: z.string().uuid(),
  productName: z.string(),
  categoryName: z.string(),
  unitPrice: z.number(),
  quantitySold: z.number().int(),
  totalRevenue: z.number(),
  ordersCount: z.number().int(),
  sharePercentage: z.number(),
});

export const categorySalesItemSchema = z.object({
  categoryId: z.string().uuid(),
  categoryName: z.string(),
  quantitySold: z.number().int(),
  totalRevenue: z.number(),
  percentage: z.number(),
});

export const paymentMethodSalesItemSchema = z.object({
  method: z.enum(['PIX', 'CARD', 'CASH']),
  count: z.number().int(),
  totalAmount: z.number(),
  percentage: z.number(),
});

export const waiterSalesItemSchema = z.object({
  waiterId: z.string(),
  waiterName: z.string(),
  itemsSold: z.number().int(),
  totalRevenue: z.number(),
});

export const waiterReportItemSchema = z.object({
  waiterId: z.string(),
  waiterName: z.string(),
  tabsCount: z.number().int(),
  itemsSold: z.number().int(),
  subtotalRevenue: z.number(),
  serviceFeeGenerated: z.number(),
  totalRevenue: z.number(),
  averageTicket: z.number(),
  sharePercentage: z.number(),
});

export const dailySalesItemSchema = z.object({
  date: z.string(),
  label: z.string(),
  revenue: z.number(),
  salesCount: z.number().int(),
  itemsSold: z.number().int(),
});

export const recentSaleItemSchema = z.object({
  id: z.string().uuid(),
  tabType: z.enum(['TABLE', 'COUNTER', 'TAKEOUT']),
  tableNumber: z.number().int().nullable(),
  customerName: z.string().nullable(),
  waiterName: z.string().nullable(),
  closedByName: z.string().nullable(),
  paymentMethod: z.enum(['PIX', 'CARD', 'CASH']).nullable(),
  itemsCount: z.number().int(),
  subtotal: z.number(),
  serviceFee: z.number(),
  discount: z.number(),
  total: z.number(),
  closedAt: z.date().nullable(),
});

export const cashSessionReportItemSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['OPEN', 'CLOSED']),
  openedAt: z.date(),
  closedAt: z.date().nullable(),
  openedByName: z.string().nullable(),
  closedByName: z.string().nullable(),
  openingBalance: z.number(),
  cashSales: z.number(),
  totalSupplies: z.number(),
  totalWithdrawals: z.number(),
  expectedDrawerCash: z.number(),
  closingBalance: z.number().nullable(),
  difference: z.number().nullable(),
  closingNotes: z.string().nullable(),
});

export const paginatedSalesResponseSchema = z.object({
  items: z.array(recentSaleItemSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  totalPages: z.number().int(),
});

export const filterOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
});

export const customReportResponseSchema = z.object({
  companyName: z.string(),
  generatedAt: z.date(),
  period: exportReportPeriodSchema,
  periodLabel: z.string(),
  summary: z.object({
    totalRevenue: z.number(),
    subtotalRevenue: z.number(),
    serviceFeeRevenue: z.number(),
    discountRevenue: z.number(),
    salesCount: z.number().int(),
    averageTicket: z.number(),
    itemsSoldCount: z.number().int(),
    canceledTabsCount: z.number().int(),
  }),
  waiters: z.array(waiterReportItemSchema),
  topProducts: z.array(topProductItemSchema),
  salesByCategory: z.array(categorySalesItemSchema),
  salesByPaymentMethod: z.array(paymentMethodSalesItemSchema),
  dailySales: z.array(dailySalesItemSchema),
  sales: z.array(recentSaleItemSchema),
  cashSessions: z.array(cashSessionReportItemSchema),
  availableFilters: z.object({
    waiters: z.array(filterOptionSchema),
    categories: z.array(filterOptionSchema),
  }),
});

export const dashboardReportResponseSchema = z.object({
  period: dashboardPeriodSchema,
  summary: z.object({
    totalRevenue: z.number(),
    subtotalRevenue: z.number(),
    serviceFeeRevenue: z.number(),
    discountRevenue: z.number(),
    salesCount: z.number().int(),
    averageTicket: z.number(),
    itemsSoldCount: z.number().int(),
    canceledTabsCount: z.number().int(),
  }),
  liveOperation: z.object({
    openTabsCount: z.number().int(),
    closingTabsCount: z.number().int(),
    openConsumptionTotal: z.number(),
    occupiedTablesCount: z.number().int(),
    totalActiveTablesCount: z.number().int(),
  }),
  topProduct: topProductItemSchema.nullable(),
  topProducts: z.array(topProductItemSchema),
  salesByCategory: z.array(categorySalesItemSchema),
  salesByPaymentMethod: z.array(paymentMethodSalesItemSchema),
  salesByWaiter: z.array(waiterSalesItemSchema),
  dailySales: z.array(dailySalesItemSchema),
  recentSales: z.array(recentSaleItemSchema),
});

export type DashboardPeriod = z.infer<typeof dashboardPeriodSchema>;
export type GetDashboardReportQuery = z.infer<
  typeof getDashboardReportQuerySchema
>;
export type DashboardReportResponse = z.infer<
  typeof dashboardReportResponseSchema
>;
export type SalesTabTypeFilter = z.infer<typeof salesTabTypeFilterSchema>;
export type SalesPaymentMethodFilter = z.infer<
  typeof salesPaymentMethodFilterSchema
>;
export type SalesSortBy = z.infer<typeof salesSortBySchema>;
export type GetSalesHistoryQuery = z.infer<typeof getSalesHistoryQuerySchema>;
export type PaginatedSalesResponse = z.infer<
  typeof paginatedSalesResponseSchema
>;
export type ExportReportPeriod = z.infer<typeof exportReportPeriodSchema>;
export type GetCustomReportQuery = z.infer<typeof getCustomReportQuerySchema>;
export type WaiterReportItem = z.infer<typeof waiterReportItemSchema>;
export type CashSessionReportItem = z.infer<typeof cashSessionReportItemSchema>;
export type CustomReportResponse = z.infer<typeof customReportResponseSchema>;
