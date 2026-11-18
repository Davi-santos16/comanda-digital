import { FastifyReply, FastifyRequest } from 'fastify';
import {
  createSessionBodySchema,
  createUserBodySchema,
} from './auth.schema';
import { AuthService } from './auth.service';

export class UsersController {
  constructor(private readonly authService = new AuthService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createUserBodySchema.parse(request.body);
    const userWithoutPassword = await this.authService.createUser(data);

    return reply.status(201).send(userWithoutPassword);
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
