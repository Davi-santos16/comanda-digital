import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { TablesController } from './tables.controller';
import {
  batchCreateTablesBodySchema,
  batchCreateTablesResponseSchema,
  createTableBodySchema,
  listTablesQuerySchema,
  tableIdParamSchema,
  tableResponseSchema,
  updateTableActiveBodySchema,
  updateTableBodySchema,
} from './tables.schema';

export async function tablesRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const tablesController = new TablesController();

  typedApp.get(
    '/tables',
    {
      preHandler: [ensureAuthenticated],
      schema: {
        tags: ['Tables'],
        summary: 'Lista todas as mesas ordenadas por número (com resumo da comanda ativa)',
        querystring: listTablesQuerySchema,
        response: {
          200: z.array(tableResponseSchema),
        },
      },
    },
    tablesController.list,
  );

  typedApp.post(
    '/tables',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Tables'],
        summary: 'Cadastra uma nova mesa pelo número [ADMIN]',
        body: createTableBodySchema,
        response: {
          201: tableResponseSchema,
        },
      },
    },
    tablesController.create,
  );

  typedApp.post(
    '/tables/batch',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Tables'],
        summary: 'Gera mesas em lote (ex: da mesa 1 até N) [ADMIN]',
        body: batchCreateTablesBodySchema,
        response: {
          201: batchCreateTablesResponseSchema,
        },
      },
    },
    tablesController.createBatch,
  );

  typedApp.put(
    '/tables/:id',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Tables'],
        summary: 'Edita número, status ou ativação de uma mesa [ADMIN]',
        params: tableIdParamSchema,
        body: updateTableBodySchema,
        response: {
          200: tableResponseSchema,
        },
      },
    },
    tablesController.update,
  );

  typedApp.patch(
    '/tables/:id/active',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Tables'],
        summary: 'Ativa ou desativa uma mesa [ADMIN]',
        params: tableIdParamSchema,
        body: updateTableActiveBodySchema,
        response: {
          200: tableResponseSchema,
        },
      },
    },
    tablesController.toggleActive,
  );

  typedApp.patch(
    '/tables/:id/regenerate-qr',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Tables'],
        summary: 'Gera um novo token fixo de QR Code para a mesa (invalida o QR anterior) [ADMIN]',
        params: tableIdParamSchema,
        response: {
          200: tableResponseSchema,
        },
      },
    },
    tablesController.regenerateQrToken,
  );

  typedApp.delete(
    '/tables/:id',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Tables'],
        summary: 'Remove uma mesa sem comandas vinculadas [ADMIN]',
        params: tableIdParamSchema,
        response: {
          204: z.null(),
        },
      },
    },
    tablesController.delete,
  );
}
