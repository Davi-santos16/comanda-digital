import { AppError } from '@/shared/errors/app-error';
import { emitToCompany } from '@/shared/realtime/socket.server';
import {
  OrderItemStatus,
  ProductAddon,
  Role,
} from '../../../generated/prisma/client';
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

export function resolveOrderItemPricingAndNotes(params: {
  productName: string;
  basePrice: number;
  availableAddons: ProductAddon[];
  addonIds?: string[];
  rawNotes?: string | null;
}): { unitPrice: number; notes: string | null } {
  const { productName, basePrice, availableAddons, addonIds, rawNotes } =
    params;

  const uniqueAddonIds = Array.from(new Set(addonIds ?? []));
  const addonsMap = new Map(availableAddons.map((addon) => [addon.id, addon]));

  const selectedAddons = uniqueAddonIds.map((addonId) => {
    const addon = addonsMap.get(addonId);
    if (!addon) {
      throw new AppError(
        `Um ou mais adicionais selecionados não pertencem ao produto "${productName}".`,
        400,
      );
    }
    if (!addon.active) {
      throw new AppError(
        `O adicional "${addon.name}" não está disponível no momento.`,
        400,
      );
    }
    return addon;
  });

  const addonsTotal = selectedAddons.reduce(
    (sum, addon) => sum + Number(addon.price),
    0,
  );
  const unitPrice = Number((basePrice + addonsTotal).toFixed(2));
  const trimmedNotes = rawNotes ? rawNotes.trim() : '';

  if (selectedAddons.length > 0) {
    const addonsText = `Adicionais: ${selectedAddons
      .map((addon) => `+ ${addon.name}`)
      .join(', ')}`;
    return {
      unitPrice,
      notes: trimmedNotes ? `${addonsText} | Obs: ${trimmedNotes}` : addonsText,
    };
  }

  return {
    unitPrice,
    notes: trimmedNotes || null,
  };
}

type UpdatableOrderItemStatus = UpdateOrderItemStatusInput['status'];

const ORDER_ITEM_TRANSITIONS: Record<
  OrderItemStatus,
  Partial<Record<UpdatableOrderItemStatus, readonly Role[]>>
> = {
  PENDING: {
    PREPARING: ['KITCHEN', 'ADMIN'],
    READY: ['KITCHEN', 'ADMIN'],
  },
  PREPARING: {
    READY: ['KITCHEN', 'ADMIN'],
    PENDING: ['KITCHEN', 'ADMIN'],
  },
  READY: {
    DELIVERED: ['KITCHEN', 'WAITER', 'CASHIER', 'ADMIN'],
    PREPARING: ['KITCHEN', 'ADMIN'],
  },
  DELIVERED: {},
  CANCELED: {},
};

const ORDER_ITEM_STATUS_LABELS: Record<OrderItemStatus, string> = {
  PENDING: 'Na Fila',
  PREPARING: 'Em Preparo',
  READY: 'Pronto',
  DELIVERED: 'Entregue',
  CANCELED: 'Cancelado',
};

export class OrdersService {
  constructor(
    private readonly ordersRepository = new OrdersRepository(),
    private readonly tabsRepository = new TabsRepository(),
  ) {}

  private validateStatusTransition(
    currentStatus: OrderItemStatus,
    nextStatus: UpdatableOrderItemStatus,
    requesterRole: Role,
  ): void {
    if (currentStatus === 'CANCELED') {
      throw new AppError(
        'Não é possível alterar o status de um item já cancelado.',
        400,
      );
    }

    if (currentStatus === nextStatus) {
      throw new AppError(
        'O status deste pedido já foi atualizado por outro usuário.',
        409,
      );
    }

    const allowedRoles = ORDER_ITEM_TRANSITIONS[currentStatus]?.[nextStatus];

    if (!allowedRoles) {
      throw new AppError(
        `Não é permitido mudar um pedido de "${ORDER_ITEM_STATUS_LABELS[currentStatus]}" para "${ORDER_ITEM_STATUS_LABELS[nextStatus]}".`,
        400,
      );
    }

    if (!allowedRoles.includes(requesterRole)) {
      throw new AppError(
        'Você não tem permissão para realizar essa mudança de status no pedido.',
        403,
      );
    }
  }

  private formatTab(tab: TabWithDetails): TabResponse {
    return {
      ...tab,
      subtotal: Number(tab.subtotal),
      serviceFee: Number(tab.serviceFee),
      discount: Number(tab.discount),
      total: Number(tab.total),
      items: tab.items.map((item) => ({
        ...item,
        unitPrice: Number(item.unitPrice),
        goesToKitchen:
          item.product.sendToKitchen ?? item.product.category.sendToKitchen,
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
        customerPhone: item.tab.customerPhone,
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
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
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
    requesterRole: Role = 'ADMIN',
  ): Promise<KitchenOrderItemResponse> {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    const existingItem = await this.ordersRepository.findOrderItemById(itemId);

    if (!existingItem || existingItem.tab.companyId !== companyId) {
      throw new AppError('Item do pedido não encontrado.', 404);
    }

    const isPaidNonTableTab =
      (existingItem.tab.type === 'COUNTER' ||
        existingItem.tab.type === 'TAKEOUT') &&
      existingItem.tab.status === 'CLOSED';

    if (
      existingItem.tab.status === 'CANCELED' ||
      (existingItem.tab.status === 'CLOSED' && !isPaidNonTableTab)
    ) {
      throw new AppError(
        'Não é possível alterar o status de um item de uma comanda fechada ou cancelada.',
        409,
      );
    }

    this.validateStatusTransition(
      existingItem.status,
      data.status,
      requesterRole,
    );

    const updatedItem = await this.ordersRepository.updateOrderItemStatus(
      itemId,
      existingItem.status,
      data.status,
    );

    if (!updatedItem) {
      throw new AppError(
        'O status deste item já foi atualizado por outro usuário.',
        409,
      );
    }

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
    requesterRole: Role = 'ADMIN',
  ): Promise<KitchenOrderItemResponse[]> {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    const uniqueIds = Array.from(new Set(data.itemIds));
    const existingItems =
      await this.ordersRepository.findOrderItemsByIds(uniqueIds);

    const companyItems = existingItems.filter(
      (item) => item.tab.companyId === companyId,
    );

    if (companyItems.length !== uniqueIds.length) {
      throw new AppError('Um ou mais itens do pedido não foram encontrados.', 404);
    }

    for (const item of companyItems) {
      const isPaidNonTableTab =
        (item.tab.type === 'COUNTER' || item.tab.type === 'TAKEOUT') &&
        item.tab.status === 'CLOSED';

      if (
        item.tab.status === 'CANCELED' ||
        (item.tab.status === 'CLOSED' && !isPaidNonTableTab)
      ) {
        throw new AppError(
          'Não é possível alterar o status de um item de uma comanda fechada ou cancelada.',
          409,
        );
      }

      this.validateStatusTransition(item.status, data.status, requesterRole);
    }

    const updatedItems =
      await this.ordersRepository.updateOrderItemsStatusBatch(
        companyItems.map((item) => ({
          id: item.id,
          expectedStatus: item.status,
        })),
        data.status,
      );

    if (!updatedItems) {
      throw new AppError(
        'Um ou mais itens já foram atualizados por outro usuário.',
        409,
      );
    }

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
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    const tab = await this.ordersRepository.findTabById(tabId);

    if (!tab || tab.companyId !== companyId) {
      throw new AppError('Comanda não encontrada.', 404);
    }

    if (tab.status === 'CLOSED' || tab.status === 'CANCELED') {
      throw new AppError(
        'Não é possível adicionar itens a uma comanda que já foi fechada ou cancelada.',
        409,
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
        throw new AppError('Um ou mais produtos não foram encontrados.', 404);
      }

      if (!product.available) {
        throw new AppError(
          `O produto "${product.name}" está esgotado no momento.`,
          400,
        );
      }

      const goesToKitchen =
        item.sendToKitchen ??
        product.sendToKitchen ??
        product.category.sendToKitchen;

      const { unitPrice, notes } = resolveOrderItemPricingAndNotes({
        productName: product.name,
        basePrice: Number(product.price),
        availableAddons: product.addons,
        addonIds: item.addonIds,
        rawNotes: item.notes,
      });

      return {
        productId: product.id,
        quantity: item.quantity,
        unitPrice,
        notes,
        status: goesToKitchen ? 'PENDING' : 'DELIVERED',
      };
    });

    const result = await this.ordersRepository.createItemsAndRecalculateTab({
      tabId: tab.id,
      companyId,
      waiterId,
      items: recordsToCreate,
    });

    if (result.outcome === 'TAB_NOT_FOUND') {
      throw new AppError('Comanda não encontrada.', 404);
    }

    if (result.outcome === 'TAB_NOT_OPEN') {
      throw new AppError(
        'Não é possível adicionar itens a uma comanda que já foi fechada ou cancelada.',
        409,
      );
    }

    const updatedTab = result.tab;
    const timestamp = new Date().toISOString();
    emitToCompany(companyId, 'orders:updated', {
      action: 'ADDED',
      tabId: updatedTab.id,
      itemIds:
        result.createdKitchenItemIds.length > 0
          ? result.createdKitchenItemIds
          : undefined,
      timestamp,
    });
    emitToCompany(companyId, 'tabs:updated', {
      action: 'ITEMS_CHANGED',
      tabId: updatedTab.id,
      tableId: updatedTab.tableId,
      tabType: updatedTab.type,
      timestamp,
    });

    if (result.previousStatus === 'CLOSING' && updatedTab.tableId) {
      emitToCompany(companyId, 'tables:updated', {
        action: 'STATUS_CHANGED',
        tableId: updatedTab.tableId,
        timestamp,
      });
    }

    return this.formatTab(updatedTab);
  }
}
