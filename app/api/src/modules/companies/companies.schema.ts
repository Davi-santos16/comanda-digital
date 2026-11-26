import { z } from 'zod';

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

export const companyResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  active: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type CompanyIdParam = z.infer<typeof companyIdParamSchema>;
export type CreateCompanyInput = z.infer<typeof createCompanyBodySchema>;
export type UpdateCompanyStatusInput = z.infer<
  typeof updateCompanyStatusBodySchema
>;
export type CompanyResponse = z.infer<typeof companyResponseSchema>;
