import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  Paper,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconAlertTriangle,
  IconBellRinging,
  IconCheck,
  IconChefHat,
  IconClock,
  IconCopy,
  IconFlame,
  IconPackage,
  IconPrinter,
  IconPrinterOff,
  IconRefresh,
  IconSettings,
  IconSun,
  IconSunOff,
  IconToolsKitchen2,
  IconUser,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import { getStatusSurfaceStyle } from 'src/theme/tokens';
import axiosServices from 'src/utils/axios';
import { connectSocket, subscribeSocketEvent } from 'src/utils/socket';
import { formatTabOriginLabel, TabOriginType } from 'src/utils/tabOrigin';
import {
  getThermalPaperWidth,
  printThermalKitchenTestTicket,
  printThermalKitchenTicket,
  setThermalPaperWidth,
  ThermalPaperWidth,
} from 'src/utils/thermalPrinter';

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

type StatusFilter = 'ALL' | 'PENDING' | 'PREPARING' | 'READY';
type KitchenOriginFilter = 'ALL' | TabOriginType;

const STATUS_STYLE: Record<
  'PENDING' | 'PREPARING' | 'READY',
  {
    label: string;
    chipColor: 'warning' | 'info' | 'success';
    tokenKey: 'orderPending' | 'orderPreparing' | 'orderReady';
  }
> = {
  PENDING: {
    label: 'Novo / Na Fila',
    chipColor: 'warning',
    tokenKey: 'orderPending',
  },
  PREPARING: {
    label: 'Fazendo / Em Preparo',
    chipColor: 'info',
    tokenKey: 'orderPreparing',
  },
  READY: {
    label: 'Pronto (Aguardando Retirada)',
    chipColor: 'success',
    tokenKey: 'orderReady',
  },
};

function formatElapsedMinutes(createdAtIso: string, nowMs: number): {
  text: string;
  isLate: boolean;
} {
  const diffMin = Math.max(
    0,
    Math.floor((nowMs - new Date(createdAtIso).getTime()) / 60000),
  );
  if (diffMin < 1) {
    return { text: 'agora mesmo', isLate: false };
  }
  if (diffMin < 60) {
    return { text: `há ${diffMin} min`, isLate: diffMin >= 15 };
  }
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return {
    text: m > 0 ? `há ${h}h ${m}min` : `há ${h}h`,
    isLate: true,
  };
}

export function parseStructuredOrderNotes(notes: string | null): {
  addons: string[];
  observation: string | null;
} {
  if (!notes) {
    return { addons: [], observation: null };
  }
  const trimmed = notes.trim();
  if (!trimmed.startsWith('Adicionais: ')) {
    return { addons: [], observation: trimmed || null };
  }
  const obsSeparator = ' | Obs: ';
  const separatorIdx = trimmed.indexOf(obsSeparator);
  const addonsSegment =
    separatorIdx >= 0
      ? trimmed.slice('Adicionais: '.length, separatorIdx)
      : trimmed.slice('Adicionais: '.length);
  const observation =
    separatorIdx >= 0
      ? trimmed.slice(separatorIdx + obsSeparator.length).trim() || null
      : null;
  const addons = addonsSegment
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  return { addons, observation };
}

interface KitchenOrderGroup {
  groupKey: string;
  tabId: string;
  tabType: TabOriginType;
  tableNumber: number | null;
  customerName: string | null;
  customerPhone: string | null;
  status: 'PENDING' | 'PREPARING' | 'READY';
  items: KitchenQueueItem[];
  oldestCreatedAt: string;
  waiterNames: string[];
}

function formatKitchenOrigin(group: {
  tabType: TabOriginType;
  tableNumber: number | null;
  customerName: string | null;
}): string {
  return formatTabOriginLabel({
    type: group.tabType,
    tableNumber: group.tableNumber,
    customerName: group.customerName,
    uppercasePrefix: true,
  });
}

function groupKitchenItems(items: KitchenQueueItem[]): KitchenOrderGroup[] {
  const groupsMap = new Map<string, KitchenOrderGroup>();

  for (const item of items) {
    const statusKey: 'PENDING' | 'PREPARING' | 'READY' =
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
  const pendingSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.orderPending,
  );
  const preparingSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.orderPreparing,
  );
  const readySurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.orderReady,
  );
  const urgentSurface = getStatusSurfaceStyle(theme, theme.palette.error.main);
  const takeoutSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.takeoutTab,
  );
  const [items, setItems] = useState<KitchenQueueItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [originFilter, setOriginFilter] = useState<KitchenOriginFilter>('ALL');
  const [updatingGroupKey, setUpdatingGroupKey] = useState<string | null>(null);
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
    fetchQueue();
  }, [fetchQueue]);

  useRealtimeSync(['orders:updated', 'tabs:updated'], fetchQueue);

  useEffect(() => {
    if (items.length === 0) return undefined;
    const clockInterval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(clockInterval);
  }, [items.length]);

  const handleUpdateGroupStatus = async (
    group: KitchenOrderGroup,
    nextStatus: 'PREPARING' | 'READY' | 'DELIVERED',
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

      if (nextStatus === 'PREPARING') {
        setSuccessMessage(
          `Iniciado preparo (${originLabel}): ${itemsSummary}.`,
        );
      } else if (nextStatus === 'READY') {
        setSuccessMessage(
          `Pedido PRONTO (${originLabel}): ${itemsSummary}.`,
        );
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
  };

  const groupedOrders = groupKitchenItems(items);
  const pendingGroups = groupedOrders.filter((g) => g.status === 'PENDING');
  const preparingGroups = groupedOrders.filter((g) => g.status === 'PREPARING');
  const readyGroups = groupedOrders.filter((g) => g.status === 'READY');
  const takeoutGroupsCount = groupedOrders.filter(
    (g) => g.tabType === 'TAKEOUT',
  ).length;
  const counterGroupsCount = groupedOrders.filter(
    (g) => g.tabType === 'COUNTER',
  ).length;
  const tableGroupsCount = groupedOrders.filter(
    (g) => g.tabType === 'TABLE',
  ).length;

  const filteredGroups = groupedOrders.filter((g) => {
    if (statusFilter !== 'ALL' && g.status !== statusFilter) return false;
    if (originFilter !== 'ALL' && g.tabType !== originFilter) return false;
    return true;
  });

  const content = (
    <DashboardCard
      title="Fila da Cozinha (KDS)"
      subtitle="Veja os pedidos por ordem de chegada, inicie o preparo e avise o garçom quando estiver pronto"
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
              sx={{ minHeight: 38, fontWeight: 700 }}
            >
              {autoPrintEnabled ? `Auto-Impressão (${paperWidth})` : 'Auto-Impressão'}
            </Button>
          </Tooltip>
          <Tooltip title="Configurar impressora térmica (58mm/80mm, teste e modo Kiosk)">
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<IconSettings size={16} />}
              onClick={() => setPrinterSettingsOpen(true)}
              sx={{ minHeight: 38, fontWeight: 700 }}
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
                sx={{ minHeight: 38, fontWeight: 700 }}
              >
                {wakeLockActive ? 'Tela Ativa' : 'Tela Normal'}
              </Button>
            </Tooltip>
          ) : null}
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconRefresh size={16} />}
            onClick={fetchQueue}
            sx={{ minHeight: 38 }}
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
              itens recém-lançados serão impressos automaticamente.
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

          {/* Resumo Rápido da Cozinha */}
          <Grid container spacing={2} mb={2.5}>
            <Grid item xs={12} sm={4}>
              <Paper
                variant="outlined"
                onClick={() => setStatusFilter('PENDING')}
                sx={{
                  p: 2,
                  cursor: 'pointer',
                  borderColor:
                    statusFilter === 'PENDING'
                      ? pendingSurface.accentColor
                      : pendingSurface.borderColor,
                  borderLeft: `6px solid ${pendingSurface.accentColor}`,
                  bgcolor:
                    statusFilter === 'PENDING'
                      ? pendingSurface.activeBackgroundColor
                      : pendingSurface.backgroundColor,
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Box>
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      fontWeight={700}
                    >
                      1. NA FILA (PARA FAZER)
                    </Typography>
                    <Typography
                      variant="h4"
                      fontWeight={800}
                      color="warning.main"
                    >
                      {pendingGroups.length}
                    </Typography>
                  </Box>
                  <IconChefHat size={32} color={pendingSurface.accentColor} />
                </Stack>
              </Paper>
            </Grid>

            <Grid item xs={12} sm={4}>
              <Paper
                variant="outlined"
                onClick={() => setStatusFilter('PREPARING')}
                sx={{
                  p: 2,
                  cursor: 'pointer',
                  borderColor:
                    statusFilter === 'PREPARING'
                      ? preparingSurface.accentColor
                      : preparingSurface.borderColor,
                  borderLeft: `6px solid ${preparingSurface.accentColor}`,
                  bgcolor:
                    statusFilter === 'PREPARING'
                      ? preparingSurface.activeBackgroundColor
                      : preparingSurface.backgroundColor,
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Box>
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      fontWeight={700}
                    >
                      2. FAZENDO (EM PREPARO)
                    </Typography>
                    <Typography variant="h4" fontWeight={800} color="info.main">
                      {preparingGroups.length}
                    </Typography>
                  </Box>
                  <IconFlame size={32} color={preparingSurface.accentColor} />
                </Stack>
              </Paper>
            </Grid>

            <Grid item xs={12} sm={4}>
              <Paper
                variant="outlined"
                onClick={() => setStatusFilter('READY')}
                sx={{
                  p: 2,
                  cursor: 'pointer',
                  borderColor:
                    statusFilter === 'READY'
                      ? readySurface.accentColor
                      : readySurface.borderColor,
                  borderLeft: `6px solid ${readySurface.accentColor}`,
                  bgcolor:
                    statusFilter === 'READY'
                      ? readySurface.activeBackgroundColor
                      : readySurface.backgroundColor,
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Box>
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      fontWeight={700}
                    >
                      3. PRONTOS (AGUARDANDO GARÇOM)
                    </Typography>
                    <Typography
                      variant="h4"
                      fontWeight={800}
                      color="success.main"
                    >
                      {readyGroups.length}
                    </Typography>
                  </Box>
                  <IconBellRinging size={32} color={readySurface.accentColor} />
                </Stack>
              </Paper>
            </Grid>
          </Grid>

          {/* Filtros em Chips */}
          <Stack spacing={1.25} mb={2.5}>
            <Stack
              direction="row"
              spacing={1}
              flexWrap="wrap"
              useFlexGap
            >
              <Chip
                label={`Todos na Cozinha (${groupedOrders.length})`}
                color={statusFilter === 'ALL' ? 'primary' : 'default'}
                onClick={() => setStatusFilter('ALL')}
                sx={{ fontWeight: 700, height: 36 }}
              />
              <Chip
                label={`Na Fila (${pendingGroups.length})`}
                color={statusFilter === 'PENDING' ? 'warning' : 'default'}
                onClick={() => setStatusFilter('PENDING')}
                sx={{ fontWeight: 700, height: 36 }}
              />
              <Chip
                label={`Fazendo (${preparingGroups.length})`}
                color={statusFilter === 'PREPARING' ? 'info' : 'default'}
                onClick={() => setStatusFilter('PREPARING')}
                sx={{ fontWeight: 700, height: 36 }}
              />
              <Chip
                label={`Prontos (${readyGroups.length})`}
                color={statusFilter === 'READY' ? 'success' : 'default'}
                onClick={() => setStatusFilter('READY')}
                sx={{ fontWeight: 700, height: 36 }}
              />
            </Stack>

            {takeoutGroupsCount > 0 || counterGroupsCount > 0 ? (
              <Stack
                direction="row"
                spacing={0.75}
                flexWrap="wrap"
                alignItems="center"
                useFlexGap
              >
                <Typography
                  variant="caption"
                  color="textSecondary"
                  fontWeight={700}
                  sx={{ mr: 0.5 }}
                >
                  Origem:
                </Typography>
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
                      size={14}
                      color={
                        originFilter === 'TAKEOUT'
                          ? '#fff'
                          : theme.palette.operational.takeoutTab
                      }
                    />
                  }
                  label={`Retirada (${takeoutGroupsCount})`}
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
                <Chip
                  size="small"
                  variant={originFilter === 'COUNTER' ? 'filled' : 'outlined'}
                  color={originFilter === 'COUNTER' ? 'secondary' : 'default'}
                  label={`Balcão (${counterGroupsCount})`}
                  onClick={() => setOriginFilter('COUNTER')}
                  sx={{ fontWeight: 700 }}
                />
              </Stack>
            ) : null}
          </Stack>

          {/* Lista de Cards de Pedidos Agrupados por Mesa / Origem */}
          {filteredGroups.length === 0 ? (
            <Paper
              variant="outlined"
              sx={{ p: 5, textAlign: 'center', borderRadius: 2 }}
            >
              <IconToolsKitchen2
                size={44}
                color={theme.palette.operational.neutralMuted}
              />
              <Typography variant="h6" fontWeight={700} mt={1}>
                Nenhum pedido neste filtro no momento
              </Typography>
              <Typography variant="body2" color="textSecondary" mt={0.5}>
                Assim que novos itens forem lançados nas mesas, balcão ou
                retirada, eles aparecerão aqui automaticamente.
              </Typography>
            </Paper>
          ) : (
            <Grid container spacing={2}>
              {filteredGroups.map((group) => {
                const style = STATUS_STYLE[group.status];
                const cardSurface = getStatusSurfaceStyle(
                  theme,
                  theme.palette.operational[style.tokenKey],
                );
                const elapsed = formatElapsedMinutes(
                  group.oldestCreatedAt,
                  nowMs,
                );
                const isUpdating = updatingGroupKey === group.groupKey;
                const originLabel = formatKitchenOrigin(group);
                const isCounterOrder = group.tabType === 'COUNTER';
                const isTakeoutOrder = group.tabType === 'TAKEOUT';
                const totalUnits = group.items.reduce(
                  (sum, item) => sum + item.quantity,
                  0,
                );

                return (
                  <Grid item xs={12} sm={6} md={4} key={group.groupKey}>
                    <Card
                      variant="outlined"
                      sx={{
                        p: 0,
                        borderColor: isTakeoutOrder
                          ? takeoutSurface.accentColor
                          : cardSurface.borderColor,
                        borderTop: `6px solid ${cardSurface.accentColor}`,
                        bgcolor: cardSurface.backgroundColor,
                        height: '100%',
                        borderRadius: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <CardContent sx={{ p: 2 }}>
                        {/* Tarja de destaque PARA VIAGEM / EMBALAR */}
                        {isTakeoutOrder ? (
                          <Paper
                            elevation={0}
                            sx={{
                              px: 1.25,
                              py: 0.6,
                              mb: 1.25,
                              borderRadius: 1.5,
                              bgcolor: theme.palette.operational.takeoutTab,
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 1,
                            }}
                          >
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              <IconPackage size={16} color="#fff" />
                              <Typography
                                variant="caption"
                                fontWeight={900}
                                sx={{ letterSpacing: 0.5, color: '#fff' }}
                              >
                                PARA VIAGEM — EMBALAR
                              </Typography>
                            </Stack>
                            {group.customerPhone ? (
                              <Typography
                                variant="caption"
                                fontWeight={700}
                                sx={{ color: 'rgba(255,255,255,0.9)' }}
                              >
                                {group.customerPhone}
                              </Typography>
                            ) : null}
                          </Paper>
                        ) : null}

                        {/* Cabeçalho: Mesa/Balcão/Retirada + Status + Imprimir Ticket */}
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          spacing={1}
                          mb={1}
                        >
                          <Stack
                            direction="row"
                            spacing={1}
                            alignItems="center"
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Chip
                              label={originLabel}
                              color={
                                isTakeoutOrder
                                  ? 'default'
                                  : isCounterOrder
                                    ? 'secondary'
                                    : 'primary'
                              }
                              sx={{
                                fontWeight: 900,
                                fontSize: '0.95rem',
                                height: 30,
                                ...(isTakeoutOrder
                                  ? {
                                      bgcolor:
                                        theme.palette.operational.takeoutTab,
                                      color: '#fff',
                                    }
                                  : {}),
                              }}
                            />
                            {group.items.length > 1 ? (
                              <Chip
                                size="small"
                                variant="outlined"
                                label={`${totalUnits} itens`}
                                sx={{ fontWeight: 700 }}
                              />
                            ) : null}
                          </Stack>

                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <Tooltip title={`Imprimir / Reimprimir via da cozinha (${paperWidth})`}>
                              <IconButton
                                size="small"
                                color="primary"
                                aria-label="Imprimir via da cozinha"
                                onClick={() => {
                                  const alreadyPrinted =
                                    group.status !== 'PENDING' ||
                                    group.items.every((item) =>
                                      autoPrintedItemIdsRef.current.has(item.id),
                                    );
                                  printThermalKitchenTicket({
                                    originLabel,
                                    tabType: group.tabType,
                                    customerName: group.customerName,
                                    customerPhone: group.customerPhone,
                                    createdAtIso: group.oldestCreatedAt,
                                    waiterNames: group.waiterNames,
                                    statusLabel: style.label,
                                    ticketKind: alreadyPrinted ? 'REPRINT' : 'NEW',
                                    paperWidth,
                                    items: group.items.map((item) => ({
                                      quantity: item.quantity,
                                      name: item.product.name,
                                      notes: item.notes,
                                      categoryName: item.product.category.name,
                                    })),
                                  });
                                }}
                              >
                                <IconPrinter size={18} />
                              </IconButton>
                            </Tooltip>
                            <Chip
                              size="small"
                              color={style.chipColor}
                              label={style.label}
                              sx={{ fontWeight: 700 }}
                            />
                          </Stack>
                        </Stack>

                        <Divider sx={{ my: 1.25 }} />

                        {/* Lista de Itens do Pedido */}
                        <Stack spacing={1.5} mb={1.5}>
                          {group.items.map((item, idx) => {
                            const parsedNotes = parseStructuredOrderNotes(
                              item.notes,
                            );

                            return (
                              <Box key={item.id}>
                                {idx > 0 ? <Divider sx={{ mb: 1.5 }} /> : null}
                                <Typography
                                  variant="h5"
                                  fontWeight={900}
                                  sx={{ lineHeight: 1.25 }}
                                >
                                  {item.quantity}x {item.product.name}
                                </Typography>
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={item.product.category.name}
                                  sx={{ mt: 0.5, fontWeight: 600 }}
                                />

                                {parsedNotes.addons.length > 0 ? (
                                  <Stack
                                    direction="row"
                                    flexWrap="wrap"
                                    gap={0.75}
                                    mt={1}
                                  >
                                    {parsedNotes.addons.map(
                                      (addonLabel, addonIdx) => (
                                        <Chip
                                          key={`${item.id}-addon-${addonIdx}`}
                                          color="primary"
                                          variant="filled"
                                          label={addonLabel}
                                          sx={{
                                            fontWeight: 800,
                                            fontSize: '0.85rem',
                                            height: 28,
                                          }}
                                        />
                                      ),
                                    )}
                                  </Stack>
                                ) : null}

                                {parsedNotes.observation ? (
                                  <Paper
                                    variant="outlined"
                                    sx={{
                                      p: 1,
                                      mt: 1,
                                      bgcolor: urgentSurface.backgroundColor,
                                      borderColor: 'error.main',
                                      borderRadius: 1.5,
                                    }}
                                  >
                                    <Stack
                                      direction="row"
                                      spacing={0.75}
                                      alignItems="center"
                                    >
                                      <IconAlertTriangle
                                        size={18}
                                        color={theme.palette.error.main}
                                      />
                                      <Typography
                                        variant="subtitle2"
                                        fontWeight={800}
                                        color="error.main"
                                      >
                                        Obs: {parsedNotes.observation}
                                      </Typography>
                                    </Stack>
                                  </Paper>
                                ) : null}
                              </Box>
                            );
                          })}
                        </Stack>

                        {/* Metadados: Atendente e Tempo */}
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mt={1}
                        >
                          <Stack
                            direction="row"
                            spacing={0.5}
                            alignItems="center"
                          >
                            <IconUser size={15} />
                            <Typography variant="caption" fontWeight={600}>
                              {group.waiterNames.length > 0
                                ? `Atendente: ${group.waiterNames.join(', ')}`
                                : 'Atendente'}
                            </Typography>
                          </Stack>

                          <Stack
                            direction="row"
                            spacing={0.5}
                            alignItems="center"
                          >
                            <IconClock size={15} />
                            <Typography
                              variant="caption"
                              fontWeight={800}
                              color={
                                elapsed.isLate ? 'error.main' : 'textSecondary'
                              }
                            >
                              {elapsed.text} (
                              {new Date(
                                group.oldestCreatedAt,
                              ).toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                              )
                            </Typography>
                          </Stack>
                        </Stack>

                        <Divider sx={{ my: 1.5 }} />

                        {/* Botões de Ação da Cozinha (atualiza todos os itens do pedido) */}
                        {group.status === 'PENDING' ? (
                          <Stack spacing={1}>
                            <Button
                              variant="contained"
                              color="info"
                              fullWidth
                              size="large"
                              disabled={isUpdating}
                              startIcon={<IconFlame size={18} />}
                              sx={{ fontWeight: 800, minHeight: 44 }}
                              onClick={() =>
                                handleUpdateGroupStatus(group, 'PREPARING')
                              }
                            >
                              {isUpdating
                                ? 'Atualizando...'
                                : 'Fazer Pedido (Iniciar Preparo)'}
                            </Button>
                            <Button
                              variant="contained"
                              color="success"
                              fullWidth
                              size="medium"
                              disabled={isUpdating}
                              startIcon={<IconCheck size={18} />}
                              sx={{ fontWeight: 800 }}
                              onClick={() =>
                                handleUpdateGroupStatus(group, 'READY')
                              }
                            >
                              Pedido Pronto
                            </Button>
                          </Stack>
                        ) : null}

                        {group.status === 'PREPARING' ? (
                          <Button
                            variant="contained"
                            color="success"
                            fullWidth
                            size="large"
                            disabled={isUpdating}
                            startIcon={<IconBellRinging size={20} />}
                            sx={{ fontWeight: 800, minHeight: 48 }}
                            onClick={() =>
                              handleUpdateGroupStatus(group, 'READY')
                            }
                          >
                            {isUpdating
                              ? 'Atualizando...'
                              : isTakeoutOrder
                                ? 'Pedido Pronto (Pronto p/ Retirada)'
                                : 'Pedido Pronto (Chamar Garçom)'}
                          </Button>
                        ) : null}

                        {group.status === 'READY' ? (
                          <Stack spacing={1}>
                            <Alert
                              severity="success"
                              icon={<IconBellRinging size={18} />}
                              sx={{ py: 0.5, fontWeight: 700 }}
                            >
                              {isTakeoutOrder
                                ? `Pronto p/ Retirada${group.customerName ? ` — Chamar ${group.customerName}` : ''}!`
                                : 'Garçom avisado para buscar!'}
                            </Alert>
                            <Button
                              variant="outlined"
                              color="success"
                              fullWidth
                              size="small"
                              disabled={isUpdating}
                              startIcon={<IconCheck size={16} />}
                              sx={{ fontWeight: 700 }}
                              onClick={() =>
                                handleUpdateGroupStatus(group, 'DELIVERED')
                              }
                            >
                              {isUpdating
                                ? 'Confirmando...'
                                : isTakeoutOrder
                                  ? 'Cliente já retirou'
                                  : 'Garçom já buscou'}
                            </Button>
                          </Stack>
                        ) : null}
                      </CardContent>
                    </Card>
                  </Grid>
                );
              })}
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
      <DialogTitle fontWeight={800}>
        Impressora Térmica da Cozinha
      </DialogTitle>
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
                    Imprime automaticamente apenas os itens novos lançados pelo
                    garçom ou caixa, sem repetir itens anteriores da mesa.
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
        <Button onClick={() => setPrinterSettingsOpen(false)} variant="contained">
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
      {content}
      {printerSettingsDialog}
    </PageContainer>
  );
};

export default KitchenQueue;
