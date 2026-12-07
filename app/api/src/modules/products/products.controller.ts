import { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '@/shared/errors/app-error';
import { validateUploadedImage } from '@/shared/storage/image-validator';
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
    const product = await this.productsService.create(
      request.user.companyId,
      data,
    );

    return reply.status(201).send(product);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const filters = listProductsQuerySchema.parse(request.query);
    const products = await this.productsService.list(
      request.user.companyId,
      filters,
    );

    return reply.send(products);
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = productIdParamSchema.parse(request.params);
    const data = updateProductBodySchema.parse(request.body);
    const product = await this.productsService.update(
      request.user.companyId,
      id,
      data,
    );

    return reply.send(product);
  };

  uploadImage = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.isMultipart()) {
      throw new AppError(
        'Envie a imagem usando multipart/form-data.',
        400,
      );
    }

    const { id } = productIdParamSchema.parse(request.params);
    const file = await validateUploadedImage(await request.file());
    const product = await this.productsService.uploadImage(
      request.user.companyId,
      id,
      file,
    );

    return reply.send(product);
  };

  deleteImage = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = productIdParamSchema.parse(request.params);
    const product = await this.productsService.deleteImage(
      request.user.companyId,
      id,
    );

    return reply.send(product);
  };

  toggleAvailability = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = productIdParamSchema.parse(request.params);
    const { available } = updateProductAvailabilityBodySchema.parse(
      request.body ?? {},
    );
    const product = await this.productsService.toggleAvailability(
      request.user.companyId,
      id,
      available,
    );

    return reply.send(product);
  };

  delete = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = productIdParamSchema.parse(request.params);
    await this.productsService.delete(request.user.companyId, id);

    return reply.status(204).send();
  };
}
