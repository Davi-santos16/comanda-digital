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

export type ReportPresetType =
  | 'WAITERS'
  | 'MANAGERIAL'
  | 'SALES'
  | 'PRODUCTS'
  | 'CATEGORIES'
  | 'PAYMENTS';

export type SalesOriginFilter = 'ALL' | 'TABLE' | 'COUNTER';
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
  availableFilters: {
    waiters: FilterOptionItem[];
    categories: FilterOptionItem[];
  };
}

export type ReportSectionKey =
  | 'summary'
  | 'waiters'
  | 'payments'
  | 'products'
  | 'categories'
  | 'daily'
  | 'sales';

export type PdfOrientation = 'portrait' | 'landscape';
export type CsvDelimiter = ';' | ',';
export type CsvNumberFormat = 'pt-BR' | 'iso';

export interface ReportBuilderConfig {
  preset: ReportPresetType;
  period: ExportReportPeriod;
  startDate: string;
  endDate: string;
  waiterId: string;
  tabType: SalesOriginFilter;
  paymentMethod: SalesPaymentFilter;
  categoryId: string;
  customCommissionPercent: number;
  customTitle: string;
  customNotes: string;
  pdfOrientation: PdfOrientation;
  includeCompanyHeader: boolean;
  includeSummaryCards: boolean;
  includeTotalsRow: boolean;
  csvDelimiter: CsvDelimiter;
  csvNumberFormat: CsvNumberFormat;
  csvIncludeMetadata: boolean;
  enabledSections: Record<ReportSectionKey, boolean>;
  selectedColumns: {
    waiters: string[];
    sales: string[];
    products: string[];
    categories: string[];
    payments: string[];
  };
}

export type ColumnAlignment = 'left' | 'center' | 'right';

export interface ExportColumnDef<T> {
  id: string;
  label: string;
  align: ColumnAlignment;
  defaultSelected: boolean;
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

export const REPORT_PRESET_INFO: Record<
  ReportPresetType,
  {
    title: string;
    shortLabel: string;
    description: string;
    defaultDocTitle: string;
  }
> = {
  WAITERS: {
    title: 'Vendas e Comissões por Garçom',
    shortLabel: 'Vendas por Garçom',
    description:
      'Desempenho de atendimento, comandas, itens vendidos, taxa 10% gerada e cálculo de comissão por garçom.',
    defaultDocTitle: 'Relatório de Vendas e Comissões por Garçom',
  },
  MANAGERIAL: {
    title: 'Relatório Gerencial Completo',
    shortLabel: 'Gerencial Completo',
    description:
      'Documento consolidado personalizável com resumo executivo, garçons, pagamentos, pratos mais vendidos, categorias e comandas.',
    defaultDocTitle: 'Relatório Gerencial de Vendas',
  },
  SALES: {
    title: 'Extrato de Vendas Concluídas',
    shortLabel: 'Vendas Concluídas',
    description:
      'Histórico detalhado de todas as comandas fechadas e pagas (mesa e balcão), com subtotal, taxa 10% e total.',
    defaultDocTitle: 'Extrato de Comandas e Vendas Concluídas',
  },
  PRODUCTS: {
    title: 'Ranking de Pratos e Produtos',
    shortLabel: 'Ranking de Produtos',
    description:
      'Produtos ordenados por volume de saída, presença em comandas, participação percentual e receita gerada.',
    defaultDocTitle: 'Relatório de Produtos Mais Vendidos',
  },
  CATEGORIES: {
    title: 'Desempenho por Categoria',
    shortLabel: 'Vendas por Categoria',
    description:
      'Volume de itens vendidos, faturamento e participação percentual de cada seção do cardápio.',
    defaultDocTitle: 'Relatório de Vendas por Categoria',
  },
  PAYMENTS: {
    title: 'Fechamento Financeiro e Pagamentos',
    shortLabel: 'Financeiro / Pagamentos',
    description:
      'Consolidado financeiro por forma de pagamento (PIX, Cartão e Dinheiro) e evolução diária do faturamento.',
    defaultDocTitle: 'Relatório Financeiro por Forma de Pagamento',
  },
};

export const EXPORT_PERIOD_LABELS: Record<ExportReportPeriod, string> = {
  today: 'Hoje',
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  month: 'Mês atual',
  all: 'Todo o período',
  custom: 'Período personalizado',
};
