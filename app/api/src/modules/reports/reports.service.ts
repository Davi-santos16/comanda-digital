import { AppError } from '@/shared/errors/app-error';
import { ReportsRepository } from './reports.repository';
import {
  DashboardPeriod,
  DashboardReportResponse,
} from './reports.schema';

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateLabel(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

export class ReportsService {
  constructor(private readonly reportsRepository = new ReportsRepository()) {}

  private getStartDateForPeriod(period: DashboardPeriod): Date | undefined {
    const now = new Date();
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0,
    );

    switch (period) {
      case 'today':
        return start;
      case '7d':
        start.setDate(start.getDate() - 6);
        return start;
      case '30d':
        start.setDate(start.getDate() - 29);
        return start;
      case 'all':
        return undefined;
    }
  }

  async getDashboardReport(
    companyId: string | null,
    period: DashboardPeriod = '7d',
  ): Promise<DashboardReportResponse> {
    if (!companyId) {
      throw new AppError('User is not associated with any company', 403);
    }

    const startDate = this.getStartDateForPeriod(period);

    const [closedTabs, canceledTabsCount, activeTabs, activeTables] =
      await Promise.all([
        this.reportsRepository.findClosedTabsInPeriod(companyId, startDate),
        this.reportsRepository.countCanceledTabsInPeriod(companyId, startDate),
        this.reportsRepository.findActiveTabs(companyId),
        this.reportsRepository.findActiveTables(companyId),
      ]);

    let totalRevenue = 0;
    let subtotalRevenue = 0;
    let serviceFeeRevenue = 0;
    let itemsSoldCount = 0;

    const productMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        categoryName: string;
        unitPrice: number;
        quantitySold: number;
        totalRevenue: number;
        tabIds: Set<string>;
      }
    >();

    const categoryMap = new Map<
      string,
      {
        categoryId: string;
        categoryName: string;
        quantitySold: number;
        totalRevenue: number;
      }
    >();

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

    const waiterMap = new Map<
      string,
      {
        waiterId: string;
        waiterName: string;
        itemsSold: number;
        totalRevenue: number;
      }
    >();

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

    const today = new Date();
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - i,
      );
      const key = formatDateKey(d);
      dailyMap.set(key, {
        date: key,
        label: formatDateLabel(d),
        revenue: 0,
        salesCount: 0,
        itemsSold: 0,
      });
    }

    for (const tab of closedTabs) {
      const tabTotal = Number(tab.total);
      const tabSubtotal = Number(tab.subtotal);
      const tabServiceFee = Number(tab.serviceFee);

      totalRevenue += tabTotal;
      subtotalRevenue += tabSubtotal;
      serviceFeeRevenue += tabServiceFee;

      const closedDate = tab.closedAt ?? tab.updatedAt;
      const dayKey = formatDateKey(closedDate);
      const existingDay = dailyMap.get(dayKey);
      if (existingDay) {
        existingDay.revenue = Number(
          (existingDay.revenue + tabTotal).toFixed(2),
        );
        existingDay.salesCount += 1;
      } else if (period === 'all') {
        dailyMap.set(dayKey, {
          date: dayKey,
          label: formatDateLabel(closedDate),
          revenue: Number(tabTotal.toFixed(2)),
          salesCount: 1,
          itemsSold: 0,
        });
      }

      if (tab.payments.length > 0) {
        for (const payment of tab.payments) {
          const entry = paymentMap.get(payment.method);
          if (entry) {
            entry.count += 1;
            entry.totalAmount = Number(
              (entry.totalAmount + Number(payment.amount)).toFixed(2),
            );
          }
        }
      }

      for (const item of tab.items) {
        const qty = item.quantity;
        const price = Number(item.unitPrice);
        const itemRevenue = Number((qty * price).toFixed(2));

        itemsSoldCount += qty;

        const dayEntry = dailyMap.get(dayKey);
        if (dayEntry) {
          dayEntry.itemsSold += qty;
        }

        const existingProduct = productMap.get(item.productId);
        if (existingProduct) {
          existingProduct.quantitySold += qty;
          existingProduct.totalRevenue = Number(
            (existingProduct.totalRevenue + itemRevenue).toFixed(2),
          );
          existingProduct.tabIds.add(tab.id);
        } else {
          productMap.set(item.productId, {
            productId: item.productId,
            productName: item.product.name,
            categoryName: item.product.category.name,
            unitPrice: Number(item.product.price),
            quantitySold: qty,
            totalRevenue: itemRevenue,
            tabIds: new Set([tab.id]),
          });
        }

        const catId = item.product.category.id;
        const existingCategory = categoryMap.get(catId);
        if (existingCategory) {
          existingCategory.quantitySold += qty;
          existingCategory.totalRevenue = Number(
            (existingCategory.totalRevenue + itemRevenue).toFixed(2),
          );
        } else {
          categoryMap.set(catId, {
            categoryId: catId,
            categoryName: item.product.category.name,
            quantitySold: qty,
            totalRevenue: itemRevenue,
          });
        }

        const waiterId = item.waiter?.id ?? tab.openedBy?.id ?? 'unassigned';
        const waiterName =
          item.waiter?.name ?? tab.openedBy?.name ?? 'Não identificado';
        const existingWaiter = waiterMap.get(waiterId);
        if (existingWaiter) {
          existingWaiter.itemsSold += qty;
          existingWaiter.totalRevenue = Number(
            (existingWaiter.totalRevenue + itemRevenue).toFixed(2),
          );
        } else {
          waiterMap.set(waiterId, {
            waiterId,
            waiterName,
            itemsSold: qty,
            totalRevenue: itemRevenue,
          });
        }
      }
    }

    totalRevenue = Number(totalRevenue.toFixed(2));
    subtotalRevenue = Number(subtotalRevenue.toFixed(2));
    serviceFeeRevenue = Number(serviceFeeRevenue.toFixed(2));
    const salesCount = closedTabs.length;
    const averageTicket =
      salesCount > 0 ? Number((totalRevenue / salesCount).toFixed(2)) : 0;

    const topProducts = Array.from(productMap.values())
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
        ordersCount: item.tabIds.size,
        sharePercentage:
          itemsSoldCount > 0
            ? Number(((item.quantitySold / itemsSoldCount) * 100).toFixed(1))
            : 0,
      }));

    const topProduct = topProducts[0] ?? null;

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
            ? Number(((cat.totalRevenue / totalCategoryRevenue) * 100).toFixed(1))
            : 0,
      }));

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

    const salesByWaiter = Array.from(waiterMap.values()).sort(
      (a, b) => b.totalRevenue - a.totalRevenue || b.itemsSold - a.itemsSold,
    );

    const dailySales = Array.from(dailyMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    const recentSales = closedTabs.slice(0, 10).map((tab) => ({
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
