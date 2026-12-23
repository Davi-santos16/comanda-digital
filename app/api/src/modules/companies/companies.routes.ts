import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { CompaniesController } from './companies.controller';
import {
  companyIdParamSchema,
  companyMenuSettingsResponseSchema,
  companyResponseSchema,
  createCompanyBodySchema,
  masterOverviewQuerySchema,
  masterOverviewResponseSchema,
  updateCompanyMenuSettingsBodySchema,
  updateCompanyPlanBodySchema,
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
    '/companies/overview',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['MASTER'])],
      schema: {
        tags: ['Companies'],
        summary:
          'Obtém métricas globais da plataforma, uso por empresa e distribuição de planos [MASTER]',
        querystring: masterOverviewQuerySchema,
        response: {
          200: masterOverviewResponseSchema,
        },
      },
    },
    companiesController.masterOverview,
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

  typedApp.patch(
    '/companies/:id/plan',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['MASTER'])],
      schema: {
        tags: ['Companies'],
        summary: 'Atualiza o plano, assinatura e limites de uma empresa [MASTER]',
        params: companyIdParamSchema,
        body: updateCompanyPlanBodySchema,
        response: {
          200: companyResponseSchema,
        },
      },
    },
    companiesController.updatePlan,
  );

  typedApp.get(
    '/company/menu-settings',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Companies'],
        summary: 'Obtém configurações e identidade do cardápio digital da empresa [ADMIN]',
        response: {
          200: companyMenuSettingsResponseSchema,
        },
      },
    },
    companiesController.getMenuSettings,
  );

  typedApp.put(
    '/company/menu-settings',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Companies'],
        summary: 'Atualiza configurações e identidade do cardápio digital da empresa [ADMIN]',
        body: updateCompanyMenuSettingsBodySchema,
        response: {
          200: companyMenuSettingsResponseSchema,
        },
      },
    },
    companiesController.updateMenuSettings,
  );

  typedApp.post(
    '/company/logo',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Companies'],
        summary: 'Envia ou substitui a logo do restaurante no cardápio digital [ADMIN]',
        response: {
          200: companyMenuSettingsResponseSchema,
        },
      },
    },
    companiesController.uploadLogo,
  );

  typedApp.delete(
    '/company/logo',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Companies'],
        summary: 'Remove a logo do restaurante [ADMIN]',
        response: {
          200: companyMenuSettingsResponseSchema,
        },
      },
    },
    companiesController.deleteLogo,
  );

  typedApp.post(
    '/company/banner',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Companies'],
        summary: 'Envia ou substitui a imagem de capa do cardápio digital [ADMIN]',
        response: {
          200: companyMenuSettingsResponseSchema,
        },
      },
    },
    companiesController.uploadBanner,
  );

  typedApp.delete(
    '/company/banner',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Companies'],
        summary: 'Remove a imagem de capa do cardápio digital [ADMIN]',
        response: {
          200: companyMenuSettingsResponseSchema,
        },
      },
    },
    companiesController.deleteBanner,
  );
}
