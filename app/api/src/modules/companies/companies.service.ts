import { hash } from 'bcrypt';
import { authConfig } from '@/config/auth';
import { env } from '@/config/env';
import { invalidateCompanySessionCache } from '@/shared/auth/session-status-cache';
import { AppError } from '@/shared/errors/app-error';
import { disconnectCompanySockets } from '@/shared/realtime/socket.server';
import type { ValidatedImageFile } from '@/shared/storage/image-validator';
import { imageStorage } from '@/shared/storage/storage.provider';
import {
  formatDateKeyInTimeZone,
  getRecentDateEntriesInTimeZone,
  getStartOfDayInTimeZone,
} from '@/shared/utils/timezone';
import {
  Company,
  CompanyPlan,
  SubscriptionStatus,
} from '../../../generated/prisma/client';
import { CompaniesRepository } from './companies.repository';
import {
  CompanyMenuSettingsResponse,
  CompanyResponse,
  CreateCompanyInput,
  MasterOverviewResponse,
  UpdateCompanyMenuSettingsInput,
  UpdateCompanyPlanInput,
} from './companies.schema';

const COMPANY_PLAN_ORDER: readonly CompanyPlan[] = [
  'FREE',
  'STARTER',
  'PRO',
  'ENTERPRISE',
];

const SUBSCRIPTION_STATUS_ORDER: readonly SubscriptionStatus[] = [
  'ACTIVE',
  'TRIAL',
  'PAST_DUE',
  'CANCELED',
];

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
    const {
      name,
      slug,
      active,
      plan,
      subscriptionStatus,
      planExpiresAt,
      maxTables,
      maxUsers,
      adminName,
      adminEmail,
      adminPassword,
    } = data;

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
      plan,
      subscriptionStatus,
      ...(planExpiresAt !== undefined ? { planExpiresAt } : {}),
      ...(maxTables !== undefined ? { maxTables } : {}),
      ...(maxUsers !== undefined ? { maxUsers } : {}),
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

  async updatePlan(
    id: string,
    data: UpdateCompanyPlanInput,
  ): Promise<CompanyResponse> {
    const company = await this.companiesRepository.findById(id);

    if (!company) {
      throw new AppError('Empresa não encontrada.', 404);
    }

    return this.companiesRepository.update(id, {
      plan: data.plan,
      subscriptionStatus: data.subscriptionStatus,
      ...(data.planExpiresAt !== undefined
        ? { planExpiresAt: data.planExpiresAt }
        : {}),
      ...(data.maxTables !== undefined ? { maxTables: data.maxTables } : {}),
      ...(data.maxUsers !== undefined ? { maxUsers: data.maxUsers } : {}),
    });
  }

  async getMasterOverview(periodDays: number): Promise<MasterOverviewResponse> {
    const now = new Date();
    const timeZone = env.APP_TIMEZONE;
    const periodStart = getStartOfDayInTimeZone(
      now,
      timeZone,
      -(periodDays - 1),
    );
    const raw = await this.companiesRepository.getMasterOverviewData(
      periodStart,
    );

    const companyMetricsMap = new Map<
      string,
      {
        activeUsersCount: number;
        totalUsersCount: number;
        activeTablesCount: number;
        productsCount: number;
        openTabsCount: number;
        tabsInPeriodCount: number;
        closedTabsInPeriodCount: number;
        orderItemsInPeriodCount: number;
        revenueInPeriod: number;
        lastActivityAt: Date | null;
      }
    >();

    const ensureCompanyMetrics = (companyId: string) => {
      let current = companyMetricsMap.get(companyId);
      if (!current) {
        current = {
          activeUsersCount: 0,
          totalUsersCount: 0,
          activeTablesCount: 0,
          productsCount: 0,
          openTabsCount: 0,
          tabsInPeriodCount: 0,
          closedTabsInPeriodCount: 0,
          orderItemsInPeriodCount: 0,
          revenueInPeriod: 0,
          lastActivityAt: null,
        };
        companyMetricsMap.set(companyId, current);
      }
      return current;
    };

    let totalUsers = 0;
    let activeUsers = 0;
    for (const row of raw.userCounts) {
      if (!row.companyId) continue;
      const metrics = ensureCompanyMetrics(row.companyId);
      metrics.totalUsersCount += row.count;
      totalUsers += row.count;
      if (row.active) {
        metrics.activeUsersCount += row.count;
        activeUsers += row.count;
      }
    }

    let totalTables = 0;
    let activeTables = 0;
    for (const row of raw.tableCounts) {
      const metrics = ensureCompanyMetrics(row.companyId);
      totalTables += row.count;
      if (row.active) {
        metrics.activeTablesCount += row.count;
        activeTables += row.count;
      }
    }

    let totalProducts = 0;
    for (const row of raw.productCounts) {
      const metrics = ensureCompanyMetrics(row.companyId);
      metrics.productsCount += row.count;
      totalProducts += row.count;
    }

    let openTabsNow = 0;
    let totalTabsAllTime = 0;
    let gmvAllTime = 0;
    for (const row of raw.tabAggregates) {
      const metrics = ensureCompanyMetrics(row.companyId);
      if (row.status !== 'CANCELED') {
        totalTabsAllTime += row.count;
      }
      if (row.status === 'OPEN' || row.status === 'CLOSING') {
        openTabsNow += row.count;
        metrics.openTabsCount += row.count;
      }
      if (row.status === 'CLOSED') {
        gmvAllTime += row.totalSum;
      }
      if (
        row.lastUpdatedAt &&
        (!metrics.lastActivityAt ||
          row.lastUpdatedAt.getTime() > metrics.lastActivityAt.getTime())
      ) {
        metrics.lastActivityAt = row.lastUpdatedAt;
      }
    }

    const dailyBuckets = getRecentDateEntriesInTimeZone(
      now,
      timeZone,
      periodDays,
    ).map((entry) => ({
      date: entry.date,
      label: entry.label,
      tabsCount: 0,
      orderItemsCount: 0,
      revenue: 0,
    }));
    const dailyBucketMap = new Map(
      dailyBuckets.map((bucket) => [bucket.date, bucket]),
    );

    let tabsInPeriod = 0;
    let closedTabsInPeriod = 0;
    let gmvInPeriod = 0;

    for (const tab of raw.periodTabs) {
      const metrics = ensureCompanyMetrics(tab.companyId);

      if (tab.openedAt.getTime() >= periodStart.getTime()) {
        tabsInPeriod += 1;
        metrics.tabsInPeriodCount += 1;
        const openKey = formatDateKeyInTimeZone(tab.openedAt, timeZone);
        const openBucket = dailyBucketMap.get(openKey);
        if (openBucket) {
          openBucket.tabsCount += 1;
        }
      }

      if (
        tab.status === 'CLOSED' &&
        tab.closedAt &&
        tab.closedAt.getTime() >= periodStart.getTime()
      ) {
        closedTabsInPeriod += 1;
        gmvInPeriod += tab.total;
        metrics.closedTabsInPeriodCount += 1;
        metrics.revenueInPeriod = Number(
          (metrics.revenueInPeriod + tab.total).toFixed(2),
        );

        const closeKey = formatDateKeyInTimeZone(tab.closedAt, timeZone);
        const closeBucket = dailyBucketMap.get(closeKey);
        if (closeBucket) {
          closeBucket.revenue = Number(
            (closeBucket.revenue + tab.total).toFixed(2),
          );
        }
      }
    }

    let orderItemsInPeriod = 0;
    for (const item of raw.periodOrderItems) {
      orderItemsInPeriod += item.quantity;
      const metrics = ensureCompanyMetrics(item.companyId);
      metrics.orderItemsInPeriodCount += item.quantity;

      const dayKey = formatDateKeyInTimeZone(item.createdAt, timeZone);
      const bucket = dailyBucketMap.get(dayKey);
      if (bucket) {
        bucket.orderItemsCount += item.quantity;
      }
    }

    const planCounts = new Map<
      CompanyPlan,
      { totalCount: number; activeCount: number }
    >(
      COMPANY_PLAN_ORDER.map((plan) => [
        plan,
        { totalCount: 0, activeCount: 0 },
      ]),
    );
    const subscriptionCounts = new Map<SubscriptionStatus, number>(
      SUBSCRIPTION_STATUS_ORDER.map((status) => [status, 0]),
    );

    let activeCompanies = 0;
    let inactiveCompanies = 0;
    let newCompaniesInPeriod = 0;
    let digitalMenuEnabledCompanies = 0;

    for (const company of raw.companies) {
      if (company.active) {
        activeCompanies += 1;
      } else {
        inactiveCompanies += 1;
      }
      if (company.createdAt.getTime() >= periodStart.getTime()) {
        newCompaniesInPeriod += 1;
      }
      if (company.active && company.menuEnabled) {
        digitalMenuEnabledCompanies += 1;
      }

      const planEntry = planCounts.get(company.plan);
      if (planEntry) {
        planEntry.totalCount += 1;
        if (company.active) {
          planEntry.activeCount += 1;
        }
      }

      subscriptionCounts.set(
        company.subscriptionStatus,
        (subscriptionCounts.get(company.subscriptionStatus) ?? 0) + 1,
      );
    }

    return {
      periodDays,
      generatedAt: now,
      summary: {
        totalCompanies: raw.companies.length,
        activeCompanies,
        inactiveCompanies,
        newCompaniesInPeriod,
        digitalMenuEnabledCompanies,
        totalUsers,
        activeUsers,
        totalTables,
        activeTables,
        totalProducts,
        openTabsNow,
        totalTabsAllTime,
        tabsInPeriod,
        closedTabsInPeriod,
        totalOrderItemsAllTime: raw.totalOrderItemsAllTime,
        orderItemsInPeriod,
        gmvInPeriod: Number(gmvInPeriod.toFixed(2)),
        gmvAllTime: Number(gmvAllTime.toFixed(2)),
      },
      planBreakdown: COMPANY_PLAN_ORDER.map((plan) => ({
        plan,
        totalCount: planCounts.get(plan)?.totalCount ?? 0,
        activeCount: planCounts.get(plan)?.activeCount ?? 0,
      })),
      subscriptionBreakdown: SUBSCRIPTION_STATUS_ORDER.map((status) => ({
        status,
        count: subscriptionCounts.get(status) ?? 0,
      })),
      dailyActivity: dailyBuckets,
      companies: raw.companies.map((company) => ({
        id: company.id,
        name: company.name,
        slug: company.slug,
        active: company.active,
        menuEnabled: company.menuEnabled,
        plan: company.plan,
        subscriptionStatus: company.subscriptionStatus,
        planExpiresAt: company.planExpiresAt,
        maxTables: company.maxTables,
        maxUsers: company.maxUsers,
        createdAt: company.createdAt,
        updatedAt: company.updatedAt,
        metrics: ensureCompanyMetrics(company.id),
      })),
    };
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
