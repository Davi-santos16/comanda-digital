import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { OrdersController } from './orders.controller';
import {
  addOrderItemsBodySchema,
  batchUpdateOrderItemsStatusBodySchema,
  kitchenOrderItemResponseSchema,
  listKitchenQueueQuerySchema,
  orderItemIdParamSchema,
  orderTabIdParamSchema,
  tabResponseSchema,
  updateOrderItemStatusBodySchema,
} from './orders.schema';

export async function ordersRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const ordersController = new OrdersController();

  typedApp.get(
    '/orders/queue',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['KITCHEN', 'WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Orders'],
        summary: 'Lista a fila de pedidos da cozinha (KDS) por ordem de chegada',
        querystring: listKitchenQueueQuerySchema,
        response: {
          200: z.array(kitchenOrderItemResponseSchema),
        },
      },
    },
    ordersController.listKitchenQueue,
  );

  typedApp.patch(
    '/orders/items/status/batch',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['KITCHEN', 'WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Orders'],
        summary:
          'Atualiza o status de preparo/entrega de vários itens de uma mesa em lote',
        body: batchUpdateOrderItemsStatusBodySchema,
        response: {
          200: z.array(kitchenOrderItemResponseSchema),
        },
      },
    },
    ordersController.updateItemsStatusBatch,
  );

  typedApp.patch(
    '/orders/items/:itemId/status',
    {
      preHandler: [
        ensureAuthenticated,
        verifyUserAuthorization(['KITCHEN', 'WAITER', 'ADMIN', 'CASHIER']),
      ],
      schema: {
        tags: ['Orders'],
        summary:
          'Atualiza o status de preparo/entrega de um item do pedido (Pendente -> Preparando -> Pronto -> Entregue)',
        params: orderItemIdParamSchema,
        body: updateOrderItemStatusBodySchema,
        response: {
          200: kitchenOrderItemResponseSchema,
        },
      },
    },
    ordersController.updateItemStatus,
  );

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
