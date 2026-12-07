import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import sensible from '@fastify/sensible';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { z, ZodError } from 'zod';
import { env } from './config/env';
import { authRoutes } from './modules/auth/auth.routes';
import { categoriesRoutes } from './modules/categories/categories.routes';
import { companiesRoutes } from './modules/companies/companies.routes';
import { ordersRoutes } from './modules/orders/orders.routes';
import { productsRoutes } from './modules/products/products.routes';
import { publicMenuRoutes } from './modules/public-menu/public-menu.routes';
import { reportsRoutes } from './modules/reports/reports.routes';
import { tablesRoutes } from './modules/tables/tables.routes';
import { tabsRoutes } from './modules/tabs/tabs.routes';
import { AppError } from './shared/errors/app-error';
import { MAX_IMAGE_FILE_SIZE_BYTES } from './shared/storage/image-validator';

export const app = Fastify({
  logger: env.NODE_ENV === 'development',
}).withTypeProvider<ZodTypeProvider>();

// Configuração do Zod para validação e serialização de rotas
app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

// Tratamento explícito de erros de domínio, validação e rate limit
app.setErrorHandler((error, _request, reply) => {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      message: error.message,
    });
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'FST_REQ_FILE_TOO_LARGE'
  ) {
    return reply.status(413).send({
      message: 'A imagem excede o limite máximo de 3 MB.',
    });
  }

  if (hasZodFastifySchemaValidationErrors(error)) {
    const issues = error.validation.map((issue) => ({
      path: issue.instancePath,
      message: issue.message ?? 'Valor inválido.',
    }));

    return reply.status(400).send({
      message:
        issues[0]?.message || 'Dados inválidos. Verifique os campos preenchidos.',
      issues,
    });
  }

  if (error instanceof ZodError) {
    const issues = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));

    return reply.status(400).send({
      message:
        issues[0]?.message || 'Dados inválidos. Verifique os campos preenchidos.',
      issues,
    });
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'statusCode' in error &&
    typeof error.statusCode === 'number' &&
    error.statusCode >= 400 &&
    error.statusCode < 500
  ) {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'object' &&
            error !== null &&
            'message' in error &&
            typeof error.message === 'string'
          ? error.message
          : 'Não foi possível processar a requisição.';

    return reply.status(error.statusCode).send({
      message,
    });
  }

  if (env.NODE_ENV === 'development') {
    console.error(error);
  }

  return reply.status(500).send({
    message: 'Erro interno no servidor. Tente novamente em instantes.',
  });
});

// Plugins essenciais
app.register(cors, {
  origin: env.NODE_ENV === 'development' ? true : env.CORS_ORIGIN,
  credentials: true,
});

app.register(sensible);
app.register(cookie);
app.register(multipart, {
  limits: {
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    files: 1,
    fields: 5,
  },
});
app.register(rateLimit, {
  global: false,
  errorResponseBuilder: (_request, context) => ({
    statusCode: context.statusCode,
    error: 'Too Many Requests',
    message: context.ban
      ? 'Muitas tentativas seguidas. Aguarde alguns minutos antes de tentar novamente.'
      : 'Muitas tentativas em sequência. Aguarde um instante e tente novamente.',
  }),
});

app.register(jwt, {
  secret: env.JWT_SECRET,
});

// Documentação automática Swagger / OpenAPI (apenas fora de produção)
if (env.NODE_ENV !== 'production') {
  app.register(swagger, {
    openapi: {
      info: {
        title: 'Tavola API',
        description: 'Documentação da API do sistema Tavola',
        version: '1.0.0',
      },
    },
    transform: jsonSchemaTransform,
  });

  app.register(swaggerUi, {
    routePrefix: '/docs',
  });
}

// Registro de rotas dos módulos
app.register(authRoutes);
app.register(companiesRoutes);
app.register(categoriesRoutes);
app.register(productsRoutes);
app.register(tablesRoutes);
app.register(tabsRoutes);
app.register(ordersRoutes);
app.register(reportsRoutes);
app.register(publicMenuRoutes);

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
