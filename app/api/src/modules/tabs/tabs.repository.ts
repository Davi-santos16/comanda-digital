import { prisma } from '@/shared/database/prisma';
import {
  OrderItem,
  OrderItemStatus,
  Payment,
  PaymentMethod,
  Product,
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
  } | null;
  openedBy: {
    id: string;
    name: string;
  } | null;
  items: TabItemWithDetails[];
};

export type ProductWithKitchenFlag = Product & {
  category: {
    sendToKitchen: boolean;
  };
};

export interface CounterOrderItemRecord {
  productId: string;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  status: Extract<OrderItemStatus, 'PENDING' | 'DELIVERED'>;
}

export interface PaymentRecord {
  method: PaymentMethod;
  amount: number;
}

export type ClosedTabWithPayments = Tab & {
  table: {
    number: number;
  } | null;
  closedBy: {
    name: string;
  } | null;
  payments: Payment[];
};

export type ActiveCounterTabWithSummary = Tab & {
  openedBy: {
    name: string;
  } | null;
  items: {
    quantity: number;
  }[];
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
        companyId,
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

  async findProductsWithCategoryByIds(
    productIds: string[],
    companyId: string,
  ): Promise<ProductWithKitchenFlag[]> {
    return prisma.product.findMany({
      where: {
        companyId,
        id: {
          in: productIds,
        },
      },
      include: {
        category: {
          select: {
            sendToKitchen: true,
          },
        },
      },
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

  async findActiveCounterTabs(
    companyId: string,
  ): Promise<ActiveCounterTabWithSummary[]> {
    return prisma.tab.findMany({
      where: {
        companyId,
        type: 'COUNTER',
        status: {
          in: ['OPEN', 'CLOSING'],
        },
      },
      include: {
        openedBy: {
          select: {
            name: true,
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
      orderBy: {
        openedAt: 'asc',
      },
    });
  }

  async createAndOccupyTable(
    companyId: string,
    tableId: string,
    openedById: string,
  ): Promise<{ tab: TabWithDetails; created: boolean }> {
    return prisma.$transaction(async (tx) => {
      const existingActiveTab = await tx.tab.findFirst({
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

      if (existingActiveTab) {
        return { tab: existingActiveTab, created: false };
      }

      await tx.restaurantTable.update({
        where: { id: tableId },
        data: { status: 'OCCUPIED' },
      });

      const createdTab = await tx.tab.create({
        data: {
          companyId,
          type: 'TABLE',
          tableId,
          openedById,
          status: 'OPEN',
        },
        include: tabDetailsInclude,
      });

      return { tab: createdTab, created: true };
    });
  }

  async createCounterTab(params: {
    companyId: string;
    openedById: string;
    customerName: string | null;
    serviceFeeApplied: boolean;
    subtotal: number;
    serviceFee: number;
    total: number;
    items: CounterOrderItemRecord[];
  }): Promise<TabWithDetails> {
    const {
      companyId,
      openedById,
      customerName,
      serviceFeeApplied,
      subtotal,
      serviceFee,
      total,
      items,
    } = params;

    return prisma.$transaction(async (tx) => {
      const createdTab = await tx.tab.create({
        data: {
          companyId,
          type: 'COUNTER',
          tableId: null,
          customerName,
          openedById,
          status: 'OPEN',
          serviceFeeApplied,
          subtotal,
          serviceFee,
          total,
        },
      });

      if (items.length > 0) {
        await tx.orderItem.createMany({
          data: items.map((item) => ({
            tabId: createdTab.id,
            productId: item.productId,
            waiterId: openedById,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            notes: item.notes,
            status: item.status,
          })),
        });
      }

      return tx.tab.findUniqueOrThrow({
        where: { id: createdTab.id },
        include: tabDetailsInclude,
      });
    });
  }

  async createCounterSale(params: {
    companyId: string;
    userId: string;
    customerName: string | null;
    serviceFeeApplied: boolean;
    subtotal: number;
    serviceFee: number;
    total: number;
    items: CounterOrderItemRecord[];
    payments: PaymentRecord[];
  }): Promise<TabWithDetails> {
    const {
      companyId,
      userId,
      customerName,
      serviceFeeApplied,
      subtotal,
      serviceFee,
      total,
      items,
      payments,
    } = params;

    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const createdTab = await tx.tab.create({
        data: {
          companyId,
          type: 'COUNTER',
          tableId: null,
          customerName,
          openedById: userId,
          closedById: userId,
          status: 'CLOSED',
          closedAt: now,
          serviceFeeApplied,
          subtotal,
          serviceFee,
          total,
        },
      });

      await tx.orderItem.createMany({
        data: items.map((item) => ({
          tabId: createdTab.id,
          productId: item.productId,
          waiterId: userId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          notes: item.notes,
          status: item.status,
        })),
      });

      if (payments.length > 0) {
        await tx.payment.createMany({
          data: payments.map((payment) => ({
            tabId: createdTab.id,
            method: payment.method,
            amount: payment.amount,
            paidAt: now,
          })),
        });
      }

      return tx.tab.findUniqueOrThrow({
        where: { id: createdTab.id },
        include: tabDetailsInclude,
      });
    });
  }

  async markAsClosing(
    tabId: string,
    tableId: string | null,
  ): Promise<TabWithDetails> {
    return prisma.$transaction(async (tx) => {
      if (tableId) {
        await tx.restaurantTable.update({
          where: { id: tableId },
          data: { status: 'CLOSING' },
        });
      }

      return tx.tab.update({
        where: { id: tabId },
        data: { status: 'CLOSING' },
        include: tabDetailsInclude,
      });
    });
  }

  async closeAndReleaseTable(params: {
    tabId: string;
    tableId: string | null;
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
      if (tableId) {
        await tx.restaurantTable.update({
          where: { id: tableId },
          data: { status: 'FREE' },
        });
      }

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
        companyId,
        status: 'CLOSED',
        closedAt: {
          gte: start,
          lt: end,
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
