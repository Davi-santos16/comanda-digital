import { FastifyReply, FastifyRequest } from 'fastify';
import {
  closeTabBodySchema,
  createCounterSaleBodySchema,
  openCounterTabBodySchema,
  openTabBodySchema,
  tabIdParamSchema,
  tabItemParamSchema,
} from './tabs.schema';
import { TabsService } from './tabs.service';

export class TabsController {
  constructor(private readonly tabsService = new TabsService()) {}

  openOrGetActive = async (request: FastifyRequest, reply: FastifyReply) => {
    const { tableId } = openTabBodySchema.parse(request.body);
    const tab = await this.tabsService.openOrGetActiveTab(
      request.user.companyId,
      tableId,
      request.user.id,
    );

    return reply.status(200).send(tab);
  };

  listActiveCounterTabs = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    const tabs = await this.tabsService.listActiveCounterTabs(
      request.user.companyId,
    );

    return reply.send(tabs);
  };

  openCounterTab = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = openCounterTabBodySchema.parse(request.body ?? {});
    const tab = await this.tabsService.openCounterTab(
      request.user.companyId,
      request.user.id,
      data,
    );

    return reply.status(201).send(tab);
  };

  createCounterSale = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createCounterSaleBodySchema.parse(request.body);
    const tab = await this.tabsService.createCounterSale(
      request.user.companyId,
      request.user.id,
      data,
    );

    return reply.status(201).send(tab);
  };

  getById = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tabIdParamSchema.parse(request.params);
    const tab = await this.tabsService.getById(request.user.companyId, id);

    return reply.send(tab);
  };

  requestBill = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tabIdParamSchema.parse(request.params);
    const tab = await this.tabsService.requestBill(request.user.companyId, id);

    return reply.send(tab);
  };

  closeAndRelease = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tabIdParamSchema.parse(request.params);
    const data = closeTabBodySchema.parse(request.body ?? {});
    const tab = await this.tabsService.closeAndReleaseTable(
      request.user.companyId,
      id,
      request.user.id,
      data,
      request.user.role,
    );

    return reply.send(tab);
  };

  cancelItem = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id, itemId } = tabItemParamSchema.parse(request.params);
    const tab = await this.tabsService.cancelItem(
      request.user.companyId,
      id,
      itemId,
    );

    return reply.send(tab);
  };

  getCashierSummary = async (request: FastifyRequest, reply: FastifyReply) => {
    const summary = await this.tabsService.getCashierSummary(
      request.user.companyId,
    );

    return reply.send(summary);
  };
}
