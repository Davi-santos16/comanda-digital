import { prisma } from '@/shared/database/prisma';
import {
  Company,
  Prisma,
  TabStatus,
  User,
} from '../../../generated/prisma/client';

export interface MasterOverviewRawData {
  companies: Company[];
  userCounts: Array<{
    companyId: string | null;
    active: boolean;
    count: number;
  }>;
  tableCounts: Array<{
    companyId: string;
    active: boolean;
    count: number;
  }>;
  productCounts: Array<{
    companyId: string;
    count: number;
  }>;
  tabAggregates: Array<{
    companyId: string;
    status: TabStatus;
    count: number;
    totalSum: number;
    lastUpdatedAt: Date | null;
  }>;
  periodTabs: Array<{
    id: string;
    companyId: string;
    status: TabStatus;
    total: number;
    openedAt: Date;
    closedAt: Date | null;
  }>;
  totalOrderItemsAllTime: number;
  periodOrderItems: Array<{
    companyId: string;
    quantity: number;
    createdAt: Date;
  }>;
}

export class CompaniesRepository {
  async findById(id: string): Promise<Company | null> {
    return prisma.company.findUnique({
      where: { id },
    });
  }

  async findBySlug(slug: string): Promise<Company | null> {
    return prisma.company.findUnique({
      where: { slug },
    });
  }

  async findUserByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email },
    });
  }

  async findAll(): Promise<Company[]> {
    return prisma.company.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(data: Prisma.CompanyCreateInput): Promise<Company> {
    return prisma.company.create({
      data,
    });
  }

  async updateStatus(id: string, active: boolean): Promise<Company> {
    return prisma.company.update({
      where: { id },
      data: { active },
    });
  }

  async update(id: string, data: Prisma.CompanyUpdateInput): Promise<Company> {
    return prisma.company.update({
      where: { id },
      data,
    });
  }

  async getMasterOverviewData(
    periodStart: Date,
  ): Promise<MasterOverviewRawData> {
    const [
      companies,
      userGroups,
      tableGroups,
      productGroups,
      tabGroups,
      periodTabsRaw,
      allTimeOrderItemsAgg,
      periodOrderItemsRaw,
    ] = await Promise.all([
      prisma.company.findMany({
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.groupBy({
        by: ['companyId', 'active'],
        where: {
          companyId: { not: null },
          role: { not: 'MASTER' },
        },
        _count: { _all: true },
      }),
      prisma.restaurantTable.groupBy({
        by: ['companyId', 'active'],
        _count: { _all: true },
      }),
      prisma.product.groupBy({
        by: ['companyId'],
        _count: { _all: true },
      }),
      prisma.tab.groupBy({
        by: ['companyId', 'status'],
        _count: { _all: true },
        _sum: { total: true },
        _max: { updatedAt: true },
      }),
      prisma.tab.findMany({
        where: {
          status: { not: 'CANCELED' },
          OR: [
            { openedAt: { gte: periodStart } },
            { closedAt: { gte: periodStart } },
          ],
        },
        select: {
          id: true,
          companyId: true,
          status: true,
          total: true,
          openedAt: true,
          closedAt: true,
        },
      }),
      prisma.orderItem.aggregate({
        where: {
          status: { not: 'CANCELED' },
        },
        _sum: { quantity: true },
      }),
      prisma.orderItem.findMany({
        where: {
          status: { not: 'CANCELED' },
          createdAt: { gte: periodStart },
        },
        select: {
          quantity: true,
          createdAt: true,
          tab: {
            select: {
              companyId: true,
            },
          },
        },
      }),
    ]);

    return {
      companies,
      userCounts: userGroups.map((group) => ({
        companyId: group.companyId,
        active: group.active,
        count: group._count._all,
      })),
      tableCounts: tableGroups.map((group) => ({
        companyId: group.companyId,
        active: group.active,
        count: group._count._all,
      })),
      productCounts: productGroups.map((group) => ({
        companyId: group.companyId,
        count: group._count._all,
      })),
      tabAggregates: tabGroups.map((group) => ({
        companyId: group.companyId,
        status: group.status,
        count: group._count._all,
        totalSum: Number(group._sum.total ?? 0),
        lastUpdatedAt: group._max.updatedAt,
      })),
      periodTabs: periodTabsRaw.map((tab) => ({
        id: tab.id,
        companyId: tab.companyId,
        status: tab.status,
        total: Number(tab.total),
        openedAt: tab.openedAt,
        closedAt: tab.closedAt,
      })),
      totalOrderItemsAllTime: allTimeOrderItemsAgg._sum.quantity ?? 0,
      periodOrderItems: periodOrderItemsRaw.map((item) => ({
        companyId: item.tab.companyId,
        quantity: item.quantity,
        createdAt: item.createdAt,
      })),
    };
  }
}
