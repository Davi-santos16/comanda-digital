import { hash } from 'bcrypt';
import { authConfig } from '@/config/auth';
import { invalidateCompanySessionCache } from '@/shared/auth/session-status-cache';
import { AppError } from '@/shared/errors/app-error';
import { disconnectCompanySockets } from '@/shared/realtime/socket.server';
import { CompaniesRepository } from './companies.repository';
import { CompanyResponse, CreateCompanyInput } from './companies.schema';

export class CompaniesService {
  constructor(
    private readonly companiesRepository = new CompaniesRepository(),
  ) {}

  async create(data: CreateCompanyInput): Promise<CompanyResponse> {
    const { name, slug, active, adminName, adminEmail, adminPassword } = data;

    if ((adminEmail && !adminPassword) || (!adminEmail && adminPassword)) {
      throw new AppError(
        'Admin email and password must be provided together',
        400,
      );
    }

    const existingCompany = await this.companiesRepository.findBySlug(slug);

    if (existingCompany) {
      throw new AppError('Company with same slug already exists', 400);
    }

    if (adminEmail) {
      const existingUser =
        await this.companiesRepository.findUserByEmail(adminEmail);

      if (existingUser) {
        throw new AppError('User with same email already exists', 400);
      }
    }

    const hashedPassword = adminPassword
      ? await hash(adminPassword, authConfig.bcryptSaltRounds)
      : undefined;

    return this.companiesRepository.create({
      name,
      slug,
      active,
      ...(adminEmail && hashedPassword
        ? {
            users: {
              create: {
                name: adminName || `Admin ${name}`,
                email: adminEmail,
                password: hashedPassword,
                role: 'ADMIN',
                active: true,
              },
            },
          }
        : {}),
    });
  }

  async list(): Promise<CompanyResponse[]> {
    return this.companiesRepository.findAll();
  }

  async updateStatus(id: string, active: boolean): Promise<CompanyResponse> {
    const company = await this.companiesRepository.findById(id);

    if (!company) {
      throw new AppError('Company not found', 404);
    }

    const updatedCompany = await this.companiesRepository.updateStatus(
      id,
      active,
    );

    invalidateCompanySessionCache(id);
    if (!active) {
      disconnectCompanySockets(id);
    }

    return updatedCompany;
  }
}
