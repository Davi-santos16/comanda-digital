import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { ProductsController } from './products.controller';
import {
  createProductBodySchema,
  listProductsQuerySchema,
  productIdParamSchema,
  productResponseSchema,
  updateProductAvailabilityBodySchema,
  updateProductBodySchema,
} from './products.schema';

export async function productsRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const productsController = new ProductsController();

  typedApp.get(
    '/products',
    {
      preHandler: [ensureAuthenticated],
      schema: {
        tags: ['Products'],
        summary: 'Lista os produtos do cardápio (com filtro por categoria e disponibilidade)',
        querystring: listProductsQuerySchema,
        response: {
          200: z.array(productResponseSchema),
        },
      },
    },
    productsController.list,
  );

  typedApp.post(
    '/products',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Products'],
        summary: 'Cria um novo produto no cardápio [ADMIN]',
        body: createProductBodySchema,
        response: {
          201: productResponseSchema,
        },
      },
    },
    productsController.create,
  );

  typedApp.put(
    '/products/:id',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Products'],
        summary: 'Edita dados, categoria ou preço de um produto [ADMIN]',
        params: productIdParamSchema,
        body: updateProductBodySchema,
        response: {
          200: productResponseSchema,
        },
      },
    },
    productsController.update,
  );

  typedApp.patch(
    '/products/:id/availability',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Products'],
        summary: 'Botão rápido: alterna status do produto entre Ativo (true) e Esgotado (false) [ADMIN]',
        params: productIdParamSchema,
        body: updateProductAvailabilityBodySchema,
        response: {
          200: productResponseSchema,
        },
      },
    },
    productsController.toggleAvailability,
  );

  typedApp.post(
    '/products/:id/image',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Products'],
        summary: 'Envia ou substitui a foto de um produto no cardápio [ADMIN]',
        params: productIdParamSchema,
        response: {
          200: productResponseSchema,
        },
      },
    },
    productsController.uploadImage,
  );

  typedApp.delete(
    '/products/:id/image',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Products'],
        summary: 'Remove a foto de um produto [ADMIN]',
        params: productIdParamSchema,
        response: {
          200: productResponseSchema,
        },
      },
    },
    productsController.deleteImage,
  );

  typedApp.delete(
    '/products/:id',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Products'],
        summary: 'Remove um produto sem pedidos vinculados [ADMIN]',
        params: productIdParamSchema,
        response: {
          204: z.null(),
        },
      },
    },
    productsController.delete,
  );
}
