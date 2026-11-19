import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import sensible from '@fastify/sensible';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { z } from 'zod';
import { env } from './config/env';
import { authRoutes } from './modules/auth/auth.routes';
import { categoriesRoutes } from './modules/categories/categories.routes';
import { companiesRoutes } from './modules/companies/companies.routes';
import { ordersRoutes } from './modules/orders/orders.routes';
import { productsRoutes } from './modules/products/products.routes';
import { reportsRoutes } from './modules/reports/reports.routes';
import { tablesRoutes } from './modules/tables/tables.routes';
import { tabsRoutes } from './modules/tabs/tabs.routes';
import { AppError } from './shared/errors/app-error';

export const app = Fastify({
  logger: env.NODE_ENV === 'development',
}).withTypeProvider<ZodTypeProvider>();

// Configuração do Zod para validação e serialização de rotas
app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

// Tratamento explícito de erros de domínio
app.setErrorHandler((error, _request, reply) => {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      message: error.message,
    });
  }

  if (env.NODE_ENV === 'development') {
    console.error(error);
  }

  return reply.status(500).send({
    message: 'Internal server error',
  });
});

// Plugins essenciais
app.register(cors, {
  origin: env.NODE_ENV === 'development' ? true : env.CORS_ORIGIN,
  credentials: true,
});

app.register(sensible);
app.register(cookie);
app.register(multipart);

app.register(jwt, {
  secret: env.JWT_SECRET,
});

// Documentação automática Swagger / OpenAPI
app.register(swagger, {
  openapi: {
    info: {
      title: 'Comanda Digital API',
      description: 'Documentação da API do sistema Comanda Digital',
      version: '1.0.0',
    },
  },
  transform: jsonSchemaTransform,
});

app.register(swaggerUi, {
  routePrefix: '/docs',
});

// Registro de rotas dos módulos
app.register(authRoutes);
app.register(companiesRoutes);
app.register(categoriesRoutes);
app.register(productsRoutes);
app.register(tablesRoutes);
app.register(tabsRoutes);
app.register(ordersRoutes);
app.register(reportsRoutes);

// Rota de verificação de saúde (Health Check)
app.get(
  '/health',
  {
    schema: {
      tags: ['Health'],
      summary: 'Verifica o status da API',
      response: {
        200: z.object({
          status: z.string(),
          service: z.string(),
          timestamp: z.string(),
        }),
      },
    },
  },
  async () => {
    return {
      status: 'ok',
      service: 'comanda-digital-api',
      timestamp: new Date().toISOString(),
    };
  },
);
