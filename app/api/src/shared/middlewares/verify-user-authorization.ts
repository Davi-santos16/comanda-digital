import { FastifyReply, FastifyRequest } from 'fastify';
import { Role } from '../../../generated/prisma/enums';
import { AppError } from '@/shared/errors/app-error';

export function verifyUserAuthorization(role: Role[]) {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    if (!request.user) {
      throw new AppError(
        'Você precisa estar autenticado para realizar esta ação.',
        401,
      );
    }

    if (!role.includes(request.user.role)) {
      throw new AppError(
        'Você não tem permissão para realizar esta ação.',
        403,
      );
    }
  };
}
