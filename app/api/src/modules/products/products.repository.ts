import { prisma } from '@/shared/database/prisma';
import {
  Category,
  Prisma,
  Product,
  ProductAddon,
} from '../../../generated/prisma/client';

export interface ProductAddonUpsertRecord {
  id?: string;
  name: string;
  price: number;
  active: boolean;
}

export type ProductWithCategory = Product & {
  category?: Pick<Category, 'id' | 'name' | 'sendToKitchen'>;
  addons: ProductAddon[];
};

const productCategoryInclude = {
  category: {
    select: {
      id: true,
      name: true,
      sendToKitchen: true,
    },
  },
  addons: {
    orderBy: {
      createdAt: 'asc' as const,
    },
  },
};

export class ProductsRepository {
  async findById(
    id: string,
    companyId: string,
  ): Promise<ProductWithCategory | null> {
    return prisma.product.findFirst({
      where: { id, companyId },
      include: productCategoryInclude,
    });
  }

  async findCategoryById(
    categoryId: string,
    companyId: string,
  ): Promise<Category | null> {
    return prisma.category.findFirst({
      where: { id: categoryId, companyId },
    });
  }

  async findAll(
    companyId: string,
    filters?: {
      categoryId?: string;
      onlyAvailable?: boolean;
    },
  ): Promise<ProductWithCategory[]> {
    return prisma.product.findMany({
      where: {
        companyId,
        ...(filters?.categoryId ? { categoryId: filters.categoryId } : {}),
        ...(filters?.onlyAvailable ? { available: true } : {}),
      },
      include: productCategoryInclude,
      orderBy: [{ name: 'asc' }],
    });
  }

  async countOrderItems(productId: string): Promise<number> {
    return prisma.orderItem.count({
      where: { productId },
    });
  }

  async create(
    data: Prisma.ProductUncheckedCreateInput,
  ): Promise<ProductWithCategory> {
    return prisma.product.create({
      data,
      include: productCategoryInclude,
    });
  }

  async update(
    id: string,
    data: Prisma.ProductUncheckedUpdateInput,
    addons?: ProductAddonUpsertRecord[],
  ): Promise<ProductWithCategory> {
    if (addons === undefined) {
      return prisma.product.update({
        where: { id },
        data,
        include: productCategoryInclude,
      });
    }

    return prisma.$transaction(async (tx) => {
      const existingAddons = await tx.productAddon.findMany({
        where: { productId: id },
        select: { id: true },
      });
      const existingIds = new Set(existingAddons.map((addon) => addon.id));

      const toUpdate = addons.filter(
        (addon): addon is ProductAddonUpsertRecord & { id: string } =>
          Boolean(addon.id && existingIds.has(addon.id)),
      );
      const toCreate = addons.filter(
        (addon) => !addon.id || !existingIds.has(addon.id),
      );
      const keptIds = toUpdate.map((addon) => addon.id);

      await tx.productAddon.deleteMany({
        where: {
          productId: id,
          ...(keptIds.length > 0 ? { id: { notIn: keptIds } } : {}),
        },
      });

      for (const addon of toUpdate) {
        await tx.productAddon.update({
          where: { id: addon.id },
          data: {
            name: addon.name,
            price: addon.price,
            active: addon.active,
          },
        });
      }

      if (toCreate.length > 0) {
        await tx.productAddon.createMany({
          data: toCreate.map((addon) => ({
            productId: id,
            name: addon.name,
            price: addon.price,
            active: addon.active,
          })),
        });
      }

      return tx.product.update({
        where: { id },
        data,
        include: productCategoryInclude,
      });
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.product.delete({
      where: { id },
    });
  }
}
