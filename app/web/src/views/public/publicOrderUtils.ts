import { ptBR } from '@mui/material/locale';
import {
  Theme,
  createTheme,
  darken,
  getLuminance,
  lighten,
} from '@mui/material/styles';
import components from 'src/theme/Components';
import { baseDarkTheme, baselightTheme } from 'src/theme/DefaultColors';
import { darkshadows, shadows } from 'src/theme/Shadows';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import typography from 'src/theme/Typography';

export type PublicMenuColorMode = 'light' | 'dark';

const PUBLIC_THEME_STORAGE_KEY = 'tavola:public-menu-color-mode';

export function getInitialPublicColorMode(): PublicMenuColorMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(PUBLIC_THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Fallback seguro para modo claro
  }
  return 'light';
}

export function savePublicColorMode(mode: PublicMenuColorMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PUBLIC_THEME_STORAGE_KEY, mode);
  } catch {
    // Ignora falha de acesso ao storage em modo privado
  }
}

export function buildPublicMenuTheme(mode: PublicMenuColorMode): Theme {
  const isDark = mode === 'dark';
  const basePalette = isDark ? baseDarkTheme : baselightTheme;
  const theme = createTheme(
    {
      ...basePalette,
      shape: {
        borderRadius: DESIGN_TOKENS.radius.base,
      },
      shadows: isDark ? darkshadows : shadows,
      typography,
    },
    ptBR,
  );
  theme.components = {
    ...theme.components,
    ...components(theme),
  };
  return theme;
}

/**
 * Garante contraste legível da cor de destaque do restaurante para textos e ícones
 * tanto no modo escuro (ex.: Grafite #212529 ou Vinho #8B1E3F) quanto no modo claro
 * (ex.: tons muito claros como amarelo vibrante).
 */
export function getReadableAccentColor(hex: string, isDark: boolean): string {
  try {
    const luminance = getLuminance(hex);
    if (isDark) {
      if (luminance < 0.08) return lighten(hex, 0.56);
      if (luminance < 0.22) return lighten(hex, 0.38);
      return hex;
    }
    if (luminance > 0.62) return darken(hex, 0.38);
    if (luminance > 0.48) return darken(hex, 0.22);
    return hex;
  } catch {
    return hex;
  }
}

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatTimeHHMM(isoString: string | Date): string {
  const date = typeof isoString === 'string' ? new Date(isoString) : isoString;
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatElapsedMinutes(
  isoString: string | Date,
  nowMs: number = Date.now(),
): string {
  const date = typeof isoString === 'string' ? new Date(isoString) : isoString;
  const ts = date.getTime();
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60_000));
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  const hours = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  return remMin > 0
    ? `há ${hours}h${String(remMin).padStart(2, '0')}`
    : `há ${hours}h`;
}

export function safeAreaBottom(extraPx: number): string {
  return `calc(${extraPx}px + env(safe-area-inset-bottom, 0px))`;
}

export type PublicTabAccess =
  | 'VISIBLE'
  | 'NO_ACTIVE_TAB'
  | 'DISABLED'
  | 'LOCATION_REQUIRED'
  | 'OUT_OF_RANGE'
  | 'SESSION_EXPIRED'
  | 'NO_SESSION';

export type PublicOrderItemStatus =
  | 'PENDING'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERED';

export interface PublicTabOrderItem {
  id: string;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  status: PublicOrderItemStatus;
  createdAt: string;
  updatedAt?: string;
  productName: string;
  productImageUrl?: string | null;
}

export interface PublicActiveTab {
  status: 'OPEN' | 'CLOSING';
  openedAt: string;
  serviceFeeApplied: boolean;
  subtotal: number;
  serviceFee: number;
  discount: number;
  total: number;
  items: PublicTabOrderItem[];
}

export interface PublicTableTabData {
  table: {
    number: number;
  } | null;
  tabAccess: PublicTabAccess;
  activeTab: PublicActiveTab | null;
}

export interface PublicTableCheckinResponse {
  table: {
    number: number;
  };
  tabAccess: PublicTabAccess;
  sessionToken: string | null;
  activeTab: PublicActiveTab | null;
}

export interface PublicTableSessionResponse {
  table: {
    number: number;
  } | null;
  tabAccess: PublicTabAccess;
  refreshedSessionToken: string | null;
  activeTab: PublicActiveTab | null;
}

export interface OrderStatusSummary {
  pending: number;
  preparing: number;
  ready: number;
  delivered: number;
  inProgress: number;
  totalQuantity: number;
  progressPercent: number;
  headline: string;
  accentColor: string;
}

export const ORDER_STEP_ORDER: readonly {
  status: PublicOrderItemStatus;
  label: string;
  shortLabel: string;
}[] = [
  { status: 'PENDING', label: 'Na fila', shortLabel: 'Na fila' },
  { status: 'PREPARING', label: 'Preparando', shortLabel: 'Preparando' },
  { status: 'READY', label: 'Pronto!', shortLabel: 'Pronto' },
  { status: 'DELIVERED', label: 'Entregue', shortLabel: 'Entregue' },
];

export const ORDER_STATUS_META: Record<
  PublicOrderItemStatus,
  {
    stepIndex: number;
    label: string;
    description: string;
    color: string;
    chipColor: 'warning' | 'info' | 'success' | 'default';
    progressWeight: number;
  }
> = {
  PENDING: {
    stepIndex: 0,
    label: 'Na fila',
    description: 'Pedido recebido e aguardando início do preparo',
    color: '#D97706',
    chipColor: 'warning',
    progressWeight: 0.25,
  },
  PREPARING: {
    stepIndex: 1,
    label: 'Preparando',
    description: 'Em preparo agora na cozinha',
    color: '#0D6EFD',
    chipColor: 'info',
    progressWeight: 0.6,
  },
  READY: {
    stepIndex: 2,
    label: 'Pronto!',
    description: 'Pronto! A caminho da sua mesa',
    color: '#198754',
    chipColor: 'success',
    progressWeight: 0.88,
  },
  DELIVERED: {
    stepIndex: 3,
    label: 'Entregue',
    description: 'Entregue na sua mesa',
    color: '#198754',
    chipColor: 'default',
    progressWeight: 1,
  },
};

export const ACTIVE_SORT_PRIORITY: Record<PublicOrderItemStatus, number> = {
  READY: 0,
  PREPARING: 1,
  PENDING: 2,
  DELIVERED: 3,
};

export function getOrderStatusSummary(
  items: readonly PublicTabOrderItem[],
  primaryColor: string,
): OrderStatusSummary {
  let pending = 0;
  let preparing = 0;
  let ready = 0;
  let delivered = 0;
  let totalQuantity = 0;
  let weightedSum = 0;

  for (const item of items) {
    totalQuantity += item.quantity;
    weightedSum += ORDER_STATUS_META[item.status].progressWeight * item.quantity;

    if (item.status === 'PENDING') pending += item.quantity;
    else if (item.status === 'PREPARING') preparing += item.quantity;
    else if (item.status === 'READY') ready += item.quantity;
    else delivered += item.quantity;
  }

  const inProgress = pending + preparing + ready;
  const progressPercent =
    totalQuantity > 0 ? Math.round((weightedSum / totalQuantity) * 100) : 0;

  let headline = 'Nenhum item pedido ainda';
  let accentColor = primaryColor;

  if (ready > 0) {
    headline = ready === 1 ? '1 item pronto!' : `${ready} itens prontos!`;
    accentColor = '#198754';
  } else if (preparing > 0) {
    headline =
      preparing === 1 ? '1 item em preparo' : `${preparing} itens em preparo`;
    accentColor = '#0D6EFD';
  } else if (pending > 0) {
    headline = pending === 1 ? '1 item na fila' : `${pending} itens na fila`;
    accentColor = '#D97706';
  } else if (delivered > 0) {
    headline = 'Todos os itens entregues';
    accentColor = '#198754';
  }

  return {
    pending,
    preparing,
    ready,
    delivered,
    inProgress,
    totalQuantity,
    progressPercent,
    headline,
    accentColor,
  };
}
