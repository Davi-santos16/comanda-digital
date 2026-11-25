import { hash } from 'bcrypt';
import { authConfig } from '../src/config/auth';
import { env } from '../src/config/env';
import { prisma } from '../src/shared/database/prisma';

async function seed(): Promise<void> {
  const masterEmail = env.MASTER_EMAIL;
  const masterPassword = env.MASTER_PASSWORD;
  const masterName = env.MASTER_NAME ?? 'Administrador Master';

  if (!masterEmail || !masterPassword) {
    throw new Error(
      'MASTER_EMAIL and MASTER_PASSWORD must be defined before running db:seed',
    );
  }

  const normalizedEmail = masterEmail.trim().toLowerCase();

  const existingByEmail = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingByEmail) {
    if (existingByEmail.role !== 'MASTER') {
      throw new Error(
        `Cannot seed MASTER user: email "${normalizedEmail}" is already used by a ${existingByEmail.role} user`,
      );
    }

    console.log(
      `ℹ️ MASTER user already exists (${normalizedEmail}). Skipping seed.`,
    );
    return;
  }

  const existingMaster = await prisma.user.findFirst({
    where: { role: 'MASTER' },
  });

  if (existingMaster) {
    console.log(
      `ℹ️ A MASTER user already exists (${existingMaster.email ?? existingMaster.id}). Skipping seed.`,
    );
    return;
  }

  const hashedPassword = await hash(
    masterPassword,
    authConfig.bcryptSaltRounds,
  );

  const createdMaster = await prisma.user.create({
    data: {
      companyId: null,
      name: masterName,
      email: normalizedEmail,
      password: hashedPassword,
      role: 'MASTER',
      active: true,
    },
  });

  console.log(
    `✅ MASTER user created: ${createdMaster.email} (id=${createdMaster.id})`,
  );
}

seed()
  .catch((error) => {
    console.error('❌ Error running seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
