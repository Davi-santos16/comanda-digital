import { prisma } from '@/shared/database/prisma';
import {
  OrderItem,
  OrderItemStatus,
  Prisma,
  Product,
  ProductAddon,
  Tab,
  TabStatus,
  TabType,
} from '../../../generated/prisma/client';
import { TabWithDetails } from '../tabs/tabs.repository';

export interface CreateOrderItemRecord {
  productId: string;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  status: Extract<OrderItemStatus, 'PENDING' | 'DELIVERED'>;
}

export interface LockedOrderTabRow {
  id: string;
  companyId: string;
  tableId: string | null;
  status: TabStatus;
  serviceFeeApplied: boolean;
}

export type CreateItemsInTabResult =
  | {
      outcome: 'OK';
      tab: TabWithDetails;
      previousStatus: TabStatus;
      createdItemIds: string[];
      createdKitchenItemIds: string[];
    }
  | { outcome: 'TAB_NOT_FOUND' }
  | { outcome: 'TAB_NOT_OPEN' };

export type ProductWithCategoryKitchen = Product & {
  category: {
    sendToKitchen: boolean;
  };
  addons: ProductAddon[];
};

export type KitchenOrderItemWithDetails = OrderItem & {
  product: {
    id: string;
    name: string;
    category: {
      id: string;
      name: string;
    };
  };
  waiter: {
    id: string;
    name: string;
  } | null;
  tab: {
    id: string;
    companyId: string;
    type: TabType;
    customerName: string | null;
    customerPhone: string | null;
    status: TabStatus;
    table: {
      id: string;
      number: number;
      companyId: string;
    } | null;
  };
};

const kitchenItemInclude = {
  product: {
    select: {
      id: true,
      name: true,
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
  tab: {
    select: {
      id: true,
      companyId: true,
      type: true,
      customerName: true,
      customerPhone: true,
      status: true,
      table: {
        select: {
          id: true,
          number: true,
          companyId: true,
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

export class OrdersRepository {
  private async lockTabForUpdate(
    tx: Prisma.TransactionClient,
    tabId: string,
    companyId: string,
  ): Promise<LockedOrderTabRow | null> {
    const rows = await tx.$queryRaw<LockedOrderTabRow[]>`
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

  async findTabById(tabId: string): Promise<Tab | null> {
    return prisma.tab.findUnique({
      where: { id: tabId },
    });
  }

  async findProductsByIds(
    productIds: string[],
  ): Promise<ProductWithCategoryKitchen[]> {
    return prisma.product.findMany({
      where: {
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

  async findKitchenQueue(
    companyId: string,
    status?: OrderItemStatus,
  ): Promise<KitchenOrderItemWithDetails[]> {
    return prisma.orderItem.findMany({
      where: {
        status: status
          ? status
          : {
              in: ['PENDING', 'PREPARING', 'READY'],
            },
        tab: {
          companyId,
          OR: [
            {
              status: {
                in: ['OPEN', 'CLOSING'],
              },
            },
            {
              type: {
                in: ['COUNTER', 'TAKEOUT'],
              },
              status: 'CLOSED',
            },
          ],
        },
      },
      include: kitchenItemInclude,
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async findOrderItemById(
    itemId: string,
  ): Promise<KitchenOrderItemWithDetails | null> {
    return prisma.orderItem.findUnique({
      where: { id: itemId },
      include: kitchenItemInclude,
    });
  }

  async updateOrderItemStatus(
    itemId: string,
    expectedStatus: OrderItemStatus,
    nextStatus: OrderItemStatus,
  ): Promise<KitchenOrderItemWithDetails | null> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.orderItem.updateMany({
        where: {
          id: itemId,
          status: expectedStatus,
        },
        data: { status: nextStatus },
      });

      if (updated.count !== 1) {
        return null;
      }

      return tx.orderItem.findUniqueOrThrow({
        where: { id: itemId },
        include: kitchenItemInclude,
      });
    });
  }

  async findOrderItemsByIds(
    itemIds: string[],
  ): Promise<KitchenOrderItemWithDetails[]> {
    return prisma.orderItem.findMany({
      where: {
        id: { in: itemIds },
      },
      include: kitchenItemInclude,
    });
  }

  async updateOrderItemsStatusBatch(
    items: { id: string; expectedStatus: OrderItemStatus }[],
    nextStatus: OrderItemStatus,
  ): Promise<KitchenOrderItemWithDetails[] | null> {
    const itemIds = items.map((item) => item.id);

    try {
      return await prisma.$transaction(async (tx) => {
        for (const item of items) {
          const updated = await tx.orderItem.updateMany({
            where: {
              id: item.id,
              status: item.expectedStatus,
            },
            data: { status: nextStatus },
          });

          if (updated.count !== 1) {
            throw new Error('ORDER_ITEM_STATUS_CONFLICT');
          }
        }

        return tx.orderItem.findMany({
          where: {
            id: { in: itemIds },
          },
          include: kitchenItemInclude,
          orderBy: {
            createdAt: 'asc',
          },
        });
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === 'ORDER_ITEM_STATUS_CONFLICT'
      ) {
        return null;
      }

      throw error;
    }
  }

  async createItemsAndRecalculateTab(params: {
    tabId: string;
    companyId: string;
    waiterId: string;
    items: CreateOrderItemRecord[];
  }): Promise<CreateItemsInTabResult> {
    const { tabId, companyId, waiterId, items } = params;

    return prisma.$transaction(async (tx) => {
      const lockedTab = await this.lockTabForUpdate(tx, tabId, companyId);

      if (!lockedTab) {
        return { outcome: 'TAB_NOT_FOUND' };
      }

      if (lockedTab.status === 'CLOSED' || lockedTab.status === 'CANCELED') {
        return { outcome: 'TAB_NOT_OPEN' };
      }

      const createdItems = await tx.orderItem.createManyAndReturn({
        data: items.map((item) => ({
          tabId: lockedTab.id,
          productId: item.productId,
          waiterId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          notes: item.notes,
          status: item.status,
        })),
        select: {
          id: true,
          status: true,
        },
      });

      const activeTabItems = await tx.orderItem.findMany({
        where: {
          tabId: lockedTab.id,
          status: {
            not: 'CANCELED',
          },
        },
      });

      const subtotal = Number(
        activeTabItems
          .reduce(
            (sum, current) => sum + Number(current.unitPrice) * current.quantity,
            0,
          )
          .toFixed(2),
      );

      const serviceFee = lockedTab.serviceFeeApplied
        ? Number((subtotal * 0.1).toFixed(2))
        : 0;
      const total = Number((subtotal + serviceFee).toFixed(2));

      if (lockedTab.status === 'CLOSING' && lockedTab.tableId) {
        await tx.restaurantTable.update({
          where: { id: lockedTab.tableId },
          data: { status: 'OCCUPIED' },
        });
      }

      const updatedTab = await tx.tab.update({
        where: { id: lockedTab.id },
        data: {
          subtotal,
          serviceFee,
          total,
          status: 'OPEN',
        },
        include: tabDetailsInclude,
      });

      return {
        outcome: 'OK',
        tab: updatedTab,
        previousStatus: lockedTab.status,
        createdItemIds: createdItems.map((item) => item.id),
        createdKitchenItemIds: createdItems
          .filter((item) => item.status === 'PENDING')
          .map((item) => item.id),
      };
    });
  }
}
