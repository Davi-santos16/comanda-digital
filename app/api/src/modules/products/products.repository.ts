import { prisma } from '@/shared/database/prisma';
import { Category, Prisma, Product } from '../../../generated/prisma/client';

export type ProductWithCategory = Product & {
  category?: Pick<Category, 'id' | 'name'>;
};

export class ProductsRepository {
  async findById(
    id: string,
    companyId: string,
  ): Promise<ProductWithCategory | null> {
    return prisma.product.findFirst({
      where: { id, companyId },
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
      },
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
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
      },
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
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  async update(
    id: string,
    data: Prisma.ProductUncheckedUpdateInput,
  ): Promise<ProductWithCategory> {
    return prisma.product.update({
      where: { id },
      data,
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.product.delete({
      where: { id },
    });
  }
}
