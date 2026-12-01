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
  UpdateUserInput,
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
    const { name, email, password, pin, role } = data;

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

    const normalizedEmail = email ? email.trim().toLowerCase() : null;
    const normalizedPin = pin ? pin.trim() : null;

    if ((normalizedEmail && !password) || (!normalizedEmail && password)) {
      throw new AppError(
        'Informe o e-mail e a senha juntos para habilitar o login por e-mail.',
        400,
      );
    }

    if (role === 'MASTER' && (!normalizedEmail || !password)) {
      throw new AppError(
        'Usuários Master devem possuir e-mail e senha.',
        400,
      );
    }

    if (!(normalizedEmail && password) && !normalizedPin) {
      throw new AppError(
        'Informe e-mail e senha ou um PIN de 4 dígitos para o usuário.',
        400,
      );
    }

    if (normalizedPin) {
      if (!targetCompanyId) {
        throw new AppError(
          'O login por PIN só pode ser configurado para usuários vinculados a uma empresa.',
          400,
        );
      }

      const userWithSamePin = await this.authRepository.findByCompanyAndPin(
        targetCompanyId,
        normalizedPin,
      );

      if (userWithSamePin) {
        throw new AppError(
          'Já existe um funcionário nesta empresa utilizando este PIN.',
          400,
        );
      }
    }

    if (normalizedEmail) {
      const userWithSameEmail =
        await this.authRepository.findByEmail(normalizedEmail);

      if (userWithSameEmail) {
        throw new AppError(
          'Já existe um usuário cadastrado com esse e-mail.',
          400,
        );
      }
    }

    const hashedPassword = password
      ? await hash(password, authConfig.bcryptSaltRounds)
      : null;

    const user = await this.authRepository.create({
      companyId: targetCompanyId,
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      pin: normalizedPin,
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

  async updateUser(
    id: string,
    data: UpdateUserInput,
    requester: RequesterContext,
  ): Promise<UserResponse> {
    if (requester.role !== 'MASTER' && requester.role !== 'ADMIN') {
      throw new AppError(
        'Acesso negado: você não tem permissão para executar esta ação.',
        403,
      );
    }

    const existingUser = await this.authRepository.findById(id);

    if (
      !existingUser ||
      (requester.role === 'ADMIN' &&
        existingUser.companyId !== requester.companyId)
    ) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    if (
      requester.role === 'ADMIN' &&
      (existingUser.role === 'MASTER' || data.role === 'MASTER')
    ) {
      throw new AppError(
        'O administrador da empresa não tem permissão para gerenciar usuários Master.',
        403,
      );
    }

    if (requester.id === id && data.role && data.role !== existingUser.role) {
      throw new AppError(
        'Você não pode alterar o seu próprio perfil de acesso.',
        400,
      );
    }

    const nextName =
      data.name !== undefined ? data.name.trim() : existingUser.name;
    const nextRole = data.role ?? existingUser.role;
    const nextEmail =
      data.email !== undefined
        ? data.email
          ? data.email.trim().toLowerCase()
          : null
        : existingUser.email;
    const nextPin =
      data.pin !== undefined
        ? data.pin
          ? data.pin.trim()
          : null
        : existingUser.pin;

    let nextHashedPassword = existingUser.password;
    if (data.password) {
      nextHashedPassword = await hash(
        data.password,
        authConfig.bcryptSaltRounds,
      );
    } else if (nextEmail === null) {
      nextHashedPassword = null;
    }

    if (nextEmail && !nextHashedPassword) {
      throw new AppError(
        'Informe uma senha para habilitar o login por e-mail.',
        400,
      );
    }

    if (nextRole === 'MASTER' && (!nextEmail || !nextHashedPassword)) {
      throw new AppError(
        'Usuários Master devem possuir e-mail e senha.',
        400,
      );
    }

    if (!(nextEmail && nextHashedPassword) && !nextPin) {
      throw new AppError(
        'O usuário precisa ter pelo menos um método de acesso (e-mail/senha ou PIN de 4 dígitos).',
        400,
      );
    }

    if (nextEmail && nextEmail !== existingUser.email) {
      const userWithSameEmail =
        await this.authRepository.findByEmail(nextEmail);

      if (userWithSameEmail && userWithSameEmail.id !== id) {
        throw new AppError(
          'Já existe um usuário cadastrado com esse e-mail.',
          400,
        );
      }
    }

    if (nextPin && nextPin !== existingUser.pin) {
      if (!existingUser.companyId) {
        throw new AppError(
          'O login por PIN só pode ser configurado para usuários vinculados a uma empresa.',
          400,
        );
      }

      const userWithSamePin = await this.authRepository.findByCompanyAndPin(
        existingUser.companyId,
        nextPin,
      );

      if (userWithSamePin && userWithSamePin.id !== id) {
        throw new AppError(
          'Já existe um funcionário nesta empresa utilizando este PIN.',
          400,
        );
      }
    }

    const updatedUser = await this.authRepository.update(id, {
      name: nextName,
      role: nextRole,
      email: nextEmail,
      password: nextHashedPassword,
      pin: nextPin,
    });

    invalidateUserSessionCache(id);

    const { password: _, ...userWithoutPassword } = updatedUser;

    return userWithoutPassword;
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

    const { password: _, ...userWithoutPassword } = updatedUser;

    return userWithoutPassword;
  }

  async createSession(data: CreateSessionInput): Promise<SessionResponse> {
    const hasPinAttempt = Boolean(data.companySlug || data.pin);
    const hasEmailAttempt = Boolean(data.email || data.password);

    if (hasPinAttempt) {
      if (!data.companySlug || !data.pin) {
        throw new AppError(
          'Informe o código da empresa e o PIN de 4 dígitos.',
          400,
        );
      }

      const normalizedSlug = data.companySlug.trim().toLowerCase();
      const normalizedPin = data.pin.trim();

      const company = await this.authRepository.findCompanyBySlug(normalizedSlug);

      if (!company) {
        throw new AppError('Código da empresa ou PIN inválidos.', 401);
      }

      if (!company.active) {
        throw new AppError(
          'Esta empresa está inativa. Entre em contato com o suporte.',
          403,
        );
      }

      const user = await this.authRepository.findByCompanyAndPin(
        company.id,
        normalizedPin,
      );

      if (!user || !user.active) {
        throw new AppError('Código da empresa ou PIN inválidos.', 401);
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

      const { password: _, pin: _pin, ...userWithoutSecrets } = user;

      return { token, user: userWithoutSecrets };
    }

    if (!hasEmailAttempt || !data.email || !data.password) {
      throw new AppError(
        'Informe e-mail e senha ou o código da empresa com seu PIN.',
        400,
      );
    }

    const normalizedEmail = data.email.trim().toLowerCase();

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

    const passwordMatched = await compare(data.password, user.password);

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

    const { password: _, pin: _pin, ...userWithoutSecrets } = user;

    return { token, user: userWithoutSecrets };
  }
}
