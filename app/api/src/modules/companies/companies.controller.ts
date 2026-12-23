import { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '@/shared/errors/app-error';
import { validateUploadedImage } from '@/shared/storage/image-validator';
import {
  companyIdParamSchema,
  createCompanyBodySchema,
  masterOverviewQuerySchema,
  updateCompanyMenuSettingsBodySchema,
  updateCompanyPlanBodySchema,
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

  masterOverview = async (request: FastifyRequest, reply: FastifyReply) => {
    const { periodDays } = masterOverviewQuerySchema.parse(request.query);
    const overview = await this.companiesService.getMasterOverview(periodDays);

    return reply.send(overview);
  };

  updateStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = companyIdParamSchema.parse(request.params);
    const { active } = updateCompanyStatusBodySchema.parse(request.body);
    const company = await this.companiesService.updateStatus(id, active);

    return reply.send(company);
  };

  updatePlan = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = companyIdParamSchema.parse(request.params);
    const data = updateCompanyPlanBodySchema.parse(request.body);
    const company = await this.companiesService.updatePlan(id, data);

    return reply.send(company);
  };

  getMenuSettings = async (request: FastifyRequest, reply: FastifyReply) => {
    const settings = await this.companiesService.getMenuSettings(
      request.user.companyId,
    );

    return reply.send(settings);
  };

  updateMenuSettings = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = updateCompanyMenuSettingsBodySchema.parse(request.body);
    const settings = await this.companiesService.updateMenuSettings(
      request.user.companyId,
      data,
    );

    return reply.send(settings);
  };

  uploadLogo = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.isMultipart()) {
      throw new AppError(
        'Envie a imagem usando multipart/form-data.',
        400,
      );
    }

    const file = await validateUploadedImage(await request.file());
    const settings = await this.companiesService.uploadMedia(
      request.user.companyId,
      'logo',
      file,
    );

    return reply.send(settings);
  };

  deleteLogo = async (request: FastifyRequest, reply: FastifyReply) => {
    const settings = await this.companiesService.deleteMedia(
      request.user.companyId,
      'logo',
    );

    return reply.send(settings);
  };

  uploadBanner = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.isMultipart()) {
      throw new AppError(
        'Envie a imagem usando multipart/form-data.',
        400,
      );
    }

    const file = await validateUploadedImage(await request.file());
    const settings = await this.companiesService.uploadMedia(
      request.user.companyId,
      'banner',
      file,
    );

    return reply.send(settings);
  };

  deleteBanner = async (request: FastifyRequest, reply: FastifyReply) => {
    const settings = await this.companiesService.deleteMedia(
      request.user.companyId,
      'banner',
    );

    return reply.send(settings);
  };
}
