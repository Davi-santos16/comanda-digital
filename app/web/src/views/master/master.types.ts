export type CompanyPlan = 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE';

export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED';

export type MasterPeriodDays = 7 | 30 | 90;

export interface CompanyItem {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  menuEnabled: boolean;
  plan: CompanyPlan;
  subscriptionStatus: SubscriptionStatus;
  planExpiresAt: string | null;
  maxTables: number | null;
  maxUsers: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MasterCompanyMetrics {
  activeUsersCount: number;
  totalUsersCount: number;
  activeTablesCount: number;
  productsCount: number;
  openTabsCount: number;
  tabsInPeriodCount: number;
  closedTabsInPeriodCount: number;
  orderItemsInPeriodCount: number;
  revenueInPeriod: number;
  lastActivityAt: string | null;
}

export interface MasterCompanyRow extends CompanyItem {
  metrics: MasterCompanyMetrics;
}

export interface MasterOverviewSummary {
  totalCompanies: number;
  activeCompanies: number;
  inactiveCompanies: number;
  newCompaniesInPeriod: number;
  digitalMenuEnabledCompanies: number;
  totalUsers: number;
  activeUsers: number;
  totalTables: number;
  activeTables: number;
  totalProducts: number;
  openTabsNow: number;
  totalTabsAllTime: number;
  tabsInPeriod: number;
  closedTabsInPeriod: number;
  totalOrderItemsAllTime: number;
  orderItemsInPeriod: number;
  gmvInPeriod: number;
  gmvAllTime: number;
}

export interface MasterPlanBreakdownItem {
  plan: CompanyPlan;
  totalCount: number;
  activeCount: number;
}

export interface MasterSubscriptionBreakdownItem {
  status: SubscriptionStatus;
  count: number;
}

export interface MasterDailyActivityItem {
  date: string;
  label: string;
  tabsCount: number;
  orderItemsCount: number;
  revenue: number;
}

export interface MasterOverviewResponse {
  periodDays: number;
  generatedAt: string;
  summary: MasterOverviewSummary;
  planBreakdown: MasterPlanBreakdownItem[];
  subscriptionBreakdown: MasterSubscriptionBreakdownItem[];
  dailyActivity: MasterDailyActivityItem[];
  companies: MasterCompanyRow[];
}

export const PLAN_META: Record<
  CompanyPlan,
  {
    label: string;
    chipColor: 'default' | 'info' | 'primary' | 'secondary';
    description: string;
  }
> = {
  FREE: {
    label: 'Free',
    chipColor: 'default',
    description: 'Entrada / avaliação',
  },
  STARTER: {
    label: 'Starter',
    chipColor: 'info',
    description: 'Operação enxuta',
  },
  PRO: {
    label: 'Pro',
    chipColor: 'primary',
    description: 'Operação completa',
  },
  ENTERPRISE: {
    label: 'Enterprise',
    chipColor: 'secondary',
    description: 'Alto volume / multi-unidade',
  },
};

export const SUBSCRIPTION_STATUS_META: Record<
  SubscriptionStatus,
  {
    label: string;
    chipColor: 'success' | 'info' | 'warning' | 'error';
  }
> = {
  ACTIVE: {
    label: 'Ativa',
    chipColor: 'success',
  },
  TRIAL: {
    label: 'Trial',
    chipColor: 'info',
  },
  PAST_DUE: {
    label: 'Em atraso',
    chipColor: 'warning',
  },
  CANCELED: {
    label: 'Cancelada',
    chipColor: 'error',
  },
};

export function formatMasterBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatMasterDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('pt-BR');
}

export function formatRelativeActivity(iso: string | null): string {
  if (!iso) return 'Sem atividade';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Sem atividade';

  const diffMinutes = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 60000),
  );
  if (diffMinutes < 1) return 'Agora há pouco';
  if (diffMinutes < 60) return `Há ${diffMinutes} min`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 30) return `Há ${diffDays}d`;
  return date.toLocaleDateString('pt-BR');
}
