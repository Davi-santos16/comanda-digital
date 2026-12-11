import { z } from 'zod';

const optionalCoord = (min: number, max: number) =>
  z.preprocess(
    (value) => {
      if (value === undefined || value === null || value === '') {
        return undefined;
      }
      return Number(value);
    },
    z.number().min(min).max(max).optional(),
  );

export const publicMenuSlugParamSchema = z.object({
  slug: z
    .string({ required_error: 'Código do estabelecimento não informado.' })
    .trim()
    .min(1, 'Código do estabelecimento inválido.'),
});

export const publicMenuTableParamSchema = z.object({
  slug: z
    .string({ required_error: 'Código do estabelecimento não informado.' })
    .trim()
    .min(1, 'Código do estabelecimento inválido.'),
  qrToken: z
    .string({ required_error: 'Código da mesa não informado.' })
    .trim()
    .min(1, 'Código da mesa inválido.'),
});

export const publicTableTabQuerySchema = z.object({
  lat: optionalCoord(-90, 90),
  lng: optionalCoord(-180, 180),
});

export const publicMenuAddonSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  price: z.number(),
});

export const publicMenuProductSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  price: z.number(),
  imageUrl: z.string().nullable(),
  available: z.boolean(),
  featured: z.boolean(),
  sortOrder: z.number().int(),
  addons: z.array(publicMenuAddonSchema),
});

export const publicMenuCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  sortOrder: z.number().int(),
  products: z.array(publicMenuProductSchema),
});

export const publicMenuCompanySchema = z.object({
  name: z.string(),
  slug: z.string(),
  logoUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  menuDescription: z.string().nullable(),
  menuPrimaryColor: z.string().nullable(),
  whatsapp: z.string().nullable(),
  address: z.string().nullable(),
  openingHours: z.string().nullable(),
  menuShowTableTab: z.boolean(),
  requiresLocationForTab: z.boolean(),
});

export const publicMenuResponseSchema = z.object({
  company: publicMenuCompanySchema,
  categories: z.array(publicMenuCategorySchema),
});

export const publicTableCheckinBodySchema = z
  .object({
    lat: optionalCoord(-90, 90),
    lng: optionalCoord(-180, 180),
  })
  .optional()
  .default({});

export const publicTabAccessSchema = z.enum([
  'VISIBLE',
  'NO_ACTIVE_TAB',
  'DISABLED',
  'LOCATION_REQUIRED',
  'OUT_OF_RANGE',
  'SESSION_EXPIRED',
]);

export const publicTabOrderItemSchema = z.object({
  id: z.string().uuid(),
  quantity: z.number().int(),
  unitPrice: z.number(),
  notes: z.string().nullable(),
  status: z.enum(['PENDING', 'PREPARING', 'READY', 'DELIVERED']),
  createdAt: z.date(),
  updatedAt: z.date(),
  productName: z.string(),
  productImageUrl: z.string().nullable(),
});

export const publicActiveTabSchema = z.object({
  status: z.enum(['OPEN', 'CLOSING']),
  openedAt: z.date(),
  serviceFeeApplied: z.boolean(),
  subtotal: z.number(),
  serviceFee: z.number(),
  discount: z.number(),
  total: z.number(),
  items: z.array(publicTabOrderItemSchema),
});

export const publicTableTabResponseSchema = z.object({
  table: z.object({
    number: z.number().int(),
  }),
  tabAccess: publicTabAccessSchema,
  activeTab: publicActiveTabSchema.nullable(),
});

export const publicTableCheckinResponseSchema = z.object({
  table: z.object({
    number: z.number().int(),
  }),
  tabAccess: publicTabAccessSchema,
  sessionToken: z.string().nullable(),
  activeTab: publicActiveTabSchema.nullable(),
});

export const publicTableSessionResponseSchema = z.object({
  table: z
    .object({
      number: z.number().int(),
    })
    .nullable(),
  tabAccess: publicTabAccessSchema,
  refreshedSessionToken: z.string().nullable(),
  activeTab: publicActiveTabSchema.nullable(),
});

export type PublicMenuSlugParam = z.infer<typeof publicMenuSlugParamSchema>;
export type PublicMenuTableParam = z.infer<typeof publicMenuTableParamSchema>;
export type PublicTableTabQuery = z.infer<typeof publicTableTabQuerySchema>;
export type PublicTableCheckinBody = z.infer<
  typeof publicTableCheckinBodySchema
>;
export type PublicMenuResponse = z.infer<typeof publicMenuResponseSchema>;
export type PublicTableTabResponse = z.infer<
  typeof publicTableTabResponseSchema
>;
export type PublicTableCheckinResponse = z.infer<
  typeof publicTableCheckinResponseSchema
>;
export type PublicTableSessionResponse = z.infer<
  typeof publicTableSessionResponseSchema
>;
