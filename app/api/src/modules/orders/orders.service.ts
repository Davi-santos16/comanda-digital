import { AppError } from '@/shared/errors/app-error';
import { emitToCompany } from '@/shared/realtime/socket.server';
import { TabsRepository, TabWithDetails } from '../tabs/tabs.repository';
import { TabResponse } from '../tabs/tabs.schema';
import {
  CreateOrderItemRecord,
  KitchenOrderItemWithDetails,
  OrdersRepository,
} from './orders.repository';
import {
  AddOrderItemsInput,
  BatchUpdateOrderItemsStatusInput,
  KitchenOrderItemResponse,
  ListKitchenQueueQuery,
  UpdateOrderItemStatusInput,
} from './orders.schema';

export class OrdersService {
  constructor(
    private readonly ordersRepository = new OrdersRepository(),
    private readonly tabsRepository = new TabsRepository(),
  ) {}

  private formatTab(tab: TabWithDetails): TabResponse {
    return {
      ...tab,
      subtotal: Number(tab.subtotal),
      serviceFee: Number(tab.serviceFee),
      total: Number(tab.total),
      items: tab.items.map((item) => ({
        ...item,
        unitPrice: Number(item.unitPrice),
      })),
    };
  }

  private formatKitchenItem(
    item: KitchenOrderItemWithDetails,
  ): KitchenOrderItemResponse {
    return {
      id: item.id,
      tabId: item.tabId,
      productId: item.productId,
      waiterId: item.waiterId,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      notes: item.notes,
      status: item.status,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      product: item.product,
      waiter: item.waiter,
      tab: {
        id: item.tab.id,
        type: item.tab.type,
        customerName: item.tab.customerName,
        status: item.tab.status,
        table: item.tab.table
          ? {
              id: item.tab.table.id,
              number: item.tab.table.number,
            }
          : null,
      },
    };
  }

  async listKitchenQueue(
    companyId: string | null,
    query?: ListKitchenQueueQuery,
  ): Promise<KitchenOrderItemResponse[]> {
    if (!companyId) {
      throw new AppError('User is not associated with any company', 403);
    }

    const items = await this.ordersRepository.findKitchenQueue(
      companyId,
      query?.status,
    );

    return items.map((item) => this.formatKitchenItem(item));
  }

  async updateOrderItemStatus(
    companyId: string | null,
    itemId: string,
    data: UpdateOrderItemStatusInput,
  ): Promise<KitchenOrderItemResponse> {
    if (!companyId) {
      throw new AppError('User is not associated with any company', 403);
    }

    const existingItem = await this.ordersRepository.findOrderItemById(itemId);

    if (!existingItem || existingItem.tab.companyId !== companyId) {
      throw new AppError('Order item not found', 404);
    }

    const isPaidCounterTab =
      existingItem.tab.type === 'COUNTER' && existingItem.tab.status === 'CLOSED';

    if (
      existingItem.tab.status === 'CANCELED' ||
      (existingItem.tab.status === 'CLOSED' && !isPaidCounterTab)
    ) {
      throw new AppError(
        'Cannot update status of an item from a closed or canceled tab',
        400,
      );
    }

    if (existingItem.status === 'CANCELED') {
      throw new AppError('Cannot update status of a canceled order item', 400);
    }

    const updatedItem = await this.ordersRepository.updateOrderItemStatus(
      itemId,
      data.status,
    );

    emitToCompany(companyId, 'orders:updated', {
      action: 'STATUS_CHANGED',
      tabId: updatedItem.tabId,
      itemIds: [updatedItem.id],
      status: updatedItem.status,
      timestamp: new Date().toISOString(),
    });

    return this.formatKitchenItem(updatedItem);
  }

  async updateOrderItemsStatusBatch(
    companyId: string | null,
    data: BatchUpdateOrderItemsStatusInput,
  ): Promise<KitchenOrderItemResponse[]> {
    if (!companyId) {
      throw new AppError('User is not associated with any company', 403);
    }

    const uniqueIds = Array.from(new Set(data.itemIds));
    const existingItems =
      await this.ordersRepository.findOrderItemsByIds(uniqueIds);

    const companyItems = existingItems.filter(
      (item) => item.tab.companyId === companyId,
    );

    if (companyItems.length !== uniqueIds.length) {
      throw new AppError('One or more order items were not found', 404);
    }

    for (const item of companyItems) {
      const isPaidCounterTab =
        item.tab.type === 'COUNTER' && item.tab.status === 'CLOSED';

      if (
        item.tab.status === 'CANCELED' ||
        (item.tab.status === 'CLOSED' && !isPaidCounterTab)
      ) {
        throw new AppError(
          'Cannot update status of an item from a closed or canceled tab',
          400,
        );
      }

      if (item.status === 'CANCELED') {
        throw new AppError(
          'Cannot update status of a canceled order item',
          400,
        );
      }
    }

    const updatedItems =
      await this.ordersRepository.updateOrderItemsStatusBatch(
        uniqueIds,
        data.status,
      );

    const tabIds = Array.from(new Set(updatedItems.map((item) => item.tabId)));
    emitToCompany(companyId, 'orders:updated', {
      action: 'STATUS_CHANGED',
      tabId: tabIds.length === 1 ? tabIds[0] : undefined,
      tabIds,
      itemIds: updatedItems.map((item) => item.id),
      status: data.status,
      timestamp: new Date().toISOString(),
    });

    return updatedItems.map((item) => this.formatKitchenItem(item));
  }

  async addItemsToTab(
    companyId: string | null,
    tabId: string,
    waiterId: string,
    data: AddOrderItemsInput,
  ): Promise<TabResponse> {
    if (!companyId) {
      throw new AppError('User is not associated with any company', 403);
    }

    const tab = await this.ordersRepository.findTabById(tabId);

    if (!tab || tab.companyId !== companyId) {
      throw new AppError('Tab not found', 404);
    }

    if (tab.status === 'CLOSED' || tab.status === 'CANCELED') {
      throw new AppError(
        'Cannot add items to a closed or canceled tab',
        400,
      );
    }

    const uniqueProductIds = Array.from(
      new Set(data.items.map((item) => item.productId)),
    );

    const products =
      await this.ordersRepository.findProductsByIds(uniqueProductIds);

    const productsMap = new Map(
      products
        .filter((product) => product.companyId === companyId)
        .map((product) => [product.id, product]),
    );

    const recordsToCreate: CreateOrderItemRecord[] = data.items.map((item) => {
      const product = productsMap.get(item.productId);

      if (!product) {
        throw new AppError('One or more products were not found', 404);
      }

      if (!product.available) {
        throw new AppError(
          `Product "${product.name}" is currently unavailable`,
          400,
        );
      }

      const goesToKitchen =
        product.sendToKitchen ?? product.category.sendToKitchen;

      return {
        productId: product.id,
        quantity: item.quantity,
        unitPrice: Number(product.price),
        notes: item.notes ? item.notes.trim() : null,
        status: goesToKitchen ? 'PENDING' : 'DELIVERED',
      };
    });

    const updatedTab = await this.ordersRepository.createItemsAndRecalculateTab(
      {
        tab,
        waiterId,
        items: recordsToCreate,
      },
    );

    const timestamp = new Date().toISOString();
    emitToCompany(companyId, 'orders:updated', {
      action: 'ADDED',
      tabId: updatedTab.id,
      timestamp,
    });
    emitToCompany(companyId, 'tabs:updated', {
      action: 'ITEMS_CHANGED',
      tabId: updatedTab.id,
      tableId: updatedTab.tableId,
      tabType: updatedTab.type,
      timestamp,
    });

    if (tab.status === 'CLOSING' && updatedTab.tableId) {
      emitToCompany(companyId, 'tables:updated', {
        action: 'STATUS_CHANGED',
        tableId: updatedTab.tableId,
        timestamp,
      });
    }

    return this.formatTab(updatedTab);
  }
}
