import { prisma } from '@/shared/database/prisma';
import {
  Prisma,
  RestaurantTable,
  TableStatus,
} from '../../../generated/prisma/client';

export class TablesRepository {
  async findById(id: string): Promise<RestaurantTable | null> {
    return prisma.restaurantTable.findUnique({
      where: { id },
    });
  }

  async findByNumber(number: number): Promise<RestaurantTable | null> {
    return prisma.restaurantTable.findUnique({
      where: { number },
    });
  }

  async findAll(filters?: {
    onlyActive?: boolean;
    status?: TableStatus;
  }): Promise<RestaurantTable[]> {
    return prisma.restaurantTable.findMany({
      where: {
        ...(filters?.onlyActive ? { active: true } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
      },
      orderBy: { number: 'asc' },
    });
  }

  async countTabs(tableId: string): Promise<number> {
    return prisma.tab.count({
      where: { tableId },
    });
  }

  async hasOpenTab(tableId: string): Promise<boolean> {
    const openTabCount = await prisma.tab.count({
      where: {
        tableId,
        status: {
          in: ['OPEN', 'CLOSING'],
        },
      },
    });

    return openTabCount > 0;
  }

  async create(
    data: Prisma.RestaurantTableCreateInput,
  ): Promise<RestaurantTable> {
    return prisma.restaurantTable.create({
      data,
    });
  }

  async update(
    id: string,
    data: Prisma.RestaurantTableUpdateInput,
  ): Promise<RestaurantTable> {
    return prisma.restaurantTable.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.restaurantTable.delete({
      where: { id },
    });
  }
}
