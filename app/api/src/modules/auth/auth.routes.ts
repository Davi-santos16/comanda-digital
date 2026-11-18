import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { SessionsController, UsersController } from './auth.controller';
import {
  createSessionBodySchema,
  createUserBodySchema,
  sessionResponseSchema,
  userResponseSchema,
} from './auth.schema';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const usersController = new UsersController();
  const sessionsController = new SessionsController();

  typedApp.post(
    '/users',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Cria um novo usuário (com email/senha e/ou PIN de 4 dígitos)',
        body: createUserBodySchema,
        response: {
          201: userResponseSchema,
        },
      },
    },
    usersController.create,
  );

  typedApp.post(
    '/sessions',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Autentica um usuário (por email/senha ou PIN) e retorna o token JWT',
        body: createSessionBodySchema,
        response: {
          200: sessionResponseSchema,
        },
      },
    },
    sessionsController.create,
  );
}
