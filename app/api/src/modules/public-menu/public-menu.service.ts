import { AppError } from '@/shared/errors/app-error';
import { PublicMenuRepository } from './public-menu.repository';
import {
  PublicMenuResponse,
  PublicTableTabQuery,
  PublicTableTabResponse,
} from './public-menu.schema';

const EARTH_RADIUS_METERS = 6_371_000;
const DEFAULT_GEOFENCE_RADIUS_METERS = 150;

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
      activeTab: {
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
      },
    };
  }
}
