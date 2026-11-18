import { FastifyReply, FastifyRequest } from 'fastify';
import {
  createProductBodySchema,
  listProductsQuerySchema,
  productIdParamSchema,
  updateProductAvailabilityBodySchema,
  updateProductBodySchema,
} from './products.schema';
import { ProductsService } from './products.service';

export class ProductsController {
  constructor(private readonly productsService = new ProductsService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createProductBodySchema.parse(request.body);
    const product = await this.productsService.create(data);

    return reply.status(201).send(product);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filters = listProductsQuerySchema.parse(request.query);
    const products = await this.productsService.list(filters);

    return reply.send(products);
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = productIdParamSchema.parse(request.params);
    const data = updateProductBodySchema.parse(request.body);
    const product = await this.productsService.update(id, data);

    return reply.send(product);
  };

  toggleAvailability = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = productIdParamSchema.parse(request.params);
    const { available } = updateProductAvailabilityBodySchema.parse(
      request.body ?? {},
    );
    const product = await this.productsService.toggleAvailability(
      id,
      available,
    );

    return reply.send(product);
  };

  delete = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = productIdParamSchema.parse(request.params);
    await this.productsService.delete(id);

    return reply.status(204).send();
  };
}
