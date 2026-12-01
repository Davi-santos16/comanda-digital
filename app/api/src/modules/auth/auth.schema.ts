import { z } from 'zod';

export const roleSchema = z.enum([
  'MASTER',
  'ADMIN',
  'WAITER',
  'KITCHEN',
  'CASHIER',
]);

export const pinSchema = z
  .string({
    invalid_type_error: 'O PIN deve ser um texto numérico.',
  })
  .trim()
  .regex(/^\d{4}$/, 'O PIN deve conter exatamente 4 dígitos numéricos.');

export const createUserBodySchema = z.object({
  companyId: z.string().uuid('ID da empresa inválido.').optional(),
  name: z
    .string({
      required_error: 'Informe o nome do usuário.',
      invalid_type_error: 'O nome deve ser um texto.',
    })
    .trim()
    .min(1, 'Informe o nome do usuário.'),
  email: z
    .string({
      invalid_type_error: 'O e-mail deve ser um texto.',
    })
    .trim()
    .email('Informe um e-mail válido.')
    .nullable()
    .optional(),
  password: z
    .string({
      invalid_type_error: 'A senha deve ser um texto.',
    })
    .min(6, 'A senha deve ter pelo menos 6 caracteres.')
    .nullable()
    .optional(),
  pin: pinSchema.nullable().optional(),
  role: roleSchema.default('WAITER'),
});

export const updateUserBodySchema = z.object({
  name: z
    .string({
      invalid_type_error: 'O nome deve ser um texto.',
    })
    .trim()
    .min(1, 'Informe o nome do usuário.')
    .optional(),
  email: z
    .string({
      invalid_type_error: 'O e-mail deve ser um texto.',
    })
    .trim()
    .email('Informe um e-mail válido.')
    .nullable()
    .optional(),
  password: z
    .string({
      invalid_type_error: 'A senha deve ser um texto.',
    })
    .min(6, 'A senha deve ter pelo menos 6 caracteres.')
    .nullable()
    .optional(),
  pin: pinSchema.nullable().optional(),
  role: roleSchema.optional(),
});

export const sessionUserResponseSchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid().nullable(),
  name: z.string(),
  email: z.string().email().nullable(),
  role: roleSchema,
  active: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const userResponseSchema = sessionUserResponseSchema.extend({
  pin: z.string().nullable(),
});

export const createSessionBodySchema = z.object({
  email: z
    .string({
      invalid_type_error: 'O e-mail deve ser um texto.',
    })
    .trim()
    .email('Informe um e-mail válido.')
    .optional(),
  password: z
    .string({
      invalid_type_error: 'A senha deve ser um texto.',
    })
    .min(6, 'A senha deve ter pelo menos 6 caracteres.')
    .optional(),
  companySlug: z
    .string({
      invalid_type_error: 'O código da empresa deve ser um texto.',
    })
    .trim()
    .min(2, 'Informe o código da empresa.')
    .optional(),
  pin: pinSchema.optional(),
});

export const sessionResponseSchema = z.object({
  token: z.string(),
  user: sessionUserResponseSchema,
});

export const userIdParamSchema = z.object({
  id: z
    .string({ required_error: 'ID do usuário não informado.' })
    .uuid('ID do usuário inválido.'),
});

export const updateUserStatusBodySchema = z.object({
  active: z.boolean(),
});

export type CreateUserInput = z.infer<typeof createUserBodySchema>;
export type UpdateUserInput = z.infer<typeof updateUserBodySchema>;
export type UserResponse = z.infer<typeof userResponseSchema>;
export type SessionUserResponse = z.infer<typeof sessionUserResponseSchema>;
export type CreateSessionInput = z.infer<typeof createSessionBodySchema>;
export type SessionResponse = z.infer<typeof sessionResponseSchema>;
export type UserIdParam = z.infer<typeof userIdParamSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusBodySchema>;
