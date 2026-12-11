import {
  CategorySalesItem,
  DailySalesItem,
  DashboardSummaryData,
  PaymentMethodSalesItem,
  RecentSaleItem,
  TopProductItem,
} from '../dashboard.types';

export type ExportReportPeriod =
  | 'today'
  | '7d'
  | '30d'
  | 'month'
  | 'all'
  | 'custom';

export type ReportTabKey =
  | 'FINANCIAL'
  | 'WAITERS'
  | 'PRODUCTS'
  | 'CASH_SESSIONS';

export type SalesOriginFilter = 'ALL' | 'TABLE' | 'COUNTER' | 'TAKEOUT';
export type SalesPaymentFilter = 'ALL' | 'PIX' | 'CARD' | 'CASH';

export interface WaiterReportItem {
  waiterId: string;
  waiterName: string;
  tabsCount: number;
  itemsSold: number;
  subtotalRevenue: number;
  serviceFeeGenerated: number;
  totalRevenue: number;
  averageTicket: number;
  sharePercentage: number;
}

export interface WaiterReportEnrichedItem extends WaiterReportItem {
  rank: number;
  customCommissionRate: number;
  customCommissionAmount: number;
}

export interface CashSessionReportItem {
  id: string;
  status: 'OPEN' | 'CLOSED';
  openedAt: string;
  closedAt: string | null;
  openedByName: string | null;
  closedByName: string | null;
  openingBalance: number;
  cashSales: number;
  totalSupplies: number;
  totalWithdrawals: number;
  expectedDrawerCash: number;
  closingBalance: number | null;
  difference: number | null;
  closingNotes: string | null;
}

export interface FilterOptionItem {
  id: string;
  name: string;
}

export interface CustomReportData {
  companyName: string;
  generatedAt: string;
  period: ExportReportPeriod;
  periodLabel: string;
  summary: DashboardSummaryData;
  waiters: WaiterReportItem[];
  topProducts: TopProductItem[];
  salesByCategory: CategorySalesItem[];
  salesByPaymentMethod: PaymentMethodSalesItem[];
  dailySales: DailySalesItem[];
  sales: RecentSaleItem[];
  cashSessions: CashSessionReportItem[];
  availableFilters: {
    waiters: FilterOptionItem[];
    categories: FilterOptionItem[];
  };
}

export interface SimpleReportFilters {
  activeTab: ReportTabKey;
  period: ExportReportPeriod;
  startDate: string;
  endDate: string;
  waiterId: string;
  tabType: SalesOriginFilter;
  commissionPercent: number;
}

export type PdfOrientation = 'portrait' | 'landscape';
export type CsvDelimiter = ';' | ',';
export type CsvNumberFormat = 'pt-BR' | 'iso';
export type ColumnAlignment = 'left' | 'center' | 'right';

export interface ExportColumnDef<T> {
  id: string;
  label: string;
  align: ColumnAlignment;
  widthWeight: number;
  renderText: (row: T) => string;
  renderCsvValue: (row: T, numberFormat: CsvNumberFormat) => string | number;
}

export interface ExportTableSection {
  key: string;
  title: string;
  subtitle?: string;
  headers: Array<{
    id: string;
    label: string;
    align: ColumnAlignment;
    widthWeight: number;
  }>;
  rows: string[][];
  csvRows: Array<Array<string | number>>;
  totalsRow?: string[];
  csvTotalsRow?: Array<string | number>;
}

export interface PreparedReportDocument {
  companyName: string;
  title: string;
  subtitle: string;
  periodLabel: string;
  appliedFiltersLabel: string;
  generatedAtLabel: string;
  notes: string;
  orientation: PdfOrientation;
  includeCompanyHeader: boolean;
  includeSummaryCards: boolean;
  includeTotalsRow: boolean;
  summaryMetrics: Array<{ label: string; value: string }>;
  sections: ExportTableSection[];
  filenameBase: string;
}

export const REPORT_TAB_INFO: Record<
  ReportTabKey,
  {
    shortLabel: string;
    docTitle: string;
    description: string;
  }
> = {
  FINANCIAL: {
    shortLabel: 'Financeiro e Vendas',
    docTitle: 'Relatório Financeiro e de Vendas',
    description:
      'Recebimentos por forma de pagamento, evolução diária e extrato das comandas pagas.',
  },
  WAITERS: {
    shortLabel: 'Garçons e Comissões',
    docTitle: 'Relatório de Vendas e Comissões por Garçom',
    description:
      'Desempenho de atendimento, comandas, itens vendidos, taxa 10% gerada e comissão calculada.',
  },
  PRODUCTS: {
    shortLabel: 'Produtos e Categorias',
    docTitle: 'Relatório de Produtos Mais Vendidos e Categorias',
    description:
      'Ranking de saída dos produtos do cardápio e participação de receita por categoria.',
  },
  CASH_SESSIONS: {
    shortLabel: 'Turnos de Caixa',
    docTitle: 'Relatório de Abertura e Fechamento de Turnos de Caixa',
    description:
      'Conferência de fundo de troco, vendas em dinheiro, sangrias, suprimentos e diferença no fechamento cego.',
  },
};

export const EXPORT_PERIOD_LABELS: Record<ExportReportPeriod, string> = {
  today: 'Hoje',
  '7d': '7 dias',
  '30d': '30 dias',
  month: 'Mês atual',
  all: 'Tudo',
  custom: 'Personalizado',
};
