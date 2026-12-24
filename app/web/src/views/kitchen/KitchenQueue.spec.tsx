import { ThemeProvider } from '@mui/material/styles';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from 'src/store/Store';
import { buildPublicMenuTheme } from 'src/views/public/publicOrderUtils';
import type { KitchenQueueItem } from './KitchenQueue';

type SocketOrdersHandler = (event: {
  payload: { action: string; tabId?: string; itemIds?: string[] };
}) => void;

const socketListeners = new Set<SocketOrdersHandler>();

const axiosGetMock = vi.hoisted(() => vi.fn());
const axiosPatchMock = vi.hoisted(() => vi.fn());
const printThermalKitchenTicketMock = vi.hoisted(() => vi.fn());
const printThermalKitchenTestTicketMock = vi.hoisted(() => vi.fn());

vi.mock('src/utils/axios', () => ({
  default: {
    get: axiosGetMock,
    patch: axiosPatchMock,
  },
  getStoredAuthUser: () => ({
    id: 'kitchen-1',
    name: 'Chef',
    role: 'KITCHEN',
    companyId: 'comp-1',
  }),
}));

vi.mock('src/hooks/useRealtimeSync', () => ({
  useRealtimeSync: vi.fn(),
}));

vi.mock('src/utils/socket', () => ({
  connectSocket: () => ({ connected: true }),
  subscribeSocketEvent: (
    _socket: unknown,
    eventName: string,
    handler: SocketOrdersHandler,
  ) => {
    if (eventName === 'orders:updated') {
      socketListeners.add(handler);
    }
    return () => {
      socketListeners.delete(handler);
    };
  },
}));

vi.mock('src/utils/thermalPrinter', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('src/utils/thermalPrinter')>();
  return {
    ...actual,
    getThermalPaperWidth: () => '80mm',
    setThermalPaperWidth: vi.fn(),
    printThermalKitchenTicket: printThermalKitchenTicketMock,
    printThermalKitchenTestTicket: printThermalKitchenTestTicketMock,
  };
});

vi.mock('src/components/container/PageContainer', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="page-container">{children}</div>
  ),
}));

import KitchenQueue from './KitchenQueue';

function makeQueueItem(
  overrides: Partial<KitchenQueueItem> = {},
): KitchenQueueItem {
  return {
    id: 'item-old-1',
    tabId: 'tab-1',
    productId: 'prod-1',
    waiterId: 'waiter-1',
    quantity: 1,
    unitPrice: 32,
    notes: 'Sem cebola',
    status: 'PENDING',
    createdAt: '2026-12-24T12:00:00.000Z',
    updatedAt: '2026-12-24T12:00:00.000Z',
    product: {
      id: 'prod-1',
      name: 'X-Burger Clássico',
      category: { id: 'cat-1', name: 'Lanches' },
    },
    waiter: { id: 'waiter-1', name: 'Carlos' },
    tab: {
      id: 'tab-1',
      type: 'TABLE',
      customerName: null,
      customerPhone: null,
      status: 'OPEN',
      table: { id: 'table-1', number: 3 },
    },
    ...overrides,
  };
}

describe('KitchenQueue — Auto-Impressão térmica e deduplicação', () => {
  beforeEach(() => {
    socketListeners.clear();
    axiosGetMock.mockReset();
    axiosPatchMock.mockReset();
    printThermalKitchenTicketMock.mockReset();
    printThermalKitchenTestTicketMock.mockReset();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('inicia com Auto-Impressão desligada, persiste ativação e imprime apenas os novos itemIds sem duplicidade', async () => {
    const user = userEvent.setup();
    const initialItem = makeQueueItem({ id: 'item-old-1' });
    const newItem = makeQueueItem({
      id: 'item-new-2',
      quantity: 2,
      product: {
        id: 'prod-2',
        name: 'Batata Suprema',
        category: { id: 'cat-2', name: 'Porções' },
      },
      notes: 'Adicionais: + Cheddar',
    });

    axiosGetMock
      .mockResolvedValueOnce({ data: [initialItem] })
      .mockResolvedValue({ data: [initialItem, newItem] });

    render(
      <Provider store={store}>
        <ThemeProvider theme={buildPublicMenuTheme('light')}>
          <KitchenQueue embedded />
        </ThemeProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('X-Burger Clássico')).toBeInTheDocument();
    });

    const autoPrintBtn = screen.getByText(/^Auto-Impressão$/);
    expect(window.localStorage.getItem('tavola_kitchen_auto_print')).toBeNull();

    // Liga a Auto-Impressão
    await user.click(autoPrintBtn);
    expect(window.localStorage.getItem('tavola_kitchen_auto_print')).toBe('true');
    expect(screen.getByText('Auto-Impressão (80mm)')).toBeInTheDocument();

    // Simula evento Socket.IO vindo do garçom com apenas o novo itemId
    await act(async () => {
      socketListeners.forEach((listener) => {
        listener({
          payload: {
            action: 'ADDED',
            tabId: 'tab-1',
            itemIds: ['item-new-2'],
          },
        });
      });
    });

    await waitFor(() => {
      expect(printThermalKitchenTicketMock).toHaveBeenCalledTimes(1);
    });

    expect(printThermalKitchenTicketMock).toHaveBeenCalledWith(
      expect.objectContaining({
        originLabel: 'MESA 03',
        ticketKind: 'AUTO',
        paperWidth: '80mm',
        items: [
          expect.objectContaining({
            quantity: 2,
            name: 'Batata Suprema',
            notes: 'Adicionais: + Cheddar',
          }),
        ],
      }),
    );

    // Reenvio duplicado do mesmo itemId (ex.: reconexão) NÃO deve reimprimir
    await act(async () => {
      socketListeners.forEach((listener) => {
        listener({
          payload: {
            action: 'ADDED',
            tabId: 'tab-1',
            itemIds: ['item-new-2'],
          },
        });
      });
    });

    expect(printThermalKitchenTicketMock).toHaveBeenCalledTimes(1);
  });
});
