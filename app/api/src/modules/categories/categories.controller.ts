import { FastifyReply, FastifyRequest } from 'fastify';
import {
  categoryIdParamSchema,
  createCategoryBodySchema,
  listCategoriesQuerySchema,
  updateCategoryBodySchema,
} from './categories.schema';
import { CategoriesService } from './categories.service';

export class CategoriesController {
  constructor(private readonly categoriesService = new CategoriesService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createCategoryBodySchema.parse(request.body);
    const category = await this.categoriesService.create(
      request.user.companyId,
      data,
    );

    return reply.status(201).send(category);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const { onlyActive } = listCategoriesQuerySchema.parse(request.query);
    const categories = await this.categoriesService.list(
      request.user.companyId,
      onlyActive,
    );

    return reply.send(categories);
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = categoryIdParamSchema.parse(request.params);
    const data = updateCategoryBodySchema.parse(request.body);
    const category = await this.categoriesService.update(
      request.user.companyId,
      id,
      data,
    );

    return reply.send(category);
  };

  delete = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = categoryIdParamSchema.parse(request.params);
    await this.categoriesService.delete(request.user.companyId, id);

    return reply.status(204).send();
  };
}
