import { FastifyReply, FastifyRequest } from 'fastify';
import { verify } from 'jsonwebtoken';
import { authConfig } from '@/config/auth';
import { TokenPayload } from '@/shared/middlewares/ensure-authenticated';
import {
  createSessionBodySchema,
  createUserBodySchema,
  updateUserStatusBodySchema,
  userIdParamSchema,
} from './auth.schema';
import { AuthService, RequesterContext } from './auth.service';

function extractOptionalRequester(
  request: FastifyRequest,
): RequesterContext | undefined {
  const authHeader = request.headers.authorization;
  if (!authHeader) return undefined;

  const [, token] = authHeader.split(' ');
  if (!token) return undefined;

  try {
    const payload = verify(token, authConfig.jwt.secret) as TokenPayload;
    return {
      role: payload.role,
      companyId: payload.companyId ?? null,
    };
  } catch {
    return undefined;
  }
}

export class UsersController {
  constructor(private readonly authService = new AuthService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createUserBodySchema.parse(request.body);
    const requester = extractOptionalRequester(request);
    const userWithoutPassword = await this.authService.createUser(
      data,
      requester,
    );

    return reply.status(201).send(userWithoutPassword);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const companyId =
      request.user?.role === 'ADMIN' ? request.user.companyId : undefined;
    const users = await this.authService.listUsers(companyId);

    return reply.send(users);
  };

  updateStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = userIdParamSchema.parse(request.params);
    const { active } = updateUserStatusBodySchema.parse(request.body);
    const companyId =
      request.user?.role === 'ADMIN' ? request.user.companyId : undefined;
    const user = await this.authService.updateUserStatus(id, active, companyId);

    return reply.send(user);
  };
}

export class SessionsController {
  constructor(private readonly authService = new AuthService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createSessionBodySchema.parse(request.body);
    const session = await this.authService.createSession(data);

    return reply.send(session);
  };
}
