import { env } from './env';

export const authConfig = {
  jwt: {
    secret: env.JWT_SECRET,
    expiresIn: '30d' as const,
  },
  bcryptSaltRounds: 10,
};
