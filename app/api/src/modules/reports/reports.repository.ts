import { prisma } from '@/shared/database/prisma';

export class ReportsRepository {
  async findClosedTabsInPeriod(companyId: string, startDate?: Date) {
    return prisma.tab.findMany({
      where: {
        status: 'CLOSED',
        table: {
          companyId,
        },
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
      include: {
        table: {
          select: {
            id: true,
            number: true,
          },
        },
        openedBy: {
          select: {
            id: true,
            name: true,
          },
        },
        closedBy: {
          select: {
            id: true,
            name: true,
          },
        },
        payments: {
          select: {
            id: true,
            method: true,
            amount: true,
            paidAt: true,
          },
        },
        items: {
          where: {
            status: {
              not: 'CANCELED',
            },
          },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                price: true,
                category: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
            waiter: {
              select: {
                id: true,
                name: true,
              },
            },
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
        status: 'CANCELED',
        table: {
          companyId,
        },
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
        status: {
          in: ['OPEN', 'CLOSING'],
        },
        table: {
          companyId,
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
