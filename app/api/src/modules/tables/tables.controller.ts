import { FastifyReply, FastifyRequest } from 'fastify';
import {
  batchCreateTablesBodySchema,
  createTableBodySchema,
  listTablesQuerySchema,
  tableIdParamSchema,
  updateTableActiveBodySchema,
  updateTableBodySchema,
} from './tables.schema';
import { TablesService } from './tables.service';

export class TablesController {
  constructor(private readonly tablesService = new TablesService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createTableBodySchema.parse(request.body);
    const table = await this.tablesService.create(request.user.companyId, data);

    return reply.status(201).send(table);
  };

  createBatch = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = batchCreateTablesBodySchema.parse(request.body);
    const result = await this.tablesService.createBatch(
      request.user.companyId,
      data,
    );

    return reply.status(201).send(result);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filters = listTablesQuerySchema.parse(request.query);
    const tables = await this.tablesService.list(
      request.user.companyId,
      filters,
    );

    return reply.send(tables);
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tableIdParamSchema.parse(request.params);
    const data = updateTableBodySchema.parse(request.body);
    const table = await this.tablesService.update(
      request.user.companyId,
      id,
      data,
    );

    return reply.send(table);
  };

  toggleActive = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tableIdParamSchema.parse(request.params);
    const { active } = updateTableActiveBodySchema.parse(request.body ?? {});
    const table = await this.tablesService.toggleActive(
      request.user.companyId,
      id,
      active,
    );

    return reply.send(table);
  };

  regenerateQrToken = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tableIdParamSchema.parse(request.params);
    const table = await this.tablesService.regenerateQrToken(
      request.user.companyId,
      id,
    );

    return reply.send(table);
  };

  delete = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tableIdParamSchema.parse(request.params);
    await this.tablesService.delete(request.user.companyId, id);

    return reply.status(204).send();
  };
}
