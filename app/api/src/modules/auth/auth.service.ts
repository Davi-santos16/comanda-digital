import { compare, hash } from 'bcrypt';
import { sign } from 'jsonwebtoken';
import { authConfig } from '@/config/auth';
import { AppError } from '@/shared/errors/app-error';
import { Role } from '../../../generated/prisma/enums';
import { AuthRepository } from './auth.repository';
import {
  CreateSessionInput,
  CreateUserInput,
  SessionResponse,
  UserResponse,
} from './auth.schema';

export interface RequesterContext {
  role: Role;
  companyId: string | null;
}

export class AuthService {
  constructor(private readonly authRepository = new AuthRepository()) {}

  async createUser(
    data: CreateUserInput,
    requester?: RequesterContext,
  ): Promise<UserResponse> {
    const { name, email, password, pin, role } = data;

    if (requester?.role === 'ADMIN' && role === 'MASTER') {
      throw new AppError('Store admin cannot create a MASTER user', 403);
    }

    const targetCompanyId =
      requester?.role === 'ADMIN'
        ? requester.companyId
        : role === 'MASTER'
          ? null
          : (data.companyId ?? requester?.companyId ?? null);

    if ((email && !password) || (!email && password)) {
      throw new AppError('Email and password must be provided together', 400);
    }

    if (!email && !pin) {
      throw new AppError('Provide email and password or a 4-digit PIN', 400);
    }

    if (email) {
      const userWithSameEmail = await this.authRepository.findByEmail(email);

      if (userWithSameEmail) {
        throw new AppError('User with same email already exists');
      }
    }

    if (pin) {
      if (!targetCompanyId) {
        throw new AppError('Company is required for PIN users', 400);
      }

      const userWithSamePin = await this.authRepository.findByCompanyAndPin(
        targetCompanyId,
        pin,
      );

      if (userWithSamePin) {
        throw new AppError(
          'User with same PIN already exists in this company',
          400,
        );
      }
    }

    const hashedPassword = password ? await hash(password, 8) : undefined;

    const user = await this.authRepository.create({
      companyId: targetCompanyId,
      name,
      email,
      password: hashedPassword,
      pin,
      role,
    });

    const { password: _, ...userWithoutPassword } = user;

    return userWithoutPassword;
  }

  async listUsers(companyId?: string | null): Promise<UserResponse[]> {
    const users = await this.authRepository.findAll(companyId);

    return users.map(
      ({ password: _, ...userWithoutPassword }) => userWithoutPassword,
    );
  }

  async updateUserStatus(
    id: string,
    active: boolean,
    companyId?: string | null,
  ): Promise<UserResponse> {
    const user = await this.authRepository.findById(id);

    if (!user || (companyId && user.companyId !== companyId)) {
      throw new AppError('User not found', 404);
    }

    const updatedUser = await this.authRepository.updateStatus(id, active);
    const { password: _, ...userWithoutPassword } = updatedUser;

    return userWithoutPassword;
  }

  async createSession(data: CreateSessionInput): Promise<SessionResponse> {
    const { email, password, companySlug, pin } = data;

    if (email && password) {
      const user = await this.authRepository.findByEmail(email);

      if (!user || !user.password || !user.active) {
        throw new AppError('Invalid email or password', 401);
      }

      if (user.companyId) {
        const company = await this.authRepository.findCompanyById(
          user.companyId,
        );

        if (!company || !company.active) {
          throw new AppError('Company is inactive', 403);
        }
      }

      const passwordMatched = await compare(password, user.password);

      if (!passwordMatched) {
        throw new AppError('Invalid email or password', 401);
      }

      const { secret, expiresIn } = authConfig.jwt;

      const token = sign(
        { role: user.role, companyId: user.companyId },
        secret,
        {
          subject: user.id,
          expiresIn,
        },
      );

      const { password: _, ...userWithoutPassword } = user;

      return { token, user: userWithoutPassword };
    }

    if (pin) {
      if (!companySlug) {
        throw new AppError(
          'Provide the company code (slug) and a 4-digit PIN',
          400,
        );
      }

      const normalizedSlug = companySlug.trim().toLowerCase();
      const company =
        await this.authRepository.findCompanyBySlug(normalizedSlug);

      if (!company) {
        throw new AppError('Company not found with this code', 404);
      }

      if (!company.active) {
        throw new AppError('Company is inactive', 403);
      }

      const user = await this.authRepository.findByCompanyAndPin(
        company.id,
        pin,
      );

      if (!user || !user.active) {
        throw new AppError('Invalid PIN', 401);
      }

      const { secret, expiresIn } = authConfig.jwt;

      const token = sign(
        { role: user.role, companyId: user.companyId },
        secret,
        {
          subject: user.id,
          expiresIn,
        },
      );

      const { password: _, ...userWithoutPassword } = user;

      return { token, user: userWithoutPassword };
    }

    throw new AppError('Provide email and password or a 4-digit PIN', 400);
  }
}
