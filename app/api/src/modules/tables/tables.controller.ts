import { FastifyReply, FastifyRequest } from 'fastify';
import {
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
    const table = await this.tablesService.create(data);

    return reply.status(201).send(table);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filters = listTablesQuerySchema.parse(request.query);
    const tables = await this.tablesService.list(filters);

    return reply.send(tables);
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tableIdParamSchema.parse(request.params);
    const data = updateTableBodySchema.parse(request.body);
    const table = await this.tablesService.update(id, data);

    return reply.send(table);
  };

  toggleActive = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tableIdParamSchema.parse(request.params);
    const { active } = updateTableActiveBodySchema.parse(request.body ?? {});
    const table = await this.tablesService.toggleActive(id, active);

    return reply.send(table);
  };

  delete = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = tableIdParamSchema.parse(request.params);
    await this.tablesService.delete(id);

    return reply.status(204).send();
  };
}
