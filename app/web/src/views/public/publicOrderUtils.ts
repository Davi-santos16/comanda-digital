export type PublicTabAccess =
  | 'VISIBLE'
  | 'NO_ACTIVE_TAB'
  | 'DISABLED'
  | 'LOCATION_REQUIRED'
  | 'OUT_OF_RANGE';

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
  };
  tabAccess: PublicTabAccess;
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
