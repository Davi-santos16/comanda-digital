import { formatTabOriginLabel } from 'src/utils/tabOrigin';
import {
  CategorySalesItem,
  DailySalesItem,
  formatCurrency,
  formatDateTime,
  PAYMENT_METHOD_INFO,
  PaymentMethodSalesItem,
  RecentSaleItem,
  TopProductItem,
} from '../dashboard.types';
import {
  CashSessionReportItem,
  CsvNumberFormat,
  CustomReportData,
  ExportColumnDef,
  ExportTableSection,
  PreparedReportDocument,
  REPORT_TAB_INFO,
  SimpleReportFilters,
  WaiterReportEnrichedItem,
} from './reportExport.types';

function formatNumberForCsv(
  value: number,
  numberFormat: CsvNumberFormat = 'pt-BR',
  decimals = 2,
): string | number {
  const fixed = Number(value.toFixed(decimals));
  if (numberFormat === 'iso') {
    return fixed;
  }
  return fixed.toFixed(decimals).replace('.', ',');
}

export interface RankedProductExportItem extends TopProductItem {
  rank: number;
}

const WAITERS_COLUMNS: ReadonlyArray<ExportColumnDef<WaiterReportEnrichedItem>> =
  [
    {
      id: 'rank',
      label: '#',
      align: 'center',
      widthWeight: 0.55,
      renderText: (row) => `${row.rank}º`,
      renderCsvValue: (row) => row.rank,
    },
    {
      id: 'waiterName',
      label: 'Garçom / Atendente',
      align: 'left',
      widthWeight: 2.1,
      renderText: (row) => row.waiterName,
      renderCsvValue: (row) => row.waiterName,
    },
    {
      id: 'tabsCount',
      label: 'Comandas',
      align: 'center',
      widthWeight: 0.95,
      renderText: (row) => String(row.tabsCount),
      renderCsvValue: (row) => row.tabsCount,
    },
    {
      id: 'itemsSold',
      label: 'Itens',
      align: 'center',
      widthWeight: 0.95,
      renderText: (row) => `${row.itemsSold} un.`,
      renderCsvValue: (row) => row.itemsSold,
    },
    {
      id: 'subtotalRevenue',
      label: 'Consumo (Subtotal)',
      align: 'right',
      widthWeight: 1.35,
      renderText: (row) => formatCurrency(row.subtotalRevenue),
      renderCsvValue: (row, fmt) => formatNumberForCsv(row.subtotalRevenue, fmt),
    },
    {
      id: 'serviceFeeGenerated',
      label: 'Taxa 10% Gerada',
      align: 'right',
      widthWeight: 1.3,
      renderText: (row) => formatCurrency(row.serviceFeeGenerated),
      renderCsvValue: (row, fmt) =>
        formatNumberForCsv(row.serviceFeeGenerated, fmt),
    },
    {
      id: 'customCommission',
      label: 'Comissão',
      align: 'right',
      widthWeight: 1.4,
      renderText: (row) =>
        `${formatCurrency(row.customCommissionAmount)} (${row.customCommissionRate}%)`,
      renderCsvValue: (row, fmt) =>
        formatNumberForCsv(row.customCommissionAmount, fmt),
    },
    {
      id: 'totalRevenue',
      label: 'Total c/ Taxa',
      align: 'right',
      widthWeight: 1.35,
      renderText: (row) => formatCurrency(row.totalRevenue),
      renderCsvValue: (row, fmt) => formatNumberForCsv(row.totalRevenue, fmt),
    },
    {
      id: 'averageTicket',
      label: 'Ticket Médio',
      align: 'right',
      widthWeight: 1.15,
      renderText: (row) => formatCurrency(row.averageTicket),
      renderCsvValue: (row, fmt) => formatNumberForCsv(row.averageTicket, fmt),
    },
  ];

const SALES_COLUMNS: ReadonlyArray<ExportColumnDef<RecentSaleItem>> = [
  {
    id: 'closedAt',
    label: 'Data / Hora',
    align: 'left',
    widthWeight: 1.2,
    renderText: (row) => formatDateTime(row.closedAt),
    renderCsvValue: (row) => formatDateTime(row.closedAt),
  },
  {
    id: 'origin',
    label: 'Mesa / Origem',
    align: 'left',
    widthWeight: 1.5,
    renderText: (row) =>
      formatTabOriginLabel({
        type: row.tabType,
        tableNumber: row.tableNumber,
        customerName: row.customerName,
        separator: ' — ',
      }),
    renderCsvValue: (row) =>
      formatTabOriginLabel({
        type: row.tabType,
        tableNumber: row.tableNumber,
        customerName: row.customerName,
        separator: ' - ',
      }),
  },
  {
    id: 'waiterName',
    label: 'Atendente',
    align: 'left',
    widthWeight: 1.35,
    renderText: (row) => row.waiterName || '-',
    renderCsvValue: (row) => row.waiterName || '-',
  },
  {
    id: 'paymentMethod',
    label: 'Pagamento',
    align: 'center',
    widthWeight: 1.0,
    renderText: (row) =>
      row.paymentMethod ? PAYMENT_METHOD_INFO[row.paymentMethod].label : '-',
    renderCsvValue: (row) =>
      row.paymentMethod ? PAYMENT_METHOD_INFO[row.paymentMethod].label : '-',
  },
  {
    id: 'subtotal',
    label: 'Subtotal',
    align: 'right',
    widthWeight: 1.15,
    renderText: (row) => formatCurrency(row.subtotal),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.subtotal, fmt),
  },
  {
    id: 'serviceFee',
    label: 'Taxa 10%',
    align: 'right',
    widthWeight: 1.05,
    renderText: (row) => formatCurrency(row.serviceFee),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.serviceFee, fmt),
  },
  {
    id: 'discount',
    label: 'Desconto',
    align: 'right',
    widthWeight: 1.05,
    renderText: (row) =>
      (row.discount ?? 0) > 0 ? `- ${formatCurrency(row.discount ?? 0)}` : '-',
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.discount ?? 0, fmt),
  },
  {
    id: 'total',
    label: 'Total Pago',
    align: 'right',
    widthWeight: 1.25,
    renderText: (row) => formatCurrency(row.total),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.total, fmt),
  },
];

const PRODUCTS_COLUMNS: ReadonlyArray<ExportColumnDef<RankedProductExportItem>> =
  [
    {
      id: 'rank',
      label: '#',
      align: 'center',
      widthWeight: 0.55,
      renderText: (row) => `${row.rank}º`,
      renderCsvValue: (row) => row.rank,
    },
    {
      id: 'productName',
      label: 'Produto',
      align: 'left',
      widthWeight: 2.2,
      renderText: (row) => row.productName,
      renderCsvValue: (row) => row.productName,
    },
    {
      id: 'categoryName',
      label: 'Categoria',
      align: 'left',
      widthWeight: 1.4,
      renderText: (row) => row.categoryName,
      renderCsvValue: (row) => row.categoryName,
    },
    {
      id: 'quantitySold',
      label: 'Qtd. Vendida',
      align: 'center',
      widthWeight: 1.05,
      renderText: (row) => `${row.quantitySold} un.`,
      renderCsvValue: (row) => row.quantitySold,
    },
    {
      id: 'sharePercentage',
      label: 'Participação',
      align: 'right',
      widthWeight: 1.0,
      renderText: (row) => `${row.sharePercentage}%`,
      renderCsvValue: (row, fmt) =>
        formatNumberForCsv(row.sharePercentage, fmt, 1),
    },
    {
      id: 'totalRevenue',
      label: 'Receita Gerada',
      align: 'right',
      widthWeight: 1.35,
      renderText: (row) => formatCurrency(row.totalRevenue),
      renderCsvValue: (row, fmt) => formatNumberForCsv(row.totalRevenue, fmt),
    },
  ];

const CATEGORIES_COLUMNS: ReadonlyArray<ExportColumnDef<CategorySalesItem>> = [
  {
    id: 'categoryName',
    label: 'Categoria',
    align: 'left',
    widthWeight: 2.2,
    renderText: (row) => row.categoryName,
    renderCsvValue: (row) => row.categoryName,
  },
  {
    id: 'quantitySold',
    label: 'Itens Vendidos',
    align: 'center',
    widthWeight: 1.1,
    renderText: (row) => `${row.quantitySold} un.`,
    renderCsvValue: (row) => row.quantitySold,
  },
  {
    id: 'percentage',
    label: 'Participação',
    align: 'right',
    widthWeight: 1.1,
    renderText: (row) => `${row.percentage}%`,
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.percentage, fmt, 1),
  },
  {
    id: 'totalRevenue',
    label: 'Receita Gerada',
    align: 'right',
    widthWeight: 1.4,
    renderText: (row) => formatCurrency(row.totalRevenue),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.totalRevenue, fmt),
  },
];

const PAYMENTS_COLUMNS: ReadonlyArray<ExportColumnDef<PaymentMethodSalesItem>> =
  [
    {
      id: 'method',
      label: 'Forma de Pagamento',
      align: 'left',
      widthWeight: 2.0,
      renderText: (row) => PAYMENT_METHOD_INFO[row.method].label,
      renderCsvValue: (row) => PAYMENT_METHOD_INFO[row.method].label,
    },
    {
      id: 'count',
      label: 'Transações',
      align: 'center',
      widthWeight: 1.1,
      renderText: (row) => String(row.count),
      renderCsvValue: (row) => row.count,
    },
    {
      id: 'percentage',
      label: 'Participação',
      align: 'right',
      widthWeight: 1.1,
      renderText: (row) => `${row.percentage}%`,
      renderCsvValue: (row, fmt) => formatNumberForCsv(row.percentage, fmt, 1),
    },
    {
      id: 'totalAmount',
      label: 'Total Recebido',
      align: 'right',
      widthWeight: 1.4,
      renderText: (row) => formatCurrency(row.totalAmount),
      renderCsvValue: (row, fmt) => formatNumberForCsv(row.totalAmount, fmt),
    },
  ];

const DAILY_COLUMNS: ReadonlyArray<ExportColumnDef<DailySalesItem>> = [
  {
    id: 'date',
    label: 'Data',
    align: 'left',
    widthWeight: 1.4,
    renderText: (row) => row.label,
    renderCsvValue: (row) => row.label,
  },
  {
    id: 'salesCount',
    label: 'Comandas Pagas',
    align: 'center',
    widthWeight: 1.1,
    renderText: (row) => String(row.salesCount),
    renderCsvValue: (row) => row.salesCount,
  },
  {
    id: 'itemsSold',
    label: 'Itens Vendidos',
    align: 'center',
    widthWeight: 1.1,
    renderText: (row) => `${row.itemsSold} un.`,
    renderCsvValue: (row) => row.itemsSold,
  },
  {
    id: 'revenue',
    label: 'Faturamento',
    align: 'right',
    widthWeight: 1.4,
    renderText: (row) => formatCurrency(row.revenue),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.revenue, fmt),
  },
];

const CASH_SESSIONS_COLUMNS: ReadonlyArray<
  ExportColumnDef<CashSessionReportItem>
> = [
  {
    id: 'openedAt',
    label: 'Abertura',
    align: 'left',
    widthWeight: 1.25,
    renderText: (row) => formatDateTime(row.openedAt),
    renderCsvValue: (row) => formatDateTime(row.openedAt),
  },
  {
    id: 'closedAt',
    label: 'Fechamento',
    align: 'left',
    widthWeight: 1.25,
    renderText: (row) =>
      row.status === 'OPEN' ? 'Aberto agora' : formatDateTime(row.closedAt),
    renderCsvValue: (row) =>
      row.status === 'OPEN' ? 'Aberto' : formatDateTime(row.closedAt),
  },
  {
    id: 'operator',
    label: 'Operador',
    align: 'left',
    widthWeight: 1.4,
    renderText: (row) => row.closedByName || row.openedByName || '-',
    renderCsvValue: (row) => row.closedByName || row.openedByName || '-',
  },
  {
    id: 'openingBalance',
    label: 'Fundo Inicial',
    align: 'right',
    widthWeight: 1.15,
    renderText: (row) => formatCurrency(row.openingBalance),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.openingBalance, fmt),
  },
  {
    id: 'cashSales',
    label: 'Vendas Dinheiro',
    align: 'right',
    widthWeight: 1.2,
    renderText: (row) => formatCurrency(row.cashSales),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.cashSales, fmt),
  },
  {
    id: 'movements',
    label: 'Supr. / Sangria',
    align: 'right',
    widthWeight: 1.3,
    renderText: (row) =>
      `+${formatCurrency(row.totalSupplies)} / -${formatCurrency(row.totalWithdrawals)}`,
    renderCsvValue: (row, fmt) =>
      formatNumberForCsv(row.totalSupplies - row.totalWithdrawals, fmt),
  },
  {
    id: 'expectedDrawerCash',
    label: 'Esperado Gaveta',
    align: 'right',
    widthWeight: 1.25,
    renderText: (row) => formatCurrency(row.expectedDrawerCash),
    renderCsvValue: (row, fmt) =>
      formatNumberForCsv(row.expectedDrawerCash, fmt),
  },
  {
    id: 'closingBalance',
    label: 'Contado (Cego)',
    align: 'right',
    widthWeight: 1.2,
    renderText: (row) =>
      row.closingBalance !== null ? formatCurrency(row.closingBalance) : '-',
    renderCsvValue: (row, fmt) =>
      row.closingBalance !== null
        ? formatNumberForCsv(row.closingBalance, fmt)
        : '',
  },
  {
    id: 'difference',
    label: 'Diferença',
    align: 'right',
    widthWeight: 1.15,
    renderText: (row) => {
      if (row.difference === null) return 'Em aberto';
      if (row.difference === 0) return 'Bateu (R$ 0,00)';
      return row.difference > 0
        ? `+${formatCurrency(row.difference)}`
        : formatCurrency(row.difference);
    },
    renderCsvValue: (row, fmt) =>
      row.difference !== null ? formatNumberForCsv(row.difference, fmt) : '',
  },
];

function buildSectionFromColumns<T>(params: {
  key: string;
  title: string;
  subtitle?: string;
  columns: ReadonlyArray<ExportColumnDef<T>>;
  items: ReadonlyArray<T>;
  totalsByColumnId?: Record<string, { text: string; csv: string | number }>;
}): ExportTableSection {
  const { key, title, subtitle, columns, items, totalsByColumnId } = params;
  const fmt: CsvNumberFormat = 'pt-BR';

  const headers = columns.map((col) => ({
    id: col.id,
    label: col.label,
    align: col.align,
    widthWeight: col.widthWeight,
  }));

  const rows = items.map((item) => columns.map((col) => col.renderText(item)));
  const csvRows = items.map((item) =>
    columns.map((col) => col.renderCsvValue(item, fmt)),
  );

  let totalsRow: string[] | undefined;
  let csvTotalsRow: Array<string | number> | undefined;

  if (totalsByColumnId && items.length > 0) {
    totalsRow = columns.map((col, idx) => {
      const entry = totalsByColumnId[col.id];
      if (entry) return entry.text;
      return idx === 0 ? 'TOTAL' : '';
    });
    csvTotalsRow = columns.map((col, idx) => {
      const entry = totalsByColumnId[col.id];
      if (entry) return entry.csv;
      return idx === 0 ? 'TOTAL' : '';
    });
  }

  return {
    key,
    title,
    subtitle,
    headers,
    rows,
    csvRows,
    totalsRow,
    csvTotalsRow,
  };
}

function sanitizeFilenameSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function enrichWaitersWithCommission(
  data: CustomReportData,
  commissionPercent: number,
): WaiterReportEnrichedItem[] {
  const rate = Math.max(0, Math.min(100, Number(commissionPercent) || 0));
  return data.waiters.map((w, index) => ({
    ...w,
    rank: index + 1,
    customCommissionRate: rate,
    customCommissionAmount: Number(
      ((w.subtotalRevenue * rate) / 100).toFixed(2),
    ),
  }));
}

export function buildPreparedReportDocument(
  data: CustomReportData,
  filters: SimpleReportFilters,
  scope: 'ACTIVE_TAB' | 'FULL' = 'ACTIVE_TAB',
): PreparedReportDocument {
  const fmt: CsvNumberFormat = 'pt-BR';
  const commissionRate = Math.max(
    0,
    Math.min(100, Number(filters.commissionPercent) || 0),
  );
  const enrichedWaiters = enrichWaitersWithCommission(data, commissionRate);
  const rankedProducts: RankedProductExportItem[] = data.topProducts.map(
    (p, index) => ({
      ...p,
      rank: index + 1,
    }),
  );

  const paymentsSection = buildSectionFromColumns({
    key: 'payments',
    title: 'Recebimentos por Forma de Pagamento',
    subtitle: 'Distribuição entre PIX, Cartão e Dinheiro',
    columns: PAYMENTS_COLUMNS,
    items: data.salesByPaymentMethod,
    totalsByColumnId: {
      method: { text: 'TOTAL RECEBIDO', csv: 'TOTAL RECEBIDO' },
      count: {
        text: String(
          data.salesByPaymentMethod.reduce((s, p) => s + p.count, 0),
        ),
        csv: data.salesByPaymentMethod.reduce((s, p) => s + p.count, 0),
      },
      percentage: { text: '100%', csv: formatNumberForCsv(100, fmt, 1) },
      totalAmount: {
        text: formatCurrency(
          data.salesByPaymentMethod.reduce((s, p) => s + p.totalAmount, 0),
        ),
        csv: formatNumberForCsv(
          data.salesByPaymentMethod.reduce((s, p) => s + p.totalAmount, 0),
          fmt,
        ),
      },
    },
  });

  const activeDaily = data.dailySales.filter(
    (d) => d.salesCount > 0 || d.revenue > 0,
  );
  const dailySection = buildSectionFromColumns({
    key: 'daily',
    title: 'Evolução Diária de Vendas',
    subtitle: 'Dias com movimentação registrada no período',
    columns: DAILY_COLUMNS,
    items: activeDaily,
    totalsByColumnId: {
      date: { text: 'TOTAL DO PERÍODO', csv: 'TOTAL DO PERÍODO' },
      salesCount: {
        text: String(activeDaily.reduce((s, d) => s + d.salesCount, 0)),
        csv: activeDaily.reduce((s, d) => s + d.salesCount, 0),
      },
      itemsSold: {
        text: `${activeDaily.reduce((s, d) => s + d.itemsSold, 0)} un.`,
        csv: activeDaily.reduce((s, d) => s + d.itemsSold, 0),
      },
      revenue: {
        text: formatCurrency(activeDaily.reduce((s, d) => s + d.revenue, 0)),
        csv: formatNumberForCsv(
          activeDaily.reduce((s, d) => s + d.revenue, 0),
          fmt,
        ),
      },
    },
  });

  const totalSalesDiscount = data.sales.reduce(
    (s, item) => s + (item.discount ?? 0),
    0,
  );
  const salesSection = buildSectionFromColumns({
    key: 'sales',
    title: 'Extrato de Comandas Pagas',
    subtitle: 'Comandas de mesa e balcão encerradas no período',
    columns: SALES_COLUMNS,
    items: data.sales,
    totalsByColumnId: {
      closedAt: { text: 'TOTAL', csv: 'TOTAL' },
      subtotal: {
        text: formatCurrency(data.sales.reduce((s, i) => s + i.subtotal, 0)),
        csv: formatNumberForCsv(
          data.sales.reduce((s, i) => s + i.subtotal, 0),
          fmt,
        ),
      },
      serviceFee: {
        text: formatCurrency(data.sales.reduce((s, i) => s + i.serviceFee, 0)),
        csv: formatNumberForCsv(
          data.sales.reduce((s, i) => s + i.serviceFee, 0),
          fmt,
        ),
      },
      discount: {
        text:
          totalSalesDiscount > 0
            ? `- ${formatCurrency(totalSalesDiscount)}`
            : '-',
        csv: formatNumberForCsv(totalSalesDiscount, fmt),
      },
      total: {
        text: formatCurrency(data.sales.reduce((s, i) => s + i.total, 0)),
        csv: formatNumberForCsv(
          data.sales.reduce((s, i) => s + i.total, 0),
          fmt,
        ),
      },
    },
  });

  const waitersSection = buildSectionFromColumns({
    key: 'waiters',
    title: 'Vendas e Comissões por Garçom',
    subtitle: `Comissão calculada em ${commissionRate}% sobre o consumo vendido`,
    columns: WAITERS_COLUMNS,
    items: enrichedWaiters,
    totalsByColumnId: {
      waiterName: { text: 'TOTAL DA EQUIPE', csv: 'TOTAL DA EQUIPE' },
      tabsCount: {
        text: String(enrichedWaiters.reduce((s, w) => s + w.tabsCount, 0)),
        csv: enrichedWaiters.reduce((s, w) => s + w.tabsCount, 0),
      },
      itemsSold: {
        text: `${enrichedWaiters.reduce((s, w) => s + w.itemsSold, 0)} un.`,
        csv: enrichedWaiters.reduce((s, w) => s + w.itemsSold, 0),
      },
      subtotalRevenue: {
        text: formatCurrency(
          enrichedWaiters.reduce((s, w) => s + w.subtotalRevenue, 0),
        ),
        csv: formatNumberForCsv(
          enrichedWaiters.reduce((s, w) => s + w.subtotalRevenue, 0),
          fmt,
        ),
      },
      serviceFeeGenerated: {
        text: formatCurrency(
          enrichedWaiters.reduce((s, w) => s + w.serviceFeeGenerated, 0),
        ),
        csv: formatNumberForCsv(
          enrichedWaiters.reduce((s, w) => s + w.serviceFeeGenerated, 0),
          fmt,
        ),
      },
      customCommission: {
        text: formatCurrency(
          enrichedWaiters.reduce((s, w) => s + w.customCommissionAmount, 0),
        ),
        csv: formatNumberForCsv(
          enrichedWaiters.reduce((s, w) => s + w.customCommissionAmount, 0),
          fmt,
        ),
      },
      totalRevenue: {
        text: formatCurrency(
          enrichedWaiters.reduce((s, w) => s + w.totalRevenue, 0),
        ),
        csv: formatNumberForCsv(
          enrichedWaiters.reduce((s, w) => s + w.totalRevenue, 0),
          fmt,
        ),
      },
    },
  });

  const categoriesSection = buildSectionFromColumns({
    key: 'categories',
    title: 'Vendas por Categoria',
    subtitle: 'Participação de cada categoria do cardápio no faturamento',
    columns: CATEGORIES_COLUMNS,
    items: data.salesByCategory,
    totalsByColumnId: {
      categoryName: { text: 'TOTAL', csv: 'TOTAL' },
      quantitySold: {
        text: `${data.salesByCategory.reduce((s, c) => s + c.quantitySold, 0)} un.`,
        csv: data.salesByCategory.reduce((s, c) => s + c.quantitySold, 0),
      },
      percentage: { text: '100%', csv: formatNumberForCsv(100, fmt, 1) },
      totalRevenue: {
        text: formatCurrency(
          data.salesByCategory.reduce((s, c) => s + c.totalRevenue, 0),
        ),
        csv: formatNumberForCsv(
          data.salesByCategory.reduce((s, c) => s + c.totalRevenue, 0),
          fmt,
        ),
      },
    },
  });

  const productsSection = buildSectionFromColumns({
    key: 'products',
    title: 'Ranking de Produtos Mais Vendidos',
    subtitle: 'Itens ordenados por volume de saída e receita gerada',
    columns: PRODUCTS_COLUMNS,
    items: rankedProducts,
    totalsByColumnId: {
      productName: { text: 'TOTAL', csv: 'TOTAL' },
      quantitySold: {
        text: `${rankedProducts.reduce((s, p) => s + p.quantitySold, 0)} un.`,
        csv: rankedProducts.reduce((s, p) => s + p.quantitySold, 0),
      },
      sharePercentage: { text: '100%', csv: formatNumberForCsv(100, fmt, 1) },
      totalRevenue: {
        text: formatCurrency(
          rankedProducts.reduce((s, p) => s + p.totalRevenue, 0),
        ),
        csv: formatNumberForCsv(
          rankedProducts.reduce((s, p) => s + p.totalRevenue, 0),
          fmt,
        ),
      },
    },
  });

  const closedSessions = data.cashSessions.filter((s) => s.difference !== null);
  const netCashDifference = closedSessions.reduce(
    (s, item) => s + (item.difference ?? 0),
    0,
  );
  const cashSessionsSection = buildSectionFromColumns({
    key: 'cash_sessions',
    title: 'Turnos de Caixa e Conferência Cega',
    subtitle: 'Histórico de aberturas, movimentações de gaveta e diferenças',
    columns: CASH_SESSIONS_COLUMNS,
    items: data.cashSessions,
    totalsByColumnId: {
      openedAt: { text: 'TOTAL', csv: 'TOTAL' },
      openingBalance: {
        text: formatCurrency(
          data.cashSessions.reduce((s, c) => s + c.openingBalance, 0),
        ),
        csv: formatNumberForCsv(
          data.cashSessions.reduce((s, c) => s + c.openingBalance, 0),
          fmt,
        ),
      },
      cashSales: {
        text: formatCurrency(
          data.cashSessions.reduce((s, c) => s + c.cashSales, 0),
        ),
        csv: formatNumberForCsv(
          data.cashSessions.reduce((s, c) => s + c.cashSales, 0),
          fmt,
        ),
      },
      difference: {
        text:
          closedSessions.length > 0 ? formatCurrency(netCashDifference) : '-',
        csv:
          closedSessions.length > 0
            ? formatNumberForCsv(netCashDifference, fmt)
            : '',
      },
    },
  });

  const sections: ExportTableSection[] = [];
  if (scope === 'FULL') {
    sections.push(
      paymentsSection,
      dailySection,
      waitersSection,
      categoriesSection,
      productsSection,
      cashSessionsSection,
      salesSection,
    );
  } else {
    switch (filters.activeTab) {
      case 'FINANCIAL':
        sections.push(paymentsSection);
        if (activeDaily.length > 0) sections.push(dailySection);
        sections.push(salesSection);
        break;
      case 'WAITERS':
        sections.push(waitersSection);
        break;
      case 'PRODUCTS':
        sections.push(categoriesSection, productsSection);
        break;
      case 'CASH_SESSIONS':
        sections.push(cashSessionsSection);
        break;
    }
  }

  const filterParts: string[] = [];
  if (filters.waiterId !== 'ALL') {
    const waiterName =
      data.availableFilters.waiters.find((w) => w.id === filters.waiterId)
        ?.name ?? 'Selecionado';
    filterParts.push(`Garçom: ${waiterName}`);
  } else {
    filterParts.push('Todos os garçons');
  }
  if (filters.tabType !== 'ALL') {
    filterParts.push(
      filters.tabType === 'TABLE'
        ? 'Somente Mesas'
        : filters.tabType === 'TAKEOUT'
          ? 'Somente Retirada'
          : 'Somente Balcão',
    );
  } else {
    filterParts.push('Mesas + Balcão + Retirada');
  }

  const discountTotal = data.summary.discountRevenue ?? 0;
  const summaryMetrics: Array<{ label: string; value: string }> = [
    {
      label: 'Faturamento Líquido',
      value: formatCurrency(data.summary.totalRevenue),
    },
    {
      label: 'Consumo (Subtotal)',
      value: formatCurrency(data.summary.subtotalRevenue),
    },
    {
      label: 'Taxa de Serviço (10%)',
      value: formatCurrency(data.summary.serviceFeeRevenue),
    },
    {
      label: 'Descontos Concedidos',
      value: formatCurrency(discountTotal),
    },
    {
      label: 'Comandas Pagas',
      value: String(data.summary.salesCount),
    },
    {
      label: 'Ticket Médio',
      value: formatCurrency(data.summary.averageTicket),
    },
  ];

  const tabInfo = REPORT_TAB_INFO[filters.activeTab];
  const docTitle =
    scope === 'FULL'
      ? 'Relatório Gerencial Consolidado'
      : tabInfo.docTitle;
  const docSubtitle =
    scope === 'FULL'
      ? 'Visão consolidada de vendas, pagamentos, equipe, cardápio e turnos de caixa.'
      : tabInfo.description;
  const slugPart =
    scope === 'FULL'
      ? 'gerencial-completo'
      : sanitizeFilenameSlug(tabInfo.shortLabel);
  const dateSlug = new Date().toISOString().slice(0, 10);

  return {
    companyName: data.companyName,
    title: docTitle,
    subtitle: docSubtitle,
    periodLabel: data.periodLabel,
    appliedFiltersLabel: filterParts.join(' • '),
    generatedAtLabel: new Date(data.generatedAt).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    notes: '',
    orientation: 'landscape',
    includeCompanyHeader: true,
    includeSummaryCards: true,
    includeTotalsRow: true,
    summaryMetrics,
    sections,
    filenameBase: `${sanitizeFilenameSlug(data.companyName || 'comanda-digital')}-${slugPart}-${dateSlug}`,
  };
}
