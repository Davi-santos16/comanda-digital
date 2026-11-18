import { FastifyReply, FastifyRequest } from 'fastify';
import { addOrderItemsBodySchema, orderTabIdParamSchema } from './orders.schema';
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
}
