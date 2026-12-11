import { FastifyReply, FastifyRequest } from 'fastify';
import {
  cashierSummaryQuerySchema,
  closeCashSessionBodySchema,
  closeTabBodySchema,
  createCashMovementBodySchema,
  createCounterSaleBodySchema,
  listCounterTabsQuerySchema,
  openCashSessionBodySchema,
  openCounterTabBodySchema,
  openTabBodySchema,
  tabIdParamSchema,
  tabItemParamSchema,
  transferTableBodySchema,
  updateTabCustomerBodySchema,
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
    const { type } = listCounterTabsQuerySchema.parse(request.query ?? {});
    const tabs = await this.tabsService.listActiveCounterTabs(
      request.user.companyId,
      type,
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

  updateCustomerInfo = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tabIdParamSchema.parse(request.params);
    const data = updateTabCustomerBodySchema.parse(request.body ?? {});
    const tab = await this.tabsService.updateCustomerInfo(
      request.user.companyId,
      id,
      data,
    );

    return reply.send(tab);
  };

  transferTable = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tabIdParamSchema.parse(request.params);
    const data = transferTableBodySchema.parse(request.body);
    const tab = await this.tabsService.transferTable(
      request.user.companyId,
      id,
      data,
    );

    return reply.send(tab);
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
    const { scope } = cashierSummaryQuerySchema.parse(request.query ?? {});
    const summary = await this.tabsService.getCashierSummary(
      request.user.companyId,
      scope,
    );

    return reply.send(summary);
  };

  openCashSession = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = openCashSessionBodySchema.parse(request.body ?? {});
    const session = await this.tabsService.openCashSession(
      request.user.companyId,
      request.user.id,
      data,
    );

    return reply.status(201).send(session);
  };

  createCashMovement = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createCashMovementBodySchema.parse(request.body);
    const session = await this.tabsService.createCashMovement(
      request.user.companyId,
      request.user.id,
      data,
    );

    return reply.status(201).send(session);
  };

  closeCashSession = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = closeCashSessionBodySchema.parse(request.body ?? {});
    const session = await this.tabsService.closeCashSession(
      request.user.companyId,
      request.user.id,
      data,
    );

    return reply.send(session);
  };
}
