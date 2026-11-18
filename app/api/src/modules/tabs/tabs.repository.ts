import { prisma } from '@/shared/database/prisma';
import {
  OrderItem,
  PaymentMethod,
  RestaurantTable,
  Tab,
  TableStatus,
  TabStatus,
} from '../../../generated/prisma/client';

export type TabItemWithDetails = OrderItem & {
  product: {
    id: string;
    name: string;
  };
  waiter: {
    id: string;
    name: string;
  } | null;
};

export type TabWithDetails = Tab & {
  table: {
    id: string;
    number: number;
    status: TableStatus;
  };
  openedBy: {
    id: string;
    name: string;
  } | null;
  items: TabItemWithDetails[];
};

const tabDetailsInclude = {
  table: {
    select: {
      id: true,
      number: true,
      status: true,
    },
  },
  openedBy: {
    select: {
      id: true,
      name: true,
    },
  },
  items: {
    orderBy: {
      createdAt: 'asc' as const,
    },
    include: {
      product: {
        select: {
          id: true,
          name: true,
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
};

export class TabsRepository {
  async findById(
    id: string,
    companyId: string,
  ): Promise<TabWithDetails | null> {
    return prisma.tab.findFirst({
      where: {
        id,
        table: {
          companyId,
        },
      },
      include: tabDetailsInclude,
    });
  }

  async findTableById(
    tableId: string,
    companyId: string,
  ): Promise<RestaurantTable | null> {
    return prisma.restaurantTable.findFirst({
      where: { id: tableId, companyId },
    });
  }

  async findActiveByTableId(tableId: string): Promise<TabWithDetails | null> {
    return prisma.tab.findFirst({
      where: {
        tableId,
        status: {
          in: ['OPEN', 'CLOSING'],
        },
      },
      orderBy: {
        openedAt: 'desc',
      },
      include: tabDetailsInclude,
    });
  }

  async createAndOccupyTable(
    tableId: string,
    openedById: string,
  ): Promise<TabWithDetails> {
    return prisma.$transaction(async (tx) => {
      await tx.restaurantTable.update({
        where: { id: tableId },
        data: { status: 'OCCUPIED' },
      });

      return tx.tab.create({
        data: {
          tableId,
          openedById,
          status: 'OPEN',
        },
        include: tabDetailsInclude,
      });
    });
  }

  async markAsClosing(
    tabId: string,
    tableId: string,
  ): Promise<TabWithDetails> {
    return prisma.$transaction(async (tx) => {
      await tx.restaurantTable.update({
        where: { id: tableId },
        data: { status: 'CLOSING' },
      });

      return tx.tab.update({
        where: { id: tabId },
        data: { status: 'CLOSING' },
        include: tabDetailsInclude,
      });
    });
  }

  async closeAndReleaseTable(params: {
    tabId: string;
    tableId: string;
    closedById: string;
    status: Extract<TabStatus, 'CLOSED' | 'CANCELED'>;
    serviceFeeApplied: boolean;
    subtotal: number;
    serviceFee: number;
    total: number;
    paymentMethod?: PaymentMethod;
  }): Promise<TabWithDetails> {
    const {
      tabId,
      tableId,
      closedById,
      status,
      serviceFeeApplied,
      subtotal,
      serviceFee,
      total,
      paymentMethod,
    } = params;

    return prisma.$transaction(async (tx) => {
      await tx.restaurantTable.update({
        where: { id: tableId },
        data: { status: 'FREE' },
      });

      if (status === 'CLOSED' && paymentMethod && total > 0) {
        await tx.payment.create({
          data: {
            tabId,
            method: paymentMethod,
            amount: total,
          },
        });
      }

      return tx.tab.update({
        where: { id: tabId },
        data: {
          status,
          closedById,
          closedAt: new Date(),
          serviceFeeApplied,
          subtotal,
          serviceFee,
          total,
        },
        include: tabDetailsInclude,
      });
    });
  }
}
