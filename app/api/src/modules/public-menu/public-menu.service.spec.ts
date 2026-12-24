import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../../generated/prisma/client';
import type { Company } from '../../../generated/prisma/client';
import type {
  PublicCategoryWithProducts,
  PublicMenuRepository,
  PublicTableWithActiveTab,
} from './public-menu.repository';
import { PublicMenuService } from './public-menu.service';

const NOW = new Date('2026-12-24T12:00:00.000Z');

function makeCompany(overrides: Partial<Company> = {}): Company {
  return {
    id: 'comp-1',
    name: 'Bistrô Tavola',
    slug: 'bistro-tavola',
    logoUrl: null,
    logoKey: null,
    bannerUrl: null,
    bannerKey: null,
    menuDescription: 'Cozinha artesanal',
    menuPrimaryColor: '#D97706',
    whatsapp: '11999998888',
    address: 'Rua das Flores, 123',
    openingHours: 'Seg–Dom 11h às 23h',
    menuEnabled: true,
    menuShowTableTab: true,
    latitude: -23.55052,
    longitude: -46.633308,
    geofenceRadiusMeters: 150,
    active: true,
    plan: 'FREE',
    subscriptionStatus: 'TRIAL',
    maxTables: null,
    maxUsers: null,
    planExpiresAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function makeTable(
  overrides: Partial<PublicTableWithActiveTab> = {},
): PublicTableWithActiveTab {
  return {
    id: 'table-1',
    companyId: 'comp-1',
    number: 4,
    qrToken: 'qr-token-mesa-4',
    sessionNonce: 'nonce-v1',
    status: 'OCCUPIED',
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
    tabs: [
      {
        id: 'tab-1',
        companyId: 'comp-1',
        tableId: 'table-1',
        openedById: 'waiter-1',
        closedById: null,
        type: 'TABLE',
        customerName: null,
        customerPhone: null,
        status: 'OPEN',
        subtotal: new Prisma.Decimal(42),
        serviceFee: new Prisma.Decimal(4.2),
        discount: new Prisma.Decimal(0),
        total: new Prisma.Decimal(46.2),
        serviceFeeApplied: true,
        openedAt: NOW,
        closedAt: null,
        updatedAt: NOW,
        items: [
          {
            id: 'item-1',
            tabId: 'tab-1',
            productId: 'prod-1',
            waiterId: 'waiter-1',
            quantity: 1,
            unitPrice: new Prisma.Decimal(42),
            notes: 'Bem passado',
            status: 'PREPARING',
            createdAt: NOW,
            updatedAt: NOW,
            product: { name: 'Picanha na Chapa', imageUrl: null },
          },
          {
            id: 'item-canceled',
            tabId: 'tab-1',
            productId: 'prod-2',
            waiterId: 'waiter-1',
            quantity: 1,
            unitPrice: new Prisma.Decimal(10),
            notes: null,
            status: 'CANCELED',
            createdAt: NOW,
            updatedAt: NOW,
            product: { name: 'Item Cancelado', imageUrl: null },
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe('PublicMenuService', () => {
  let repository: {
    findEnabledCompanyBySlug: ReturnType<typeof vi.fn>;
    findPublicCategoriesWithProducts: ReturnType<typeof vi.fn>;
    findTableWithActiveTabByQrToken: ReturnType<typeof vi.fn>;
    findTableWithActiveTabById: ReturnType<typeof vi.fn>;
  };
  let service: PublicMenuService;

  beforeEach(() => {
    repository = {
      findEnabledCompanyBySlug: vi.fn(),
      findPublicCategoriesWithProducts: vi.fn(),
      findTableWithActiveTabByQrToken: vi.fn(),
      findTableWithActiveTabById: vi.fn(),
    };
    service = new PublicMenuService(
      repository as unknown as PublicMenuRepository,
    );
  });

  it('normaliza slug, oculta categorias vazias e sinaliza geofence no cardápio público', async () => {
    repository.findEnabledCompanyBySlug.mockResolvedValue(makeCompany());
    const categories: PublicCategoryWithProducts[] = [
      {
        id: 'cat-empty',
        companyId: 'comp-1',
        name: 'Vazia',
        active: true,
        showInMenu: true,
        sendToKitchen: true,
        sortOrder: 0,
        createdAt: NOW,
        updatedAt: NOW,
        products: [],
      },
      {
        id: 'cat-1',
        companyId: 'comp-1',
        name: 'Pratos',
        active: true,
        showInMenu: true,
        sendToKitchen: true,
        sortOrder: 1,
        createdAt: NOW,
        updatedAt: NOW,
        products: [
          {
            id: 'prod-1',
            companyId: 'comp-1',
            categoryId: 'cat-1',
            name: 'Risoto',
            description: 'Cogumelos frescos',
            price: new Prisma.Decimal(48.9),
            imageUrl: null,
            imageKey: null,
            available: true,
            showInMenu: true,
            featured: true,
            sortOrder: 0,
            sendToKitchen: true,
            createdAt: NOW,
            updatedAt: NOW,
            addons: [],
          },
        ],
      },
    ];
    repository.findPublicCategoriesWithProducts.mockResolvedValue(categories);

    const menu = await service.getMenuBySlug('  Bistro-Tavola ');

    expect(repository.findEnabledCompanyBySlug).toHaveBeenCalledWith(
      'bistro-tavola',
    );
    expect(menu.company.requiresLocationForTab).toBe(true);
    expect(menu.categories).toHaveLength(1);
    expect(menu.categories[0]?.products[0]?.price).toBe(48.9);
  });

  it('valida geofence no check-in via QR Code e gera token de sessão ao entrar no raio', async () => {
    repository.findEnabledCompanyBySlug.mockResolvedValue(makeCompany());
    repository.findTableWithActiveTabByQrToken.mockResolvedValue(makeTable());

    const missingLocation = await service.checkinTableByQrToken(
      'bistro-tavola',
      'qr-token-mesa-4',
      {},
    );
    expect(missingLocation.tabAccess).toBe('LOCATION_REQUIRED');
    expect(missingLocation.sessionToken).toBeNull();

    const farAway = await service.checkinTableByQrToken(
      'bistro-tavola',
      'qr-token-mesa-4',
      { lat: -23.56, lng: -46.65 },
    );
    expect(farAway.tabAccess).toBe('OUT_OF_RANGE');

    const inside = await service.checkinTableByQrToken(
      'bistro-tavola',
      'qr-token-mesa-4',
      { lat: -23.55052, lng: -46.633308 },
    );
    expect(inside.tabAccess).toBe('VISIBLE');
    expect(inside.sessionToken).toBeTruthy();
    expect(inside.activeTab?.items).toHaveLength(1);
    expect(inside.activeTab?.items[0]?.productName).toBe('Picanha na Chapa');
  });

  it('expira sessão quando sessionNonce muda e atualiza token quando comanda abre após check-in', async () => {
    repository.findEnabledCompanyBySlug.mockResolvedValue(
      makeCompany({ latitude: null, longitude: null }),
    );
    repository.findTableWithActiveTabByQrToken.mockResolvedValue(
      makeTable({ tabs: [] }),
    );

    const checkin = await service.checkinTableByQrToken(
      'bistro-tavola',
      'qr-token-mesa-4',
      {},
    );
    expect(checkin.tabAccess).toBe('NO_ACTIVE_TAB');
    expect(checkin.sessionToken).toBeTruthy();

    // Garçom abriu a comanda: sessão deve retornar VISIBLE + refreshedSessionToken
    repository.findTableWithActiveTabById.mockResolvedValue(makeTable());
    const upgraded = await service.getTableTabBySession(
      'bistro-tavola',
      checkin.sessionToken ?? undefined,
    );
    expect(upgraded.tabAccess).toBe('VISIBLE');
    expect(upgraded.refreshedSessionToken).toBeTruthy();

    // Comanda fechada/transferida: sessionNonce rotacionado -> SESSION_EXPIRED
    repository.findTableWithActiveTabById.mockResolvedValue(
      makeTable({ sessionNonce: 'nonce-v2' }),
    );
    const expired = await service.getTableTabBySession(
      'bistro-tavola',
      upgraded.refreshedSessionToken ?? undefined,
    );
    expect(expired.tabAccess).toBe('SESSION_EXPIRED');
    expect(expired.activeTab).toBeNull();
  });
});
