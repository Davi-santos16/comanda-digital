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
      include: {
        tabs: {
          where: {
            status: {
              in: ['OPEN', 'CLOSING'],
            },
          },
          orderBy: {
            openedAt: 'desc',
          },
          take: 1,
          include: {
            items: {
              where: {
                status: {
                  not: 'CANCELED',
                },
              },
              orderBy: {
                createdAt: 'asc',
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
      },
    });
  }
}
