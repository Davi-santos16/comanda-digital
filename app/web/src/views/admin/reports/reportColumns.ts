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
  CsvNumberFormat,
  CustomReportData,
  ExportColumnDef,
  ExportTableSection,
  PreparedReportDocument,
  REPORT_PRESET_INFO,
  ReportBuilderConfig,
  WaiterReportEnrichedItem,
} from './reportExport.types';

function formatNumberForCsv(
  value: number,
  numberFormat: CsvNumberFormat,
  decimals = 2,
): string | number {
  const fixed = Number(value.toFixed(decimals));
  if (numberFormat === 'iso') {
    return fixed;
  }
  return fixed.toFixed(decimals).replace('.', ',');
}

export const WAITERS_COLUMNS: ReadonlyArray<
  ExportColumnDef<WaiterReportEnrichedItem>
> = [
  {
    id: 'rank',
    label: '#',
    align: 'center',
    defaultSelected: true,
    widthWeight: 0.55,
    renderText: (row) => `${row.rank}º`,
    renderCsvValue: (row) => row.rank,
  },
  {
    id: 'waiterName',
    label: 'Garçom / Atendente',
    align: 'left',
    defaultSelected: true,
    widthWeight: 2.1,
    renderText: (row) => row.waiterName,
    renderCsvValue: (row) => row.waiterName,
  },
  {
    id: 'tabsCount',
    label: 'Comandas',
    align: 'center',
    defaultSelected: true,
    widthWeight: 0.95,
    renderText: (row) => String(row.tabsCount),
    renderCsvValue: (row) => row.tabsCount,
  },
  {
    id: 'itemsSold',
    label: 'Itens Vendidos',
    align: 'center',
    defaultSelected: true,
    widthWeight: 1.05,
    renderText: (row) => `${row.itemsSold} un.`,
    renderCsvValue: (row) => row.itemsSold,
  },
  {
    id: 'subtotalRevenue',
    label: 'Subtotal (Consumo)',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.35,
    renderText: (row) => formatCurrency(row.subtotalRevenue),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.subtotalRevenue, fmt),
  },
  {
    id: 'serviceFeeGenerated',
    label: 'Taxa 10% Gerada',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.3,
    renderText: (row) => formatCurrency(row.serviceFeeGenerated),
    renderCsvValue: (row, fmt) =>
      formatNumberForCsv(row.serviceFeeGenerated, fmt),
  },
  {
    id: 'customCommission',
    label: 'Comissão Calculada',
    align: 'right',
    defaultSelected: true,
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
    defaultSelected: true,
    widthWeight: 1.35,
    renderText: (row) => formatCurrency(row.totalRevenue),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.totalRevenue, fmt),
  },
  {
    id: 'averageTicket',
    label: 'Ticket Médio',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.2,
    renderText: (row) => formatCurrency(row.averageTicket),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.averageTicket, fmt),
  },
  {
    id: 'sharePercentage',
    label: 'Participação (%)',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.05,
    renderText: (row) => `${row.sharePercentage}%`,
    renderCsvValue: (row, fmt) =>
      formatNumberForCsv(row.sharePercentage, fmt, 1),
  },
];

export const SALES_COLUMNS: ReadonlyArray<ExportColumnDef<RecentSaleItem>> = [
  {
    id: 'origin',
    label: 'Mesa / Origem',
    align: 'left',
    defaultSelected: true,
    widthWeight: 1.5,
    renderText: (row) =>
      row.tableNumber !== null
        ? `Mesa #${row.tableNumber}`
        : row.customerName
          ? `Balcão (${row.customerName})`
          : 'Balcão',
    renderCsvValue: (row) =>
      row.tableNumber !== null ? `Mesa #${row.tableNumber}` : 'Balcão',
  },
  {
    id: 'customerName',
    label: 'Cliente (Balcão)',
    align: 'left',
    defaultSelected: false,
    widthWeight: 1.4,
    renderText: (row) => row.customerName || '-',
    renderCsvValue: (row) => row.customerName || '',
  },
  {
    id: 'waiterName',
    label: 'Atendente',
    align: 'left',
    defaultSelected: true,
    widthWeight: 1.4,
    renderText: (row) => row.waiterName || 'Não informado',
    renderCsvValue: (row) => row.waiterName || 'Não informado',
  },
  {
    id: 'closedByName',
    label: 'Operador Caixa',
    align: 'left',
    defaultSelected: false,
    widthWeight: 1.35,
    renderText: (row) => row.closedByName || '-',
    renderCsvValue: (row) => row.closedByName || '',
  },
  {
    id: 'itemsCount',
    label: 'Itens',
    align: 'center',
    defaultSelected: true,
    widthWeight: 0.8,
    renderText: (row) => `${row.itemsCount} un.`,
    renderCsvValue: (row) => row.itemsCount,
  },
  {
    id: 'paymentMethod',
    label: 'Pagamento',
    align: 'center',
    defaultSelected: true,
    widthWeight: 1.05,
    renderText: (row) =>
      row.paymentMethod ? PAYMENT_METHOD_INFO[row.paymentMethod].label : '-',
    renderCsvValue: (row) =>
      row.paymentMethod ? PAYMENT_METHOD_INFO[row.paymentMethod].label : '',
  },
  {
    id: 'subtotal',
    label: 'Subtotal',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.2,
    renderText: (row) => formatCurrency(row.subtotal),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.subtotal, fmt),
  },
  {
    id: 'serviceFee',
    label: 'Taxa (10%)',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.1,
    renderText: (row) => formatCurrency(row.serviceFee),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.serviceFee, fmt),
  },
  {
    id: 'total',
    label: 'Total Pago',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.25,
    renderText: (row) => formatCurrency(row.total),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.total, fmt),
  },
  {
    id: 'closedAt',
    label: 'Fechada em',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.25,
    renderText: (row) => formatDateTime(row.closedAt),
    renderCsvValue: (row) => formatDateTime(row.closedAt),
  },
];

export interface RankedProductExportItem extends TopProductItem {
  rank: number;
}

export const PRODUCTS_COLUMNS: ReadonlyArray<
  ExportColumnDef<RankedProductExportItem>
> = [
  {
    id: 'rank',
    label: '#',
    align: 'center',
    defaultSelected: true,
    widthWeight: 0.6,
    renderText: (row) => `${row.rank}º`,
    renderCsvValue: (row) => row.rank,
  },
  {
    id: 'productName',
    label: 'Prato / Produto',
    align: 'left',
    defaultSelected: true,
    widthWeight: 2.2,
    renderText: (row) => row.productName,
    renderCsvValue: (row) => row.productName,
  },
  {
    id: 'categoryName',
    label: 'Categoria',
    align: 'left',
    defaultSelected: true,
    widthWeight: 1.4,
    renderText: (row) => row.categoryName,
    renderCsvValue: (row) => row.categoryName,
  },
  {
    id: 'unitPrice',
    label: 'Preço Unit.',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.15,
    renderText: (row) => formatCurrency(row.unitPrice),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.unitPrice, fmt),
  },
  {
    id: 'quantitySold',
    label: 'Qtd. Vendida',
    align: 'center',
    defaultSelected: true,
    widthWeight: 1.05,
    renderText: (row) => `${row.quantitySold} un.`,
    renderCsvValue: (row) => row.quantitySold,
  },
  {
    id: 'ordersCount',
    label: 'Comandas',
    align: 'center',
    defaultSelected: true,
    widthWeight: 0.95,
    renderText: (row) => String(row.ordersCount),
    renderCsvValue: (row) => row.ordersCount,
  },
  {
    id: 'sharePercentage',
    label: 'Participação (%)',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.1,
    renderText: (row) => `${row.sharePercentage}%`,
    renderCsvValue: (row, fmt) =>
      formatNumberForCsv(row.sharePercentage, fmt, 1),
  },
  {
    id: 'totalRevenue',
    label: 'Total Vendido',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.35,
    renderText: (row) => formatCurrency(row.totalRevenue),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.totalRevenue, fmt),
  },
];

export const CATEGORIES_COLUMNS: ReadonlyArray<
  ExportColumnDef<CategorySalesItem>
> = [
  {
    id: 'categoryName',
    label: 'Categoria',
    align: 'left',
    defaultSelected: true,
    widthWeight: 2.2,
    renderText: (row) => row.categoryName,
    renderCsvValue: (row) => row.categoryName,
  },
  {
    id: 'quantitySold',
    label: 'Qtd. Vendida',
    align: 'center',
    defaultSelected: true,
    widthWeight: 1.1,
    renderText: (row) => `${row.quantitySold} un.`,
    renderCsvValue: (row) => row.quantitySold,
  },
  {
    id: 'percentage',
    label: 'Participação (%)',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.1,
    renderText: (row) => `${row.percentage}%`,
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.percentage, fmt, 1),
  },
  {
    id: 'totalRevenue',
    label: 'Faturamento',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.4,
    renderText: (row) => formatCurrency(row.totalRevenue),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.totalRevenue, fmt),
  },
];

export const PAYMENTS_COLUMNS: ReadonlyArray<
  ExportColumnDef<PaymentMethodSalesItem>
> = [
  {
    id: 'method',
    label: 'Forma de Pagamento',
    align: 'left',
    defaultSelected: true,
    widthWeight: 2.0,
    renderText: (row) => PAYMENT_METHOD_INFO[row.method].label,
    renderCsvValue: (row) => PAYMENT_METHOD_INFO[row.method].label,
  },
  {
    id: 'count',
    label: 'Qtd. Pagamentos',
    align: 'center',
    defaultSelected: true,
    widthWeight: 1.15,
    renderText: (row) => String(row.count),
    renderCsvValue: (row) => row.count,
  },
  {
    id: 'percentage',
    label: 'Participação (%)',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.15,
    renderText: (row) => `${row.percentage}%`,
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.percentage, fmt, 1),
  },
  {
    id: 'totalAmount',
    label: 'Total Recebido',
    align: 'right',
    defaultSelected: true,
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
    defaultSelected: true,
    widthWeight: 1.5,
    renderText: (row) => `${row.label} (${row.date})`,
    renderCsvValue: (row) => row.date,
  },
  {
    id: 'salesCount',
    label: 'Comandas Fechadas',
    align: 'center',
    defaultSelected: true,
    widthWeight: 1.2,
    renderText: (row) => String(row.salesCount),
    renderCsvValue: (row) => row.salesCount,
  },
  {
    id: 'itemsSold',
    label: 'Itens Vendidos',
    align: 'center',
    defaultSelected: true,
    widthWeight: 1.2,
    renderText: (row) => `${row.itemsSold} un.`,
    renderCsvValue: (row) => row.itemsSold,
  },
  {
    id: 'revenue',
    label: 'Faturamento do Dia',
    align: 'right',
    defaultSelected: true,
    widthWeight: 1.4,
    renderText: (row) => formatCurrency(row.revenue),
    renderCsvValue: (row, fmt) => formatNumberForCsv(row.revenue, fmt),
  },
];

export function getDefaultSelectedColumnIds<T>(
  columns: ReadonlyArray<ExportColumnDef<T>>,
): string[] {
  return columns.filter((col) => col.defaultSelected).map((col) => col.id);
}

function buildSectionFromColumns<T>(params: {
  key: string;
  title: string;
  subtitle?: string;
  columns: ReadonlyArray<ExportColumnDef<T>>;
  selectedIds: string[];
  items: ReadonlyArray<T>;
  numberFormat: CsvNumberFormat;
  totalsByColumnId?: Record<
    string,
    { text: string; csv: string | number }
  >;
}): ExportTableSection {
  const {
    key,
    title,
    subtitle,
    columns,
    selectedIds,
    items,
    numberFormat,
    totalsByColumnId,
  } = params;

  const activeColumns =
    selectedIds.length > 0
      ? columns.filter((col) => selectedIds.includes(col.id))
      : columns.filter((col) => col.defaultSelected);

  const resolvedColumns =
    activeColumns.length > 0 ? activeColumns : columns.slice(0, 1);

  const headers = resolvedColumns.map((col) => ({
    id: col.id,
    label: col.label,
    align: col.align,
    widthWeight: col.widthWeight,
  }));

  const rows = items.map((item) =>
    resolvedColumns.map((col) => col.renderText(item)),
  );

  const csvRows = items.map((item) =>
    resolvedColumns.map((col) => col.renderCsvValue(item, numberFormat)),
  );

  let totalsRow: string[] | undefined;
  let csvTotalsRow: Array<string | number> | undefined;

  if (totalsByColumnId && items.length > 0) {
    totalsRow = resolvedColumns.map((col, idx) => {
      const entry = totalsByColumnId[col.id];
      if (entry) return entry.text;
      return idx === 0 ? 'TOTAL' : '';
    });
    csvTotalsRow = resolvedColumns.map((col, idx) => {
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

function formatAppliedFiltersLabel(
  data: CustomReportData,
  config: ReportBuilderConfig,
): string {
  const parts: string[] = [];

  if (config.waiterId !== 'ALL') {
    const waiterName =
      data.availableFilters.waiters.find((w) => w.id === config.waiterId)
        ?.name ??
      data.waiters.find((w) => w.waiterId === config.waiterId)?.waiterName ??
      'Selecionado';
    parts.push(`Garçom: ${waiterName}`);
  } else {
    parts.push('Garçons: Todos');
  }

  if (config.tabType !== 'ALL') {
    parts.push(
      `Origem: ${config.tabType === 'TABLE' ? 'Somente Mesas' : 'Somente Balcão'}`,
    );
  }

  if (config.paymentMethod !== 'ALL') {
    parts.push(
      `Pagamento: ${PAYMENT_METHOD_INFO[config.paymentMethod].label}`,
    );
  }

  if (config.categoryId !== 'ALL') {
    const catName =
      data.availableFilters.categories.find((c) => c.id === config.categoryId)
        ?.name ?? 'Selecionada';
    parts.push(`Categoria: ${catName}`);
  }

  return parts.join(' • ');
}

function sanitizeFilenameSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function buildPreparedReportDocument(
  data: CustomReportData,
  config: ReportBuilderConfig,
): PreparedReportDocument {
  const presetInfo = REPORT_PRESET_INFO[config.preset];
  const title = config.customTitle.trim() || presetInfo.defaultDocTitle;
  const fmt = config.csvNumberFormat;
  const commissionRate = Math.max(
    0,
    Math.min(100, Number(config.customCommissionPercent) || 0),
  );

  const enrichedWaiters: WaiterReportEnrichedItem[] = data.waiters.map(
    (w, index) => ({
      ...w,
      rank: index + 1,
      customCommissionRate: commissionRate,
      customCommissionAmount: Number(
        ((w.subtotalRevenue * commissionRate) / 100).toFixed(2),
      ),
    }),
  );

  const rankedProducts: RankedProductExportItem[] = data.topProducts.map(
    (p, index) => ({
      ...p,
      rank: index + 1,
    }),
  );

  const waitersTotals = {
    waiterName: { text: 'TOTAL DA EQUIPE', csv: 'TOTAL DA EQUIPE' },
    tabsCount: {
      text: String(
        enrichedWaiters.reduce((sum, w) => sum + w.tabsCount, 0),
      ),
      csv: enrichedWaiters.reduce((sum, w) => sum + w.tabsCount, 0),
    },
    itemsSold: {
      text: `${enrichedWaiters.reduce((sum, w) => sum + w.itemsSold, 0)} un.`,
      csv: enrichedWaiters.reduce((sum, w) => sum + w.itemsSold, 0),
    },
    subtotalRevenue: {
      text: formatCurrency(
        enrichedWaiters.reduce((sum, w) => sum + w.subtotalRevenue, 0),
      ),
      csv: formatNumberForCsv(
        enrichedWaiters.reduce((sum, w) => sum + w.subtotalRevenue, 0),
        fmt,
      ),
    },
    serviceFeeGenerated: {
      text: formatCurrency(
        enrichedWaiters.reduce((sum, w) => sum + w.serviceFeeGenerated, 0),
      ),
      csv: formatNumberForCsv(
        enrichedWaiters.reduce((sum, w) => sum + w.serviceFeeGenerated, 0),
        fmt,
      ),
    },
    customCommission: {
      text: formatCurrency(
        enrichedWaiters.reduce((sum, w) => sum + w.customCommissionAmount, 0),
      ),
      csv: formatNumberForCsv(
        enrichedWaiters.reduce((sum, w) => sum + w.customCommissionAmount, 0),
        fmt,
      ),
    },
    totalRevenue: {
      text: formatCurrency(
        enrichedWaiters.reduce((sum, w) => sum + w.totalRevenue, 0),
      ),
      csv: formatNumberForCsv(
        enrichedWaiters.reduce((sum, w) => sum + w.totalRevenue, 0),
        fmt,
      ),
    },
    sharePercentage: {
      text: '100%',
      csv: formatNumberForCsv(100, fmt, 1),
    },
  };

  const salesTotals = {
    origin: { text: 'TOTAL DAS COMANDAS', csv: 'TOTAL DAS COMANDAS' },
    itemsCount: {
      text: `${data.sales.reduce((sum, s) => sum + s.itemsCount, 0)} un.`,
      csv: data.sales.reduce((sum, s) => sum + s.itemsCount, 0),
    },
    subtotal: {
      text: formatCurrency(
        data.sales.reduce((sum, s) => sum + s.subtotal, 0),
      ),
      csv: formatNumberForCsv(
        data.sales.reduce((sum, s) => sum + s.subtotal, 0),
        fmt,
      ),
    },
    serviceFee: {
      text: formatCurrency(
        data.sales.reduce((sum, s) => sum + s.serviceFee, 0),
      ),
      csv: formatNumberForCsv(
        data.sales.reduce((sum, s) => sum + s.serviceFee, 0),
        fmt,
      ),
    },
    total: {
      text: formatCurrency(data.sales.reduce((sum, s) => sum + s.total, 0)),
      csv: formatNumberForCsv(
        data.sales.reduce((sum, s) => sum + s.total, 0),
        fmt,
      ),
    },
  };

  const productsTotals = {
    productName: { text: 'TOTAL DOS PRODUTOS', csv: 'TOTAL DOS PRODUTOS' },
    quantitySold: {
      text: `${rankedProducts.reduce((sum, p) => sum + p.quantitySold, 0)} un.`,
      csv: rankedProducts.reduce((sum, p) => sum + p.quantitySold, 0),
    },
    totalRevenue: {
      text: formatCurrency(
        rankedProducts.reduce((sum, p) => sum + p.totalRevenue, 0),
      ),
      csv: formatNumberForCsv(
        rankedProducts.reduce((sum, p) => sum + p.totalRevenue, 0),
        fmt,
      ),
    },
    sharePercentage: {
      text: '100%',
      csv: formatNumberForCsv(100, fmt, 1),
    },
  };

  const categoriesTotals = {
    categoryName: { text: 'TOTAL POR CATEGORIA', csv: 'TOTAL POR CATEGORIA' },
    quantitySold: {
      text: `${data.salesByCategory.reduce((sum, c) => sum + c.quantitySold, 0)} un.`,
      csv: data.salesByCategory.reduce((sum, c) => sum + c.quantitySold, 0),
    },
    percentage: {
      text: '100%',
      csv: formatNumberForCsv(100, fmt, 1),
    },
    totalRevenue: {
      text: formatCurrency(
        data.salesByCategory.reduce((sum, c) => sum + c.totalRevenue, 0),
      ),
      csv: formatNumberForCsv(
        data.salesByCategory.reduce((sum, c) => sum + c.totalRevenue, 0),
        fmt,
      ),
    },
  };

  const paymentsTotals = {
    method: { text: 'TOTAL RECEBIDO', csv: 'TOTAL RECEBIDO' },
    count: {
      text: String(
        data.salesByPaymentMethod.reduce((sum, p) => sum + p.count, 0),
      ),
      csv: data.salesByPaymentMethod.reduce((sum, p) => sum + p.count, 0),
    },
    percentage: {
      text: '100%',
      csv: formatNumberForCsv(100, fmt, 1),
    },
    totalAmount: {
      text: formatCurrency(
        data.salesByPaymentMethod.reduce((sum, p) => sum + p.totalAmount, 0),
      ),
      csv: formatNumberForCsv(
        data.salesByPaymentMethod.reduce((sum, p) => sum + p.totalAmount, 0),
        fmt,
      ),
    },
  };

  const dailyTotals = {
    date: { text: 'TOTAL DO PERÍODO', csv: 'TOTAL DO PERÍODO' },
    salesCount: {
      text: String(
        data.dailySales.reduce((sum, d) => sum + d.salesCount, 0),
      ),
      csv: data.dailySales.reduce((sum, d) => sum + d.salesCount, 0),
    },
    itemsSold: {
      text: `${data.dailySales.reduce((sum, d) => sum + d.itemsSold, 0)} un.`,
      csv: data.dailySales.reduce((sum, d) => sum + d.itemsSold, 0),
    },
    revenue: {
      text: formatCurrency(
        data.dailySales.reduce((sum, d) => sum + d.revenue, 0),
      ),
      csv: formatNumberForCsv(
        data.dailySales.reduce((sum, d) => sum + d.revenue, 0),
        fmt,
      ),
    },
  };

  const waitersSection = buildSectionFromColumns({
    key: 'waiters',
    title: 'Desempenho e Vendas por Garçom',
    subtitle: `Comandas atendidas, itens lançados, taxa de serviço (10%) gerada e comissão (${commissionRate}%)`,
    columns: WAITERS_COLUMNS,
    selectedIds: config.selectedColumns.waiters,
    items: enrichedWaiters,
    numberFormat: fmt,
    totalsByColumnId: config.includeTotalsRow ? waitersTotals : undefined,
  });

  const salesSection = buildSectionFromColumns({
    key: 'sales',
    title: 'Extrato de Vendas e Comandas Fechadas',
    subtitle: 'Detalhamento das comandas concluídas no período selecionado',
    columns: SALES_COLUMNS,
    selectedIds: config.selectedColumns.sales,
    items: data.sales,
    numberFormat: fmt,
    totalsByColumnId: config.includeTotalsRow ? salesTotals : undefined,
  });

  const productsSection = buildSectionFromColumns({
    key: 'products',
    title: 'Ranking de Pratos e Produtos Mais Vendidos',
    subtitle: 'Produtos ordenados por quantidade vendida e receita gerada',
    columns: PRODUCTS_COLUMNS,
    selectedIds: config.selectedColumns.products,
    items: rankedProducts,
    numberFormat: fmt,
    totalsByColumnId: config.includeTotalsRow ? productsTotals : undefined,
  });

  const categoriesSection = buildSectionFromColumns({
    key: 'categories',
    title: 'Vendas por Categoria do Cardápio',
    subtitle: 'Volume de itens e faturamento por seção do cardápio',
    columns: CATEGORIES_COLUMNS,
    selectedIds: config.selectedColumns.categories,
    items: data.salesByCategory,
    numberFormat: fmt,
    totalsByColumnId: config.includeTotalsRow ? categoriesTotals : undefined,
  });

  const paymentsSection = buildSectionFromColumns({
    key: 'payments',
    title: 'Faturamento por Forma de Pagamento',
    subtitle: 'Distribuição dos recebimentos entre PIX, Cartão e Dinheiro',
    columns: PAYMENTS_COLUMNS,
    selectedIds: config.selectedColumns.payments,
    items: data.salesByPaymentMethod,
    numberFormat: fmt,
    totalsByColumnId: config.includeTotalsRow ? paymentsTotals : undefined,
  });

  const dailySection = buildSectionFromColumns({
    key: 'daily',
    title: 'Evolução Diária de Faturamento',
    subtitle: 'Consolidado diário de comandas, itens vendidos e receita',
    columns: DAILY_COLUMNS,
    selectedIds: DAILY_COLUMNS.map((c) => c.id),
    items: data.dailySales.filter((d) => d.salesCount > 0 || d.revenue > 0),
    numberFormat: fmt,
    totalsByColumnId: config.includeTotalsRow ? dailyTotals : undefined,
  });

  const sections: ExportTableSection[] = [];

  switch (config.preset) {
    case 'WAITERS':
      sections.push(waitersSection);
      if (config.enabledSections.sales && config.waiterId !== 'ALL') {
        sections.push(salesSection);
      }
      break;
    case 'SALES':
      sections.push(salesSection);
      break;
    case 'PRODUCTS':
      sections.push(productsSection);
      break;
    case 'CATEGORIES':
      sections.push(categoriesSection);
      break;
    case 'PAYMENTS':
      sections.push(paymentsSection);
      if (config.enabledSections.daily) {
        sections.push(dailySection);
      }
      break;
    case 'MANAGERIAL':
      if (config.enabledSections.waiters) sections.push(waitersSection);
      if (config.enabledSections.payments) sections.push(paymentsSection);
      if (config.enabledSections.products) sections.push(productsSection);
      if (config.enabledSections.categories) sections.push(categoriesSection);
      if (config.enabledSections.daily) sections.push(dailySection);
      if (config.enabledSections.sales) sections.push(salesSection);
      break;
  }

  const totalCustomCommission = enrichedWaiters.reduce(
    (sum, w) => sum + w.customCommissionAmount,
    0,
  );

  const summaryMetrics: Array<{ label: string; value: string }> =
    config.preset === 'WAITERS'
      ? [
          {
            label: 'Garçons c/ Vendas',
            value: String(enrichedWaiters.length),
          },
          {
            label: 'Itens Lançados',
            value: `${enrichedWaiters.reduce((s, w) => s + w.itemsSold, 0)} un.`,
          },
          {
            label: 'Subtotal Vendido',
            value: formatCurrency(
              enrichedWaiters.reduce((s, w) => s + w.subtotalRevenue, 0),
            ),
          },
          {
            label: 'Taxa 10% Gerada',
            value: formatCurrency(
              enrichedWaiters.reduce((s, w) => s + w.serviceFeeGenerated, 0),
            ),
          },
          {
            label: `Comissão (${commissionRate}%)`,
            value: formatCurrency(totalCustomCommission),
          },
          {
            label: 'Total c/ Taxa',
            value: formatCurrency(
              enrichedWaiters.reduce((s, w) => s + w.totalRevenue, 0),
            ),
          },
        ]
      : [
          {
            label: 'Faturamento Total',
            value: formatCurrency(data.summary.totalRevenue),
          },
          {
            label: 'Subtotal (Consumo)',
            value: formatCurrency(data.summary.subtotalRevenue),
          },
          {
            label: 'Taxa de Serviço (10%)',
            value: formatCurrency(data.summary.serviceFeeRevenue),
          },
          {
            label: 'Comandas Fechadas',
            value: String(data.summary.salesCount),
          },
          {
            label: 'Ticket Médio',
            value: formatCurrency(data.summary.averageTicket),
          },
          {
            label: 'Itens Vendidos',
            value: `${data.summary.itemsSoldCount} un.`,
          },
        ];

  const generatedDate = new Date(data.generatedAt);
  const generatedAtLabel = generatedDate.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const dateSlug = new Date().toISOString().slice(0, 10);
  const filenameBase = `${sanitizeFilenameSlug(data.companyName || 'comanda-digital')}-${sanitizeFilenameSlug(presetInfo.shortLabel)}-${dateSlug}`;

  return {
    companyName: data.companyName,
    title,
    subtitle: presetInfo.description,
    periodLabel: data.periodLabel,
    appliedFiltersLabel: formatAppliedFiltersLabel(data, config),
    generatedAtLabel,
    notes: config.customNotes.trim(),
    orientation: config.pdfOrientation,
    includeCompanyHeader: config.includeCompanyHeader,
    includeSummaryCards: config.includeSummaryCards,
    includeTotalsRow: config.includeTotalsRow,
    summaryMetrics,
    sections,
    filenameBase,
  };
}
