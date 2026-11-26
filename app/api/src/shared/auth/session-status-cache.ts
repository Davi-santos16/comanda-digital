import { prisma } from '@/shared/database/prisma';
import { AppError } from '@/shared/errors/app-error';
import { Role } from '../../../generated/prisma/enums';

export interface ActiveSessionSubject {
  id: string;
  role: Role;
  companyId: string | null;
}

type InactiveSessionReason = 'INACTIVE_USER' | 'INACTIVE_COMPANY';

interface CachedSessionStatus {
  subject: ActiveSessionSubject | null;
  reason: InactiveSessionReason | null;
  expiresAt: number;
}

const SESSION_STATUS_CACHE_TTL_MS = 15_000;
const MAX_CACHE_ENTRIES = 2000;

const sessionStatusCache = new Map<string, CachedSessionStatus>();

function throwInactiveError(reason: InactiveSessionReason | null): never {
  if (reason === 'INACTIVE_COMPANY') {
    throw new AppError(
      'Esta empresa está desativada. Entre em contato com o suporte.',
      401,
    );
  }
  throw new AppError(
    'Seu usuário ou sessão está inativo. Faça login novamente ou procure o administrador.',
    401,
  );
}

function setCachedStatus(
  userId: string,
  entry: CachedSessionStatus,
): void {
  if (
    !sessionStatusCache.has(userId) &&
    sessionStatusCache.size >= MAX_CACHE_ENTRIES
  ) {
    const oldestKey = sessionStatusCache.keys().next().value;
    if (oldestKey !== undefined) {
      sessionStatusCache.delete(oldestKey);
    }
  }

  sessionStatusCache.set(userId, entry);
}

export async function verifyActiveSessionSubject(
  userId: string,
): Promise<ActiveSessionSubject> {
  const now = Date.now();
  const cached = sessionStatusCache.get(userId);

  if (cached && cached.expiresAt > now) {
    if (cached.subject) {
      return cached.subject;
    }
    throwInactiveError(cached.reason);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      companyId: true,
      active: true,
      company: {
        select: {
          active: true,
        },
      },
    },
  });

  const expiresAt = now + SESSION_STATUS_CACHE_TTL_MS;

  if (!user || !user.active) {
    setCachedStatus(userId, {
      subject: null,
      reason: 'INACTIVE_USER',
      expiresAt,
    });
    throwInactiveError('INACTIVE_USER');
  }

  if (user.companyId && !user.company?.active) {
    setCachedStatus(userId, {
      subject: null,
      reason: 'INACTIVE_COMPANY',
      expiresAt,
    });
    throwInactiveError('INACTIVE_COMPANY');
  }

  const subject: ActiveSessionSubject = {
    id: user.id,
    role: user.role,
    companyId: user.companyId ?? null,
  };

  setCachedStatus(userId, {
    subject,
    reason: null,
    expiresAt,
  });

  return subject;
}

export function invalidateUserSessionCache(userId: string): void {
  sessionStatusCache.delete(userId);
}

export function invalidateCompanySessionCache(companyId: string): void {
  for (const [userId, entry] of sessionStatusCache.entries()) {
    if (
      entry.subject?.companyId === companyId ||
      entry.reason === 'INACTIVE_COMPANY'
    ) {
      sessionStatusCache.delete(userId);
    }
  }
}

export function clearSessionStatusCache(): void {
  sessionStatusCache.clear();
}
