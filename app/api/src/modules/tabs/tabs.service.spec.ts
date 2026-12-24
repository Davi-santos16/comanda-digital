import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../../generated/prisma/client';
import type {
  ProductWithKitchenFlag,
  TabsRepository,
  TabWithDetails,
} from './tabs.repository';
import { TabsService } from './tabs.service';

const emitToCompanyMock = vi.hoisted(() => vi.fn());

vi.mock('@/shared/realtime/socket.server', () => ({
  emitToCompany: emitToCompanyMock,
}));

const NOW = new Date('2026-12-24T12:00:00.000Z');

function makeProduct(
  overrides: Partial<ProductWithKitchenFlag> = {},
): ProductWithKitchenFlag {
  return {
    id: 'prod-1',
    companyId: 'comp-1',
    categoryId: 'cat-1',
    name: 'Porção de Fritas',
    description: null,
    price: new Prisma.Decimal(25),
    imageUrl: null,
    imageKey: null,
    available: true,
    showInMenu: true,
    featured: false,
    sortOrder: 0,
    sendToKitchen: true,
    createdAt: NOW,
    updatedAt: NOW,
    category: { sendToKitchen: true },
    addons: [],
    ...overrides,
  };
}

function makeTabWithDetails(
  overrides: Partial<TabWithDetails> = {},
): TabWithDetails {
  return {
    id: 'tab-1',
    companyId: 'comp-1',
    tableId: null,
    openedById: 'user-1',
    closedById: null,
    type: 'COUNTER',
    customerName: 'João',
    customerPhone: '11999990000',
    status: 'OPEN',
    subtotal: new Prisma.Decimal(50),
    serviceFee: new Prisma.Decimal(0),
    discount: new Prisma.Decimal(0),
    total: new Prisma.Decimal(50),
    serviceFeeApplied: false,
    openedAt: NOW,
    closedAt: null,
    updatedAt: NOW,
    table: null,
    openedBy: { id: 'user-1', name: 'Ana' },
    items: [
      {
        id: 'item-pending-1',
        tabId: 'tab-1',
        productId: 'prod-1',
        waiterId: 'user-1',
        quantity: 2,
        unitPrice: new Prisma.Decimal(25),
        notes: null,
        status: 'PENDING',
        createdAt: NOW,
        updatedAt: NOW,
        product: {
          id: 'prod-1',
          name: 'Porção de Fritas',
          sendToKitchen: true,
          category: { id: 'cat-1', name: 'Porções', sendToKitchen: true },
        },
        waiter: { id: 'user-1', name: 'Ana' },
      },
    ],
    ...overrides,
  };
}

describe('TabsService', () => {
  let tabsRepository: {
    findProductsWithCategoryByIds: ReturnType<typeof vi.fn>;
    createCounterTab: ReturnType<typeof vi.fn>;
    createCounterSale: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
    closeAndReleaseTable: ReturnType<typeof vi.fn>;
  };
  let service: TabsService;

  beforeEach(() => {
    emitToCompanyMock.mockReset();
    tabsRepository = {
      findProductsWithCategoryByIds: vi.fn(),
      createCounterTab: vi.fn(),
      createCounterSale: vi.fn(),
      findById: vi.fn(),
      closeAndReleaseTable: vi.fn(),
    };
    service = new TabsService(tabsRepository as unknown as TabsRepository);
  });

  it('exige nome do cliente em pedidos TAKEOUT e emite itemIds pendentes ao abrir comanda', async () => {
    await expect(
      service.openCounterTab('comp-1', 'user-1', {
        type: 'TAKEOUT',
        customerName: 'A',
        serviceFeeApplied: false,
        items: [],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    tabsRepository.findProductsWithCategoryByIds.mockResolvedValue([
      makeProduct(),
    ]);
    tabsRepository.createCounterTab.mockResolvedValue(
      makeTabWithDetails({ type: 'TAKEOUT', customerName: 'Maria' }),
    );

    const created = await service.openCounterTab('comp-1', 'user-1', {
      type: 'TAKEOUT',
      customerName: 'Maria',
      serviceFeeApplied: false,
      items: [{ productId: 'prod-1', quantity: 2 }],
    });

    expect(created.type).toBe('TAKEOUT');
    expect(emitToCompanyMock).toHaveBeenCalledWith(
      'comp-1',
      'orders:updated',
      expect.objectContaining({
        action: 'ADDED',
        tabId: 'tab-1',
        itemIds: ['item-pending-1'],
      }),
    );
  });

  it('calcula desconto percentual e valida soma de pagamentos múltiplos em venda de balcão', async () => {
    tabsRepository.findProductsWithCategoryByIds.mockResolvedValue([
      makeProduct({ price: new Prisma.Decimal(50) }),
    ]);

    await expect(
      service.createCounterSale('comp-1', 'user-1', {
        type: 'COUNTER',
        serviceFeeApplied: false,
        sendToKitchen: true,
        discountPercent: 10,
        items: [{ productId: 'prod-1', quantity: 2 }], // 100 - 10% = 90
        payments: [{ method: 'PIX', amount: 80 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    tabsRepository.createCounterSale.mockResolvedValue(
      makeTabWithDetails({
        status: 'CLOSED',
        subtotal: new Prisma.Decimal(100),
        discount: new Prisma.Decimal(10),
        total: new Prisma.Decimal(90),
      }),
    );

    const sale = await service.createCounterSale('comp-1', 'user-1', {
      type: 'COUNTER',
      serviceFeeApplied: false,
      sendToKitchen: true,
      discountPercent: 10,
      items: [{ productId: 'prod-1', quantity: 2 }],
      payments: [
        { method: 'PIX', amount: 50 },
        { method: 'CARD', amount: 40 },
      ],
    });

    expect(sale.total).toBe(90);
    expect(tabsRepository.createCounterSale).toHaveBeenCalledWith(
      expect.objectContaining({
        subtotal: 100,
        discount: 10,
        total: 90,
      }),
    );
    expect(emitToCompanyMock).toHaveBeenCalledWith(
      'comp-1',
      'orders:updated',
      expect.objectContaining({
        action: 'ADDED',
        itemIds: ['item-pending-1'],
      }),
    );
  });

  it('impede garçom de cancelar comanda com consumo e libera mesa ao fechar comanda paga', async () => {
    const openTableTab = makeTabWithDetails({
      type: 'TABLE',
      tableId: 'table-5',
      table: { id: 'table-5', number: 5, status: 'OCCUPIED' },
    });
    tabsRepository.findById.mockResolvedValue(openTableTab);

    await expect(
      service.closeAndReleaseTable(
        'comp-1',
        'tab-1',
        'waiter-1',
        { paid: false, discountPercent: 0 },
        'WAITER',
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    tabsRepository.closeAndReleaseTable.mockResolvedValue({
      outcome: 'OK',
      tab: { ...openTableTab, status: 'CLOSED' },
    });

    const closed = await service.closeAndReleaseTable(
      'comp-1',
      'tab-1',
      'cashier-1',
      { paid: true, paymentMethod: 'PIX', discountPercent: 0 },
      'CASHIER',
    );

    expect(closed.status).toBe('CLOSED');
    expect(emitToCompanyMock).toHaveBeenCalledWith(
      'comp-1',
      'tables:updated',
      expect.objectContaining({
        action: 'STATUS_CHANGED',
        tableId: 'table-5',
      }),
    );
  });
});
