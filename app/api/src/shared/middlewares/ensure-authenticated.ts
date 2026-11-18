import { FastifyReply, FastifyRequest } from 'fastify';
import { verify } from 'jsonwebtoken';
import { Role } from '../../../generated/prisma/enums';
import { authConfig } from '@/config/auth';
import { AppError } from '@/shared/errors/app-error';

export interface TokenPayload {
  role: Role;
  sub: string;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: TokenPayload;
    user: {
      id: string;
      role: Role;
    };
  }
}

export async function ensureAuthenticated(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  try {
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      throw new AppError('JWT token not found', 401);
    }

    const [, token] = authHeader.split(' ');

    if (!token) {
      throw new AppError('JWT token not found', 401);
    }

    const { role, sub: user_id } = verify(
      token,
      authConfig.jwt.secret,
    ) as TokenPayload;

    request.user = {
      id: user_id,
      role,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError('Invalid jwt token', 401);
  }
}
