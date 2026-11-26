import { prisma } from '@/shared/database/prisma';
import {
  OrderItem,
  OrderItemStatus,
  Payment,
  PaymentMethod,
  Prisma,
  Product,
  RestaurantTable,
  Tab,
  TableStatus,
} from '../../../generated/prisma/client';

export interface LockedTabRow {
  id: string;
  companyId: string;
  tableId: string | null;
  status: Tab['status'];
  serviceFeeApplied: boolean;
}

export type MarkAsClosingResult =
  | { outcome: 'OK'; tab: TabWithDetails; statusChanged: boolean }
  | { outcome: 'NOT_FOUND' }
  | { outcome: 'ALREADY_FINALIZED' };

export type CloseAndReleaseTableResult =
  | { outcome: 'OK'; tab: TabWithDetails }
  | { outcome: 'NOT_FOUND' }
  | { outcome: 'ALREADY_FINALIZED' }
  | { outcome: 'TOTAL_CHANGED' };

export type CancelItemResult =
  | { outcome: 'OK'; tab: TabWithDetails }
  | { outcome: 'TAB_NOT_FOUND' }
  | { outcome: 'ALREADY_FINALIZED' }
  | { outcome: 'ITEM_NOT_FOUND' }
  | { outcome: 'ITEM_ALREADY_CANCELED' };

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
  private async lockTabForUpdate(
    tx: Prisma.TransactionClient,
    tabId: string,
    companyId: string,
  ): Promise<LockedTabRow | null> {
    const rows = await tx.$queryRaw<LockedTabRow[]>`
      SELECT
        "id",
        "company_id" AS "companyId",
        "table_id" AS "tableId",
        "status",
        "service_fee_applied" AS "serviceFeeApplied"
      FROM "tabs"
      WHERE "id" = ${tabId} AND "company_id" = ${companyId}
      FOR UPDATE
    `;

    return rows[0] ?? null;
  }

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
    companyId: string,
  ): Promise<MarkAsClosingResult> {
    return prisma.$transaction(async (tx) => {
      const locked = await this.lockTabForUpdate(tx, tabId, companyId);

      if (!locked) {
        return { outcome: 'NOT_FOUND' };
      }

      if (locked.status === 'CLOSED' || locked.status === 'CANCELED') {
        return { outcome: 'ALREADY_FINALIZED' };
      }

      if (locked.status === 'CLOSING') {
        const currentTab = await tx.tab.findUniqueOrThrow({
          where: { id: tabId },
          include: tabDetailsInclude,
        });

        return { outcome: 'OK', tab: currentTab, statusChanged: false };
      }

      if (locked.tableId) {
        await tx.restaurantTable.update({
          where: { id: locked.tableId },
          data: { status: 'CLOSING' },
        });
      }

      const updatedTab = await tx.tab.update({
        where: { id: tabId },
        data: { status: 'CLOSING' },
        include: tabDetailsInclude,
      });

      return { outcome: 'OK', tab: updatedTab, statusChanged: true };
    });
  }

  async closeAndReleaseTable(params: {
    tabId: string;
    companyId: string;
    closedById: string;
    paid: boolean;
    serviceFeeAppliedOverride?: boolean;
    expectedSubtotalInCents: number;
    payments: PaymentRecord[];
  }): Promise<CloseAndReleaseTableResult> {
    const {
      tabId,
      companyId,
      closedById,
      paid,
      serviceFeeAppliedOverride,
      expectedSubtotalInCents,
      payments,
    } = params;

    return prisma.$transaction(async (tx) => {
      const locked = await this.lockTabForUpdate(tx, tabId, companyId);

      if (!locked) {
        return { outcome: 'NOT_FOUND' };
      }

      if (locked.status === 'CLOSED' || locked.status === 'CANCELED') {
        return { outcome: 'ALREADY_FINALIZED' };
      }

      const activeItems = await tx.orderItem.findMany({
        where: {
          tabId,
          status: { not: 'CANCELED' },
        },
      });

      const subtotal = Number(
        activeItems
          .reduce(
            (sum, current) =>
              sum + Number(current.unitPrice) * current.quantity,
            0,
          )
          .toFixed(2),
      );

      if (Math.round(subtotal * 100) !== expectedSubtotalInCents) {
        return { outcome: 'TOTAL_CHANGED' };
      }

      const serviceFeeApplied =
        serviceFeeAppliedOverride !== undefined
          ? serviceFeeAppliedOverride
          : locked.serviceFeeApplied;
      const serviceFee = serviceFeeApplied
        ? Number((subtotal * 0.1).toFixed(2))
        : 0;
      const total = Number((subtotal + serviceFee).toFixed(2));
      const hasConsumption = activeItems.length > 0 && total > 0;
      const finalStatus = paid && hasConsumption ? 'CLOSED' : 'CANCELED';

      if (locked.tableId) {
        await tx.restaurantTable.update({
          where: { id: locked.tableId },
          data: { status: 'FREE' },
        });
      }

      if (finalStatus === 'CLOSED' && total > 0 && payments.length > 0) {
        await tx.payment.createMany({
          data: payments.map((payment) => ({
            tabId,
            method: payment.method,
            amount: payment.amount,
          })),
        });
      }

      const updatedTab = await tx.tab.update({
        where: { id: tabId },
        data: {
          status: finalStatus,
          closedById,
          closedAt: new Date(),
          serviceFeeApplied,
          subtotal,
          serviceFee,
          total,
        },
        include: tabDetailsInclude,
      });

      return { outcome: 'OK', tab: updatedTab };
    });
  }

  async cancelItemAndRecalculate(params: {
    tabId: string;
    companyId: string;
    itemId: string;
  }): Promise<CancelItemResult> {
    const { tabId, companyId, itemId } = params;

    return prisma.$transaction(async (tx) => {
      const locked = await this.lockTabForUpdate(tx, tabId, companyId);

      if (!locked) {
        return { outcome: 'TAB_NOT_FOUND' };
      }

      if (locked.status === 'CLOSED' || locked.status === 'CANCELED') {
        return { outcome: 'ALREADY_FINALIZED' };
      }

      const targetItem = await tx.orderItem.findFirst({
        where: {
          id: itemId,
          tabId,
        },
      });

      if (!targetItem) {
        return { outcome: 'ITEM_NOT_FOUND' };
      }

      if (targetItem.status === 'CANCELED') {
        return { outcome: 'ITEM_ALREADY_CANCELED' };
      }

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
      const serviceFee = locked.serviceFeeApplied
        ? Number((subtotal * 0.1).toFixed(2))
        : 0;
      const total = Number((subtotal + serviceFee).toFixed(2));

      const updatedTab = await tx.tab.update({
        where: { id: tabId },
        data: { subtotal, serviceFee, total },
        include: tabDetailsInclude,
      });

      return { outcome: 'OK', tab: updatedTab };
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
