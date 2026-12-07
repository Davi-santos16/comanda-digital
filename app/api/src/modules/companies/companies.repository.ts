import { prisma } from '@/shared/database/prisma';
import { Company, Prisma, User } from '../../../generated/prisma/client';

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
}
