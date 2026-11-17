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
import { env } from './env';

export const app = Fastify({
  logger: env.NODE_ENV === 'development',
}).withTypeProvider<ZodTypeProvider>();

// Configuração do Zod para validação e serialização de rotas
app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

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
