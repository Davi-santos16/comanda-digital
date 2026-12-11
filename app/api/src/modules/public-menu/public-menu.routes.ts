import { createHash } from 'node:crypto';
import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { PublicMenuController } from './public-menu.controller';
import {
  publicMenuResponseSchema,
  publicMenuSlugParamSchema,
  publicMenuTableParamSchema,
  publicTableCheckinBodySchema,
  publicTableCheckinResponseSchema,
  publicTableSessionResponseSchema,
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
          max: 180,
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

  typedApp.post(
    '/public/menu/:slug/table/:qrToken/checkin',
    {
      config: {
        rateLimit: {
          max: 60,
          timeWindow: '1 minute',
          keyGenerator: (request) => {
            const params = request.params as { qrToken?: string } | undefined;
            const qrKey = params?.qrToken
              ? params.qrToken.slice(0, 16)
              : 'unknown';
            return `checkin:${request.ip}:${qrKey}`;
          },
        },
      },
      schema: {
        tags: ['Public Menu'],
        summary:
          'Realiza check-in na mesa pelo QR Code fixo e emite token temporário de sessão da comanda atual',
        params: publicMenuTableParamSchema,
        body: publicTableCheckinBodySchema,
        response: {
          200: publicTableCheckinResponseSchema,
        },
      },
    },
    publicMenuController.checkinTable,
  );

  typedApp.get(
    '/public/menu/:slug/session',
    {
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '1 minute',
          keyGenerator: (request) => {
            const rawHeader = request.headers['x-table-session'];
            const token = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
            if (typeof token === 'string' && token.trim().length > 16) {
              const tokenHash = createHash('sha256')
                .update(token.trim())
                .digest('hex')
                .slice(0, 24);
              return `session:${tokenHash}`;
            }
            return `session-ip:${request.ip}`;
          },
        },
      },
      schema: {
        tags: ['Public Menu'],
        summary:
          'Consulta o pedido/comanda da sessão temporária da mesa (expira automaticamente ao encerrar ou transferir a comanda)',
        params: publicMenuSlugParamSchema,
        response: {
          200: publicTableSessionResponseSchema,
        },
      },
    },
    publicMenuController.getSessionTab,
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
