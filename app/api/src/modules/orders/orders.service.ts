import { AppError } from '@/shared/errors/app-error';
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
        status: item.tab.status,
        table: {
          id: item.tab.table.id,
          number: item.tab.table.number,
        },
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

    if (!existingItem || existingItem.tab.table.companyId !== companyId) {
      throw new AppError('Order item not found', 404);
    }

    if (
      existingItem.tab.status === 'CLOSED' ||
      existingItem.tab.status === 'CANCELED'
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
      (item) => item.tab.table.companyId === companyId,
    );

    if (companyItems.length !== uniqueIds.length) {
      throw new AppError('One or more order items were not found', 404);
    }

    for (const item of companyItems) {
      if (item.tab.status === 'CLOSED' || item.tab.status === 'CANCELED') {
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

    if (!tab) {
      throw new AppError('Tab not found', 404);
    }

    const table = await this.tabsRepository.findTableById(
      tab.tableId,
      companyId,
    );

    if (!table) {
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

      return {
        productId: product.id,
        quantity: item.quantity,
        unitPrice: Number(product.price),
        notes: item.notes ? item.notes.trim() : null,
      };
    });

    const updatedTab = await this.ordersRepository.createItemsAndRecalculateTab(
      {
        tab,
        waiterId,
        items: recordsToCreate,
      },
    );

    return this.formatTab(updatedTab);
  }
}
