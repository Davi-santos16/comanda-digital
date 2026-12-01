import { env } from '@/config/env';
import { AppError } from '@/shared/errors/app-error';
import {
  getRecentDateEntriesInTimeZone,
  getStartOfDayInTimeZone,
  getStartOfMonthInTimeZone,
  parseCustomDateBoundsInTimeZone,
} from '@/shared/utils/timezone';
import { CustomReportFilters, ReportsRepository } from './reports.repository';
import {
  CustomReportResponse,
  DashboardPeriod,
  DashboardReportResponse,
  ExportReportPeriod,
  GetCustomReportQuery,
  GetSalesHistoryQuery,
  PaginatedSalesResponse,
} from './reports.schema';

function formatIsoDatePtBr(isoDate?: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export class ReportsService {
  constructor(private readonly reportsRepository = new ReportsRepository()) {}

  private getStartDateForPeriod(
    period: DashboardPeriod,
    referenceDate: Date = new Date(),
  ): Date | undefined {
    switch (period) {
      case 'today':
        return getStartOfDayInTimeZone(referenceDate, env.APP_TIMEZONE, 0);
      case '7d':
        return getStartOfDayInTimeZone(referenceDate, env.APP_TIMEZONE, -6);
      case '30d':
        return getStartOfDayInTimeZone(referenceDate, env.APP_TIMEZONE, -29);
      case 'all':
        return undefined;
    }
  }

  private resolveExportPeriodBounds(
    period: ExportReportPeriod,
    startDateStr: string | undefined,
    endDateStr: string | undefined,
    referenceDate: Date = new Date(),
  ): { startDate?: Date; endDate?: Date; periodLabel: string } {
    switch (period) {
      case 'today':
        return {
          startDate: getStartOfDayInTimeZone(
            referenceDate,
            env.APP_TIMEZONE,
            0,
          ),
          periodLabel: 'Hoje',
        };
      case '7d':
        return {
          startDate: getStartOfDayInTimeZone(
            referenceDate,
            env.APP_TIMEZONE,
            -6,
          ),
          periodLabel: 'Últimos 7 dias',
        };
      case '30d':
        return {
          startDate: getStartOfDayInTimeZone(
            referenceDate,
            env.APP_TIMEZONE,
            -29,
          ),
          periodLabel: 'Últimos 30 dias',
        };
      case 'month':
        return {
          startDate: getStartOfMonthInTimeZone(referenceDate, env.APP_TIMEZONE),
          periodLabel: 'Mês atual',
        };
      case 'all':
        return {
          periodLabel: 'Todo o período',
        };
      case 'custom': {
        const { startDate, endDate } = parseCustomDateBoundsInTimeZone(
          startDateStr,
          endDateStr,
          env.APP_TIMEZONE,
        );
        if (startDate && endDate && startDate >= endDate) {
          throw new AppError(
            'A data inicial não pode ser maior que a data final.',
            400,
          );
        }
        const startLabel = formatIsoDatePtBr(startDateStr);
        const endLabel = formatIsoDatePtBr(endDateStr);
        const periodLabel =
          startLabel && endLabel
            ? `${startLabel} até ${endLabel}`
            : startLabel
              ? `A partir de ${startLabel}`
              : endLabel
                ? `Até ${endLabel}`
                : 'Período personalizado';

        return {
          startDate,
          endDate,
          periodLabel,
        };
      }
    }
  }

  async getCustomReportData(
    companyId: string | null,
    query: GetCustomReportQuery,
  ): Promise<CustomReportResponse> {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    const now = new Date();
    const { startDate, endDate, periodLabel } = this.resolveExportPeriodBounds(
      query.period,
      query.startDate,
      query.endDate,
      now,
    );

    const filters: CustomReportFilters = {
      startDate,
      endDate,
      waiterId: query.waiterId,
      tabType: query.tabType,
      paymentMethod: query.paymentMethod,
      categoryId: query.categoryId,
    };

    const [
      companyHeader,
      availableFilters,
      closedSummary,
      paymentRows,
      productRows,
      waiterReportRows,
      dailyRows,
      canceledTabsCount,
      exportTabs,
      cashSessionsData,
    ] = await Promise.all([
      this.reportsRepository.findCompanyHeader(companyId),
      this.reportsRepository.findFilterOptions(companyId),
      this.reportsRepository.aggregateClosedTabsSummary(
        companyId,
        startDate,
        filters,
      ),
      this.reportsRepository.aggregatePaymentsByMethod(
        companyId,
        startDate,
        filters,
      ),
      this.reportsRepository.aggregateProductsInPeriod(
        companyId,
        startDate,
        filters,
      ),
      this.reportsRepository.aggregateWaiterReport(companyId, filters),
      this.reportsRepository.aggregateDailySalesInPeriod(
        companyId,
        env.APP_TIMEZONE,
        startDate,
        filters,
      ),
      this.reportsRepository.countCanceledTabsInPeriod(
        companyId,
        startDate,
        filters,
      ),
      query.includeSalesList
        ? this.reportsRepository.findClosedTabsForExport(
            companyId,
            filters,
            5000,
          )
        : Promise.resolve([]),
      this.reportsRepository.findCashSessionsInPeriod(
        companyId,
        startDate,
        endDate,
      ),
    ]);

    const normalizedProducts = productRows.map((row) => ({
      productId: row.productId,
      productName: row.productName,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      unitPrice: Number(row.unitPrice),
      quantitySold: Number(row.quantitySold),
      totalRevenue: Number(Number(row.totalRevenue).toFixed(2)),
      ordersCount: Number(row.ordersCount),
    }));

    const itemsSoldCount = normalizedProducts.reduce(
      (sum, item) => sum + item.quantitySold,
      0,
    );

    const topProducts = normalizedProducts
      .sort(
        (a, b) =>
          b.quantitySold - a.quantitySold || b.totalRevenue - a.totalRevenue,
      )
      .map((item) => ({
        productId: item.productId,
        productName: item.productName,
        categoryName: item.categoryName,
        unitPrice: item.unitPrice,
        quantitySold: item.quantitySold,
        totalRevenue: item.totalRevenue,
        ordersCount: item.ordersCount,
        sharePercentage:
          itemsSoldCount > 0
            ? Number(((item.quantitySold / itemsSoldCount) * 100).toFixed(1))
            : 0,
      }));

    const categoryMap = new Map<
      string,
      {
        categoryId: string;
        categoryName: string;
        quantitySold: number;
        totalRevenue: number;
      }
    >();

    for (const prod of normalizedProducts) {
      const existingCategory = categoryMap.get(prod.categoryId);
      if (existingCategory) {
        existingCategory.quantitySold += prod.quantitySold;
        existingCategory.totalRevenue = Number(
          (existingCategory.totalRevenue + prod.totalRevenue).toFixed(2),
        );
      } else {
        categoryMap.set(prod.categoryId, {
          categoryId: prod.categoryId,
          categoryName: prod.categoryName,
          quantitySold: prod.quantitySold,
          totalRevenue: prod.totalRevenue,
        });
      }
    }

    const totalCategoryRevenue = Array.from(categoryMap.values()).reduce(
      (sum, c) => sum + c.totalRevenue,
      0,
    );

    const salesByCategory = Array.from(categoryMap.values())
      .sort(
        (a, b) =>
          b.totalRevenue - a.totalRevenue || b.quantitySold - a.quantitySold,
      )
      .map((cat) => ({
        ...cat,
        percentage:
          totalCategoryRevenue > 0
            ? Number(
                ((cat.totalRevenue / totalCategoryRevenue) * 100).toFixed(1),
              )
            : 0,
      }));

    const paymentMap = new Map<
      'PIX' | 'CARD' | 'CASH',
      {
        method: 'PIX' | 'CARD' | 'CASH';
        count: number;
        totalAmount: number;
      }
    >([
      ['PIX', { method: 'PIX', count: 0, totalAmount: 0 }],
      ['CARD', { method: 'CARD', count: 0, totalAmount: 0 }],
      ['CASH', { method: 'CASH', count: 0, totalAmount: 0 }],
    ]);

    for (const row of paymentRows) {
      const entry = paymentMap.get(row.method);
      if (entry) {
        entry.count = row.count;
        entry.totalAmount = row.totalAmount;
      }
    }

    const totalPaymentsAmount = Array.from(paymentMap.values()).reduce(
      (sum, p) => sum + p.totalAmount,
      0,
    );

    const salesByPaymentMethod = Array.from(paymentMap.values())
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .map((payment) => ({
        ...payment,
        percentage:
          totalPaymentsAmount > 0
            ? Number(
                ((payment.totalAmount / totalPaymentsAmount) * 100).toFixed(1),
              )
            : 0,
      }));

    const rawWaiters = waiterReportRows.map((row) => {
      const subtotalRevenue = Number(Number(row.subtotalRevenue).toFixed(2));
      const serviceFeeGenerated = Number(
        Number(row.serviceFeeGenerated).toFixed(2),
      );
      const totalRevenue = Number(
        (subtotalRevenue + serviceFeeGenerated).toFixed(2),
      );
      const tabsCount = Number(row.tabsCount);
      const itemsSold = Number(row.itemsSold);
      const averageTicket =
        tabsCount > 0 ? Number((totalRevenue / tabsCount).toFixed(2)) : 0;

      return {
        waiterId: row.waiterId,
        waiterName: row.waiterName,
        tabsCount,
        itemsSold,
        subtotalRevenue,
        serviceFeeGenerated,
        totalRevenue,
        averageTicket,
      };
    });

    const totalWaitersRevenue = rawWaiters.reduce(
      (sum, w) => sum + w.totalRevenue,
      0,
    );

    const waiters = rawWaiters
      .sort(
        (a, b) =>
          b.totalRevenue - a.totalRevenue || b.itemsSold - a.itemsSold,
      )
      .map((waiter) => ({
        ...waiter,
        sharePercentage:
          totalWaitersRevenue > 0
            ? Number(
                ((waiter.totalRevenue / totalWaitersRevenue) * 100).toFixed(1),
              )
            : 0,
      }));

    const dailySales = dailyRows
      .map((row) => ({
        date: row.date,
        label: `${row.date.slice(8, 10)}/${row.date.slice(5, 7)}`,
        revenue: Number(Number(row.revenue).toFixed(2)),
        salesCount: Number(row.salesCount),
        itemsSold: Number(row.itemsSold),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const sales = exportTabs.map((tab) => ({
      id: tab.id,
      tabType: tab.type,
      tableNumber: tab.table ? tab.table.number : null,
      customerName: tab.customerName,
      waiterName: tab.openedBy?.name ?? null,
      closedByName: tab.closedBy?.name ?? null,
      paymentMethod: tab.payments[0]?.method ?? null,
      itemsCount: tab.items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: Number(tab.subtotal),
      serviceFee: Number(tab.serviceFee),
      discount: Number(tab.discount),
      total: Number(tab.total),
      closedAt: tab.closedAt,
    }));

    const cashSessions = cashSessionsData.sessions.map((session) => {
      const endBound = session.closedAt ?? now;
      let cashSalesInCents = 0;

      for (const payment of cashSessionsData.cashPayments) {
        const closedAt = payment.tab.closedAt;
        if (closedAt && closedAt >= session.openedAt && closedAt <= endBound) {
          cashSalesInCents += Math.round(Number(payment.amount) * 100);
        }
      }

      let suppliesInCents = 0;
      let withdrawalsInCents = 0;
      for (const mov of session.movements) {
        const movCents = Math.round(Number(mov.amount) * 100);
        if (mov.type === 'SUPPLY') {
          suppliesInCents += movCents;
        } else {
          withdrawalsInCents += movCents;
        }
      }

      const openingBalanceInCents = Math.round(
        Number(session.openingBalance) * 100,
      );
      const expectedInCents =
        openingBalanceInCents +
        cashSalesInCents +
        suppliesInCents -
        withdrawalsInCents;
      const closingInCents =
        session.closingBalance !== null
          ? Math.round(Number(session.closingBalance) * 100)
          : null;
      const differenceInCents =
        closingInCents !== null ? closingInCents - expectedInCents : null;

      return {
        id: session.id,
        status: session.status,
        openedAt: session.openedAt,
        closedAt: session.closedAt,
        openedByName: session.openedBy?.name ?? null,
        closedByName: session.closedBy?.name ?? null,
        openingBalance: openingBalanceInCents / 100,
        cashSales: cashSalesInCents / 100,
        totalSupplies: suppliesInCents / 100,
        totalWithdrawals: withdrawalsInCents / 100,
        expectedDrawerCash: expectedInCents / 100,
        closingBalance: closingInCents !== null ? closingInCents / 100 : null,
        difference: differenceInCents !== null ? differenceInCents / 100 : null,
        closingNotes: session.closingNotes,
      };
    });

    const {
      totalRevenue,
      subtotalRevenue,
      serviceFeeRevenue,
      discountRevenue,
      salesCount,
    } = closedSummary;
    const averageTicket =
      salesCount > 0 ? Number((totalRevenue / salesCount).toFixed(2)) : 0;

    return {
      companyName: companyHeader?.name ?? 'Comanda Digital',
      generatedAt: now,
      period: query.period,
      periodLabel,
      summary: {
        totalRevenue,
        subtotalRevenue,
        serviceFeeRevenue,
        discountRevenue,
        salesCount,
        averageTicket,
        itemsSoldCount,
        canceledTabsCount,
      },
      waiters,
      topProducts,
      salesByCategory,
      salesByPaymentMethod,
      dailySales,
      sales,
      cashSessions,
      availableFilters,
    };
  }

  async getSalesHistory(
    companyId: string | null,
    query: GetSalesHistoryQuery,
  ): Promise<PaginatedSalesResponse> {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    const startDate = this.getStartDateForPeriod(query.period, new Date());
    const { rows, total } =
      await this.reportsRepository.findClosedTabsPaginated({
        companyId,
        startDate,
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        tabType: query.tabType,
        paymentMethod: query.paymentMethod,
        sortBy: query.sortBy,
      });

    const items = rows.map((tab) => ({
      id: tab.id,
      tabType: tab.type,
      tableNumber: tab.table ? tab.table.number : null,
      customerName: tab.customerName,
      waiterName: tab.openedBy?.name ?? null,
      closedByName: tab.closedBy?.name ?? null,
      paymentMethod: tab.payments[0]?.method ?? null,
      itemsCount: tab.items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: Number(tab.subtotal),
      serviceFee: Number(tab.serviceFee),
      discount: Number(tab.discount),
      total: Number(tab.total),
      closedAt: tab.closedAt,
    }));

    const totalPages = Math.max(1, Math.ceil(total / query.pageSize));

    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages,
    };
  }

  async getDashboardReport(
    companyId: string | null,
    period: DashboardPeriod = '7d',
  ): Promise<DashboardReportResponse> {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    const now = new Date();
    const startDate = this.getStartDateForPeriod(period, now);

    const [
      closedSummary,
      paymentRows,
      productRows,
      waiterRows,
      dailyRows,
      recentTabs,
      canceledTabsCount,
      activeTabs,
      activeTables,
    ] = await Promise.all([
      this.reportsRepository.aggregateClosedTabsSummary(companyId, startDate),
      this.reportsRepository.aggregatePaymentsByMethod(companyId, startDate),
      this.reportsRepository.aggregateProductsInPeriod(companyId, startDate),
      this.reportsRepository.aggregateWaitersInPeriod(companyId, startDate),
      this.reportsRepository.aggregateDailySalesInPeriod(
        companyId,
        env.APP_TIMEZONE,
        startDate,
      ),
      this.reportsRepository.findRecentClosedTabs(companyId, startDate, 10),
      this.reportsRepository.countCanceledTabsInPeriod(companyId, startDate),
      this.reportsRepository.findActiveTabs(companyId),
      this.reportsRepository.findActiveTables(companyId),
    ]);

    const {
      totalRevenue,
      subtotalRevenue,
      serviceFeeRevenue,
      discountRevenue,
      salesCount,
    } = closedSummary;
    const averageTicket =
      salesCount > 0 ? Number((totalRevenue / salesCount).toFixed(2)) : 0;

    const normalizedProducts = productRows.map((row) => ({
      productId: row.productId,
      productName: row.productName,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      unitPrice: Number(row.unitPrice),
      quantitySold: Number(row.quantitySold),
      totalRevenue: Number(Number(row.totalRevenue).toFixed(2)),
      ordersCount: Number(row.ordersCount),
    }));

    const itemsSoldCount = normalizedProducts.reduce(
      (sum, item) => sum + item.quantitySold,
      0,
    );

    const topProducts = normalizedProducts
      .sort(
        (a, b) =>
          b.quantitySold - a.quantitySold || b.totalRevenue - a.totalRevenue,
      )
      .map((item) => ({
        productId: item.productId,
        productName: item.productName,
        categoryName: item.categoryName,
        unitPrice: item.unitPrice,
        quantitySold: item.quantitySold,
        totalRevenue: item.totalRevenue,
        ordersCount: item.ordersCount,
        sharePercentage:
          itemsSoldCount > 0
            ? Number(((item.quantitySold / itemsSoldCount) * 100).toFixed(1))
            : 0,
      }));

    const topProduct = topProducts[0] ?? null;

    const categoryMap = new Map<
      string,
      {
        categoryId: string;
        categoryName: string;
        quantitySold: number;
        totalRevenue: number;
      }
    >();

    for (const prod of normalizedProducts) {
      const existingCategory = categoryMap.get(prod.categoryId);
      if (existingCategory) {
        existingCategory.quantitySold += prod.quantitySold;
        existingCategory.totalRevenue = Number(
          (existingCategory.totalRevenue + prod.totalRevenue).toFixed(2),
        );
      } else {
        categoryMap.set(prod.categoryId, {
          categoryId: prod.categoryId,
          categoryName: prod.categoryName,
          quantitySold: prod.quantitySold,
          totalRevenue: prod.totalRevenue,
        });
      }
    }

    const totalCategoryRevenue = Array.from(categoryMap.values()).reduce(
      (sum, c) => sum + c.totalRevenue,
      0,
    );

    const salesByCategory = Array.from(categoryMap.values())
      .sort(
        (a, b) =>
          b.totalRevenue - a.totalRevenue || b.quantitySold - a.quantitySold,
      )
      .map((cat) => ({
        ...cat,
        percentage:
          totalCategoryRevenue > 0
            ? Number(
                ((cat.totalRevenue / totalCategoryRevenue) * 100).toFixed(1),
              )
            : 0,
      }));

    const paymentMap = new Map<
      'PIX' | 'CARD' | 'CASH',
      {
        method: 'PIX' | 'CARD' | 'CASH';
        count: number;
        totalAmount: number;
      }
    >([
      ['PIX', { method: 'PIX', count: 0, totalAmount: 0 }],
      ['CARD', { method: 'CARD', count: 0, totalAmount: 0 }],
      ['CASH', { method: 'CASH', count: 0, totalAmount: 0 }],
    ]);

    for (const row of paymentRows) {
      const entry = paymentMap.get(row.method);
      if (entry) {
        entry.count = row.count;
        entry.totalAmount = row.totalAmount;
      }
    }

    const totalPaymentsAmount = Array.from(paymentMap.values()).reduce(
      (sum, p) => sum + p.totalAmount,
      0,
    );

    const salesByPaymentMethod = Array.from(paymentMap.values())
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .map((payment) => ({
        ...payment,
        percentage:
          totalPaymentsAmount > 0
            ? Number(
                ((payment.totalAmount / totalPaymentsAmount) * 100).toFixed(1),
              )
            : 0,
      }));

    const salesByWaiter = waiterRows
      .map((row) => ({
        waiterId: row.waiterId,
        waiterName: row.waiterName,
        itemsSold: Number(row.itemsSold),
        totalRevenue: Number(Number(row.totalRevenue).toFixed(2)),
      }))
      .sort(
        (a, b) => b.totalRevenue - a.totalRevenue || b.itemsSold - a.itemsSold,
      );

    const daysCount =
      period === 'today' ? 1 : period === '7d' ? 7 : period === '30d' ? 30 : 14;
    const dailyMap = new Map<
      string,
      {
        date: string;
        label: string;
        revenue: number;
        salesCount: number;
        itemsSold: number;
      }
    >();

    for (const entry of getRecentDateEntriesInTimeZone(
      now,
      env.APP_TIMEZONE,
      daysCount,
    )) {
      dailyMap.set(entry.date, {
        date: entry.date,
        label: entry.label,
        revenue: 0,
        salesCount: 0,
        itemsSold: 0,
      });
    }

    for (const row of dailyRows) {
      const revenue = Number(Number(row.revenue).toFixed(2));
      const rowSalesCount = Number(row.salesCount);
      const rowItemsSold = Number(row.itemsSold);
      const existingDay = dailyMap.get(row.date);

      if (existingDay) {
        existingDay.revenue = revenue;
        existingDay.salesCount = rowSalesCount;
        existingDay.itemsSold = rowItemsSold;
      } else if (period === 'all') {
        dailyMap.set(row.date, {
          date: row.date,
          label: `${row.date.slice(8, 10)}/${row.date.slice(5, 7)}`,
          revenue,
          salesCount: rowSalesCount,
          itemsSold: rowItemsSold,
        });
      }
    }

    const dailySales = Array.from(dailyMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    const recentSales = recentTabs.map((tab) => ({
      id: tab.id,
      tabType: tab.type,
      tableNumber: tab.table ? tab.table.number : null,
      customerName: tab.customerName,
      waiterName: tab.openedBy?.name ?? null,
      closedByName: tab.closedBy?.name ?? null,
      paymentMethod: tab.payments[0]?.method ?? null,
      itemsCount: tab.items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: Number(tab.subtotal),
      serviceFee: Number(tab.serviceFee),
      discount: Number(tab.discount),
      total: Number(tab.total),
      closedAt: tab.closedAt,
    }));

    const openTabsCount = activeTabs.filter((t) => t.status === 'OPEN').length;
    const closingTabsCount = activeTabs.filter(
      (t) => t.status === 'CLOSING',
    ).length;
    const openConsumptionTotal = Number(
      activeTabs
        .reduce((sum, t) => sum + Number(t.total), 0)
        .toFixed(2),
    );
    const occupiedTablesCount = activeTables.filter(
      (t) => t.status !== 'FREE',
    ).length;

    return {
      period,
      summary: {
        totalRevenue,
        subtotalRevenue,
        serviceFeeRevenue,
        discountRevenue,
        salesCount,
        averageTicket,
        itemsSoldCount,
        canceledTabsCount,
      },
      liveOperation: {
        openTabsCount,
        closingTabsCount,
        openConsumptionTotal,
        occupiedTablesCount,
        totalActiveTablesCount: activeTables.length,
      },
      topProduct,
      topProducts,
      salesByCategory,
      salesByPaymentMethod,
      salesByWaiter,
      dailySales,
      recentSales,
    };
  }
}
