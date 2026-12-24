import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  Paper,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconAlertTriangle,
  IconBellRinging,
  IconChefHat,
  IconCopy,
  IconFlame,
  IconLayoutColumns,
  IconLayoutGrid,
  IconPackage,
  IconPrinter,
  IconPrinterOff,
  IconRefresh,
  IconSettings,
  IconSun,
  IconSunOff,
  IconToolsKitchen2,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import axiosServices, { getStoredAuthUser } from 'src/utils/axios';
import { connectSocket, subscribeSocketEvent } from 'src/utils/socket';
import { TabOriginType } from 'src/utils/tabOrigin';
import {
  getThermalPaperWidth,
  printThermalKitchenTestTicket,
  printThermalKitchenTicket,
  setThermalPaperWidth,
  ThermalPaperWidth,
} from 'src/utils/thermalPrinter';
import KitchenOrderCard from './KitchenOrderCard';
import {
  ActiveKitchenStatus,
  formatKitchenOrigin,
  getElapsedInfo,
  KitchenOrderGroup,
} from './kitchenOrderUtils';

interface ScreenWakeLockSentinel {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
  removeEventListener: (type: 'release', listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<ScreenWakeLockSentinel>;
  };
}

export type KitchenItemStatus =
  | 'PENDING'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERED'
  | 'CANCELED';

export interface KitchenQueueItem {
  id: string;
  tabId: string;
  productId: string;
  waiterId: string | null;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  status: KitchenItemStatus;
  createdAt: string;
  updatedAt: string;
  product: {
    id: string;
    name: string;
    category: {
      id: string;
      name: string;
    };
  };
  waiter: {
    id: string;
    name: string;
  } | null;
  tab: {
    id: string;
    type: TabOriginType;
    customerName: string | null;
    customerPhone: string | null;
    status: 'OPEN' | 'CLOSING' | 'CLOSED' | 'CANCELED';
    table: {
      id: string;
      number: number;
    } | null;
  };
}

type StatusFilter = 'ALL' | ActiveKitchenStatus;
type KitchenOriginFilter = 'ALL' | TabOriginType;
type KitchenViewMode = 'board' | 'grid';

const STATUS_LABEL: Record<ActiveKitchenStatus, string> = {
  PENDING: 'Na Fila',
  PREPARING: 'Em Preparo',
  READY: 'Pronto',
};

function groupKitchenItems(items: KitchenQueueItem[]): KitchenOrderGroup[] {
  const groupsMap = new Map<string, KitchenOrderGroup>();

  for (const item of items) {
    const statusKey: ActiveKitchenStatus =
      item.status === 'PREPARING' || item.status === 'READY'
        ? item.status
        : 'PENDING';
    const groupKey = `${item.tabId}:${statusKey}`;
    const existing = groupsMap.get(groupKey);

    if (!existing) {
      groupsMap.set(groupKey, {
        groupKey,
        tabId: item.tabId,
        tabType: item.tab.type,
        tableNumber: item.tab.table ? item.tab.table.number : null,
        customerName: item.tab.customerName,
        customerPhone: item.tab.customerPhone,
        status: statusKey,
        items: [item],
        oldestCreatedAt: item.createdAt,
        waiterNames: item.waiter?.name ? [item.waiter.name] : [],
      });
    } else {
      existing.items.push(item);
      if (
        new Date(item.createdAt).getTime() <
        new Date(existing.oldestCreatedAt).getTime()
      ) {
        existing.oldestCreatedAt = item.createdAt;
      }
      if (
        item.waiter?.name &&
        !existing.waiterNames.includes(item.waiter.name)
      ) {
        existing.waiterNames.push(item.waiter.name);
      }
    }
  }

  return Array.from(groupsMap.values()).sort(
    (a, b) =>
      new Date(a.oldestCreatedAt).getTime() -
      new Date(b.oldestCreatedAt).getTime(),
  );
}

interface KitchenQueueProps {
  embedded?: boolean;
  onDataChanged?: () => void;
}

const KITCHEN_AUTO_PRINT_STORAGE_KEY = 'tavola_kitchen_auto_print';
const KITCHEN_PRINTED_IDS_STORAGE_KEY = 'tavola_kitchen_auto_printed_item_ids';
const KITCHEN_VIEW_MODE_STORAGE_KEY = 'tavola_kitchen_view_mode';
const MAX_TRACKED_PRINTED_ITEM_IDS = 400;

function getStoredAutoPrintEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(KITCHEN_AUTO_PRINT_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveAutoPrintEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      KITCHEN_AUTO_PRINT_STORAGE_KEY,
      enabled ? 'true' : 'false',
    );
  } catch {
    // Ignora falha de acesso ao storage
  }
}

function getStoredViewMode(): KitchenViewMode {
  if (typeof window === 'undefined') return 'board';
  try {
    const stored = window.localStorage.getItem(KITCHEN_VIEW_MODE_STORAGE_KEY);
    return stored === 'grid' ? 'grid' : 'board';
  } catch {
    return 'board';
  }
}

function saveViewMode(mode: KitchenViewMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KITCHEN_VIEW_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignora falha de acesso ao storage
  }
}

function loadAutoPrintedItemIds(): Set<string> {
  if (typeof window === 'undefined') return new Set<string>();
  try {
    const raw = window.sessionStorage.getItem(KITCHEN_PRINTED_IDS_STORAGE_KEY);
    if (!raw) return new Set<string>();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<string>();
    return new Set(
      parsed.filter((value): value is string => typeof value === 'string'),
    );
  } catch {
    return new Set<string>();
  }
}

function persistAutoPrintedItemIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    const values = Array.from(ids);
    const bounded =
      values.length > MAX_TRACKED_PRINTED_ITEM_IDS
        ? values.slice(values.length - MAX_TRACKED_PRINTED_ITEM_IDS)
        : values;
    window.sessionStorage.setItem(
      KITCHEN_PRINTED_IDS_STORAGE_KEY,
      JSON.stringify(bounded),
    );
  } catch {
    // Ignora falha de acesso ao storage
  }
}

interface LastAutoPrintInfo {
  originLabel: string;
  itemsCount: number;
  printedAt: string;
}

const KitchenQueue = ({
  embedded = false,
  onDataChanged,
}: KitchenQueueProps = {}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isDesktopBoardCapable = useMediaQuery(theme.breakpoints.up('lg'));
  const authRole = getStoredAuthUser()?.role;
  const canStepBack = authRole === 'KITCHEN' || authRole === 'ADMIN';

  const [items, setItems] = useState<KitchenQueueItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [originFilter, setOriginFilter] = useState<KitchenOriginFilter>('ALL');
  const [viewMode, setViewMode] = useState<KitchenViewMode>(() =>
    getStoredViewMode(),
  );
  const [updatingGroupKey, setUpdatingGroupKey] = useState<string | null>(null);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const [autoPrintEnabled, setAutoPrintEnabled] = useState<boolean>(() =>
    getStoredAutoPrintEnabled(),
  );
  const [paperWidth, setPaperWidth] = useState<ThermalPaperWidth>(() =>
    getThermalPaperWidth(),
  );
  const [printerSettingsOpen, setPrinterSettingsOpen] =
    useState<boolean>(false);
  const [lastAutoPrint, setLastAutoPrint] =
    useState<LastAutoPrintInfo | null>(null);

  const paperWidthRef = useRef<ThermalPaperWidth>(paperWidth);
  paperWidthRef.current = paperWidth;
  const autoPrintedItemIdsRef = useRef<Set<string>>(loadAutoPrintedItemIds());
  const pendingAutoPrintIdsRef = useRef<Set<string>>(new Set<string>());
  const autoPrintInFlightRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!successMessage) return undefined;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  const handleToggleAutoPrint = (nextEnabled?: boolean) => {
    setAutoPrintEnabled((prev) => {
      const value = typeof nextEnabled === 'boolean' ? nextEnabled : !prev;
      saveAutoPrintEnabled(value);
      return value;
    });
  };

  const handleChangePaperWidth = (nextWidth: ThermalPaperWidth) => {
    setPaperWidth(nextWidth);
    setThermalPaperWidth(nextWidth);
  };

  const handleChangeViewMode = (nextMode: KitchenViewMode) => {
    setViewMode(nextMode);
    saveViewMode(nextMode);
  };

  const flushPendingAutoPrintQueue = useCallback(async () => {
    if (autoPrintInFlightRef.current) return;
    if (pendingAutoPrintIdsRef.current.size === 0) return;

    autoPrintInFlightRef.current = true;
    try {
      while (pendingAutoPrintIdsRef.current.size > 0 && isMountedRef.current) {
        const targetIds = new Set(pendingAutoPrintIdsRef.current);
        pendingAutoPrintIdsRef.current.clear();

        const response =
          await axiosServices.get<KitchenQueueItem[]>('/orders/queue');
        if (!isMountedRef.current) return;

        const queueItems = response.data;
        setItems(queueItems);
        setNowMs(Date.now());

        const matchedNewItems = queueItems.filter(
          (item) =>
            targetIds.has(item.id) &&
            item.status === 'PENDING' &&
            !autoPrintedItemIdsRef.current.has(item.id),
        );

        if (matchedNewItems.length === 0) {
          continue;
        }

        // Marca os IDs antes de imprimir para impedir duplicidade em reconexões ou eventos simultâneos
        matchedNewItems.forEach((item) => {
          autoPrintedItemIdsRef.current.add(item.id);
        });
        persistAutoPrintedItemIds(autoPrintedItemIdsRef.current);

        const groupsByTab = new Map<string, KitchenQueueItem[]>();
        for (const item of matchedNewItems) {
          const list = groupsByTab.get(item.tabId);
          if (list) {
            list.push(item);
          } else {
            groupsByTab.set(item.tabId, [item]);
          }
        }

        for (const tabItems of groupsByTab.values()) {
          const firstItem = tabItems[0];
          const waiterNames = Array.from(
            new Set(
              tabItems
                .map((item) => item.waiter?.name)
                .filter((name): name is string => Boolean(name)),
            ),
          );
          const originLabel = formatKitchenOrigin({
            tabType: firstItem.tab.type,
            tableNumber: firstItem.tab.table ? firstItem.tab.table.number : null,
            customerName: firstItem.tab.customerName,
          });
          const oldestCreatedAt = tabItems.reduce(
            (oldest, current) =>
              new Date(current.createdAt).getTime() < new Date(oldest).getTime()
                ? current.createdAt
                : oldest,
            firstItem.createdAt,
          );
          const totalUnits = tabItems.reduce(
            (sum, current) => sum + current.quantity,
            0,
          );

          printThermalKitchenTicket({
            originLabel,
            tabType: firstItem.tab.type,
            customerName: firstItem.tab.customerName,
            customerPhone: firstItem.tab.customerPhone,
            createdAtIso: oldestCreatedAt,
            waiterNames,
            ticketKind: 'AUTO',
            paperWidth: paperWidthRef.current,
            items: tabItems.map((item) => ({
              quantity: item.quantity,
              name: item.product.name,
              notes: item.notes,
              categoryName: item.product.category.name,
            })),
          });

          setLastAutoPrint({
            originLabel,
            itemsCount: totalUnits,
            printedAt: new Date().toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          });
        }
      }
    } catch {
      // A sincronização normal da fila permanece operando mesmo em falha temporária de busca
    } finally {
      autoPrintInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!autoPrintEnabled) {
      pendingAutoPrintIdsRef.current.clear();
      return undefined;
    }

    const socket = connectSocket();
    if (!socket) return undefined;

    const unsubscribe = subscribeSocketEvent(
      socket,
      'orders:updated',
      ({ payload }) => {
        if (payload.action !== 'ADDED' || !payload.itemIds?.length) {
          return;
        }

        let hasUnseenItem = false;
        for (const itemId of payload.itemIds) {
          if (
            !autoPrintedItemIdsRef.current.has(itemId) &&
            !pendingAutoPrintIdsRef.current.has(itemId)
          ) {
            pendingAutoPrintIdsRef.current.add(itemId);
            hasUnseenItem = true;
          }
        }

        if (hasUnseenItem) {
          void flushPendingAutoPrintQueue();
        }
      },
    );

    return () => {
      unsubscribe();
    };
  }, [autoPrintEnabled, flushPendingAutoPrintQueue]);

  const handleCopyKioskCommand = async (command: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(command);
      setSuccessMessage('Comando de modo Kiosk copiado para a área de transferência!');
    } catch {
      setErrorMessage('Não foi possível copiar o comando automaticamente.');
    }
  };

  const wakeLockSupported =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as unknown as NavigatorWithWakeLock).wakeLock);
  const [wakeLockEnabled, setWakeLockEnabled] = useState<boolean>(true);
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(false);
  const wakeLockRef = useRef<ScreenWakeLockSentinel | null>(null);

  const releaseWakeLock = useCallback(async () => {
    const current = wakeLockRef.current;
    wakeLockRef.current = null;
    setWakeLockActive(false);
    if (current && !current.released) {
      try {
        await current.release();
      } catch {
        // Ignora erro caso já tenha sido liberado pelo navegador
      }
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (!wakeLockSupported) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }
    if (wakeLockRef.current && !wakeLockRef.current.released) {
      setWakeLockActive(true);
      return;
    }

    try {
      const sentinel = await (
        navigator as unknown as NavigatorWithWakeLock
      ).wakeLock?.request('screen');
      if (!sentinel) return;

      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener('release', () => {
        if (wakeLockRef.current === sentinel) {
          wakeLockRef.current = null;
          setWakeLockActive(false);
        }
      });
    } catch {
      setWakeLockActive(false);
    }
  }, [wakeLockSupported]);

  useEffect(() => {
    if (!wakeLockSupported || !wakeLockEnabled) {
      void releaseWakeLock();
      return undefined;
    }

    void requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseWakeLock();
    };
  }, [wakeLockSupported, wakeLockEnabled, requestWakeLock, releaseWakeLock]);

  const handleToggleWakeLock = () => {
    setWakeLockEnabled((prev) => !prev);
  };

  const fetchQueue = useCallback(async () => {
    try {
      const response =
        await axiosServices.get<KitchenQueueItem[]>('/orders/queue');
      setItems(response.data);
      setNowMs(Date.now());
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar a fila da cozinha.',
      );
    }
  }, []);

  useEffect(() => {
    void fetchQueue();
  }, [fetchQueue]);

  useRealtimeSync(['orders:updated', 'tabs:updated'], fetchQueue);

  useEffect(() => {
    if (items.length === 0) return undefined;
    const clockInterval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(clockInterval);
  }, [items.length]);

  const handleUpdateGroupStatus = useCallback(
    async (
      group: KitchenOrderGroup,
      nextStatus: 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED',
    ) => {
      setErrorMessage(null);
      setSuccessMessage(null);
      setUpdatingGroupKey(group.groupKey);

      try {
        await axiosServices.patch<KitchenQueueItem[]>(
          '/orders/items/status/batch',
          {
            itemIds: group.items.map((item) => item.id),
            status: nextStatus,
          },
        );

        const originLabel = formatKitchenOrigin(group);
        const itemsSummary = group.items
          .map((item) => `${item.quantity}x ${item.product.name}`)
          .join(', ');

        if (nextStatus === 'PENDING') {
          setSuccessMessage(`Voltou para a fila (${originLabel}).`);
        } else if (nextStatus === 'PREPARING') {
          setSuccessMessage(
            `Preparo iniciado (${originLabel}): ${itemsSummary}.`,
          );
        } else if (nextStatus === 'READY') {
          setSuccessMessage(`Pedido PRONTO (${originLabel}): ${itemsSummary}.`);
        } else if (nextStatus === 'DELIVERED') {
          setSuccessMessage(
            `Pedido retirado (${originLabel}): ${itemsSummary}.`,
          );
        }

        await fetchQueue();
        onDataChanged?.();
      } catch (err) {
        const apiError = err as { message?: string; statusCode?: number };
        if (apiError?.statusCode === 409) {
          await fetchQueue();
          onDataChanged?.();
          setSuccessMessage(
            'Este pedido já foi atualizado por outro dispositivo.',
          );
        } else {
          setErrorMessage(
            apiError?.message || 'Erro ao atualizar status do pedido.',
          );
        }
      } finally {
        setUpdatingGroupKey(null);
      }
    },
    [fetchQueue, onDataChanged],
  );

  const handleUpdateSingleItemStatus = useCallback(
    async (
      item: KitchenQueueItem,
      originLabel: string,
      nextStatus: 'PREPARING' | 'READY' | 'DELIVERED',
    ) => {
      setErrorMessage(null);
      setSuccessMessage(null);
      setUpdatingItemId(item.id);

      try {
        await axiosServices.patch<KitchenQueueItem>(
          `/orders/items/${item.id}/status`,
          { status: nextStatus },
        );
        const label =
          nextStatus === 'PREPARING'
            ? 'em preparo'
            : nextStatus === 'READY'
              ? 'PRONTO'
              : 'retirado';
        setSuccessMessage(
          `${item.quantity}x ${item.product.name} (${originLabel}) marcado como ${label}.`,
        );
        await fetchQueue();
        onDataChanged?.();
      } catch (err) {
        const apiError = err as { message?: string; statusCode?: number };
        if (apiError?.statusCode === 409) {
          await fetchQueue();
          onDataChanged?.();
          setSuccessMessage(
            'Este item já foi atualizado por outro dispositivo.',
          );
        } else {
          setErrorMessage(
            apiError?.message || 'Erro ao atualizar status do item.',
          );
        }
      } finally {
        setUpdatingItemId(null);
      }
    },
    [fetchQueue, onDataChanged],
  );

  const handlePrintGroup = useCallback(
    (group: KitchenOrderGroup, originLabel: string) => {
      const alreadyPrinted =
        group.status !== 'PENDING' ||
        group.items.every((item) => autoPrintedItemIdsRef.current.has(item.id));
      printThermalKitchenTicket({
        originLabel,
        tabType: group.tabType,
        customerName: group.customerName,
        customerPhone: group.customerPhone,
        createdAtIso: group.oldestCreatedAt,
        waiterNames: group.waiterNames,
        statusLabel: STATUS_LABEL[group.status],
        ticketKind: alreadyPrinted ? 'REPRINT' : 'NEW',
        paperWidth,
        items: group.items.map((item) => ({
          quantity: item.quantity,
          name: item.product.name,
          notes: item.notes,
          categoryName: item.product.category.name,
        })),
      });
    },
    [paperWidth],
  );

  const groupedOrders = useMemo(() => groupKitchenItems(items), [items]);

  const originFilteredGroups = useMemo(
    () =>
      originFilter === 'ALL'
        ? groupedOrders
        : groupedOrders.filter((group) => group.tabType === originFilter),
    [groupedOrders, originFilter],
  );

  const pendingGroups = useMemo(
    () => originFilteredGroups.filter((group) => group.status === 'PENDING'),
    [originFilteredGroups],
  );
  const preparingGroups = useMemo(
    () => originFilteredGroups.filter((group) => group.status === 'PREPARING'),
    [originFilteredGroups],
  );
  const readyGroups = useMemo(
    () => originFilteredGroups.filter((group) => group.status === 'READY'),
    [originFilteredGroups],
  );

  const lateActiveCount = useMemo(
    () =>
      originFilteredGroups.filter(
        (group) =>
          group.status !== 'READY' &&
          getElapsedInfo(group.oldestCreatedAt, nowMs).severity === 'urgent',
      ).length,
    [originFilteredGroups, nowMs],
  );

  const takeoutGroupsCount = groupedOrders.filter(
    (g) => g.tabType === 'TAKEOUT',
  ).length;
  const counterGroupsCount = groupedOrders.filter(
    (g) => g.tabType === 'COUNTER',
  ).length;
  const tableGroupsCount = groupedOrders.filter(
    (g) => g.tabType === 'TABLE',
  ).length;

  const filteredGroups = useMemo(
    () =>
      statusFilter === 'ALL'
        ? originFilteredGroups
        : originFilteredGroups.filter((group) => group.status === statusFilter),
    [originFilteredGroups, statusFilter],
  );

  const showBoardView =
    viewMode === 'board' && statusFilter === 'ALL' && isDesktopBoardCapable;

  const boardColumns: Array<{
    status: ActiveKitchenStatus;
    title: string;
    subtitle: string;
    color: string;
    icon: typeof IconChefHat;
    groups: KitchenOrderGroup[];
  }> = [
    {
      status: 'PENDING',
      title: '1. Na Fila',
      subtitle: 'Aguardando início',
      color: theme.palette.operational.orderPending,
      icon: IconChefHat,
      groups: pendingGroups,
    },
    {
      status: 'PREPARING',
      title: '2. Em Preparo',
      subtitle: 'No fogo / montagem',
      color: theme.palette.operational.orderPreparing,
      icon: IconFlame,
      groups: preparingGroups,
    },
    {
      status: 'READY',
      title: '3. Prontos',
      subtitle: 'Aguardando retirada',
      color: theme.palette.operational.orderReady,
      icon: IconBellRinging,
      groups: readyGroups,
    },
  ];

  const content = (
    <DashboardCard
      title="Fila da Cozinha (KDS)"
      subtitle="Apenas itens configurados para preparo na cozinha chegam aqui — por ordem de chegada"
      action={
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Tooltip
            title={
              autoPrintEnabled
                ? 'Impressão automática ATIVADA para novos pedidos lançados pelo garçom'
                : 'Ativar impressão automática na impressora térmica ao receber novos pedidos'
            }
          >
            <Button
              variant={autoPrintEnabled ? 'contained' : 'outlined'}
              color={autoPrintEnabled ? 'primary' : 'inherit'}
              size="small"
              startIcon={
                autoPrintEnabled ? (
                  <IconPrinter size={16} />
                ) : (
                  <IconPrinterOff size={16} />
                )
              }
              onClick={() => handleToggleAutoPrint()}
              sx={{ minHeight: 36, fontWeight: 700 }}
            >
              {autoPrintEnabled
                ? `Auto-Impressão (${paperWidth})`
                : 'Auto-Impressão'}
            </Button>
          </Tooltip>
          <Tooltip title="Configurar impressora térmica (58mm/80mm, teste e modo Kiosk)">
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<IconSettings size={16} />}
              onClick={() => setPrinterSettingsOpen(true)}
              sx={{ minHeight: 36, fontWeight: 700 }}
            >
              Impressora
            </Button>
          </Tooltip>
          {wakeLockSupported ? (
            <Tooltip
              title={
                wakeLockActive
                  ? 'A tela da TV/tablet permanecerá ligada sem apagar'
                  : 'Clique para impedir o bloqueio automático da tela'
              }
            >
              <Button
                variant={wakeLockActive ? 'contained' : 'outlined'}
                color={wakeLockActive ? 'success' : 'inherit'}
                size="small"
                startIcon={
                  wakeLockActive ? (
                    <IconSun size={16} />
                  ) : (
                    <IconSunOff size={16} />
                  )
                }
                onClick={handleToggleWakeLock}
                sx={{ minHeight: 36, fontWeight: 700 }}
              >
                {wakeLockActive ? 'Tela Ativa' : 'Tela Normal'}
              </Button>
            </Tooltip>
          ) : null}
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconRefresh size={16} />}
            onClick={() => void fetchQueue()}
            sx={{ minHeight: 36 }}
          >
            Atualizar
          </Button>
        </Stack>
      }
    >
      <Box>
        {autoPrintEnabled ? (
          <Alert
            severity="info"
            icon={<IconPrinter size={18} />}
            sx={{ mb: 2, alignItems: 'center' }}
            action={
              <Stack direction="row" spacing={1}>
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => printThermalKitchenTestTicket(paperWidth)}
                  sx={{ fontWeight: 700 }}
                >
                  Testar
                </Button>
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => setPrinterSettingsOpen(true)}
                  sx={{ fontWeight: 700 }}
                >
                  Modo Kiosk
                </Button>
              </Stack>
            }
          >
            <strong>Impressão automática ativa ({paperWidth})</strong> — somente
            itens recém-lançados para a cozinha serão impressos automaticamente.
            {lastAutoPrint
              ? ` Última via: ${lastAutoPrint.originLabel} (${lastAutoPrint.itemsCount} un.) às ${lastAutoPrint.printedAt}.`
              : ' Mantenha ativa em apenas 1 computador da cozinha.'}
          </Alert>
        ) : null}

        {errorMessage ? (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
            onClose={() => setErrorMessage(null)}
          >
            {errorMessage}
          </Alert>
        ) : null}

        {successMessage ? (
          <Alert
            severity="success"
            sx={{ mb: 2 }}
            onClose={() => setSuccessMessage(null)}
          >
            {successMessage}
          </Alert>
        ) : null}

        {/* Barra única e enxuta de filtros de etapa, origem e modo de visualização */}
        <Paper
          variant="outlined"
          sx={{
            p: 1.25,
            mb: 2.25,
            borderRadius: 2,
            bgcolor: isDark
              ? 'rgba(255,255,255,0.02)'
              : 'rgba(15,23,42,0.02)',
          }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', md: 'center' }}
            spacing={1.25}
          >
            {/* Contadores / Filtros de Etapa */}
            <Stack
              direction="row"
              spacing={0.85}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <Chip
                label={`Todos (${originFilteredGroups.length})`}
                color={statusFilter === 'ALL' ? 'primary' : 'default'}
                variant={statusFilter === 'ALL' ? 'filled' : 'outlined'}
                onClick={() => setStatusFilter('ALL')}
                sx={{ fontWeight: 800, height: 34 }}
              />
              <Chip
                icon={<IconChefHat size={15} />}
                label={`Na Fila (${pendingGroups.length})`}
                color={statusFilter === 'PENDING' ? 'warning' : 'default'}
                variant={statusFilter === 'PENDING' ? 'filled' : 'outlined'}
                onClick={() =>
                  setStatusFilter((prev) =>
                    prev === 'PENDING' ? 'ALL' : 'PENDING',
                  )
                }
                sx={{
                  fontWeight: 800,
                  height: 34,
                  ...(statusFilter !== 'PENDING' && pendingGroups.length > 0
                    ? {
                        borderColor: theme.palette.operational.orderPending,
                        color: theme.palette.operational.orderPending,
                      }
                    : {}),
                }}
              />
              <Chip
                icon={<IconFlame size={15} />}
                label={`Preparando (${preparingGroups.length})`}
                color={statusFilter === 'PREPARING' ? 'info' : 'default'}
                variant={statusFilter === 'PREPARING' ? 'filled' : 'outlined'}
                onClick={() =>
                  setStatusFilter((prev) =>
                    prev === 'PREPARING' ? 'ALL' : 'PREPARING',
                  )
                }
                sx={{
                  fontWeight: 800,
                  height: 34,
                  ...(statusFilter !== 'PREPARING' && preparingGroups.length > 0
                    ? {
                        borderColor: theme.palette.operational.orderPreparing,
                        color: theme.palette.operational.orderPreparing,
                      }
                    : {}),
                }}
              />
              <Chip
                icon={<IconBellRinging size={15} />}
                label={`Prontos (${readyGroups.length})`}
                color={statusFilter === 'READY' ? 'success' : 'default'}
                variant={statusFilter === 'READY' ? 'filled' : 'outlined'}
                onClick={() =>
                  setStatusFilter((prev) =>
                    prev === 'READY' ? 'ALL' : 'READY',
                  )
                }
                sx={{
                  fontWeight: 800,
                  height: 34,
                  ...(statusFilter !== 'READY' && readyGroups.length > 0
                    ? {
                        borderColor: theme.palette.operational.orderReady,
                        color: theme.palette.operational.orderReady,
                      }
                    : {}),
                }}
              />
              {lateActiveCount > 0 ? (
                <Chip
                  size="small"
                  color="error"
                  icon={<IconAlertTriangle size={14} />}
                  label={`${lateActiveCount} atrasado${lateActiveCount > 1 ? 's' : ''}`}
                  sx={{ fontWeight: 800, height: 28 }}
                />
              ) : null}
            </Stack>

            {/* Origens + Alternador Quadro (Kanban) / Grade */}
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              justifyContent="space-between"
              flexWrap="wrap"
              useFlexGap
            >
              {takeoutGroupsCount > 0 || counterGroupsCount > 0 ? (
                <Stack
                  direction="row"
                  spacing={0.65}
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                >
                  <Chip
                    size="small"
                    variant={originFilter === 'ALL' ? 'filled' : 'outlined'}
                    color={originFilter === 'ALL' ? 'primary' : 'default'}
                    label={`Todas (${groupedOrders.length})`}
                    onClick={() => setOriginFilter('ALL')}
                    sx={{ fontWeight: 700 }}
                  />
                  <Chip
                    size="small"
                    variant={originFilter === 'TABLE' ? 'filled' : 'outlined'}
                    color={originFilter === 'TABLE' ? 'primary' : 'default'}
                    label={`Mesa (${tableGroupsCount})`}
                    onClick={() => setOriginFilter('TABLE')}
                    sx={{ fontWeight: 700 }}
                  />
                  <Chip
                    size="small"
                    variant={originFilter === 'TAKEOUT' ? 'filled' : 'outlined'}
                    icon={
                      <IconPackage
                        size={13}
                        color={
                          originFilter === 'TAKEOUT'
                            ? '#fff'
                            : theme.palette.operational.takeoutTab
                        }
                      />
                    }
                    label={`Viagem (${takeoutGroupsCount})`}
                    onClick={() => setOriginFilter('TAKEOUT')}
                    sx={{
                      fontWeight: 800,
                      ...(originFilter === 'TAKEOUT'
                        ? {
                            bgcolor: theme.palette.operational.takeoutTab,
                            color: '#fff',
                          }
                        : {
                            borderColor: theme.palette.operational.takeoutTab,
                            color: theme.palette.operational.takeoutTab,
                          }),
                    }}
                  />
                  {counterGroupsCount > 0 ? (
                    <Chip
                      size="small"
                      variant={
                        originFilter === 'COUNTER' ? 'filled' : 'outlined'
                      }
                      color={
                        originFilter === 'COUNTER' ? 'secondary' : 'default'
                      }
                      label={`Balcão (${counterGroupsCount})`}
                      onClick={() => setOriginFilter('COUNTER')}
                      sx={{ fontWeight: 700 }}
                    />
                  ) : null}
                </Stack>
              ) : null}

              {isDesktopBoardCapable && statusFilter === 'ALL' ? (
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  value={viewMode}
                  onChange={(_event, value: KitchenViewMode | null) => {
                    if (value) handleChangeViewMode(value);
                  }}
                >
                  <ToggleButton value="board" sx={{ px: 1.25, py: 0.5, gap: 0.5, fontWeight: 700 }}>
                    <IconLayoutColumns size={16} />
                    <span>Quadro</span>
                  </ToggleButton>
                  <ToggleButton value="grid" sx={{ px: 1.25, py: 0.5, gap: 0.5, fontWeight: 700 }}>
                    <IconLayoutGrid size={16} />
                    <span>Grade</span>
                  </ToggleButton>
                </ToggleButtonGroup>
              ) : null}
            </Stack>
          </Stack>
        </Paper>

        {/* Estado vazio */}
        {filteredGroups.length === 0 ? (
          <Paper
            variant="outlined"
            sx={{ p: 5, textAlign: 'center', borderRadius: 2.5 }}
          >
            <IconToolsKitchen2
              size={44}
              color={theme.palette.operational.neutralMuted}
            />
            <Typography variant="h6" fontWeight={700} mt={1}>
              Nenhum pedido neste filtro no momento
            </Typography>
            <Typography variant="body2" color="textSecondary" mt={0.5}>
              Itens configurados como <strong>Vai p/ Cozinha</strong> aparecerão
              aqui em tempo real; itens de <strong>Entrega Direta</strong> não
              poluem esta fila.
            </Typography>
          </Paper>
        ) : showBoardView ? (
          /* Visualização em Quadro (Kanban 3 Colunas por Etapa) */
          <Grid container spacing={2} alignItems="flex-start">
            {boardColumns.map((column) => {
              const ColumnIcon = column.icon;
              return (
                <Grid item xs={12} lg={4} key={column.status}>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 1.5,
                      borderRadius: 2.5,
                      bgcolor: isDark
                        ? 'rgba(255,255,255,0.015)'
                        : 'rgba(15,23,42,0.02)',
                      borderColor: alpha(column.color, isDark ? 0.3 : 0.25),
                      minHeight: 240,
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      mb={1.5}
                      pb={1}
                      sx={{
                        borderBottom: `2px solid ${alpha(column.color, 0.45)}`,
                      }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Box
                          sx={{
                            width: 30,
                            height: 30,
                            borderRadius: 1.5,
                            bgcolor: alpha(column.color, isDark ? 0.24 : 0.14),
                            color: column.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <ColumnIcon size={17} />
                        </Box>
                        <Box>
                          <Typography
                            variant="subtitle2"
                            fontWeight={800}
                            sx={{ lineHeight: 1.15 }}
                          >
                            {column.title}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontSize: '0.7rem' }}
                          >
                            {column.subtitle}
                          </Typography>
                        </Box>
                      </Stack>

                      <Chip
                        size="small"
                        label={column.groups.length}
                        sx={{
                          minWidth: 28,
                          height: 24,
                          fontWeight: 900,
                          bgcolor:
                            column.groups.length > 0
                              ? column.color
                              : 'action.hover',
                          color:
                            column.groups.length > 0
                              ? '#fff'
                              : 'text.secondary',
                        }}
                      />
                    </Stack>

                    {column.groups.length === 0 ? (
                      <Box py={5} textAlign="center">
                        <Typography variant="caption" color="text.secondary">
                          Nenhum pedido nesta etapa
                        </Typography>
                      </Box>
                    ) : (
                      <Stack spacing={1.5}>
                        {column.groups.map((group) => (
                          <KitchenOrderCard
                            key={group.groupKey}
                            group={group}
                            nowMs={nowMs}
                            paperWidth={paperWidth}
                            isUpdating={updatingGroupKey === group.groupKey}
                            updatingItemId={updatingItemId}
                            canStepBack={canStepBack}
                            onUpdateGroupStatus={handleUpdateGroupStatus}
                            onUpdateSingleItemStatus={
                              handleUpdateSingleItemStatus
                            }
                            onPrintGroup={handlePrintGroup}
                          />
                        ))}
                      </Stack>
                    )}
                  </Paper>
                </Grid>
              );
            })}
          </Grid>
        ) : (
          /* Visualização em Grade (Mobile/Tablet, filtro específico ou preferência Grade) */
          <Grid container spacing={2}>
            {filteredGroups.map((group) => (
              <Grid item xs={12} sm={6} md={4} key={group.groupKey}>
                <KitchenOrderCard
                  group={group}
                  nowMs={nowMs}
                  paperWidth={paperWidth}
                  isUpdating={updatingGroupKey === group.groupKey}
                  updatingItemId={updatingItemId}
                  canStepBack={canStepBack}
                  onUpdateGroupStatus={handleUpdateGroupStatus}
                  onUpdateSingleItemStatus={handleUpdateSingleItemStatus}
                  onPrintGroup={handlePrintGroup}
                />
              </Grid>
            ))}
          </Grid>
        )}
      </Box>
    </DashboardCard>
  );

  const kitchenUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/cozinha`
      : 'https://seu-dominio.com/cozinha';
  const windowsKioskCmd = `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk-printing ${kitchenUrl}`;
  const linuxKioskCmd = `google-chrome --kiosk-printing ${kitchenUrl}`;

  const printerSettingsDialog = (
    <Dialog
      open={printerSettingsOpen}
      onClose={() => setPrinterSettingsOpen(false)}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle fontWeight={800}>Impressora Térmica da Cozinha</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={autoPrintEnabled}
                  onChange={(e) => handleToggleAutoPrint(e.target.checked)}
                  color="primary"
                />
              }
              label={
                <Box>
                  <Typography variant="subtitle2" fontWeight={700}>
                    Impressão automática ao lançar pedido
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    Imprime automaticamente apenas os itens novos de cozinha
                    lançados pelo garçom ou caixa, sem repetir itens anteriores
                    nem bebidas de entrega direta.
                  </Typography>
                </Box>
              }
            />
            <Alert severity="warning" sx={{ mt: 1.5, py: 0.5 }}>
              Ative em <strong>apenas 1 dispositivo</strong> ligado à impressora
              térmica para evitar vias duplicadas.
            </Alert>
          </Paper>

          <Box>
            <Typography variant="subtitle2" fontWeight={700} mb={1}>
              Largura da bobina térmica
            </Typography>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
            >
              <ToggleButtonGroup
                exclusive
                size="small"
                value={paperWidth}
                onChange={(_event, value: ThermalPaperWidth | null) => {
                  if (value) handleChangePaperWidth(value);
                }}
              >
                <ToggleButton value="58mm" sx={{ fontWeight: 700, px: 2 }}>
                  Bobina 58mm
                </ToggleButton>
                <ToggleButton value="80mm" sx={{ fontWeight: 700, px: 2 }}>
                  Bobina 80mm
                </ToggleButton>
              </ToggleButtonGroup>

              <Button
                variant="outlined"
                startIcon={<IconPrinter size={16} />}
                onClick={() => printThermalKitchenTestTicket(paperWidth)}
                sx={{ fontWeight: 700 }}
              >
                Imprimir Via de Teste
              </Button>
            </Stack>
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" fontWeight={800} mb={0.75}>
              Impressão 100% silenciosa (Modo Kiosk)
            </Typography>
            <Typography variant="body2" color="textSecondary" mb={1.5}>
              Para sair direto na impressora térmica sem abrir a janela de
              confirmação do navegador: defina a térmica como{' '}
              <strong>impressora padrão</strong> do PC e abra o Chrome/Edge com
              a flag <code>--kiosk-printing</code>.
            </Typography>

            <Stack spacing={1.25}>
              <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 1.5 }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={0.5}
                >
                  <Typography variant="caption" fontWeight={800}>
                    Windows (Atalho do Chrome)
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<IconCopy size={14} />}
                    onClick={() => void handleCopyKioskCommand(windowsKioskCmd)}
                  >
                    Copiar
                  </Button>
                </Stack>
                <Typography
                  component="code"
                  variant="caption"
                  sx={{
                    display: 'block',
                    wordBreak: 'break-all',
                    fontFamily: 'monospace',
                    color: 'text.secondary',
                  }}
                >
                  {windowsKioskCmd}
                </Typography>
              </Paper>

              <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 1.5 }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={0.5}
                >
                  <Typography variant="caption" fontWeight={800}>
                    Linux
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<IconCopy size={14} />}
                    onClick={() => void handleCopyKioskCommand(linuxKioskCmd)}
                  >
                    Copiar
                  </Button>
                </Stack>
                <Typography
                  component="code"
                  variant="caption"
                  sx={{
                    display: 'block',
                    wordBreak: 'break-all',
                    fontFamily: 'monospace',
                    color: 'text.secondary',
                  }}
                >
                  {linuxKioskCmd}
                </Typography>
              </Paper>
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button
          onClick={() => setPrinterSettingsOpen(false)}
          variant="contained"
        >
          Fechar
        </Button>
      </DialogActions>
    </Dialog>
  );

  if (embedded) {
    return (
      <>
        {content}
        {printerSettingsDialog}
      </>
    );
  }

  return (
    <PageContainer
      title="Fila da Cozinha (KDS) | Produção"
      description="Painel de Pedidos da Cozinha em Tempo Real"
    >
      <Box>
        {content}
        {printerSettingsDialog}
      </Box>
    </PageContainer>
  );
};

export default KitchenQueue;
