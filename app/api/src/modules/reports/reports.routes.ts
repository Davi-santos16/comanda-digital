import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { ReportsController } from './reports.controller';
import {
  customReportResponseSchema,
  dashboardReportResponseSchema,
  getCustomReportQuerySchema,
  getDashboardReportQuerySchema,
  getSalesHistoryQuerySchema,
  paginatedSalesResponseSchema,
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

  typedApp.get(
    '/reports/sales',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['ADMIN']),
      ],
      schema: {
        tags: ['Reports'],
        summary:
          'Lista o histórico paginado e filtrado de vendas concluídas (comandas fechadas) [ADMIN]',
        querystring: getSalesHistoryQuerySchema,
        response: {
          200: paginatedSalesResponseSchema,
        },
      },
    },
    reportsController.getSalesHistory,
  );

  typedApp.get(
    '/reports/export-data',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['ADMIN']),
      ],
      schema: {
        tags: ['Reports'],
        summary:
          'Retorna os dados consolidados e filtrados (garçons, produtos, categorias, pagamentos e vendas) para pré-visualização e exportação PDF/CSV [ADMIN]',
        querystring: getCustomReportQuerySchema,
        response: {
          200: customReportResponseSchema,
        },
      },
    },
    reportsController.getCustomReport,
  );
}
