import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { ensureAuthenticated } from '@/shared/middlewares/ensure-authenticated';
import { verifyUserAuthorization } from '@/shared/middlewares/verify-user-authorization';
import { CategoriesController } from './categories.controller';
import {
  categoryIdParamSchema,
  categoryResponseSchema,
  createCategoryBodySchema,
  listCategoriesQuerySchema,
  updateCategoryBodySchema,
} from './categories.schema';

export async function categoriesRoutes(app: FastifyInstance): Promise<void> {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();
  const categoriesController = new CategoriesController();

  typedApp.get(
    '/categories',
    {
      preHandler: [ensureAuthenticated],
      schema: {
        tags: ['Categories'],
        summary: 'Lista todas as categorias do cardápio',
        querystring: listCategoriesQuerySchema,
        response: {
          200: z.array(categoryResponseSchema),
        },
      },
    },
    categoriesController.list,
  );

  typedApp.post(
    '/categories',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Categories'],
        summary: 'Cria uma nova categoria (Ex: Bebidas, Porções, Pratos) [ADMIN]',
        body: createCategoryBodySchema,
        response: {
          201: categoryResponseSchema,
        },
      },
    },
    categoriesController.create,
  );

  typedApp.put(
    '/categories/:id',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Categories'],
        summary: 'Atualiza nome, ordem ou status ativo de uma categoria [ADMIN]',
        params: categoryIdParamSchema,
        body: updateCategoryBodySchema,
        response: {
          200: categoryResponseSchema,
        },
      },
    },
    categoriesController.update,
  );

  typedApp.delete(
    '/categories/:id',
    {
      preHandler: [ensureAuthenticated, verifyUserAuthorization(['ADMIN'])],
      schema: {
        tags: ['Categories'],
        summary: 'Remove uma categoria sem produtos vinculados [ADMIN]',
        params: categoryIdParamSchema,
        response: {
          204: z.null(),
        },
      },
    },
    categoriesController.delete,
  );
}
