import { sign, verify } from 'jsonwebtoken';
import { authConfig } from '@/config/auth';
import { AppError } from '@/shared/errors/app-error';
import {
  PublicMenuRepository,
  PublicTableWithActiveTab,
} from './public-menu.repository';
import {
  PublicMenuResponse,
  PublicTableCheckinBody,
  PublicTableCheckinResponse,
  PublicTableSessionResponse,
  PublicTableTabQuery,
  PublicTableTabResponse,
} from './public-menu.schema';

const EARTH_RADIUS_METERS = 6_371_000;
const DEFAULT_GEOFENCE_RADIUS_METERS = 150;
const TABLE_SESSION_PURPOSE = 'PUBLIC_TABLE_SESSION' as const;
const SESSION_TTL_WITH_ACTIVE_TAB = '6h' as const;
const SESSION_TTL_WITHOUT_TAB = '30m' as const;

interface PublicTableSessionPayload {
  purpose: typeof TABLE_SESSION_PURPOSE;
  companyId: string;
  tableId: string;
  sessionNonce: string;
  tabId: string | null;
}

function isPublicTableSessionPayload(
  value: unknown,
): value is PublicTableSessionPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    candidate.purpose === TABLE_SESSION_PURPOSE &&
    typeof candidate.companyId === 'string' &&
    typeof candidate.tableId === 'string' &&
    typeof candidate.sessionNonce === 'string' &&
    (candidate.tabId === null || typeof candidate.tabId === 'string')
  );
}

function signTableSessionToken(payload: PublicTableSessionPayload): string {
  return sign(payload, authConfig.jwt.secret, {
    expiresIn:
      payload.tabId !== null
        ? SESSION_TTL_WITH_ACTIVE_TAB
        : SESSION_TTL_WITHOUT_TAB,
  });
}

function verifyTableSessionToken(
  token: string,
): PublicTableSessionPayload | null {
  try {
    const decoded = verify(token, authConfig.jwt.secret);
    return isPublicTableSessionPayload(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

function serializeActiveTab(
  currentTab: PublicTableWithActiveTab['tabs'][number],
): NonNullable<PublicTableTabResponse['activeTab']> {
  return {
    status: currentTab.status === 'CLOSING' ? 'CLOSING' : 'OPEN',
    openedAt: currentTab.openedAt,
    serviceFeeApplied: currentTab.serviceFeeApplied,
    subtotal: Number(currentTab.subtotal),
    serviceFee: Number(currentTab.serviceFee),
    discount: Number(currentTab.discount),
    total: Number(currentTab.total),
    items: currentTab.items
      .filter(
        (
          item,
        ): item is typeof item & {
          status: 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED';
        } => item.status !== 'CANCELED',
      )
      .map((item) => ({
        id: item.id,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        notes: item.notes,
        status: item.status,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        productName: item.product.name,
        productImageUrl: item.product.imageUrl,
      })),
  };
}

export class PublicMenuService {
  constructor(
    private readonly publicMenuRepository = new PublicMenuRepository(),
  ) {}

  async getMenuBySlug(rawSlug: string): Promise<PublicMenuResponse> {
    const slug = rawSlug.trim().toLowerCase();
    const company =
      await this.publicMenuRepository.findEnabledCompanyBySlug(slug);

    if (!company) {
      throw new AppError(
        'Cardápio não encontrado ou temporariamente indisponível.',
        404,
      );
    }

    const rawCategories =
      await this.publicMenuRepository.findPublicCategoriesWithProducts(
        company.id,
      );

    const categories = rawCategories
      .filter((category) => category.products.length > 0)
      .map((category) => ({
        id: category.id,
        name: category.name,
        sortOrder: category.sortOrder,
        products: category.products.map((product) => ({
          id: product.id,
          name: product.name,
          description: product.description,
          price: Number(product.price),
          imageUrl: product.imageUrl,
          available: product.available,
          featured: product.featured,
          sortOrder: product.sortOrder,
          addons: product.addons.map((addon) => ({
            id: addon.id,
            name: addon.name,
            price: Number(addon.price),
          })),
        })),
      }));

    return {
      company: {
        name: company.name,
        slug: company.slug,
        logoUrl: company.logoUrl,
        bannerUrl: company.bannerUrl,
        menuDescription: company.menuDescription,
        menuPrimaryColor: company.menuPrimaryColor,
        whatsapp: company.whatsapp,
        address: company.address,
        openingHours: company.openingHours,
        menuShowTableTab: company.menuShowTableTab,
        requiresLocationForTab:
          company.menuShowTableTab &&
          company.latitude !== null &&
          company.longitude !== null,
      },
      categories,
    };
  }

  async checkinTableByQrToken(
    rawSlug: string,
    rawQrToken: string,
    body: PublicTableCheckinBody,
  ): Promise<PublicTableCheckinResponse> {
    const slug = rawSlug.trim().toLowerCase();
    const qrToken = rawQrToken.trim();

    const company =
      await this.publicMenuRepository.findEnabledCompanyBySlug(slug);

    if (!company) {
      throw new AppError(
        'Cardápio não encontrado ou temporariamente indisponível.',
        404,
      );
    }

    const table =
      await this.publicMenuRepository.findTableWithActiveTabByQrToken(
        company.id,
        qrToken,
      );

    if (!table) {
      throw new AppError('Mesa não encontrada ou QR Code inválido.', 404);
    }

    if (!company.menuShowTableTab) {
      return {
        table: { number: table.number },
        tabAccess: 'DISABLED',
        sessionToken: null,
        activeTab: null,
      };
    }

    // Valida distância por GPS no check-in para impedir uso de foto do QR Code fora do restaurante
    if (company.latitude !== null && company.longitude !== null) {
      if (body.lat === undefined || body.lng === undefined) {
        return {
          table: { number: table.number },
          tabAccess: 'LOCATION_REQUIRED',
          sessionToken: null,
          activeTab: null,
        };
      }

      const maxRadiusMeters =
        company.geofenceRadiusMeters ?? DEFAULT_GEOFENCE_RADIUS_METERS;
      const distanceMeters = calculateDistanceMeters(
        company.latitude,
        company.longitude,
        body.lat,
        body.lng,
      );

      if (distanceMeters > maxRadiusMeters) {
        return {
          table: { number: table.number },
          tabAccess: 'OUT_OF_RANGE',
          sessionToken: null,
          activeTab: null,
        };
      }
    }

    const currentTab = table.tabs[0] ?? null;
    const sessionToken = signTableSessionToken({
      purpose: TABLE_SESSION_PURPOSE,
      companyId: company.id,
      tableId: table.id,
      sessionNonce: table.sessionNonce,
      tabId: currentTab ? currentTab.id : null,
    });

    if (!currentTab) {
      return {
        table: { number: table.number },
        tabAccess: 'NO_ACTIVE_TAB',
        sessionToken,
        activeTab: null,
      };
    }

    return {
      table: { number: table.number },
      tabAccess: 'VISIBLE',
      sessionToken,
      activeTab: serializeActiveTab(currentTab),
    };
  }

  async getTableTabBySession(
    rawSlug: string,
    rawSessionToken: string | undefined,
  ): Promise<PublicTableSessionResponse> {
    const slug = rawSlug.trim().toLowerCase();
    const company =
      await this.publicMenuRepository.findEnabledCompanyBySlug(slug);

    if (!company) {
      throw new AppError(
        'Cardápio não encontrado ou temporariamente indisponível.',
        404,
      );
    }

    if (!company.menuShowTableTab) {
      return {
        table: null,
        tabAccess: 'DISABLED',
        refreshedSessionToken: null,
        activeTab: null,
      };
    }

    const token = rawSessionToken?.trim();
    if (!token) {
      return {
        table: null,
        tabAccess: 'SESSION_EXPIRED',
        refreshedSessionToken: null,
        activeTab: null,
      };
    }

    const payload = verifyTableSessionToken(token);
    if (!payload || payload.companyId !== company.id) {
      return {
        table: null,
        tabAccess: 'SESSION_EXPIRED',
        refreshedSessionToken: null,
        activeTab: null,
      };
    }

    const table = await this.publicMenuRepository.findTableWithActiveTabById(
      company.id,
      payload.tableId,
    );

    if (!table) {
      return {
        table: null,
        tabAccess: 'SESSION_EXPIRED',
        refreshedSessionToken: null,
        activeTab: null,
      };
    }

    // Se a comanda foi paga, cancelada, transferida ou o QR regenerado, o sessionNonce muda e bloqueia a sessão antiga
    if (table.sessionNonce !== payload.sessionNonce) {
      return {
        table: { number: table.number },
        tabAccess: 'SESSION_EXPIRED',
        refreshedSessionToken: null,
        activeTab: null,
      };
    }

    const currentTab = table.tabs[0] ?? null;

    if (payload.tabId !== null) {
      if (!currentTab || currentTab.id !== payload.tabId) {
        return {
          table: { number: table.number },
          tabAccess: 'SESSION_EXPIRED',
          refreshedSessionToken: null,
          activeTab: null,
        };
      }

      return {
        table: { number: table.number },
        tabAccess: 'VISIBLE',
        refreshedSessionToken: null,
        activeTab: serializeActiveTab(currentTab),
      };
    }

    // Cliente fez check-in com a mesa ainda livre; assim que o garçom abrir a comanda, trava o token nela
    if (!currentTab) {
      return {
        table: { number: table.number },
        tabAccess: 'NO_ACTIVE_TAB',
        refreshedSessionToken: null,
        activeTab: null,
      };
    }

    const refreshedSessionToken = signTableSessionToken({
      purpose: TABLE_SESSION_PURPOSE,
      companyId: company.id,
      tableId: table.id,
      sessionNonce: table.sessionNonce,
      tabId: currentTab.id,
    });

    return {
      table: { number: table.number },
      tabAccess: 'VISIBLE',
      refreshedSessionToken,
      activeTab: serializeActiveTab(currentTab),
    };
  }

  async getTableTabByQrToken(
    rawSlug: string,
    rawQrToken: string,
    query: PublicTableTabQuery,
  ): Promise<PublicTableTabResponse> {
    const slug = rawSlug.trim().toLowerCase();
    const qrToken = rawQrToken.trim();

    const company =
      await this.publicMenuRepository.findEnabledCompanyBySlug(slug);

    if (!company) {
      throw new AppError(
        'Cardápio não encontrado ou temporariamente indisponível.',
        404,
      );
    }

    const table =
      await this.publicMenuRepository.findTableWithActiveTabByQrToken(
        company.id,
        qrToken,
      );

    if (!table) {
      throw new AppError('Mesa não encontrada ou QR Code inválido.', 404);
    }

    if (!company.menuShowTableTab) {
      return {
        table: { number: table.number },
        tabAccess: 'DISABLED',
        activeTab: null,
      };
    }

    // Valida distância por GPS antes de consultar a comanda para não expor ocupação a quem está em casa
    if (company.latitude !== null && company.longitude !== null) {
      if (query.lat === undefined || query.lng === undefined) {
        return {
          table: { number: table.number },
          tabAccess: 'LOCATION_REQUIRED',
          activeTab: null,
        };
      }

      const maxRadiusMeters =
        company.geofenceRadiusMeters ?? DEFAULT_GEOFENCE_RADIUS_METERS;
      const distanceMeters = calculateDistanceMeters(
        company.latitude,
        company.longitude,
        query.lat,
        query.lng,
      );

      if (distanceMeters > maxRadiusMeters) {
        return {
          table: { number: table.number },
          tabAccess: 'OUT_OF_RANGE',
          activeTab: null,
        };
      }
    }

    const currentTab = table.tabs[0];
    if (!currentTab) {
      return {
        table: { number: table.number },
        tabAccess: 'NO_ACTIVE_TAB',
        activeTab: null,
      };
    }

    return {
      table: { number: table.number },
      tabAccess: 'VISIBLE',
      activeTab: serializeActiveTab(currentTab),
    };
  }
}
