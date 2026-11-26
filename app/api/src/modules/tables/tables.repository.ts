import { prisma } from '@/shared/database/prisma';
import {
  Prisma,
  RestaurantTable,
  Tab,
  TableStatus,
} from '../../../generated/prisma/client';

export type TableWithActiveTab = RestaurantTable & {
  tabs?: Array<
    Tab & {
      openedBy: { name: string } | null;
      items: Array<{ quantity: number }>;
    }
  >;
};

const activeTabInclude = {
  tabs: {
    where: {
      status: {
        in: ['OPEN', 'CLOSING'] as ('OPEN' | 'CLOSING')[],
      },
    },
    orderBy: {
      openedAt: 'desc' as const,
    },
    take: 1,
    include: {
      openedBy: {
        select: {
          name: true,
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
    },
  },
};

export class TablesRepository {
  async findById(
    id: string,
    companyId: string,
  ): Promise<TableWithActiveTab | null> {
    return prisma.restaurantTable.findFirst({
      where: { id, companyId },
      include: activeTabInclude,
    });
  }

  async findByNumber(
    number: number,
    companyId: string,
  ): Promise<RestaurantTable | null> {
    return prisma.restaurantTable.findUnique({
      where: {
        companyId_number: {
          companyId,
          number,
        },
      },
    });
  }

  async findExistingNumbersInRange(
    companyId: string,
    startNumber: number,
    endNumber: number,
  ): Promise<number[]> {
    const existing = await prisma.restaurantTable.findMany({
      where: {
        companyId,
        number: {
          gte: startNumber,
          lte: endNumber,
        },
      },
      select: {
        number: true,
      },
    });

    return existing.map((t) => t.number);
  }

  async createManyNumbers(
    companyId: string,
    numbers: number[],
  ): Promise<number> {
    if (numbers.length === 0) return 0;

    const result = await prisma.restaurantTable.createMany({
      data: numbers.map((number) => ({
        companyId,
        number,
        active: true,
      })),
      skipDuplicates: true,
    });

    return result.count;
  }

  async findAll(
    companyId: string,
    filters?: {
      onlyActive?: boolean;
      status?: TableStatus;
    },
  ): Promise<TableWithActiveTab[]> {
    return prisma.restaurantTable.findMany({
      where: {
        companyId,
        ...(filters?.onlyActive ? { active: true } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
      },
      include: activeTabInclude,
      orderBy: { number: 'asc' },
    });
  }

  async countTabs(tableId: string): Promise<number> {
    return prisma.tab.count({
      where: { tableId },
    });
  }

  async hasOpenTab(tableId: string): Promise<boolean> {
    const openTabCount = await prisma.tab.count({
      where: {
        tableId,
        status: {
          in: ['OPEN', 'CLOSING'],
        },
      },
    });

    return openTabCount > 0;
  }

  async create(
    data: Prisma.RestaurantTableUncheckedCreateInput,
  ): Promise<TableWithActiveTab> {
    return prisma.restaurantTable.create({
      data,
      include: activeTabInclude,
    });
  }

  async update(
    id: string,
    data: Prisma.RestaurantTableUpdateInput,
  ): Promise<TableWithActiveTab> {
    return prisma.restaurantTable.update({
      where: { id },
      data,
      include: activeTabInclude,
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.restaurantTable.delete({
      where: { id },
    });
  }
}
