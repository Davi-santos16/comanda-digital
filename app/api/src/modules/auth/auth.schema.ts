import { z } from 'zod';

export const roleSchema = z.enum([
  'MASTER',
  'ADMIN',
  'WAITER',
  'KITCHEN',
  'CASHIER',
]);

export const createUserBodySchema = z.object({
  companyId: z.string().uuid('ID da empresa inválido.').optional(),
  name: z
    .string({
      required_error: 'Informe o nome do usuário.',
      invalid_type_error: 'O nome deve ser um texto.',
    })
    .min(1, 'Informe o nome do usuário.'),
  email: z
    .string({
      required_error: 'Informe o e-mail.',
      invalid_type_error: 'O e-mail deve ser um texto.',
    })
    .email('Informe um e-mail válido.'),
  password: z
    .string({
      required_error: 'Informe a senha.',
      invalid_type_error: 'A senha deve ser um texto.',
    })
    .min(6, 'A senha deve ter pelo menos 6 caracteres.'),
  role: roleSchema.default('WAITER'),
});

export const userResponseSchema = z.object({
  id: z.string().uuid(),
  companyId: z.string().uuid().nullable(),
  name: z.string(),
  email: z.string().email().nullable(),
  role: roleSchema,
  active: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const createSessionBodySchema = z.object({
  email: z
    .string({
      required_error: 'Informe o e-mail.',
      invalid_type_error: 'O e-mail deve ser um texto.',
    })
    .email('Informe um e-mail válido.'),
  password: z
    .string({
      required_error: 'Informe a senha.',
      invalid_type_error: 'A senha deve ser um texto.',
    })
    .min(6, 'A senha deve ter pelo menos 6 caracteres.'),
});

export const sessionResponseSchema = z.object({
  token: z.string(),
  user: userResponseSchema,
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
export type UserResponse = z.infer<typeof userResponseSchema>;
export type CreateSessionInput = z.infer<typeof createSessionBodySchema>;
export type SessionResponse = z.infer<typeof sessionResponseSchema>;
export type UserIdParam = z.infer<typeof userIdParamSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusBodySchema>;
