import { FastifyReply, FastifyRequest } from 'fastify';
import { verify } from 'jsonwebtoken';
import { Role } from '../../../generated/prisma/enums';
import { authConfig } from '@/config/auth';
import { verifyActiveSessionSubject } from '@/shared/auth/session-status-cache';
import { AppError } from '@/shared/errors/app-error';

export interface TokenPayload {
  role: Role;
  companyId?: string | null;
  sub: string;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: TokenPayload;
    user: {
      id: string;
      role: Role;
      companyId: string | null;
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
      throw new AppError(
        'Sessão expirada ou não autenticada. Faça login novamente.',
        401,
      );
    }

    const [, token] = authHeader.split(' ');

    if (!token) {
      throw new AppError(
        'Sessão expirada ou não autenticada. Faça login novamente.',
        401,
      );
    }

    const { sub: user_id } = verify(
      token,
      authConfig.jwt.secret,
    ) as TokenPayload;

    if (!user_id) {
      throw new AppError(
        'Sessão expirada ou token inválido. Faça login novamente.',
        401,
      );
    }

    request.user = await verifyActiveSessionSubject(user_id);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(
      'Sessão expirada ou token inválido. Faça login novamente.',
      401,
    );
  }
}
