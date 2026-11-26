import { compare, hash } from 'bcrypt';
import { sign } from 'jsonwebtoken';
import { authConfig } from '@/config/auth';
import { invalidateUserSessionCache } from '@/shared/auth/session-status-cache';
import { AppError } from '@/shared/errors/app-error';
import { disconnectUserSockets } from '@/shared/realtime/socket.server';
import { Role } from '../../../generated/prisma/enums';
import { AuthRepository } from './auth.repository';
import {
  CreateSessionInput,
  CreateUserInput,
  SessionResponse,
  UserResponse,
} from './auth.schema';

export interface RequesterContext {
  id: string;
  role: Role;
  companyId: string | null;
}

export class AuthService {
  constructor(private readonly authRepository = new AuthRepository()) {}

  async createUser(
    data: CreateUserInput,
    requester: RequesterContext,
  ): Promise<UserResponse> {
    const { name, email, password, role } = data;

    if (requester.role !== 'MASTER' && requester.role !== 'ADMIN') {
      throw new AppError(
        'Acesso negado: você não tem permissão para executar esta ação.',
        403,
      );
    }

    let targetCompanyId: string | null = null;

    if (requester.role === 'ADMIN') {
      if (role === 'MASTER') {
        throw new AppError(
          'O administrador da empresa não pode criar um usuário Master.',
          403,
        );
      }

      if (!requester.companyId) {
        throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
      }

      if (data.companyId && data.companyId !== requester.companyId) {
        throw new AppError(
          'O administrador só pode cadastrar usuários para a própria empresa.',
          403,
        );
      }

      targetCompanyId = requester.companyId;
    } else if (role !== 'MASTER') {
      if (!data.companyId) {
        throw new AppError(
          'Selecione a empresa para cadastrar este usuário.',
          400,
        );
      }

      const company = await this.authRepository.findCompanyById(data.companyId);
      if (!company) {
        throw new AppError('Empresa não encontrada.', 404);
      }

      targetCompanyId = data.companyId;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const userWithSameEmail =
      await this.authRepository.findByEmail(normalizedEmail);

    if (userWithSameEmail) {
      throw new AppError('Já existe um usuário cadastrado com esse e-mail.', 400);
    }

    const hashedPassword = await hash(password, authConfig.bcryptSaltRounds);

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
    requesterId?: string,
  ): Promise<UserResponse> {
    if (requesterId && requesterId === id && !active) {
      throw new AppError('Você não pode desativar a sua própria conta.', 400);
    }

    const user = await this.authRepository.findById(id);

    if (!user || (companyId && user.companyId !== companyId)) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const updatedUser = await this.authRepository.updateStatus(id, active);

    invalidateUserSessionCache(id);
    if (!active) {
      disconnectUserSockets(id);
    }

    const { password: _, pin: _pin, ...userWithoutPassword } = updatedUser;

    return userWithoutPassword;
  }

  async createSession(data: CreateSessionInput): Promise<SessionResponse> {
    const { email, password } = data;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await this.authRepository.findByEmail(normalizedEmail);

    if (!user || !user.password || !user.active) {
      throw new AppError('E-mail ou senha inválidos.', 401);
    }

    if (user.companyId) {
      const company = await this.authRepository.findCompanyById(user.companyId);

      if (!company || !company.active) {
        throw new AppError(
          'Esta empresa está inativa. Entre em contato com o suporte.',
          403,
        );
      }
    }

    const passwordMatched = await compare(password, user.password);

    if (!passwordMatched) {
      throw new AppError('E-mail ou senha inválidos.', 401);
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
