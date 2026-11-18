import { FastifyReply, FastifyRequest } from 'fastify';
import {
  createSessionBodySchema,
  createUserBodySchema,
  updateUserStatusBodySchema,
  userIdParamSchema,
} from './auth.schema';
import { AuthService } from './auth.service';

export class UsersController {
  constructor(private readonly authService = new AuthService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createUserBodySchema.parse(request.body);
    const userWithoutPassword = await this.authService.createUser(data);

    return reply.status(201).send(userWithoutPassword);
  };

  list = async (_request: FastifyRequest, reply: FastifyReply) => {
    const users = await this.authService.listUsers();

    return reply.send(users);
  };

  updateStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = userIdParamSchema.parse(request.params);
    const { active } = updateUserStatusBodySchema.parse(request.body);
    const user = await this.authService.updateUserStatus(id, active);

    return reply.send(user);
  };
}

export class SessionsController {
  constructor(private readonly authService = new AuthService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createSessionBodySchema.parse(request.body);
    const { token } = await this.authService.createSession(data);

    return reply.send({ token });
  };
}
