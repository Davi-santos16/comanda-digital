import { randomUUID } from 'node:crypto';
import { prisma } from '@/shared/database/prisma';
import {
  CashMovement,
  CashMovementType,
  CashSession,
  OrderItem,
  OrderItemStatus,
  Payment,
  PaymentMethod,
  Prisma,
  Product,
  ProductAddon,
  RestaurantTable,
  Tab,
  TableStatus,
} from '../../../generated/prisma/client';

export interface LockedTabRow {
  id: string;
  companyId: string;
  type: Tab['type'];
  tableId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  status: Tab['status'];
  serviceFeeApplied: boolean;
}

export type UpdateCustomerInfoResult =
  | { outcome: 'OK'; tab: TabWithDetails }
  | { outcome: 'TAB_NOT_FOUND' }
  | { outcome: 'ALREADY_FINALIZED' }
  | { outcome: 'IS_TABLE_TAB' }
  | { outcome: 'CUSTOMER_NAME_REQUIRED' };

export type MarkAsClosingResult =
  | { outcome: 'OK'; tab: TabWithDetails; statusChanged: boolean }
  | { outcome: 'NOT_FOUND' }
  | { outcome: 'ALREADY_FINALIZED' };

export type CloseAndReleaseTableResult =
  | { outcome: 'OK'; tab: TabWithDetails }
  | { outcome: 'NOT_FOUND' }
  | { outcome: 'ALREADY_FINALIZED' }
  | { outcome: 'TOTAL_CHANGED' };

export type TransferTableResult =
  | {
      outcome: 'OK';
      tab: TabWithDetails;
      previousTableId: string | null;
      targetTableId: string;
    }
  | { outcome: 'TAB_NOT_FOUND' }
  | { outcome: 'ALREADY_FINALIZED' }
  | { outcome: 'TARGET_TABLE_NOT_FOUND' }
  | { outcome: 'TARGET_TABLE_INACTIVE' }
  | { outcome: 'SAME_TABLE' }
  | { outcome: 'TARGET_TABLE_OCCUPIED' };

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
    sendToKitchen: boolean | null;
    category: {
      id: string;
      name: string;
      sendToKitchen: boolean;
    };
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
  addons: ProductAddon[];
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
    status: OrderItemStatus;
  }[];
};

export type CashMovementWithAuthor = CashMovement & {
  createdBy: {
    name: string;
  } | null;
};

export type CashSessionWithDetails = CashSession & {
  openedBy: {
    name: string;
  } | null;
  closedBy: {
    name: string;
  } | null;
  movements: CashMovementWithAuthor[];
};

const cashSessionDetailsInclude = {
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
  movements: {
    orderBy: {
      createdAt: 'desc' as const,
    },
    include: {
      createdBy: {
        select: {
          name: true,
        },
      },
    },
  },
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
          sendToKitchen: true,
          category: {
            select: {
              id: true,
              name: true,
              sendToKitchen: true,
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
        "type",
        "table_id" AS "tableId",
        "customer_name" AS "customerName",
        "customer_phone" AS "customerPhone",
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
        addons: {
          orderBy: {
            createdAt: 'asc',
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
    typeFilter: 'ALL' | 'COUNTER' | 'TAKEOUT' = 'ALL',
  ): Promise<ActiveCounterTabWithSummary[]> {
    return prisma.tab.findMany({
      where: {
        companyId,
        type:
          typeFilter === 'ALL'
            ? {
                in: ['COUNTER', 'TAKEOUT'],
              }
            : typeFilter,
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
            status: true,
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
    type: 'COUNTER' | 'TAKEOUT';
    customerName: string | null;
    customerPhone: string | null;
    serviceFeeApplied: boolean;
    subtotal: number;
    serviceFee: number;
    total: number;
    items: CounterOrderItemRecord[];
  }): Promise<TabWithDetails> {
    const {
      companyId,
      openedById,
      type,
      customerName,
      customerPhone,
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
          type,
          tableId: null,
          customerName,
          customerPhone,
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
    type: 'COUNTER' | 'TAKEOUT';
    customerName: string | null;
    customerPhone: string | null;
    serviceFeeApplied: boolean;
    subtotal: number;
    serviceFee: number;
    discount: number;
    total: number;
    items: CounterOrderItemRecord[];
    payments: PaymentRecord[];
  }): Promise<TabWithDetails> {
    const {
      companyId,
      userId,
      type,
      customerName,
      customerPhone,
      serviceFeeApplied,
      subtotal,
      serviceFee,
      discount,
      total,
      items,
      payments,
    } = params;

    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const createdTab = await tx.tab.create({
        data: {
          companyId,
          type,
          tableId: null,
          customerName,
          customerPhone,
          openedById: userId,
          closedById: userId,
          status: 'CLOSED',
          closedAt: now,
          serviceFeeApplied,
          subtotal,
          serviceFee,
          discount,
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

  async updateCustomerInfo(params: {
    tabId: string;
    companyId: string;
    type?: 'COUNTER' | 'TAKEOUT';
    customerName?: string | null;
    customerPhone?: string | null;
  }): Promise<UpdateCustomerInfoResult> {
    const { tabId, companyId, type, customerName, customerPhone } = params;

    return prisma.$transaction(async (tx) => {
      const locked = await this.lockTabForUpdate(tx, tabId, companyId);

      if (!locked) {
        return { outcome: 'TAB_NOT_FOUND' };
      }

      if (locked.status === 'CLOSED' || locked.status === 'CANCELED') {
        return { outcome: 'ALREADY_FINALIZED' };
      }

      if (locked.tableId !== null || locked.type === 'TABLE') {
        return { outcome: 'IS_TABLE_TAB' };
      }

      const nextType = type ?? locked.type;
      const nextCustomerName =
        customerName !== undefined ? customerName : locked.customerName;
      const nextCustomerPhone =
        customerPhone !== undefined ? customerPhone : locked.customerPhone;

      if (
        nextType === 'TAKEOUT' &&
        (!nextCustomerName || nextCustomerName.trim().length < 2)
      ) {
        return { outcome: 'CUSTOMER_NAME_REQUIRED' };
      }

      const updatedTab = await tx.tab.update({
        where: { id: tabId },
        data: {
          type: nextType,
          customerName: nextCustomerName,
          customerPhone: nextCustomerPhone,
        },
        include: tabDetailsInclude,
      });

      return { outcome: 'OK', tab: updatedTab };
    });
  }

  async transferTable(params: {
    tabId: string;
    companyId: string;
    targetTableId: string;
  }): Promise<TransferTableResult> {
    const { tabId, companyId, targetTableId } = params;

    return prisma.$transaction(async (tx) => {
      const locked = await this.lockTabForUpdate(tx, tabId, companyId);

      if (!locked) {
        return { outcome: 'TAB_NOT_FOUND' };
      }

      if (locked.status === 'CLOSED' || locked.status === 'CANCELED') {
        return { outcome: 'ALREADY_FINALIZED' };
      }

      if (locked.tableId === targetTableId) {
        return { outcome: 'SAME_TABLE' };
      }

      const targetTable = await tx.restaurantTable.findFirst({
        where: {
          id: targetTableId,
          companyId,
        },
      });

      if (!targetTable) {
        return { outcome: 'TARGET_TABLE_NOT_FOUND' };
      }

      if (!targetTable.active) {
        return { outcome: 'TARGET_TABLE_INACTIVE' };
      }

      const targetActiveTab = await tx.tab.findFirst({
        where: {
          tableId: targetTableId,
          status: {
            in: ['OPEN', 'CLOSING'],
          },
        },
      });

      if (targetActiveTab || targetTable.status !== 'FREE') {
        return { outcome: 'TARGET_TABLE_OCCUPIED' };
      }

      if (locked.tableId) {
        await tx.restaurantTable.update({
          where: { id: locked.tableId },
          data: {
            status: 'FREE',
            sessionNonce: randomUUID(),
          },
        });
      }

      await tx.restaurantTable.update({
        where: { id: targetTableId },
        data: {
          status: locked.status === 'CLOSING' ? 'CLOSING' : 'OCCUPIED',
        },
      });

      const updatedTab = await tx.tab.update({
        where: { id: tabId },
        data: {
          type: 'TABLE',
          tableId: targetTableId,
        },
        include: tabDetailsInclude,
      });

      return {
        outcome: 'OK',
        tab: updatedTab,
        previousTableId: locked.tableId,
        targetTableId,
      };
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
    discount?: number;
    expectedSubtotalInCents: number;
    payments: PaymentRecord[];
  }): Promise<CloseAndReleaseTableResult> {
    const {
      tabId,
      companyId,
      closedById,
      paid,
      serviceFeeAppliedOverride,
      discount,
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
      const grossTotal = Number((subtotal + serviceFee).toFixed(2));
      const normalizedDiscount = Math.min(
        grossTotal,
        Math.max(0, Number((discount ?? 0).toFixed(2))),
      );
      const total = Number((grossTotal - normalizedDiscount).toFixed(2));
      const hasConsumption = activeItems.length > 0 && grossTotal > 0;
      const finalStatus = paid && hasConsumption ? 'CLOSED' : 'CANCELED';

      if (locked.tableId) {
        await tx.restaurantTable.update({
          where: { id: locked.tableId },
          data: {
            status: 'FREE',
            sessionNonce: randomUUID(),
          },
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
          discount: finalStatus === 'CLOSED' ? normalizedDiscount : 0,
          total: finalStatus === 'CLOSED' ? total : grossTotal,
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

  async findActiveCashSession(
    companyId: string,
  ): Promise<CashSessionWithDetails | null> {
    return prisma.cashSession.findFirst({
      where: {
        companyId,
        status: 'OPEN',
      },
      orderBy: {
        openedAt: 'desc',
      },
      include: cashSessionDetailsInclude,
    });
  }

  async openCashSession(params: {
    companyId: string;
    openedById: string;
    openingBalance: number;
  }): Promise<{ session: CashSessionWithDetails; created: boolean }> {
    const { companyId, openedById, openingBalance } = params;

    return prisma.$transaction(async (tx) => {
      const existing = await tx.cashSession.findFirst({
        where: {
          companyId,
          status: 'OPEN',
        },
        orderBy: {
          openedAt: 'desc',
        },
        include: cashSessionDetailsInclude,
      });

      if (existing) {
        return { session: existing, created: false };
      }

      const createdSession = await tx.cashSession.create({
        data: {
          companyId,
          openedById,
          status: 'OPEN',
          openingBalance,
        },
        include: cashSessionDetailsInclude,
      });

      return { session: createdSession, created: true };
    });
  }

  async createCashMovement(params: {
    cashSessionId: string;
    createdById: string;
    type: CashMovementType;
    amount: number;
    description: string | null;
  }): Promise<CashSessionWithDetails> {
    const { cashSessionId, createdById, type, amount, description } = params;

    return prisma.$transaction(async (tx) => {
      await tx.cashMovement.create({
        data: {
          cashSessionId,
          createdById,
          type,
          amount,
          description,
        },
      });

      return tx.cashSession.findUniqueOrThrow({
        where: { id: cashSessionId },
        include: cashSessionDetailsInclude,
      });
    });
  }

  async closeCashSession(params: {
    cashSessionId: string;
    closedById: string;
    closingBalance: number | null;
    closingNotes: string | null;
  }): Promise<CashSessionWithDetails> {
    const { cashSessionId, closedById, closingBalance, closingNotes } = params;

    return prisma.cashSession.update({
      where: { id: cashSessionId },
      data: {
        status: 'CLOSED',
        closedById,
        closedAt: new Date(),
        closingBalance,
        closingNotes,
      },
      include: cashSessionDetailsInclude,
    });
  }
}
