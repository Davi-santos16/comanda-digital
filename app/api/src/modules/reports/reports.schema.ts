import { z } from 'zod';

export const dashboardPeriodSchema = z
  .enum(['today', '7d', '30d', 'all'])
  .default('7d');

export const getDashboardReportQuerySchema = z.object({
  period: dashboardPeriodSchema.optional().default('7d'),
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

export const dailySalesItemSchema = z.object({
  date: z.string(),
  label: z.string(),
  revenue: z.number(),
  salesCount: z.number().int(),
  itemsSold: z.number().int(),
});

export const recentSaleItemSchema = z.object({
  id: z.string().uuid(),
  tabType: z.enum(['TABLE', 'COUNTER']),
  tableNumber: z.number().int().nullable(),
  customerName: z.string().nullable(),
  waiterName: z.string().nullable(),
  closedByName: z.string().nullable(),
  paymentMethod: z.enum(['PIX', 'CARD', 'CASH']).nullable(),
  itemsCount: z.number().int(),
  subtotal: z.number(),
  serviceFee: z.number(),
  total: z.number(),
  closedAt: z.date().nullable(),
});

export const dashboardReportResponseSchema = z.object({
  period: dashboardPeriodSchema,
  summary: z.object({
    totalRevenue: z.number(),
    subtotalRevenue: z.number(),
    serviceFeeRevenue: z.number(),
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
