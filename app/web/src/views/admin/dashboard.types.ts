import {
  IconCash,
  IconCreditCard,
  IconQrcode,
} from '@tabler/icons-react';
import { TabOriginType } from 'src/utils/tabOrigin';

export type DashboardPeriod = 'today' | '7d' | '30d' | 'all';

export interface TopProductItem {
  productId: string;
  productName: string;
  categoryName: string;
  unitPrice: number;
  quantitySold: number;
  totalRevenue: number;
  ordersCount: number;
  sharePercentage: number;
}

export interface CategorySalesItem {
  categoryId: string;
  categoryName: string;
  quantitySold: number;
  totalRevenue: number;
  percentage: number;
}

export interface PaymentMethodSalesItem {
  method: 'PIX' | 'CARD' | 'CASH';
  count: number;
  totalAmount: number;
  percentage: number;
}

export interface WaiterSalesItem {
  waiterId: string;
  waiterName: string;
  itemsSold: number;
  totalRevenue: number;
}

export interface DailySalesItem {
  date: string;
  label: string;
  revenue: number;
  salesCount: number;
  itemsSold: number;
}

export interface RecentSaleItem {
  id: string;
  tabType: TabOriginType;
  tableNumber: number | null;
  customerName: string | null;
  waiterName: string | null;
  closedByName: string | null;
  paymentMethod: 'PIX' | 'CARD' | 'CASH' | null;
  itemsCount: number;
  subtotal: number;
  serviceFee: number;
  discount?: number;
  total: number;
  closedAt: string | null;
}

export interface DashboardSummaryData {
  totalRevenue: number;
  subtotalRevenue: number;
  serviceFeeRevenue: number;
  discountRevenue?: number;
  salesCount: number;
  averageTicket: number;
  itemsSoldCount: number;
  canceledTabsCount: number;
}

export interface DashboardLiveOperationData {
  openTabsCount: number;
  closingTabsCount: number;
  openConsumptionTotal: number;
  occupiedTablesCount: number;
  totalActiveTablesCount: number;
}

export interface DashboardReportData {
  period: DashboardPeriod;
  summary: DashboardSummaryData;
  liveOperation: DashboardLiveOperationData;
  topProduct: TopProductItem | null;
  topProducts: TopProductItem[];
  salesByCategory: CategorySalesItem[];
  salesByPaymentMethod: PaymentMethodSalesItem[];
  salesByWaiter: WaiterSalesItem[];
  dailySales: DailySalesItem[];
  recentSales: RecentSaleItem[];
}

export const PERIOD_LABELS: Record<DashboardPeriod, string> = {
  today: 'Hoje',
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  all: 'Todo o período',
};

export const PAYMENT_METHOD_INFO: Record<
  'PIX' | 'CARD' | 'CASH',
  {
    label: string;
    color: 'success' | 'primary' | 'warning';
    icon: typeof IconQrcode;
  }
> = {
  PIX: { label: 'PIX', color: 'success', icon: IconQrcode },
  CARD: { label: 'Cartão', color: 'primary', icon: IconCreditCard },
  CASH: { label: 'Dinheiro', color: 'warning', icon: IconCash },
};

export function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
