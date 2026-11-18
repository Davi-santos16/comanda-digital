import { AppError } from '@/shared/errors/app-error';
import { TabsRepository, TabWithDetails } from '../tabs/tabs.repository';
import { TabResponse } from '../tabs/tabs.schema';
import { CreateOrderItemRecord, OrdersRepository } from './orders.repository';
import { AddOrderItemsInput } from './orders.schema';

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
