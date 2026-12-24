import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../../generated/prisma/client';
import type {
  ProductAddon,
  Tab,
} from '../../../generated/prisma/client';
import type { TabWithDetails } from '../tabs/tabs.repository';
import {
  KitchenOrderItemWithDetails,
  OrdersRepository,
  ProductWithCategoryKitchen,
} from './orders.repository';
import {
  OrdersService,
  resolveOrderItemPricingAndNotes,
} from './orders.service';

const emitToCompanyMock = vi.hoisted(() => vi.fn());

vi.mock('@/shared/realtime/socket.server', () => ({
  emitToCompany: emitToCompanyMock,
}));

const NOW = new Date('2026-12-24T12:00:00.000Z');

function makeAddon(overrides: Partial<ProductAddon> = {}): ProductAddon {
  return {
    id: 'addon-1',
    productId: 'prod-1',
    name: 'Bacon extra',
    price: new Prisma.Decimal(5.5),
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function makeProduct(
  overrides: Partial<ProductWithCategoryKitchen> = {},
): ProductWithCategoryKitchen {
  return {
    id: 'prod-1',
    companyId: 'comp-1',
    categoryId: 'cat-1',
    name: 'X-Burger Artesanal',
    description: 'Pão brioche e carne 180g',
    price: new Prisma.Decimal(32),
    imageUrl: null,
    imageKey: null,
    available: true,
    showInMenu: true,
    featured: false,
    sortOrder: 0,
    sendToKitchen: null,
    createdAt: NOW,
    updatedAt: NOW,
    category: { sendToKitchen: true },
    addons: [makeAddon()],
    ...overrides,
  };
}

function makeTabRecord(overrides: Partial<Tab> = {}): Tab {
  return {
    id: 'tab-1',
    companyId: 'comp-1',
    tableId: 'table-1',
    openedById: 'waiter-1',
    closedById: null,
    type: 'TABLE',
    customerName: null,
    customerPhone: null,
    status: 'OPEN',
    subtotal: new Prisma.Decimal(37.5),
    serviceFee: new Prisma.Decimal(3.75),
    discount: new Prisma.Decimal(0),
    total: new Prisma.Decimal(41.25),
    serviceFeeApplied: true,
    openedAt: NOW,
    closedAt: null,
    updatedAt: NOW,
    ...overrides,
  };
}

function makeTabWithDetails(
  overrides: Partial<TabWithDetails> = {},
): TabWithDetails {
  return {
    ...makeTabRecord(),
    table: { id: 'table-1', number: 7, status: 'OCCUPIED' },
    openedBy: { id: 'waiter-1', name: 'Carlos' },
    items: [
      {
        id: 'item-kitchen-1',
        tabId: 'tab-1',
        productId: 'prod-1',
        waiterId: 'waiter-1',
        quantity: 1,
        unitPrice: new Prisma.Decimal(37.5),
        notes: 'Adicionais: + Bacon extra | Obs: Sem cebola',
        status: 'PENDING',
        createdAt: NOW,
        updatedAt: NOW,
        product: {
          id: 'prod-1',
          name: 'X-Burger Artesanal',
          sendToKitchen: null,
          category: { id: 'cat-1', name: 'Lanches', sendToKitchen: true },
        },
        waiter: { id: 'waiter-1', name: 'Carlos' },
      },
    ],
    ...overrides,
  };
}

function makeKitchenItem(
  overrides: Partial<KitchenOrderItemWithDetails> = {},
): KitchenOrderItemWithDetails {
  return {
    id: 'item-kitchen-1',
    tabId: 'tab-1',
    productId: 'prod-1',
    waiterId: 'waiter-1',
    quantity: 2,
    unitPrice: new Prisma.Decimal(32),
    notes: 'Sem cebola',
    status: 'PENDING',
    createdAt: NOW,
    updatedAt: NOW,
    product: {
      id: 'prod-1',
      name: 'X-Burger Artesanal',
      category: { id: 'cat-1', name: 'Lanches' },
    },
    waiter: { id: 'waiter-1', name: 'Carlos' },
    tab: {
      id: 'tab-1',
      companyId: 'comp-1',
      type: 'TABLE',
      customerName: null,
      customerPhone: null,
      status: 'OPEN',
      table: { id: 'table-1', number: 7, companyId: 'comp-1' },
    },
    ...overrides,
  };
}

describe('resolveOrderItemPricingAndNotes', () => {
  it('soma adicionais válidos, deduplica IDs e concatena observações', () => {
    const result = resolveOrderItemPricingAndNotes({
      productName: 'X-Burger',
      basePrice: 30,
      availableAddons: [
        makeAddon({ id: 'a1', name: 'Bacon', price: new Prisma.Decimal(5.5) }),
        makeAddon({ id: 'a2', name: 'Cheddar', price: new Prisma.Decimal(4) }),
      ],
      addonIds: ['a1', 'a1', 'a2'],
      rawNotes: '  Ponto menos  ',
    });

    expect(result).toEqual({
      unitPrice: 39.5,
      notes: 'Adicionais: + Bacon, + Cheddar | Obs: Ponto menos',
    });
  });

  it('rejeita adicional inexistente ou inativo com erro 400', () => {
    expect(() =>
      resolveOrderItemPricingAndNotes({
        productName: 'X-Burger',
        basePrice: 30,
        availableAddons: [makeAddon({ id: 'a1', active: false })],
        addonIds: ['a1'],
      }),
    ).toThrow(/não está disponível/);

    expect(() =>
      resolveOrderItemPricingAndNotes({
        productName: 'X-Burger',
        basePrice: 30,
        availableAddons: [],
        addonIds: ['unknown'],
      }),
    ).toThrow(/não pertencem ao produto/);
  });
});

describe('OrdersService', () => {
  let ordersRepository: {
    findTabById: ReturnType<typeof vi.fn>;
    findProductsByIds: ReturnType<typeof vi.fn>;
    createItemsAndRecalculateTab: ReturnType<typeof vi.fn>;
    findOrderItemById: ReturnType<typeof vi.fn>;
    updateOrderItemStatus: ReturnType<typeof vi.fn>;
    findOrderItemsByIds: ReturnType<typeof vi.fn>;
    updateOrderItemsStatusBatch: ReturnType<typeof vi.fn>;
    findKitchenQueue: ReturnType<typeof vi.fn>;
  };
  let service: OrdersService;

  beforeEach(() => {
    emitToCompanyMock.mockReset();
    ordersRepository = {
      findTabById: vi.fn(),
      findProductsByIds: vi.fn(),
      createItemsAndRecalculateTab: vi.fn(),
      findOrderItemById: vi.fn(),
      updateOrderItemStatus: vi.fn(),
      findOrderItemsByIds: vi.fn(),
      updateOrderItemsStatusBatch: vi.fn(),
      findKitchenQueue: vi.fn(),
    };
    service = new OrdersService(
      ordersRepository as unknown as OrdersRepository,
    );
  });

  it('emite orders:updated com itemIds da cozinha para disparar auto-impressão ao lançar pedido', async () => {
    const burger = makeProduct({
      id: 'prod-burger',
      name: 'X-Burger',
      category: { sendToKitchen: true },
    });
    const soda = makeProduct({
      id: 'prod-soda',
      name: 'Refrigerante',
      price: new Prisma.Decimal(8),
      category: { sendToKitchen: false },
      addons: [],
    });

    ordersRepository.findTabById.mockResolvedValue(
      makeTabRecord({ status: 'CLOSING' }),
    );
    ordersRepository.findProductsByIds.mockResolvedValue([burger, soda]);
    ordersRepository.createItemsAndRecalculateTab.mockResolvedValue({
      outcome: 'OK',
      tab: makeTabWithDetails(),
      previousStatus: 'CLOSING',
      createdItemIds: ['item-kitchen-1', 'item-bar-2'],
      createdKitchenItemIds: ['item-kitchen-1'],
    });

    const response = await service.addItemsToTab('comp-1', 'tab-1', 'waiter-1', {
      items: [
        {
          productId: 'prod-burger',
          quantity: 1,
          addonIds: ['addon-1'],
          notes: 'Sem cebola',
        },
        { productId: 'prod-soda', quantity: 2 },
      ],
    });

    expect(response.total).toBe(41.25);
    expect(ordersRepository.createItemsAndRecalculateTab).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [
          expect.objectContaining({
            productId: 'prod-burger',
            status: 'PENDING',
            unitPrice: 37.5,
          }),
          expect.objectContaining({
            productId: 'prod-soda',
            status: 'DELIVERED',
            unitPrice: 8,
          }),
        ],
      }),
    );

    expect(emitToCompanyMock).toHaveBeenCalledWith(
      'comp-1',
      'orders:updated',
      expect.objectContaining({
        action: 'ADDED',
        tabId: 'tab-1',
        itemIds: ['item-kitchen-1'],
      }),
    );
    expect(emitToCompanyMock).toHaveBeenCalledWith(
      'comp-1',
      'tabs:updated',
      expect.objectContaining({ action: 'ITEMS_CHANGED', tabId: 'tab-1' }),
    );
    expect(emitToCompanyMock).toHaveBeenCalledWith(
      'comp-1',
      'tables:updated',
      expect.objectContaining({ action: 'STATUS_CHANGED', tableId: 'table-1' }),
    );
  });

  it('não envia itemIds em orders:updated quando nenhum item vai para a cozinha', async () => {
    const soda = makeProduct({
      id: 'prod-soda',
      category: { sendToKitchen: false },
      addons: [],
    });

    ordersRepository.findTabById.mockResolvedValue(makeTabRecord());
    ordersRepository.findProductsByIds.mockResolvedValue([soda]);
    ordersRepository.createItemsAndRecalculateTab.mockResolvedValue({
      outcome: 'OK',
      tab: makeTabWithDetails(),
      previousStatus: 'OPEN',
      createdItemIds: ['item-bar-1'],
      createdKitchenItemIds: [],
    });

    await service.addItemsToTab('comp-1', 'tab-1', 'waiter-1', {
      items: [{ productId: 'prod-soda', quantity: 1 }],
    });

    expect(emitToCompanyMock).toHaveBeenCalledWith(
      'comp-1',
      'orders:updated',
      expect.objectContaining({
        action: 'ADDED',
        tabId: 'tab-1',
        itemIds: undefined,
      }),
    );
  });

  it('bloqueia acesso cross-tenant e comandas já fechadas ao adicionar itens', async () => {
    ordersRepository.findTabById.mockResolvedValue(
      makeTabRecord({ companyId: 'other-company' }),
    );

    await expect(
      service.addItemsToTab('comp-1', 'tab-1', 'waiter-1', {
        items: [{ productId: 'prod-1', quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    ordersRepository.findTabById.mockResolvedValue(
      makeTabRecord({ companyId: 'comp-1', status: 'CLOSED' }),
    );

    await expect(
      service.addItemsToTab('comp-1', 'tab-1', 'waiter-1', {
        items: [{ productId: 'prod-1', quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('valida transições de status e permissões de papel na fila da cozinha', async () => {
    ordersRepository.findOrderItemById.mockResolvedValue(
      makeKitchenItem({ status: 'PENDING' }),
    );

    await expect(
      service.updateOrderItemStatus(
        'comp-1',
        'item-kitchen-1',
        { status: 'PREPARING' },
        'WAITER',
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    const preparingItem = makeKitchenItem({ status: 'PREPARING' });
    ordersRepository.updateOrderItemStatus.mockResolvedValue(preparingItem);

    const updated = await service.updateOrderItemStatus(
      'comp-1',
      'item-kitchen-1',
      { status: 'PREPARING' },
      'KITCHEN',
    );

    expect(updated.status).toBe('PREPARING');
    expect(emitToCompanyMock).toHaveBeenCalledWith(
      'comp-1',
      'orders:updated',
      expect.objectContaining({
        action: 'STATUS_CHANGED',
        itemIds: ['item-kitchen-1'],
        status: 'PREPARING',
      }),
    );
  });

  it('permite que o garçom marque item READY como DELIVERED', async () => {
    ordersRepository.findOrderItemById.mockResolvedValue(
      makeKitchenItem({ status: 'READY' }),
    );
    ordersRepository.updateOrderItemStatus.mockResolvedValue(
      makeKitchenItem({ status: 'DELIVERED' }),
    );

    const updated = await service.updateOrderItemStatus(
      'comp-1',
      'item-kitchen-1',
      { status: 'DELIVERED' },
      'WAITER',
    );

    expect(updated.status).toBe('DELIVERED');
  });
});
