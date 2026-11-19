import { prisma } from '@/shared/database/prisma';
import {
  OrderItem,
  Payment,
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

export interface PaymentRecord {
  method: PaymentMethod;
  amount: number;
}

export type ClosedTabWithPayments = Tab & {
  table: {
    number: number;
  };
  closedBy: {
    name: string;
  } | null;
  payments: Payment[];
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
    payments: PaymentRecord[];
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
      payments,
    } = params;

    return prisma.$transaction(async (tx) => {
      await tx.restaurantTable.update({
        where: { id: tableId },
        data: { status: 'FREE' },
      });

      if (status === 'CLOSED' && total > 0 && payments.length > 0) {
        await tx.payment.createMany({
          data: payments.map((payment) => ({
            tabId,
            method: payment.method,
            amount: payment.amount,
          })),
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

  async cancelItemAndRecalculate(params: {
    tabId: string;
    itemId: string;
    serviceFeeApplied: boolean;
  }): Promise<TabWithDetails> {
    const { tabId, itemId, serviceFeeApplied } = params;

    return prisma.$transaction(async (tx) => {
      await tx.orderItem.update({
        where: { id: itemId },
        data: { status: 'CANCELED' },
      });

      const activeItems = await tx.orderItem.findMany({
        where: {
          tabId,
          status: { not: 'CANCELED' },
        },
      });

      const subtotal = Number(
        activeItems
          .reduce(
            (sum, current) => sum + Number(current.unitPrice) * current.quantity,
            0,
          )
          .toFixed(2),
      );
      const serviceFee = serviceFeeApplied
        ? Number((subtotal * 0.1).toFixed(2))
        : 0;
      const total = Number((subtotal + serviceFee).toFixed(2));

      return tx.tab.update({
        where: { id: tabId },
        data: { subtotal, serviceFee, total },
        include: tabDetailsInclude,
      });
    });
  }

  async findClosedBetween(
    companyId: string,
    start: Date,
    end: Date,
  ): Promise<ClosedTabWithPayments[]> {
    return prisma.tab.findMany({
      where: {
        status: 'CLOSED',
        closedAt: {
          gte: start,
          lt: end,
        },
        table: {
          companyId,
        },
      },
      include: {
        table: {
          select: {
            number: true,
          },
        },
        closedBy: {
          select: {
            name: true,
          },
        },
        payments: {
          orderBy: {
            paidAt: 'asc',
          },
        },
      },
      orderBy: {
        closedAt: 'desc',
      },
    });
  }
}
