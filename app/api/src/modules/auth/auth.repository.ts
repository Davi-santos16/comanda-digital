import { prisma } from '@/shared/database/prisma';
import { Prisma, User } from '../../../generated/prisma/client';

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

  async findByPin(pin: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: { pin },
    });
  }

  async findAll(): Promise<User[]> {
    return prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(data: Prisma.UserCreateInput): Promise<User> {
    return prisma.user.create({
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
