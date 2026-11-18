import { prisma } from '@/shared/database/prisma';
import { Category, Prisma, Product } from '../../../generated/prisma/client';

export type ProductWithCategory = Product & {
  category?: Pick<Category, 'id' | 'name'>;
};

export class ProductsRepository {
  async findById(id: string): Promise<ProductWithCategory | null> {
    return prisma.product.findUnique({
      where: { id },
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

  async findCategoryById(categoryId: string): Promise<Category | null> {
    return prisma.category.findUnique({
      where: { id: categoryId },
    });
  }

  async findAll(filters?: {
    categoryId?: string;
    onlyAvailable?: boolean;
  }): Promise<ProductWithCategory[]> {
    return prisma.product.findMany({
      where: {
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
