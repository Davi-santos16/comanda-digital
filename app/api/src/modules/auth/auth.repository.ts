import { prisma } from '@/shared/database/prisma';
import { Company, Prisma, User } from '../../../generated/prisma/client';

export class AuthRepository {
  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id },
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: { email },
    });
  }

  async findByCompanyAndPin(
    companyId: string,
    pin: string,
  ): Promise<User | null> {
    return prisma.user.findUnique({
      where: {
        companyId_pin: {
          companyId,
          pin,
        },
      },
    });
  }

  async findCompanyById(id: string): Promise<Company | null> {
    return prisma.company.findUnique({
      where: { id },
    });
  }

  async findCompanyBySlug(slug: string): Promise<Company | null> {
    return prisma.company.findUnique({
      where: { slug },
    });
  }

  async findAll(companyId?: string | null): Promise<User[]> {
    return prisma.user.findMany({
      where: companyId ? { companyId } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(data: Prisma.UserUncheckedCreateInput): Promise<User> {
    return prisma.user.create({
      data,
    });
  }

  async update(
    id: string,
    data: Prisma.UserUncheckedUpdateInput,
  ): Promise<User> {
    return prisma.user.update({
      where: { id },
      data,
    });
  }

  async updateStatus(id: string, active: boolean): Promise<User> {
    return prisma.user.update({
      where: { id },
      data: { active },
    });
  }
}
