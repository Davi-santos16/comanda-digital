import 'dotenv/config';
import { z } from 'zod';

function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().default(3333),
    HOST: z.string().default('0.0.0.0'),
    JWT_SECRET: z
      .string({ required_error: 'JWT_SECRET deve ser definido no arquivo .env.' })
      .min(1, 'JWT_SECRET deve ser definido no arquivo .env.'),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    DATABASE_URL: z.string().url(),
    APP_TIMEZONE: z
      .string()
      .default('America/Sao_Paulo')
      .refine(isValidTimeZone, {
        message: 'Fuso horário IANA inválido em APP_TIMEZONE.',
      }),
    MASTER_NAME: z.string().trim().min(1).optional(),
    MASTER_EMAIL: z.string().trim().email().optional(),
    MASTER_PASSWORD: z.string().min(6).optional(),
    CLOUDINARY_CLOUD_NAME: optionalNonEmptyString,
    CLOUDINARY_API_KEY: optionalNonEmptyString,
    CLOUDINARY_API_SECRET: optionalNonEmptyString,
    CLOUDINARY_FOLDER: z.string().trim().min(1).default('tavola'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && data.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message:
          'JWT_SECRET deve ter pelo menos 32 caracteres em produção.',
      });
    }
  });

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Variáveis de ambiente inválidas:', _env.error.format());
  throw new Error('Variáveis de ambiente inválidas.');
}

export const env = _env.data;
