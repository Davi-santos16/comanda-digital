import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { ReportsController } from './reports.controller';
import {
  dashboardReportResponseSchema,
  getDashboardReportQuerySchema,
} from './reports.schema';

export async function reportsRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const reportsController = new ReportsController();

  typedApp.get(
    '/reports/dashboard',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['ADMIN']),
      ],
      schema: {
        tags: ['Reports'],
        summary:
          'Retorna os indicadores de vendas, faturamento, prato mais vendido e evolução da empresa [ADMIN]',
        querystring: getDashboardReportQuerySchema,
        response: {
          200: dashboardReportResponseSchema,
        },
      },
    },
    reportsController.getDashboard,
  );
}
