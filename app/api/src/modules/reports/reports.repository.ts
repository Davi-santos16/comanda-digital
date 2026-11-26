import { prisma } from '@/shared/database/prisma';
import { PaymentMethod, Prisma } from '../../../generated/prisma/client';

export interface AggregatedProductRow {
  productId: string;
  productName: string;
  categoryId: string;
  categoryName: string;
  unitPrice: Prisma.Decimal | number | string;
  quantitySold: number;
  totalRevenue: Prisma.Decimal | number | string;
  ordersCount: number;
}

export interface AggregatedWaiterRow {
  waiterId: string;
  waiterName: string;
  itemsSold: number;
  totalRevenue: Prisma.Decimal | number | string;
}

export interface AggregatedDailySalesRow {
  date: string;
  revenue: Prisma.Decimal | number | string;
  salesCount: number;
  itemsSold: number;
}

export interface AggregatedPaymentMethodRow {
  method: PaymentMethod;
  count: number;
  totalAmount: number;
}

export class ReportsRepository {
  async aggregateClosedTabsSummary(companyId: string, startDate?: Date) {
    const result = await prisma.tab.aggregate({
      where: {
        companyId,
        status: 'CLOSED',
        ...(startDate
          ? {
              closedAt: {
                gte: startDate,
              },
            }
          : {}),
      },
      _count: {
        _all: true,
      },
      _sum: {
        total: true,
        subtotal: true,
        serviceFee: true,
      },
    });

    return {
      salesCount: result._count._all,
      totalRevenue: Number(Number(result._sum.total ?? 0).toFixed(2)),
      subtotalRevenue: Number(Number(result._sum.subtotal ?? 0).toFixed(2)),
      serviceFeeRevenue: Number(Number(result._sum.serviceFee ?? 0).toFixed(2)),
    };
  }

  async aggregatePaymentsByMethod(
    companyId: string,
    startDate?: Date,
  ): Promise<AggregatedPaymentMethodRow[]> {
    const grouped = await prisma.payment.groupBy({
      by: ['method'],
      where: {
        tab: {
          companyId,
          status: 'CLOSED',
          ...(startDate
            ? {
                closedAt: {
                  gte: startDate,
                },
              }
            : {}),
        },
      },
      _count: {
        _all: true,
      },
      _sum: {
        amount: true,
      },
    });

    return grouped.map((row) => ({
      method: row.method,
      count: row._count._all,
      totalAmount: Number(Number(row._sum.amount ?? 0).toFixed(2)),
    }));
  }

  async aggregateProductsInPeriod(
    companyId: string,
    startDate?: Date,
  ): Promise<AggregatedProductRow[]> {
    const dateFilter = startDate
      ? Prisma.sql`AND t."closed_at" >= ${startDate}`
      : Prisma.empty;

    return prisma.$queryRaw<AggregatedProductRow[]>`
      SELECT
        p."id" AS "productId",
        p."name" AS "productName",
        c."id" AS "categoryId",
        c."name" AS "categoryName",
        p."price" AS "unitPrice",
        SUM(oi."quantity")::int AS "quantitySold",
        ROUND(SUM(oi."quantity" * oi."unit_price"), 2) AS "totalRevenue",
        COUNT(DISTINCT oi."tab_id")::int AS "ordersCount"
      FROM "order_items" oi
      INNER JOIN "tabs" t ON t."id" = oi."tab_id"
      INNER JOIN "products" p ON p."id" = oi."product_id"
      INNER JOIN "categories" c ON c."id" = p."category_id"
      WHERE t."company_id" = ${companyId}
        AND t."status" = 'CLOSED'
        AND oi."status" <> 'CANCELED'
        ${dateFilter}
      GROUP BY p."id", p."name", c."id", c."name", p."price"
      ORDER BY "quantitySold" DESC, "totalRevenue" DESC
    `;
  }

  async aggregateWaitersInPeriod(
    companyId: string,
    startDate?: Date,
  ): Promise<AggregatedWaiterRow[]> {
    const dateFilter = startDate
      ? Prisma.sql`AND t."closed_at" >= ${startDate}`
      : Prisma.empty;

    return prisma.$queryRaw<AggregatedWaiterRow[]>`
      SELECT
        COALESCE(uw."id", uo."id", 'unassigned') AS "waiterId",
        COALESCE(uw."name", uo."name", 'Não identificado') AS "waiterName",
        SUM(oi."quantity")::int AS "itemsSold",
        ROUND(SUM(oi."quantity" * oi."unit_price"), 2) AS "totalRevenue"
      FROM "order_items" oi
      INNER JOIN "tabs" t ON t."id" = oi."tab_id"
      LEFT JOIN "users" uw ON uw."id" = oi."waiter_id"
      LEFT JOIN "users" uo ON uo."id" = t."opened_by_id"
      WHERE t."company_id" = ${companyId}
        AND t."status" = 'CLOSED'
        AND oi."status" <> 'CANCELED'
        ${dateFilter}
      GROUP BY
        COALESCE(uw."id", uo."id", 'unassigned'),
        COALESCE(uw."name", uo."name", 'Não identificado')
      ORDER BY "totalRevenue" DESC, "itemsSold" DESC
    `;
  }

  async aggregateDailySalesInPeriod(
    companyId: string,
    timeZone: string,
    startDate?: Date,
  ): Promise<AggregatedDailySalesRow[]> {
    const dateFilter = startDate
      ? Prisma.sql`AND t."closed_at" >= ${startDate}`
      : Prisma.empty;

    return prisma.$queryRaw<AggregatedDailySalesRow[]>`
      WITH tab_items AS (
        SELECT
          oi."tab_id" AS "tabId",
          SUM(oi."quantity")::int AS "itemsSold"
        FROM "order_items" oi
        INNER JOIN "tabs" t ON t."id" = oi."tab_id"
        WHERE t."company_id" = ${companyId}
          AND t."status" = 'CLOSED'
          AND oi."status" <> 'CANCELED'
          ${dateFilter}
        GROUP BY oi."tab_id"
      )
      SELECT
        TO_CHAR(
          ((COALESCE(t."closed_at", t."updated_at") AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone})::date,
          'YYYY-MM-DD'
        ) AS "date",
        ROUND(SUM(t."total"), 2) AS "revenue",
        COUNT(t."id")::int AS "salesCount",
        COALESCE(SUM(ti."itemsSold"), 0)::int AS "itemsSold"
      FROM "tabs" t
      LEFT JOIN tab_items ti ON ti."tabId" = t."id"
      WHERE t."company_id" = ${companyId}
        AND t."status" = 'CLOSED'
        ${dateFilter}
      GROUP BY 1
      ORDER BY 1 ASC
    `;
  }

  async findRecentClosedTabs(
    companyId: string,
    startDate?: Date,
    limit = 10,
  ) {
    return prisma.tab.findMany({
      where: {
        companyId,
        status: 'CLOSED',
        ...(startDate
          ? {
              closedAt: {
                gte: startDate,
              },
            }
          : {}),
      },
      orderBy: {
        closedAt: 'desc',
      },
      take: limit,
      select: {
        id: true,
        type: true,
        customerName: true,
        subtotal: true,
        serviceFee: true,
        total: true,
        closedAt: true,
        table: {
          select: {
            number: true,
          },
        },
        openedBy: {
          select: {
            name: true,
          },
        },
        closedBy: {
          select: {
            name: true,
          },
        },
        payments: {
          select: {
            method: true,
          },
        },
        items: {
          where: {
            status: {
              not: 'CANCELED',
            },
          },
          select: {
            quantity: true,
          },
        },
      },
    });
  }

  async countCanceledTabsInPeriod(
    companyId: string,
    startDate?: Date,
  ): Promise<number> {
    return prisma.tab.count({
      where: {
        companyId,
        status: 'CANCELED',
        ...(startDate
          ? {
              closedAt: {
                gte: startDate,
              },
            }
          : {}),
      },
    });
  }

  async findActiveTabs(companyId: string) {
    return prisma.tab.findMany({
      where: {
        companyId,
        status: {
          in: ['OPEN', 'CLOSING'],
        },
      },
      select: {
        id: true,
        status: true,
        total: true,
      },
    });
  }

  async findActiveTables(companyId: string) {
    return prisma.restaurantTable.findMany({
      where: {
        companyId,
        active: true,
      },
      select: {
        id: true,
        status: true,
      },
    });
  }
}
