import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { OrdersController } from './orders.controller';
import {
  addOrderItemsBodySchema,
  orderTabIdParamSchema,
  tabResponseSchema,
} from './orders.schema';

export async function ordersRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const ordersController = new OrdersController();

  typedApp.post(
    '/tabs/:tabId/items',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Orders'],
        summary: 'Adiciona itens a uma comanda com quantidade, observação e preço congelado',
        params: orderTabIdParamSchema,
        body: addOrderItemsBodySchema,
        response: {
          201: tabResponseSchema,
        },
      },
    },
    ordersController.addItems,
  );
}
