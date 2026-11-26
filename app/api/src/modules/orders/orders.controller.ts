import { FastifyReply, FastifyRequest } from 'fastify';
import {
  addOrderItemsBodySchema,
  batchUpdateOrderItemsStatusBodySchema,
  listKitchenQueueQuerySchema,
  orderItemIdParamSchema,
  orderTabIdParamSchema,
  updateOrderItemStatusBodySchema,
} from './orders.schema';
import { OrdersService } from './orders.service';

export class OrdersController {
  constructor(private readonly ordersService = new OrdersService()) {}

  addItems = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tabId } = orderTabIdParamSchema.parse(request.params);
    const data = addOrderItemsBodySchema.parse(request.body);

    const updatedTab = await this.ordersService.addItemsToTab(
      request.user.companyId,
      tabId,
      request.user.id,
      data,
    );

    return reply.status(201).send(updatedTab);
  };

  listKitchenQueue = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = listKitchenQueueQuerySchema.parse(request.query);

    const items = await this.ordersService.listKitchenQueue(
      request.user.companyId,
      query,
    );

    return reply.status(200).send(items);
  };

  updateItemStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    const { itemId } = orderItemIdParamSchema.parse(request.params);
    const data = updateOrderItemStatusBodySchema.parse(request.body);

    const updatedItem = await this.ordersService.updateOrderItemStatus(
      request.user.companyId,
      itemId,
      data,
      request.user.role,
    );

    return reply.status(200).send(updatedItem);
  };

  updateItemsStatusBatch = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    const data = batchUpdateOrderItemsStatusBodySchema.parse(request.body);

    const updatedItems = await this.ordersService.updateOrderItemsStatusBatch(
      request.user.companyId,
      data,
      request.user.role,
    );

    return reply.status(200).send(updatedItems);
  };
}
