import 'dotenv/config';
import { z } from 'zod';

const DEFAULT_DEV_JWT_SECRET = 'comanda-digital-super-secret-key';

function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().default(3333),
    HOST: z.string().default('0.0.0.0'),
    JWT_SECRET: z.string().optional(),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    DATABASE_URL: z.string().url(),
    APP_TIMEZONE: z
      .string()
      .default('America/Sao_Paulo')
      .refine(isValidTimeZone, {
        message: 'Invalid IANA timezone in APP_TIMEZONE',
      }),
    MASTER_NAME: z.string().trim().min(1).optional(),
    MASTER_EMAIL: z.string().trim().email().optional(),
    MASTER_PASSWORD: z.string().min(6).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (
        !data.JWT_SECRET ||
        data.JWT_SECRET.length < 32 ||
        data.JWT_SECRET === DEFAULT_DEV_JWT_SECRET
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message:
            'JWT_SECRET must be explicitly set with at least 32 characters in production',
        });
      }
    }
  })
  .transform((data) => ({
    ...data,
    JWT_SECRET: data.JWT_SECRET || DEFAULT_DEV_JWT_SECRET,
  }));

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Invalid environment variables:', _env.error.format());
  throw new Error('Invalid environment variables.');
}

export const env = _env.data;
