import { FastifyReply, FastifyRequest } from 'fastify';
import { openTabBodySchema, tabIdParamSchema } from './tabs.schema';
import { TabsService } from './tabs.service';

export class TabsController {
  constructor(private readonly tabsService = new TabsService()) {}

  openOrGetActive = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tableId } = openTabBodySchema.parse(request.body);
    const tab = await this.tabsService.openOrGetActiveTab(
      tableId,
      request.user.id,
    );

    return reply.status(200).send(tab);
  };

  getById = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tabIdParamSchema.parse(request.params);
    const tab = await this.tabsService.getById(id);

    return reply.send(tab);
  };

  requestBill = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tabIdParamSchema.parse(request.params);
    const tab = await this.tabsService.requestBill(id);

    return reply.send(tab);
  };
}
