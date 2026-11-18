import { FastifyReply, FastifyRequest } from 'fastify';
import {
  companyIdParamSchema,
  createCompanyBodySchema,
  updateCompanyStatusBodySchema,
} from './companies.schema';
import { CompaniesService } from './companies.service';

export class CompaniesController {
  constructor(private readonly companiesService = new CompaniesService()) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createCompanyBodySchema.parse(request.body);
    const company = await this.companiesService.create(data);

    return reply.status(201).send(company);
  };

  list = async (_request: FastifyRequest, reply: FastifyReply) => {
    const companies = await this.companiesService.list();

    return reply.send(companies);
  };

  updateStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = companyIdParamSchema.parse(request.params);
    const { active } = updateCompanyStatusBodySchema.parse(request.body);
    const company = await this.companiesService.updateStatus(id, active);

    return reply.send(company);
  };
}
