import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { CompaniesController } from './companies.controller';
import {
  companyIdParamSchema,
  companyResponseSchema,
  createCompanyBodySchema,
  updateCompanyStatusBodySchema,
} from './companies.schema';

export async function companiesRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const companiesController = new CompaniesController();

  typedApp.post(
    '/companies',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['MASTER'])],
      schema: {
        tags: ['Companies'],
        summary: 'Cadastra uma nova empresa e opcionalmente seu Admin [MASTER]',
        body: createCompanyBodySchema,
        response: {
          201: companyResponseSchema,
        },
      },
    },
    companiesController.create,
  );

  typedApp.get(
    '/companies',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['MASTER'])],
      schema: {
        tags: ['Companies'],
        summary: 'Lista todas as empresas cadastradas [MASTER]',
        response: {
          200: z.array(companyResponseSchema),
        },
      },
    },
    companiesController.list,
  );

  typedApp.patch(
    '/companies/:id/status',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['MASTER'])],
      schema: {
        tags: ['Companies'],
        summary: 'Ativa ou desativa uma empresa [MASTER]',
        params: companyIdParamSchema,
        body: updateCompanyStatusBodySchema,
        response: {
          200: companyResponseSchema,
        },
      },
    },
    companiesController.updateStatus,
  );
}
