import { prisma } from '@/shared/database/prisma';
import { Category, Prisma } from '../../../generated/prisma/client';

export class CategoriesRepository {
  async findById(id: string, companyId: string): Promise<Category | null> {
    return prisma.category.findFirst({
      where: { id, companyId },
    });
  }

  async findByName(name: string, companyId: string): Promise<Category | null> {
    return prisma.category.findUnique({
      where: {
        companyId_name: {
          companyId,
          name,
        },
      },
    });
  }

  async findAll(companyId: string, onlyActive?: boolean): Promise<Category[]> {
    return prisma.category.findMany({
      where: {
        companyId,
        ...(onlyActive ? { active: true } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async countProducts(categoryId: string): Promise<number> {
    return prisma.product.count({
      where: { categoryId },
    });
  }

  async create(
    data: Prisma.CategoryUncheckedCreateInput,
  ): Promise<Category> {
    return prisma.category.create({
      data,
    });
  }

  async update(id: string, data: Prisma.CategoryUpdateInput): Promise<Category> {
    return prisma.category.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.category.delete({
      where: { id },
    });
  }
}
