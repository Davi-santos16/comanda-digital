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
    const { name, email, password, role } = data;

    if (requester?.role === 'ADMIN' && role === 'MASTER') {
      throw new AppError('Store admin cannot create a MASTER user', 403);
    }

    const targetCompanyId =
      requester?.role === 'ADMIN'
        ? requester.companyId
        : role === 'MASTER'
          ? null
          : (data.companyId ?? requester?.companyId ?? null);

    const normalizedEmail = email.trim().toLowerCase();
    const userWithSameEmail =
      await this.authRepository.findByEmail(normalizedEmail);

    if (userWithSameEmail) {
      throw new AppError('User with same email already exists');
    }

    const hashedPassword = await hash(password, 8);

    const user = await this.authRepository.create({
      companyId: targetCompanyId,
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role,
    });

    const { password: _, pin: _pin, ...userWithoutPassword } = user;

    return userWithoutPassword;
  }

  async listUsers(companyId?: string | null): Promise<UserResponse[]> {
    const users = await this.authRepository.findAll(companyId);

    return users.map(
      ({ password: _, pin: _pin, ...userWithoutPassword }) =>
        userWithoutPassword,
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
    const { password: _, pin: _pin, ...userWithoutPassword } = updatedUser;

    return userWithoutPassword;
  }

  async createSession(data: CreateSessionInput): Promise<SessionResponse> {
    const { email, password } = data;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await this.authRepository.findByEmail(normalizedEmail);

    if (!user || !user.password || !user.active) {
      throw new AppError('Invalid email or password', 401);
    }

    if (user.companyId) {
      const company = await this.authRepository.findCompanyById(user.companyId);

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

    const { password: _, pin: _pin, ...userWithoutPassword } = user;

    return { token, user: userWithoutPassword };
  }
}
