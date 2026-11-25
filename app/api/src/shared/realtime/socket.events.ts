import { OrderItemStatus, Role, TabType } from '../../../generated/prisma/enums';

export type OrderRealtimeAction = 'ADDED' | 'STATUS_CHANGED' | 'CANCELED';

export interface OrdersUpdatedPayload {
  action: OrderRealtimeAction;
  tabId?: string;
  tabIds?: string[];
  itemIds?: string[];
  status?: OrderItemStatus;
  timestamp: string;
}

export type TabRealtimeAction =
  | 'OPENED'
  | 'ITEMS_CHANGED'
  | 'BILL_REQUESTED'
  | 'CLOSED'
  | 'CANCELED';

export interface TabsUpdatedPayload {
  action: TabRealtimeAction;
  tabId: string;
  tableId: string | null;
  tabType: TabType;
  timestamp: string;
}

export type TableRealtimeAction =
  | 'CREATED'
  | 'UPDATED'
  | 'DELETED'
  | 'STATUS_CHANGED';

export interface TablesUpdatedPayload {
  action: TableRealtimeAction;
  tableId?: string;
  timestamp: string;
}

export type ProductRealtimeAction =
  | 'CREATED'
  | 'UPDATED'
  | 'AVAILABILITY_CHANGED'
  | 'DELETED';

export interface ProductsUpdatedPayload {
  action: ProductRealtimeAction;
  productId: string;
  available?: boolean;
  timestamp: string;
}

export interface ServerToClientEvents {
  'orders:updated': (payload: OrdersUpdatedPayload) => void;
  'tabs:updated': (payload: TabsUpdatedPayload) => void;
  'tables:updated': (payload: TablesUpdatedPayload) => void;
  'products:updated': (payload: ProductsUpdatedPayload) => void;
}

export interface ClientToServerEvents {
  // Reservado para eventos explícitos enviados pelo cliente no futuro
}

export interface InterServerEvents {
  // Reservado para sincronização entre múltiplas instâncias no futuro
}

export interface SocketData {
  userId: string;
  role: Role;
  companyId: string | null;
}

export type ServerEventName = keyof ServerToClientEvents;

export type ServerEventPayload<E extends ServerEventName> = Parameters<
  ServerToClientEvents[E]
>[0];
