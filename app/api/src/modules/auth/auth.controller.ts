import { FastifyReply, FastifyRequest } from 'fastify';
import {
  createSessionBodySchema,
  createUserBodySchema,
  updateUserBodySchema,
  updateUserStatusBodySchema,
  userIdParamSchema,
} from './auth.schema';
import { AuthService, RequesterContext } from './auth.service';

export class UsersController {
  constructor(private readonly authService = new AuthService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createUserBodySchema.parse(request.body);
    const requester: RequesterContext = {
      id: request.user.id,
      role: request.user.role,
      companyId: request.user.companyId,
    };
    const userWithoutPassword = await this.authService.createUser(
      data,
      requester,
    );

    return reply.status(201).send(userWithoutPassword);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const companyId =
      request.user.role === 'ADMIN' ? request.user.companyId : undefined;
    const users = await this.authService.listUsers(companyId);

    return reply.send(users);
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = userIdParamSchema.parse(request.params);
    const data = updateUserBodySchema.parse(request.body);
    const requester: RequesterContext = {
      id: request.user.id,
      role: request.user.role,
      companyId: request.user.companyId,
    };
    const user = await this.authService.updateUser(id, data, requester);

    return reply.send(user);
  };

  updateStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = userIdParamSchema.parse(request.params);
    const { active } = updateUserStatusBodySchema.parse(request.body);
    const companyId =
      request.user.role === 'ADMIN' ? request.user.companyId : undefined;
    const user = await this.authService.updateUserStatus(
      id,
      active,
      companyId,
      request.user.id,
    );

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
