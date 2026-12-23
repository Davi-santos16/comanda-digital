import { z } from 'zod';

export const companyPlanEnum = z.enum([
  'FREE',
  'STARTER',
  'PRO',
  'ENTERPRISE',
]);

export const subscriptionStatusEnum = z.enum([
  'TRIAL',
  'ACTIVE',
  'PAST_DUE',
  'CANCELED',
]);

const optionalNullableDate = z.preprocess(
  (value) => {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (value instanceof Date) return value;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed === '') return null;
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        return new Date(`${trimmed}T23:59:59.000Z`);
      }
      return new Date(trimmed);
    }
    return value;
  },
  z
    .date({
      invalid_type_error: 'Informe uma data válida para o vencimento do plano.',
    })
    .refine((date) => !Number.isNaN(date.getTime()), {
      message: 'Informe uma data válida para o vencimento do plano.',
    })
    .nullable()
    .optional(),
);

const optionalNullableLimit = (fieldLabel: string) =>
  z.preprocess(
    (value) => {
      if (value === undefined) return undefined;
      if (value === null || value === '') return null;
      return typeof value === 'string' ? Number(value) : value;
    },
    z
      .number({ invalid_type_error: `${fieldLabel} deve ser um número.` })
      .int(`${fieldLabel} deve ser um número inteiro.`)
      .min(1, `${fieldLabel} deve ser pelo menos 1.`)
      .max(10000, `${fieldLabel} pode ser no máximo 10.000.`)
      .nullable()
      .optional(),
  );

export const companyIdParamSchema = z.object({
  id: z
    .string({ required_error: 'ID da empresa não informado.' })
    .uuid('ID da empresa inválido.'),
});

export const createCompanyBodySchema = z.object({
  name: z
    .string({
      required_error: 'Informe o nome da empresa.',
      invalid_type_error: 'O nome da empresa deve ser um texto.',
    })
    .min(1, 'Informe o nome da empresa.'),
  slug: z
    .string({
      required_error: 'Informe o identificador (slug) da empresa.',
      invalid_type_error: 'O identificador (slug) deve ser um texto.',
    })
    .min(2, 'O identificador (slug) deve ter pelo menos 2 caracteres.')
    .regex(
      /^[a-z0-9-]+$/,
      'O identificador (slug) deve conter apenas letras minúsculas, números e hífens.',
    ),
  active: z
    .boolean({
      invalid_type_error: 'O campo ativo deve ser verdadeiro ou falso.',
    })
    .default(true),
  plan: companyPlanEnum.default('FREE'),
  subscriptionStatus: subscriptionStatusEnum.default('TRIAL'),
  planExpiresAt: optionalNullableDate,
  maxTables: optionalNullableLimit('O limite de mesas'),
  maxUsers: optionalNullableLimit('O limite de usuários'),
  adminName: z
    .string({
      invalid_type_error: 'O nome do administrador deve ser um texto.',
    })
    .min(1, 'Informe o nome do administrador.')
    .optional(),
  adminEmail: z
    .string({
      invalid_type_error: 'O e-mail do administrador deve ser um texto.',
    })
    .email('Informe um e-mail válido para o administrador.')
    .optional(),
  adminPassword: z
    .string({
      invalid_type_error: 'A senha do administrador deve ser um texto.',
    })
    .min(6, 'A senha do administrador deve ter pelo menos 6 caracteres.')
    .optional(),
});

export const updateCompanyStatusBodySchema = z.object({
  active: z.boolean(),
});

export const updateCompanyPlanBodySchema = z.object({
  plan: companyPlanEnum,
  subscriptionStatus: subscriptionStatusEnum,
  planExpiresAt: optionalNullableDate,
  maxTables: optionalNullableLimit('O limite de mesas'),
  maxUsers: optionalNullableLimit('O limite de usuários'),
});

export const masterOverviewQuerySchema = z.object({
  periodDays: z.coerce
    .number({ invalid_type_error: 'O período deve ser um número de dias.' })
    .int('O período deve ser um número inteiro.')
    .min(1, 'O período mínimo é de 1 dia.')
    .max(365, 'O período máximo é de 365 dias.')
    .default(30),
});

export const companyResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  active: z.boolean(),
  menuEnabled: z.boolean(),
  plan: companyPlanEnum,
  subscriptionStatus: subscriptionStatusEnum,
  planExpiresAt: z.date().nullable(),
  maxTables: z.number().int().nullable(),
  maxUsers: z.number().int().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const masterCompanyMetricsSchema = z.object({
  activeUsersCount: z.number().int(),
  totalUsersCount: z.number().int(),
  activeTablesCount: z.number().int(),
  productsCount: z.number().int(),
  openTabsCount: z.number().int(),
  tabsInPeriodCount: z.number().int(),
  closedTabsInPeriodCount: z.number().int(),
  orderItemsInPeriodCount: z.number().int(),
  revenueInPeriod: z.number(),
  lastActivityAt: z.date().nullable(),
});

export const masterCompanyRowSchema = companyResponseSchema.extend({
  metrics: masterCompanyMetricsSchema,
});

export const masterOverviewResponseSchema = z.object({
  periodDays: z.number().int(),
  generatedAt: z.date(),
  summary: z.object({
    totalCompanies: z.number().int(),
    activeCompanies: z.number().int(),
    inactiveCompanies: z.number().int(),
    newCompaniesInPeriod: z.number().int(),
    digitalMenuEnabledCompanies: z.number().int(),
    totalUsers: z.number().int(),
    activeUsers: z.number().int(),
    totalTables: z.number().int(),
    activeTables: z.number().int(),
    totalProducts: z.number().int(),
    openTabsNow: z.number().int(),
    totalTabsAllTime: z.number().int(),
    tabsInPeriod: z.number().int(),
    closedTabsInPeriod: z.number().int(),
    totalOrderItemsAllTime: z.number().int(),
    orderItemsInPeriod: z.number().int(),
    gmvInPeriod: z.number(),
    gmvAllTime: z.number(),
  }),
  planBreakdown: z.array(
    z.object({
      plan: companyPlanEnum,
      totalCount: z.number().int(),
      activeCount: z.number().int(),
    }),
  ),
  subscriptionBreakdown: z.array(
    z.object({
      status: subscriptionStatusEnum,
      count: z.number().int(),
    }),
  ),
  dailyActivity: z.array(
    z.object({
      date: z.string(),
      label: z.string(),
      tabsCount: z.number().int(),
      orderItemsCount: z.number().int(),
      revenue: z.number(),
    }),
  ),
  companies: z.array(masterCompanyRowSchema),
});

const optionalNullableText = (maxLength: number, fieldLabel: string) =>
  z.preprocess(
    (value) => {
      if (value === undefined) return undefined;
      if (value === null) return null;
      if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed === '' ? null : trimmed;
      }
      return value;
    },
    z
      .string({ invalid_type_error: `${fieldLabel} deve ser um texto.` })
      .max(maxLength, `${fieldLabel} pode ter no máximo ${maxLength} caracteres.`)
      .nullable()
      .optional(),
  );

const optionalNullableHexColor = z.preprocess(
  (value) => {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed === '' ? null : trimmed;
    }
    return value;
  },
  z
    .string({ invalid_type_error: 'A cor principal deve ser um texto.' })
    .regex(
      /^#[0-9A-Fa-f]{6}$/,
      'Informe uma cor hexadecimal válida no formato #RRGGBB.',
    )
    .nullable()
    .optional(),
);

export const updateCompanyMenuSettingsBodySchema = z
  .object({
    name: z
      .string({ invalid_type_error: 'O nome da empresa deve ser um texto.' })
      .trim()
      .min(1, 'Informe o nome da empresa.')
      .max(120, 'O nome da empresa pode ter no máximo 120 caracteres.')
      .optional(),
    menuEnabled: z
      .boolean({
        invalid_type_error:
          'O status do cardápio digital deve ser verdadeiro ou falso.',
      })
      .optional(),
    menuShowTableTab: z
      .boolean({
        invalid_type_error:
          'A exibição da comanda na mesa deve ser verdadeira ou falsa.',
      })
      .optional(),
    menuDescription: optionalNullableText(300, 'A descrição do cardápio'),
    menuPrimaryColor: optionalNullableHexColor,
    whatsapp: optionalNullableText(30, 'O WhatsApp'),
    address: optionalNullableText(250, 'O endereço'),
    openingHours: optionalNullableText(160, 'O horário de funcionamento'),
    latitude: z
      .number({ invalid_type_error: 'Latitude inválida.' })
      .min(-90, 'Latitude deve estar entre -90 e 90.')
      .max(90, 'Latitude deve estar entre -90 e 90.')
      .nullable()
      .optional(),
    longitude: z
      .number({ invalid_type_error: 'Longitude inválida.' })
      .min(-180, 'Longitude deve estar entre -180 e 180.')
      .max(180, 'Longitude deve estar entre -180 e 180.')
      .nullable()
      .optional(),
    geofenceRadiusMeters: z
      .number({ invalid_type_error: 'O raio de localização deve ser um número.' })
      .int('O raio de localização deve ser um número inteiro.')
      .min(30, 'O raio mínimo de localização é de 30 metros.')
      .max(5000, 'O raio máximo de localização é de 5000 metros.')
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    const hasLat = data.latitude !== undefined;
    const hasLng = data.longitude !== undefined;

    if (hasLat || hasLng) {
      const latPresent = data.latitude !== null && data.latitude !== undefined;
      const lngPresent = data.longitude !== null && data.longitude !== undefined;
      if (latPresent !== lngPresent) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['latitude'],
          message:
            'Informe latitude e longitude juntos para configurar a trava por localização.',
        });
      }
    }
  });

export const companyMenuSettingsResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  logoUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  menuEnabled: z.boolean(),
  menuShowTableTab: z.boolean(),
  menuDescription: z.string().nullable(),
  menuPrimaryColor: z.string().nullable(),
  whatsapp: z.string().nullable(),
  address: z.string().nullable(),
  openingHours: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  geofenceRadiusMeters: z.number().int().nullable(),
  storageConfigured: z.boolean(),
  updatedAt: z.date(),
});

export type CompanyIdParam = z.infer<typeof companyIdParamSchema>;
export type CreateCompanyInput = z.infer<typeof createCompanyBodySchema>;
export type UpdateCompanyStatusInput = z.infer<
  typeof updateCompanyStatusBodySchema
>;
export type UpdateCompanyPlanInput = z.infer<typeof updateCompanyPlanBodySchema>;
export type MasterOverviewQuery = z.infer<typeof masterOverviewQuerySchema>;
export type CompanyResponse = z.infer<typeof companyResponseSchema>;
export type MasterOverviewResponse = z.infer<
  typeof masterOverviewResponseSchema
>;
export type UpdateCompanyMenuSettingsInput = z.infer<
  typeof updateCompanyMenuSettingsBodySchema
>;
export type CompanyMenuSettingsResponse = z.infer<
  typeof companyMenuSettingsResponseSchema
>;
