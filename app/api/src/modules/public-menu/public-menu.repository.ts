import { prisma } from '@/shared/database/prisma';
import {
  Category,
  Company,
  OrderItem,
  Product,
  ProductAddon,
  RestaurantTable,
  Tab,
} from '../../../generated/prisma/client';

export type PublicCategoryWithProducts = Category & {
  products: Array<
    Product & {
      addons: ProductAddon[];
    }
  >;
};

export type PublicTableWithActiveTab = RestaurantTable & {
  tabs: Array<
    Tab & {
      items: Array<
        OrderItem & {
          product: Pick<Product, 'name' | 'imageUrl'>;
        }
      >;
    }
  >;
};

const publicTableActiveTabInclude = {
  tabs: {
    where: {
      status: {
        in: ['OPEN' as const, 'CLOSING' as const],
      },
    },
    orderBy: {
      openedAt: 'desc' as const,
    },
    take: 1,
    include: {
      items: {
        where: {
          status: {
            not: 'CANCELED' as const,
          },
        },
        orderBy: {
          createdAt: 'asc' as const,
        },
        include: {
          product: {
            select: {
              name: true,
              imageUrl: true,
            },
          },
        },
      },
    },
  },
};

export class PublicMenuRepository {
  async findEnabledCompanyBySlug(slug: string): Promise<Company | null> {
    return prisma.company.findFirst({
      where: {
        slug,
        active: true,
        menuEnabled: true,
      },
    });
  }

  async findPublicCategoriesWithProducts(
    companyId: string,
  ): Promise<PublicCategoryWithProducts[]> {
    return prisma.category.findMany({
      where: {
        companyId,
        active: true,
        showInMenu: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        products: {
          where: {
            showInMenu: true,
          },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          include: {
            addons: {
              where: {
                active: true,
              },
              orderBy: {
                createdAt: 'asc',
              },
            },
          },
        },
      },
    });
  }

  async findTableWithActiveTabByQrToken(
    companyId: string,
    qrToken: string,
  ): Promise<PublicTableWithActiveTab | null> {
    return prisma.restaurantTable.findFirst({
      where: {
        companyId,
        qrToken,
        active: true,
      },
      include: publicTableActiveTabInclude,
    });
  }

  async findTableWithActiveTabById(
    companyId: string,
    tableId: string,
  ): Promise<PublicTableWithActiveTab | null> {
    return prisma.restaurantTable.findFirst({
      where: {
        id: tableId,
        companyId,
        active: true,
      },
      include: publicTableActiveTabInclude,
    });
  }
}
