import { io, Socket } from 'socket.io-client';
import { getAuthToken, onAuthSessionCleared } from './axios';
import type {
  ClientToServerEvents,
  RealtimeEventMessage,
  ServerEventName,
  ServerEventPayload,
  ServerToClientEvents,
} from './socket.events';

export type TypedClientSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

const SOCKET_SERVER_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3333';

let clientSocket: TypedClientSocket | null = null;
let activeToken: string | null = null;
const connectionListeners = new Set<(connected: boolean) => void>();

function notifyConnectionListeners(connected: boolean): void {
  connectionListeners.forEach((listener) => listener(connected));
}

export function isSocketConnected(): boolean {
  return Boolean(clientSocket?.connected);
}

export function subscribeSocketConnection(
  listener: (connected: boolean) => void,
): () => void {
  connectionListeners.add(listener);
  listener(isSocketConnected());

  return () => {
    connectionListeners.delete(listener);
  };
}

export function disconnectSocket(): void {
  if (!clientSocket) {
    activeToken = null;
    notifyConnectionListeners(false);
    return;
  }

  clientSocket.removeAllListeners();
  clientSocket.disconnect();
  clientSocket = null;
  activeToken = null;
  notifyConnectionListeners(false);
}

export function getSocket(): TypedClientSocket | null {
  return clientSocket;
}

export function connectSocket(): TypedClientSocket | null {
  const token = getAuthToken();

  if (!token) {
    disconnectSocket();
    return null;
  }

  // Recria a conexão caso o usuário tenha trocado de sessão sem recarregar a página
  if (clientSocket && activeToken !== token) {
    disconnectSocket();
  }

  if (clientSocket) {
    if (!clientSocket.connected) {
      clientSocket.connect();
    }
    return clientSocket;
  }

  const socket: TypedClientSocket = io(SOCKET_SERVER_URL, {
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  socket.on('connect', () => {
    notifyConnectionListeners(true);
  });

  socket.on('disconnect', () => {
    notifyConnectionListeners(false);
  });

  socket.on('connect_error', () => {
    notifyConnectionListeners(false);
  });

  clientSocket = socket;
  activeToken = token;

  return socket;
}

export function subscribeSocketEvent<E extends ServerEventName>(
  socket: TypedClientSocket,
  event: E,
  handler: (message: Extract<RealtimeEventMessage, { event: E }>) => void,
): () => void {
  const forward = (payload: ServerEventPayload<E>) => {
    handler({
      event,
      payload,
    } as Extract<RealtimeEventMessage, { event: E }>);
  };

  const eventName: ServerEventName = event;

  switch (eventName) {
    case 'orders:updated': {
      const listener = forward as ServerToClientEvents['orders:updated'];
      socket.on('orders:updated', listener);
      return () => {
        socket.off('orders:updated', listener);
      };
    }
    case 'tabs:updated': {
      const listener = forward as ServerToClientEvents['tabs:updated'];
      socket.on('tabs:updated', listener);
      return () => {
        socket.off('tabs:updated', listener);
      };
    }
    case 'tables:updated': {
      const listener = forward as ServerToClientEvents['tables:updated'];
      socket.on('tables:updated', listener);
      return () => {
        socket.off('tables:updated', listener);
      };
    }
    case 'products:updated': {
      const listener = forward as ServerToClientEvents['products:updated'];
      socket.on('products:updated', listener);
      return () => {
        socket.off('products:updated', listener);
      };
    }
  }
}

onAuthSessionCleared(() => {
  disconnectSocket();
});
