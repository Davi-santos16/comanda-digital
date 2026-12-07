import { hash } from 'bcrypt';
import { authConfig } from '@/config/auth';
import { invalidateCompanySessionCache } from '@/shared/auth/session-status-cache';
import { AppError } from '@/shared/errors/app-error';
import { disconnectCompanySockets } from '@/shared/realtime/socket.server';
import type { ValidatedImageFile } from '@/shared/storage/image-validator';
import { imageStorage } from '@/shared/storage/storage.provider';
import { Company } from '../../../generated/prisma/client';
import { CompaniesRepository } from './companies.repository';
import {
  CompanyMenuSettingsResponse,
  CompanyResponse,
  CreateCompanyInput,
  UpdateCompanyMenuSettingsInput,
} from './companies.schema';

export class CompaniesService {
  constructor(
    private readonly companiesRepository = new CompaniesRepository(),
  ) {}

  private ensureCompanyId(companyId: string | null): string {
    if (!companyId) {
      throw new AppError('Usuário não está vinculado a nenhuma empresa.', 403);
    }

    return companyId;
  }

  private formatMenuSettings(company: Company): CompanyMenuSettingsResponse {
    return {
      id: company.id,
      name: company.name,
      slug: company.slug,
      logoUrl: company.logoUrl,
      bannerUrl: company.bannerUrl,
      menuEnabled: company.menuEnabled,
      menuShowTableTab: company.menuShowTableTab,
      menuDescription: company.menuDescription,
      menuPrimaryColor: company.menuPrimaryColor,
      whatsapp: company.whatsapp,
      address: company.address,
      openingHours: company.openingHours,
      latitude: company.latitude,
      longitude: company.longitude,
      geofenceRadiusMeters: company.geofenceRadiusMeters,
      storageConfigured: imageStorage.isConfigured(),
      updatedAt: company.updatedAt,
    };
  }

  async create(data: CreateCompanyInput): Promise<CompanyResponse> {
    const { name, slug, active, adminName, adminEmail, adminPassword } = data;

    if ((adminEmail && !adminPassword) || (!adminEmail && adminPassword)) {
      throw new AppError(
        'Informe o e-mail e a senha do administrador juntos.',
        400,
      );
    }

    const existingCompany = await this.companiesRepository.findBySlug(slug);

    if (existingCompany) {
      throw new AppError(
        'Já existe uma empresa cadastrada com esse código (slug).',
        400,
      );
    }

    if (adminEmail) {
      const existingUser =
        await this.companiesRepository.findUserByEmail(adminEmail);

      if (existingUser) {
        throw new AppError('Já existe um usuário cadastrado com esse e-mail.', 400);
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
      throw new AppError('Empresa não encontrada.', 404);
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

  async getMenuSettings(
    companyId: string | null,
  ): Promise<CompanyMenuSettingsResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const company = await this.companiesRepository.findById(validCompanyId);

    if (!company) {
      throw new AppError('Empresa não encontrada.', 404);
    }

    return this.formatMenuSettings(company);
  }

  async updateMenuSettings(
    companyId: string | null,
    data: UpdateCompanyMenuSettingsInput,
  ): Promise<CompanyMenuSettingsResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const company = await this.companiesRepository.findById(validCompanyId);

    if (!company) {
      throw new AppError('Empresa não encontrada.', 404);
    }

    const nextLatitude =
      data.latitude !== undefined ? data.latitude : company.latitude;
    const nextLongitude =
      data.longitude !== undefined ? data.longitude : company.longitude;

    if ((nextLatitude === null) !== (nextLongitude === null)) {
      throw new AppError(
        'Informe latitude e longitude juntos para configurar a trava por localização.',
        400,
      );
    }

    const updated = await this.companiesRepository.update(validCompanyId, {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.menuEnabled !== undefined
        ? { menuEnabled: data.menuEnabled }
        : {}),
      ...(data.menuShowTableTab !== undefined
        ? { menuShowTableTab: data.menuShowTableTab }
        : {}),
      ...(data.menuDescription !== undefined
        ? { menuDescription: data.menuDescription }
        : {}),
      ...(data.menuPrimaryColor !== undefined
        ? { menuPrimaryColor: data.menuPrimaryColor }
        : {}),
      ...(data.whatsapp !== undefined ? { whatsapp: data.whatsapp } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.openingHours !== undefined
        ? { openingHours: data.openingHours }
        : {}),
      ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
      ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
      ...(data.geofenceRadiusMeters !== undefined
        ? { geofenceRadiusMeters: data.geofenceRadiusMeters }
        : nextLatitude === null
          ? { geofenceRadiusMeters: null }
          : {}),
    });

    return this.formatMenuSettings(updated);
  }

  async uploadMedia(
    companyId: string | null,
    kind: 'logo' | 'banner',
    file: ValidatedImageFile,
  ): Promise<CompanyMenuSettingsResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const company = await this.companiesRepository.findById(validCompanyId);

    if (!company) {
      throw new AppError('Empresa não encontrada.', 404);
    }

    const uploaded = await imageStorage.uploadImage({
      companyId: validCompanyId,
      folder: kind,
      buffer: file.buffer,
      mimeType: file.mimeType,
      extension: file.extension,
    });

    const previousKey = kind === 'logo' ? company.logoKey : company.bannerKey;

    try {
      const updated = await this.companiesRepository.update(
        validCompanyId,
        kind === 'logo'
          ? { logoUrl: uploaded.url, logoKey: uploaded.key }
          : { bannerUrl: uploaded.url, bannerKey: uploaded.key },
      );

      if (previousKey && previousKey !== uploaded.key) {
        await imageStorage.deleteImage(previousKey);
      }

      return this.formatMenuSettings(updated);
    } catch (error) {
      await imageStorage.deleteImage(uploaded.key);
      throw error;
    }
  }

  async deleteMedia(
    companyId: string | null,
    kind: 'logo' | 'banner',
  ): Promise<CompanyMenuSettingsResponse> {
    const validCompanyId = this.ensureCompanyId(companyId);
    const company = await this.companiesRepository.findById(validCompanyId);

    if (!company) {
      throw new AppError('Empresa não encontrada.', 404);
    }

    const previousKey = kind === 'logo' ? company.logoKey : company.bannerKey;

    const updated = await this.companiesRepository.update(
      validCompanyId,
      kind === 'logo'
        ? { logoUrl: null, logoKey: null }
        : { bannerUrl: null, bannerKey: null },
    );

    if (previousKey) {
      await imageStorage.deleteImage(previousKey);
    }

    return this.formatMenuSettings(updated);
  }
}
