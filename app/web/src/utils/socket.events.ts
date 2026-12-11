export type OrderItemRealtimeStatus =
  | 'PENDING'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERED'
  | 'CANCELED';

export type TabRealtimeType = 'TABLE' | 'COUNTER' | 'TAKEOUT';

export type OrderRealtimeAction = 'ADDED' | 'STATUS_CHANGED' | 'CANCELED';

export interface OrdersUpdatedPayload {
  action: OrderRealtimeAction;
  tabId?: string;
  tabIds?: string[];
  itemIds?: string[];
  status?: OrderItemRealtimeStatus;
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
  tabType: TabRealtimeType;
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

export type ServerEventName = keyof ServerToClientEvents;

export type ServerEventPayload<E extends ServerEventName> = Parameters<
  ServerToClientEvents[E]
>[0];

export type RealtimeEventMessage = {
  [K in ServerEventName]: {
    event: K;
    payload: ServerEventPayload<K>;
  };
}[ServerEventName];
