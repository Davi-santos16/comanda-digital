import { prisma } from '@/shared/database/prisma';
import {
  OrderItem,
  OrderItemStatus,
  Product,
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

export type ProductWithCategoryKitchen = Product & {
  category: {
    sendToKitchen: boolean;
  };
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
              type: 'COUNTER',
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
    status: OrderItemStatus,
  ): Promise<KitchenOrderItemWithDetails> {
    return prisma.orderItem.update({
      where: { id: itemId },
      data: { status },
      include: kitchenItemInclude,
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
    itemIds: string[],
    status: OrderItemStatus,
  ): Promise<KitchenOrderItemWithDetails[]> {
    return prisma.$transaction(async (tx) => {
      await tx.orderItem.updateMany({
        where: {
          id: { in: itemIds },
        },
        data: { status },
      });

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
  }

  async createItemsAndRecalculateTab(params: {
    tab: Tab;
    waiterId: string;
    items: CreateOrderItemRecord[];
  }): Promise<TabWithDetails> {
    const { tab, waiterId, items } = params;

    return prisma.$transaction(async (tx) => {
      await tx.orderItem.createMany({
        data: items.map((item) => ({
          tabId: tab.id,
          productId: item.productId,
          waiterId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          notes: item.notes,
          status: item.status,
        })),
      });

      const activeTabItems = await tx.orderItem.findMany({
        where: {
          tabId: tab.id,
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

      const serviceFee = tab.serviceFeeApplied
        ? Number((subtotal * 0.1).toFixed(2))
        : 0;
      const total = Number((subtotal + serviceFee).toFixed(2));

      if (tab.status === 'CLOSING' && tab.tableId) {
        await tx.restaurantTable.update({
          where: { id: tab.tableId },
          data: { status: 'OCCUPIED' },
        });
      }

      return tx.tab.update({
        where: { id: tab.id },
        data: {
          subtotal,
          serviceFee,
          total,
          status: 'OPEN',
        },
        include: tabDetailsInclude,
      });
    });
  }
}
