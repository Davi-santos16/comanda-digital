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

export interface AggregatedWaiterReportRow {
  waiterId: string;
  waiterName: string;
  tabsCount: number;
  itemsSold: number;
  subtotalRevenue: Prisma.Decimal | number | string;
  serviceFeeGenerated: Prisma.Decimal | number | string;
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

export interface CustomReportFilters {
  startDate?: Date;
  endDate?: Date;
  waiterId?: string;
  tabType?: 'ALL' | 'TABLE' | 'COUNTER' | 'TAKEOUT';
  paymentMethod?: 'ALL' | 'PIX' | 'CARD' | 'CASH';
  categoryId?: string;
}

const CLOSED_TAB_SUMMARY_SELECT = {
  id: true,
  type: true,
  customerName: true,
  subtotal: true,
  serviceFee: true,
  discount: true,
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
        not: 'CANCELED' as const,
      },
    },
    select: {
      quantity: true,
    },
  },
} satisfies Prisma.TabSelect;

export interface FindClosedTabsPaginatedParams {
  companyId: string;
  startDate?: Date;
  page: number;
  pageSize: number;
  search?: string;
  tabType?: 'ALL' | 'TABLE' | 'COUNTER' | 'TAKEOUT';
  paymentMethod?: 'ALL' | 'PIX' | 'CARD' | 'CASH';
  sortBy?: 'closedAt_desc' | 'closedAt_asc' | 'total_desc' | 'total_asc';
}

function buildPrismaTabWhere(
  companyId: string,
  status: 'CLOSED' | 'CANCELED',
  filters: CustomReportFilters = {},
): Prisma.TabWhereInput {
  const { startDate, endDate, waiterId, tabType, paymentMethod } = filters;

  const closedAtFilter: Prisma.DateTimeNullableFilter = {
    ...(startDate ? { gte: startDate } : {}),
    ...(endDate ? { lt: endDate } : {}),
  };

  const hasDateBounds = Boolean(startDate || endDate);

  const waiterFilter: Prisma.TabWhereInput =
    waiterId && waiterId !== 'ALL'
      ? waiterId === 'unassigned'
        ? {
            openedById: null,
            items: {
              none: {
                waiterId: { not: null },
              },
            },
          }
        : {
            OR: [
              { openedById: waiterId },
              {
                items: {
                  some: {
                    waiterId,
                    status: { not: 'CANCELED' },
                  },
                },
              },
            ],
          }
      : {};

  return {
    companyId,
    status,
    ...(hasDateBounds ? { closedAt: closedAtFilter } : {}),
    ...(tabType && tabType !== 'ALL' ? { type: tabType } : {}),
    ...(paymentMethod && paymentMethod !== 'ALL'
      ? {
          payments: {
            some: {
              method: paymentMethod,
            },
          },
        }
      : {}),
    ...waiterFilter,
  };
}

function buildSqlFilterFragments(filters: CustomReportFilters = {}) {
  const { startDate, endDate, waiterId, tabType, paymentMethod, categoryId } =
    filters;

  const startDateSql = startDate
    ? Prisma.sql`AND t."closed_at" >= ${startDate}`
    : Prisma.empty;
  const endDateSql = endDate
    ? Prisma.sql`AND t."closed_at" < ${endDate}`
    : Prisma.empty;
  const tabTypeSql =
    tabType && tabType !== 'ALL'
      ? Prisma.sql`AND t."type"::text = ${tabType}`
      : Prisma.empty;
  const paymentMethodSql =
    paymentMethod && paymentMethod !== 'ALL'
      ? Prisma.sql`AND EXISTS (SELECT 1 FROM "payments" pay WHERE pay."tab_id" = t."id" AND pay."method"::text = ${paymentMethod})`
      : Prisma.empty;
  const waiterSql =
    waiterId && waiterId !== 'ALL'
      ? Prisma.sql`AND COALESCE(oi."waiter_id", t."opened_by_id", 'unassigned') = ${waiterId}`
      : Prisma.empty;
  const tabWaiterSql =
    waiterId && waiterId !== 'ALL'
      ? Prisma.sql`AND (COALESCE(t."opened_by_id", 'unassigned') = ${waiterId} OR EXISTS (SELECT 1 FROM "order_items" oiw WHERE oiw."tab_id" = t."id" AND oiw."status" <> 'CANCELED' AND COALESCE(oiw."waiter_id", t."opened_by_id", 'unassigned') = ${waiterId}))`
      : Prisma.empty;
  const categorySql =
    categoryId && categoryId !== 'ALL'
      ? Prisma.sql`AND c."id" = ${categoryId}`
      : Prisma.empty;

  return {
    startDateSql,
    endDateSql,
    tabTypeSql,
    paymentMethodSql,
    waiterSql,
    tabWaiterSql,
    categorySql,
  };
}

export class ReportsRepository {
  async findCompanyHeader(companyId: string) {
    return prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, slug: true },
    });
  }

  async findFilterOptions(companyId: string) {
    const [waiters, categories] = await Promise.all([
      prisma.user.findMany({
        where: {
          companyId,
          role: { in: ['WAITER', 'ADMIN', 'CASHIER'] },
        },
        orderBy: [{ active: 'desc' }, { name: 'asc' }],
        select: { id: true, name: true },
      }),
      prisma.category.findMany({
        where: { companyId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true },
      }),
    ]);

    return { waiters, categories };
  }

  async aggregateClosedTabsSummary(
    companyId: string,
    startDate?: Date,
    extraFilters?: CustomReportFilters,
  ) {
    const where = buildPrismaTabWhere(companyId, 'CLOSED', {
      startDate,
      ...extraFilters,
    });

    const result = await prisma.tab.aggregate({
      where,
      _count: {
        _all: true,
      },
      _sum: {
        total: true,
        subtotal: true,
        serviceFee: true,
        discount: true,
      },
    });

    return {
      salesCount: result._count._all,
      totalRevenue: Number(Number(result._sum.total ?? 0).toFixed(2)),
      subtotalRevenue: Number(Number(result._sum.subtotal ?? 0).toFixed(2)),
      serviceFeeRevenue: Number(Number(result._sum.serviceFee ?? 0).toFixed(2)),
      discountRevenue: Number(Number(result._sum.discount ?? 0).toFixed(2)),
    };
  }

  async aggregatePaymentsByMethod(
    companyId: string,
    startDate?: Date,
    extraFilters?: CustomReportFilters,
  ): Promise<AggregatedPaymentMethodRow[]> {
    const tabWhere = buildPrismaTabWhere(companyId, 'CLOSED', {
      startDate,
      ...extraFilters,
    });

    const grouped = await prisma.payment.groupBy({
      by: ['method'],
      where: {
        tab: tabWhere,
        ...(extraFilters?.paymentMethod &&
        extraFilters.paymentMethod !== 'ALL'
          ? { method: extraFilters.paymentMethod }
          : {}),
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
    extraFilters?: CustomReportFilters,
  ): Promise<AggregatedProductRow[]> {
    const {
      startDateSql,
      endDateSql,
      tabTypeSql,
      paymentMethodSql,
      waiterSql,
      categorySql,
    } = buildSqlFilterFragments({ startDate, ...extraFilters });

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
        ${startDateSql}
        ${endDateSql}
        ${tabTypeSql}
        ${paymentMethodSql}
        ${waiterSql}
        ${categorySql}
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

  async aggregateWaiterReport(
    companyId: string,
    filters: CustomReportFilters = {},
  ): Promise<AggregatedWaiterReportRow[]> {
    const {
      startDateSql,
      endDateSql,
      tabTypeSql,
      paymentMethodSql,
      waiterSql,
      categorySql,
    } = buildSqlFilterFragments(filters);

    return prisma.$queryRaw<AggregatedWaiterReportRow[]>`
      SELECT
        COALESCE(uw."id", uo."id", 'unassigned') AS "waiterId",
        COALESCE(uw."name", uo."name", 'Não identificado') AS "waiterName",
        COUNT(DISTINCT t."id")::int AS "tabsCount",
        SUM(oi."quantity")::int AS "itemsSold",
        ROUND(SUM(oi."quantity" * oi."unit_price"), 2) AS "subtotalRevenue",
        ROUND(
          SUM(
            CASE
              WHEN t."subtotal" > 0 THEN (oi."quantity" * oi."unit_price") * (t."service_fee" / t."subtotal")
              ELSE 0
            END
          ),
          2
        ) AS "serviceFeeGenerated"
      FROM "order_items" oi
      INNER JOIN "tabs" t ON t."id" = oi."tab_id"
      INNER JOIN "products" p ON p."id" = oi."product_id"
      INNER JOIN "categories" c ON c."id" = p."category_id"
      LEFT JOIN "users" uw ON uw."id" = oi."waiter_id"
      LEFT JOIN "users" uo ON uo."id" = t."opened_by_id"
      WHERE t."company_id" = ${companyId}
        AND t."status" = 'CLOSED'
        AND oi."status" <> 'CANCELED'
        ${startDateSql}
        ${endDateSql}
        ${tabTypeSql}
        ${paymentMethodSql}
        ${waiterSql}
        ${categorySql}
      GROUP BY
        COALESCE(uw."id", uo."id", 'unassigned'),
        COALESCE(uw."name", uo."name", 'Não identificado')
      ORDER BY "subtotalRevenue" DESC, "itemsSold" DESC
    `;
  }

  async aggregateDailySalesInPeriod(
    companyId: string,
    timeZone: string,
    startDate?: Date,
    extraFilters?: CustomReportFilters,
  ): Promise<AggregatedDailySalesRow[]> {
    const {
      startDateSql,
      endDateSql,
      tabTypeSql,
      paymentMethodSql,
      waiterSql,
      tabWaiterSql,
    } = buildSqlFilterFragments({ startDate, ...extraFilters });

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
          ${startDateSql}
          ${endDateSql}
          ${tabTypeSql}
          ${paymentMethodSql}
          ${waiterSql}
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
        ${startDateSql}
        ${endDateSql}
        ${tabTypeSql}
        ${paymentMethodSql}
        ${tabWaiterSql}
      GROUP BY 1
      ORDER BY 1 ASC
    `;
  }

  async findClosedTabsForExport(
    companyId: string,
    filters: CustomReportFilters = {},
    limit = 5000,
  ) {
    const where = buildPrismaTabWhere(companyId, 'CLOSED', filters);
    return prisma.tab.findMany({
      where,
      orderBy: {
        closedAt: 'desc',
      },
      take: limit,
      select: CLOSED_TAB_SUMMARY_SELECT,
    });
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
      select: CLOSED_TAB_SUMMARY_SELECT,
    });
  }

  async findClosedTabsPaginated(params: FindClosedTabsPaginatedParams) {
    const {
      companyId,
      startDate,
      page,
      pageSize,
      search,
      tabType = 'ALL',
      paymentMethod = 'ALL',
      sortBy = 'closedAt_desc',
    } = params;

    const trimmedSearch = search?.trim();
    const searchOr: Prisma.TabWhereInput[] = [];

    if (trimmedSearch) {
      searchOr.push(
        {
          customerName: {
            contains: trimmedSearch,
            mode: 'insensitive',
          },
        },
        {
          openedBy: {
            name: {
              contains: trimmedSearch,
              mode: 'insensitive',
            },
          },
        },
        {
          closedBy: {
            name: {
              contains: trimmedSearch,
              mode: 'insensitive',
            },
          },
        },
      );

      const tableMatch = trimmedSearch.match(/^(?:mesa\s*#?\s*|#)?(\d+)$/i);
      const parsedTableNumber = tableMatch ? Number(tableMatch[1]) : null;

      if (
        parsedTableNumber !== null &&
        Number.isInteger(parsedTableNumber) &&
        parsedTableNumber > 0
      ) {
        searchOr.push({
          table: {
            number: parsedTableNumber,
          },
        });
      }

      if (/^balc[aã]o$/i.test(trimmedSearch)) {
        searchOr.push({
          type: 'COUNTER',
        });
      }

      if (/^(?:retirada|viagem|para\s+viagem)$/i.test(trimmedSearch)) {
        searchOr.push({
          type: 'TAKEOUT',
        });
      }
    }

    const where: Prisma.TabWhereInput = {
      companyId,
      status: 'CLOSED',
      ...(startDate
        ? {
            closedAt: {
              gte: startDate,
            },
          }
        : {}),
      ...(tabType !== 'ALL'
        ? {
            type: tabType,
          }
        : {}),
      ...(paymentMethod !== 'ALL'
        ? {
            payments: {
              some: {
                method: paymentMethod,
              },
            },
          }
        : {}),
      ...(searchOr.length > 0
        ? {
            OR: searchOr,
          }
        : {}),
    };

    const orderBy: Prisma.TabOrderByWithRelationInput[] =
      sortBy === 'closedAt_asc'
        ? [{ closedAt: 'asc' }]
        : sortBy === 'total_desc'
          ? [{ total: 'desc' }, { closedAt: 'desc' }]
          : sortBy === 'total_asc'
            ? [{ total: 'asc' }, { closedAt: 'desc' }]
            : [{ closedAt: 'desc' }];

    const skip = (page - 1) * pageSize;

    const [rows, total] = await Promise.all([
      prisma.tab.findMany({
        where,
        orderBy,
        skip,
        take: pageSize,
        select: CLOSED_TAB_SUMMARY_SELECT,
      }),
      prisma.tab.count({ where }),
    ]);

    return {
      rows,
      total,
    };
  }

  async countCanceledTabsInPeriod(
    companyId: string,
    startDate?: Date,
    extraFilters?: CustomReportFilters,
  ): Promise<number> {
    const where = buildPrismaTabWhere(companyId, 'CANCELED', {
      startDate,
      ...extraFilters,
    });
    return prisma.tab.count({ where });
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

  async findCashSessionsInPeriod(
    companyId: string,
    startDate?: Date,
    endDate?: Date,
  ) {
    const dateRange: Prisma.DateTimeFilter = {
      ...(startDate ? { gte: startDate } : {}),
      ...(endDate ? { lt: endDate } : {}),
    };
    const hasDateBounds = Boolean(startDate || endDate);

    const sessions = await prisma.cashSession.findMany({
      where: {
        companyId,
        ...(hasDateBounds
          ? {
              OR: [{ openedAt: dateRange }, { closedAt: dateRange }],
            }
          : {}),
      },
      orderBy: {
        openedAt: 'desc',
      },
      take: 200,
      include: {
        openedBy: { select: { name: true } },
        closedBy: { select: { name: true } },
        movements: { select: { type: true, amount: true } },
      },
    });

    if (sessions.length === 0) {
      return { sessions: [], cashPayments: [] };
    }

    const minOpenedAt = sessions.reduce(
      (earliest, s) => (s.openedAt < earliest ? s.openedAt : earliest),
      sessions[0].openedAt,
    );
    const hasOpenSession = sessions.some((s) => s.closedAt === null);
    const maxClosedAt = hasOpenSession
      ? undefined
      : sessions.reduce<Date | undefined>((latest, s) => {
          if (!s.closedAt) return latest;
          if (!latest || s.closedAt > latest) return s.closedAt;
          return latest;
        }, undefined);

    const cashPayments = await prisma.payment.findMany({
      where: {
        method: 'CASH',
        tab: {
          companyId,
          status: 'CLOSED',
          closedAt: {
            gte: minOpenedAt,
            ...(maxClosedAt ? { lte: maxClosedAt } : {}),
          },
        },
      },
      select: {
        amount: true,
        tab: {
          select: {
            closedAt: true,
          },
        },
      },
    });

    return { sessions, cashPayments };
  }
}
