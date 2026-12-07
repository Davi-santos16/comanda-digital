import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { PublicMenuController } from './public-menu.controller';
import {
  publicMenuResponseSchema,
  publicMenuSlugParamSchema,
  publicMenuTableParamSchema,
  publicTableTabQuerySchema,
  publicTableTabResponseSchema,
} from './public-menu.schema';

export async function publicMenuRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const publicMenuController = new PublicMenuController();

  typedApp.get(
    '/public/menu/:slug',
    {
      config: {
        rateLimit: {
          max: 90,
          timeWindow: '1 minute',
        },
      },
      schema: {
        tags: ['Public Menu'],
        summary: 'Retorna o cardápio digital público de um restaurante pelo slug',
        params: publicMenuSlugParamSchema,
        response: {
          200: publicMenuResponseSchema,
        },
      },
    },
    publicMenuController.getMenu,
  );

  typedApp.get(
    '/public/menu/:slug/table/:qrToken',
    {
      config: {
        rateLimit: {
          max: 60,
          timeWindow: '1 minute',
        },
      },
      schema: {
        tags: ['Public Menu'],
        summary:
          'Consulta a comanda ativa de uma mesa pelo QR Code fixo (com verificação opcional de localização)',
        params: publicMenuTableParamSchema,
        querystring: publicTableTabQuerySchema,
        response: {
          200: publicTableTabResponseSchema,
        },
      },
    },
    publicMenuController.getTableTab,
  );
}
