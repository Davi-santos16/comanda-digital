import { prisma } from '@/shared/database/prisma';
import { Prisma, User } from '../../../generated/prisma/client';

export class AuthRepository {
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

  async create(data: Prisma.UserCreateInput): Promise<User> {
    return prisma.user.create({
      data,
    });
  }
}
