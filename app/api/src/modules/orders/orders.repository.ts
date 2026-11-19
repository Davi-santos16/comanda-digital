import { prisma } from '@/shared/database/prisma';
import {
  OrderItem,
  OrderItemStatus,
  Product,
  Tab,
  TabStatus,
} from '../../../generated/prisma/client';
import { TabWithDetails } from '../tabs/tabs.repository';

export interface CreateOrderItemRecord {
  productId: string;
  quantity: number;
  unitPrice: number;
  notes: string | null;
}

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
    status: TabStatus;
    table: {
      id: string;
      number: number;
      companyId: string;
    };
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

  async findProductsByIds(productIds: string[]): Promise<Product[]> {
    return prisma.product.findMany({
      where: {
        id: {
          in: productIds,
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
          status: {
            in: ['OPEN', 'CLOSING'],
          },
          table: {
            companyId,
          },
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
          status: 'PENDING',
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

      if (tab.status === 'CLOSING') {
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
