import { compare, hash } from 'bcrypt';
import { sign } from 'jsonwebtoken';
import { authConfig } from '@/config/auth';
import { AppError } from '@/shared/errors/app-error';
import { AuthRepository } from './auth.repository';
import {
  CreateSessionInput,
  CreateUserInput,
  SessionResponse,
  UserResponse,
} from './auth.schema';

export class AuthService {
  constructor(private readonly authRepository = new AuthRepository()) {}

  async createUser(data: CreateUserInput): Promise<UserResponse> {
    const { name, email, password, pin, role } = data;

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
      const userWithSamePin = await this.authRepository.findByPin(pin);

      if (userWithSamePin) {
        throw new AppError('User with same PIN already exists');
      }
    }

    const hashedPassword = password ? await hash(password, 8) : undefined;

    const user = await this.authRepository.create({
      name,
      email,
      password: hashedPassword,
      pin,
      role,
    });

    const { password: _, ...userWithoutPassword } = user;

    return userWithoutPassword;
  }

  async listUsers(): Promise<UserResponse[]> {
    const users = await this.authRepository.findAll();

    return users.map(({ password: _, ...userWithoutPassword }) => userWithoutPassword);
  }

  async updateUserStatus(id: string, active: boolean): Promise<UserResponse> {
    const user = await this.authRepository.findById(id);

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const updatedUser = await this.authRepository.updateStatus(id, active);
    const { password: _, ...userWithoutPassword } = updatedUser;

    return userWithoutPassword;
  }

  async createSession(data: CreateSessionInput): Promise<SessionResponse> {
    const { email, password, pin } = data;

    if (email && password) {
      const user = await this.authRepository.findByEmail(email);

      if (!user || !user.password || !user.active) {
        throw new AppError('Invalid email or password', 401);
      }

      const passwordMatched = await compare(password, user.password);

      if (!passwordMatched) {
        throw new AppError('Invalid email or password', 401);
      }

      const { secret, expiresIn } = authConfig.jwt;

      const token = sign({ role: user.role }, secret, {
        subject: user.id,
        expiresIn,
      });

      const { password: _, ...userWithoutPassword } = user;

      return { token, user: userWithoutPassword };
    }

    if (pin) {
      const user = await this.authRepository.findByPin(pin);

      if (!user || !user.active) {
        throw new AppError('Invalid PIN', 401);
      }

      const { secret, expiresIn } = authConfig.jwt;

      const token = sign({ role: user.role }, secret, {
        subject: user.id,
        expiresIn,
      });

      const { password: _, ...userWithoutPassword } = user;

      return { token, user: userWithoutPassword };
    }

    throw new AppError('Provide email and password or a 4-digit PIN', 400);
  }
}
