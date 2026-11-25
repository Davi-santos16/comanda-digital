import { useEffect, useRef, useState } from 'react';
import {
  connectSocket,
  isSocketConnected,
  subscribeSocketConnection,
  subscribeSocketEvent,
} from 'src/utils/socket';
import type {
  RealtimeEventMessage,
  ServerEventName,
} from 'src/utils/socket.events';

export interface UseRealtimeSyncOptions<E extends ServerEventName> {
  enabled?: boolean;
  debounceMs?: number;
  fallbackPollingMs?: number;
  shouldSync?: (message: Extract<RealtimeEventMessage, { event: E }>) => boolean;
}

export function useRealtimeSync<E extends ServerEventName>(
  events: readonly E[],
  onSync: () => void | Promise<void>,
  options: UseRealtimeSyncOptions<E> = {},
): { isConnected: boolean } {
  const {
    enabled = true,
    debounceMs = 200,
    fallbackPollingMs = 30000,
    shouldSync,
  } = options;

  const [isConnected, setIsConnected] = useState<boolean>(() =>
    isSocketConnected(),
  );

  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const shouldSyncRef = useRef(shouldSync);
  shouldSyncRef.current = shouldSync;

  const eventsKey = events.join('|');

  useEffect(() => {
    const unsubscribe = subscribeSocketConnection(setIsConnected);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const socket = connectSocket();
    if (!socket) {
      return undefined;
    }

    let debounceTimer: number | null = null;
    let needsResyncOnConnect = !socket.connected;
    let wasHidden = false;

    const scheduleSync = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }

      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void onSyncRef.current();
      }, debounceMs);
    };

    const eventList = eventsKey
      ? (eventsKey.split('|') as E[])
      : ([] as E[]);

    const unsubscribers = eventList.map((eventName) =>
      subscribeSocketEvent(socket, eventName, (message) => {
        if (shouldSyncRef.current && !shouldSyncRef.current(message)) {
          return;
        }
        scheduleSync();
      }),
    );

    const handleConnect = () => {
      if (needsResyncOnConnect) {
        needsResyncOnConnect = false;
        scheduleSync();
      }
    };

    const handleDisconnect = () => {
      needsResyncOnConnect = true;
    };

    const handleConnectError = () => {
      needsResyncOnConnect = true;
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        wasHidden = true;
        return;
      }

      if (document.visibilityState === 'visible' && wasHidden) {
        wasHidden = false;
        connectSocket();
        scheduleSync();
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, debounceMs, eventsKey]);

  // Fallback lento apenas enquanto o WebSocket estiver offline
  useEffect(() => {
    if (!enabled || isConnected || fallbackPollingMs <= 0) {
      return undefined;
    }

    const fallbackInterval = window.setInterval(() => {
      void onSyncRef.current();
    }, fallbackPollingMs);

    return () => {
      window.clearInterval(fallbackInterval);
    };
  }, [enabled, isConnected, fallbackPollingMs]);

  return { isConnected };
}
