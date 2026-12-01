import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { SessionsController, UsersController } from './auth.controller';
import {
  createSessionBodySchema,
  createUserBodySchema,
  sessionResponseSchema,
  updateUserBodySchema,
  updateUserStatusBodySchema,
  userIdParamSchema,
  userResponseSchema,
} from './auth.schema';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const usersController = new UsersController();
  const sessionsController = new SessionsController();

  typedApp.post(
    '/users',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['MASTER', 'ADMIN']),
      ],
      schema: {
        tags: ['Auth'],
        summary:
          'Cria um novo usuário (com email/senha e/ou PIN de 4 dígitos) [MASTER/ADMIN]',
        body: createUserBodySchema,
        response: {
          201: userResponseSchema,
        },
      },
    },
    usersController.create,
  );

  typedApp.get(
    '/users',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['MASTER', 'ADMIN']),
      ],
      schema: {
        tags: ['Auth'],
        summary: 'Lista todos os usuários cadastrados na loja [MASTER/ADMIN]',
        response: {
          200: z.array(userResponseSchema),
        },
      },
    },
    usersController.list,
  );

  typedApp.put(
    '/users/:id',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['MASTER', 'ADMIN']),
      ],
      schema: {
        tags: ['Auth'],
        summary:
          'Atualiza dados, perfil, senha ou PIN de 4 dígitos de um usuário [MASTER/ADMIN]',
        params: userIdParamSchema,
        body: updateUserBodySchema,
        response: {
          200: userResponseSchema,
        },
      },
    },
    usersController.update,
  );

  typedApp.patch(
    '/users/:id/status',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['MASTER', 'ADMIN']),
      ],
      schema: {
        tags: ['Auth'],
        summary: 'Ativa ou desativa um usuário da loja [MASTER/ADMIN]',
        params: userIdParamSchema,
        body: updateUserStatusBodySchema,
        response: {
          200: userResponseSchema,
        },
      },
    },
    usersController.updateStatus,
  );

  typedApp.post(
    '/sessions',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute',
        },
      },
      schema: {
        tags: ['Auth'],
        summary:
          'Autentica um usuário (por email/senha ou companySlug + PIN) e retorna o token JWT',
        body: createSessionBodySchema,
        response: {
          200: sessionResponseSchema,
        },
      },
    },
    sessionsController.create,
  );
}
