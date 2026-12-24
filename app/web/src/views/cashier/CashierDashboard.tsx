import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  Card,
  CardActionArea,
  CardContent,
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
  Tab,
  Tabs,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconBellRinging,
  IconCash,
  IconCheck,
  IconClock,
  IconCreditCard,
  IconLock,
  IconLockOpen,
  IconPackage,
  IconPlus,
  IconPrinter,
  IconQrcode,
  IconReceipt2,
  IconRefresh,
  IconShoppingBag,
  IconToolsKitchen2,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import { getStatusSurfaceStyle } from 'src/theme/tokens';
import axiosServices from 'src/utils/axios';
import { formatTabOriginLabel, TabOriginType } from 'src/utils/tabOrigin';
import { printThermalKitchenTicket } from 'src/utils/thermalPrinter';
import { ActiveTabSummary, RestaurantTableItem } from '../admin/Tables';
import type { KitchenQueueItem } from '../kitchen/KitchenQueue';
import {
  resolveTabItemGoesToKitchen,
  type TabDetails,
} from '../waiter/WaiterTabDetail';
import CashierHistoryTab from './CashierHistoryTab';
import CashierTabModal from './CashierTabModal';
import CounterSaleModal, { NonTableTabType } from './CounterSaleModal';

export type CashierPaymentMethod = 'PIX' | 'CARD' | 'CASH';
export type CashierSummaryScope = 'day' | 'shift';

export interface ActiveCounterTab {
  id: string;
  type: TabOriginType;
  customerName: string | null;
  customerPhone: string | null;
  status: 'OPEN' | 'CLOSING';
  subtotal: number;
  total: number;
  openedAt: string;
  openedByName: string | null;
  itemsCount: number;
  readyItemsCount?: number;
  kitchenPendingCount?: number;
}

export interface CashierClosedTab {
  id: string;
  tabType: TabOriginType;
  tableNumber: number | null;
  customerName: string | null;
  customerPhone?: string | null;
  closedAt: string | null;
  closedByName: string | null;
  subtotal: number;
  serviceFee: number;
  discount?: number;
  total: number;
  payments: {
    id: string;
    method: CashierPaymentMethod;
    amount: number;
  }[];
}

interface PickupOrderGroup {
  tabId: string;
  tabType: TabOriginType;
  tabStatus: 'OPEN' | 'CLOSING' | 'CLOSED' | 'CANCELED';
  customerName: string | null;
  customerPhone: string | null;
  oldestCreatedAt: string;
  items: KitchenQueueItem[];
  readyItemIds: string[];
  hasPreparing: boolean;
  waiterNames: string[];
}

function groupPickupQueueItems(items: KitchenQueueItem[]): PickupOrderGroup[] {
  const map = new Map<string, PickupOrderGroup>();

  for (const item of items) {
    const isTrackableNonTable =
      item.tab.type === 'TAKEOUT' ||
      (item.tab.type === 'COUNTER' && item.tab.status === 'CLOSED');
    if (!isTrackableNonTable) continue;

    const existing = map.get(item.tabId);
    if (!existing) {
      map.set(item.tabId, {
        tabId: item.tabId,
        tabType: item.tab.type,
        tabStatus: item.tab.status,
        customerName: item.tab.customerName,
        customerPhone: item.tab.customerPhone,
        oldestCreatedAt: item.createdAt,
        items: [item],
        readyItemIds: item.status === 'READY' ? [item.id] : [],
        hasPreparing: item.status === 'PREPARING',
        waiterNames: item.waiter?.name ? [item.waiter.name] : [],
      });
    } else {
      existing.items.push(item);
      if (item.status === 'READY') {
        existing.readyItemIds.push(item.id);
      }
      if (item.status === 'PREPARING') {
        existing.hasPreparing = true;
      }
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

  return Array.from(map.values()).sort((a, b) => {
    const aReady = a.readyItemIds.length > 0 ? 0 : 1;
    const bReady = b.readyItemIds.length > 0 ? 0 : 1;
    if (aReady !== bReady) return aReady - bReady;
    return (
      new Date(a.oldestCreatedAt).getTime() -
      new Date(b.oldestCreatedAt).getTime()
    );
  });
}

export interface CashMovementItem {
  id: string;
  type: 'SUPPLY' | 'WITHDRAWAL';
  amount: number;
  description: string | null;
  createdAt: string;
  createdByName: string | null;
}

export interface CashSessionData {
  id: string;
  status: 'OPEN' | 'CLOSED';
  openingBalance: number;
  closingBalance: number | null;
  closingNotes: string | null;
  openedAt: string;
  closedAt: string | null;
  openedByName: string | null;
  closedByName: string | null;
  totalSupplies: number;
  totalWithdrawals: number;
  shiftTotalsByMethod: Record<CashierPaymentMethod, number>;
  shiftTotalReceived: number;
  shiftClosedTabsCount: number;
  expectedDrawerCash: number;
  movements: CashMovementItem[];
}

export interface CashierSummary {
  date: string;
  scope?: CashierSummaryScope;
  totalReceived: number;
  closedTabsCount: number;
  totalsByMethod: Record<CashierPaymentMethod, number>;
  closedTabs: CashierClosedTab[];
  activeSession?: CashSessionData | null;
}

interface CashierTabCardData {
  table: RestaurantTableItem;
  tab: ActiveTabSummary;
}

type CashierView = 'ACTIVE' | 'HISTORY';

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function parseMoneyInput(value: string): number {
  const parsed = parseFloat(value.replace(',', '.'));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function printCashSessionReport(session: CashSessionData): void {
  const openedLabel = new Date(session.openedAt).toLocaleString('pt-BR');
  const closedLabel = session.closedAt
    ? new Date(session.closedAt).toLocaleString('pt-BR')
    : new Date().toLocaleString('pt-BR');
  const diff =
    session.closingBalance !== null
      ? Number((session.closingBalance - session.expectedDrawerCash).toFixed(2))
      : null;

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Fechamento de Turno</title>
  <style>
    body { font-family: monospace; font-size: 13px; max-width: 320px; margin: 0 auto; padding: 12px; }
    h1 { font-size: 15px; text-align: center; margin: 0 0 4px; }
    p { margin: 2px 0; text-align: center; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    td { padding: 2px 0; }
    .line { border-top: 1px dashed #000; margin: 8px 0; }
    .bold td { font-weight: bold; }
  </style>
</head>
<body>
  <h1>FECHAMENTO DE TURNO (CAIXA)</h1>
  <p>Abertura: ${escapeHtml(openedLabel)}</p>
  <p>Fechamento: ${escapeHtml(closedLabel)}</p>
  ${session.openedByName ? `<p>Aberto por: ${escapeHtml(session.openedByName)}</p>` : ''}
  ${session.closedByName ? `<p>Fechado por: ${escapeHtml(session.closedByName)}</p>` : ''}
  <div class="line"></div>
  <table>
    <tr><td>Comandas fechadas</td><td style="text-align:right">${session.shiftClosedTabsCount}</td></tr>
    <tr><td>Vendas PIX</td><td style="text-align:right">${formatBRL(session.shiftTotalsByMethod.PIX)}</td></tr>
    <tr><td>Vendas Cartão</td><td style="text-align:right">${formatBRL(session.shiftTotalsByMethod.CARD)}</td></tr>
    <tr><td>Vendas Dinheiro</td><td style="text-align:right">${formatBRL(session.shiftTotalsByMethod.CASH)}</td></tr>
    <tr class="bold"><td>TOTAL VENDAS TURNO</td><td style="text-align:right">${formatBRL(session.shiftTotalReceived)}</td></tr>
  </table>
  <div class="line"></div>
  <table>
    <tr><td>Fundo de troco inicial</td><td style="text-align:right">${formatBRL(session.openingBalance)}</td></tr>
    <tr><td>(+) Suprimentos</td><td style="text-align:right">${formatBRL(session.totalSupplies)}</td></tr>
    <tr><td>(-) Sangrias</td><td style="text-align:right">- ${formatBRL(session.totalWithdrawals)}</td></tr>
    <tr class="bold"><td>ESPERADO NA GAVETA</td><td style="text-align:right">${formatBRL(session.expectedDrawerCash)}</td></tr>
    ${
      session.closingBalance !== null
        ? `<tr><td>Contado na gaveta</td><td style="text-align:right">${formatBRL(session.closingBalance)}</td></tr>
           <tr class="bold"><td>Diferença</td><td style="text-align:right">${diff && diff > 0 ? '+' : ''}${formatBRL(diff ?? 0)}</td></tr>`
        : ''
    }
  </table>
  ${session.closingNotes ? `<div class="line"></div><p>Obs: ${escapeHtml(session.closingNotes)}</p>` : ''}
</body>
</html>`;

  const printWindow = window.open('', '_blank', 'width=400,height=650');
  if (!printWindow) return;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

function formatDuration(openedAtIso: string, nowMs: number): string {
  const diffMin = Math.max(
    0,
    Math.floor((nowMs - new Date(openedAtIso).getTime()) / 60000),
  );
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

interface SummaryCardProps {
  label: string;
  value: string;
  color: string;
  icon: React.ReactNode;
}

const SummaryCard = ({ label, value, color, icon }: SummaryCardProps) => (
  <Paper
    variant="outlined"
    sx={{
      p: 2,
      borderRadius: 2,
      borderLeft: `6px solid ${color}`,
      height: '100%',
    }}
  >
    <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
      {icon}
      <Typography variant="caption" color="textSecondary" fontWeight={700}>
        {label}
      </Typography>
    </Stack>
    <Typography variant="h5" fontWeight={800}>
      {value}
    </Typography>
  </Paper>
);

interface TabCardProps {
  data: CashierTabCardData;
  nowMs: number;
  highlight: boolean;
  selected: boolean;
  onSelect: (tabId: string) => void;
}

const TabCard = ({ data, nowMs, highlight, selected, onSelect }: TabCardProps) => {
  const theme = useTheme();
  const { table, tab } = data;
  const surface = getStatusSurfaceStyle(
    theme,
    highlight
      ? theme.palette.operational.tableClosing
      : theme.palette.operational.tableOccupied,
  );

  return (
    <Card
      variant="outlined"
      sx={{
        borderTop: `6px solid ${surface.accentColor}`,
        bgcolor: surface.backgroundColor,
        borderColor: selected ? surface.accentColor : surface.borderColor,
        borderRadius: 2,
        height: '100%',
        outline: selected ? `2px solid ${surface.accentColor}` : 'none',
      }}
    >
      <CardActionArea
        onClick={() => onSelect(tab.id)}
        sx={{ height: '100%' }}
      >
        <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            mb={1}
          >
            <Typography fontWeight={800} sx={{ fontSize: '1.3rem' }}>
              Mesa {String(table.number).padStart(2, '0')}
            </Typography>
            <Chip
              size="small"
              color={highlight ? 'error' : 'warning'}
              label={highlight ? 'Pediu a conta' : 'Ocupada'}
              sx={{ fontWeight: 700 }}
            />
          </Stack>

          <Stack spacing={0.75}>
            <Stack direction="row" justifyContent="space-between">
              <Stack direction="row" spacing={0.5} alignItems="center">
                <IconReceipt2 size={15} />
                <Typography variant="caption" color="textSecondary">
                  Total:
                </Typography>
              </Stack>
              <Typography variant="subtitle1" fontWeight={800}>
                {formatBRL(tab.total)}
              </Typography>
            </Stack>

            <Stack direction="row" justifyContent="space-between">
              <Stack direction="row" spacing={0.5} alignItems="center">
                <IconToolsKitchen2 size={15} />
                <Typography variant="caption" color="textSecondary">
                  Itens:
                </Typography>
              </Stack>
              <Typography variant="caption" fontWeight={700}>
                {tab.itemsCount}
              </Typography>
            </Stack>

            <Stack direction="row" justifyContent="space-between">
              <Stack direction="row" spacing={0.5} alignItems="center">
                <IconClock size={15} />
                <Typography variant="caption" color="textSecondary">
                  Aberta há:
                </Typography>
              </Stack>
              <Typography variant="caption" fontWeight={700}>
                {formatDuration(tab.openedAt, nowMs)}
              </Typography>
            </Stack>

            {tab.openedByName ? (
              <Typography variant="caption" color="textSecondary">
                Garçom: {tab.openedByName}
              </Typography>
            ) : null}
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};

interface CashierDashboardProps {
  embedded?: boolean;
  onDataChanged?: () => void;
}

const CashierDashboard = ({
  embedded = false,
  onDataChanged,
}: CashierDashboardProps = {}) => {
  const theme = useTheme();
  const closingSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.tableClosing,
  );
  const counterSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.counterTab,
  );
  const takeoutSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.takeoutTab,
  );
  const readySurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.orderReady,
  );
  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [counterTabs, setCounterTabs] = useState<ActiveCounterTab[]>([]);
  const [kitchenQueue, setKitchenQueue] = useState<KitchenQueueItem[]>([]);
  const [summary, setSummary] = useState<CashierSummary | null>(null);
  const [summaryScope, setSummaryScope] = useState<CashierSummaryScope>('day');
  const [view, setView] = useState<CashierView>('ACTIVE');
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);
  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [counterModalInitialType, setCounterModalInitialType] =
    useState<NonTableTabType>('COUNTER');
  const [deliveringPickupTabId, setDeliveringPickupTabId] = useState<
    string | null
  >(null);
  const [lastCreatedOrder, setLastCreatedOrder] = useState<TabDetails | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const [openSessionModal, setOpenSessionModal] = useState(false);
  const [openingBalanceInput, setOpeningBalanceInput] = useState('');
  const [movementModalType, setMovementModalType] = useState<
    'SUPPLY' | 'WITHDRAWAL' | null
  >(null);
  const [movementAmountInput, setMovementAmountInput] = useState('');
  const [movementDescription, setMovementDescription] = useState('');
  const [closeSessionModal, setCloseSessionModal] = useState(false);
  const [closingBalanceInput, setClosingBalanceInput] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [printOnCloseShift, setPrintOnCloseShift] = useState(true);
  const [shiftActionLoading, setShiftActionLoading] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [tablesRes, counterRes, queueRes, summaryRes] = await Promise.all([
        axiosServices.get<RestaurantTableItem[]>('/tables?onlyActive=true'),
        axiosServices.get<ActiveCounterTab[]>('/tabs/counter'),
        axiosServices.get<KitchenQueueItem[]>('/orders/queue'),
        axiosServices.get<CashierSummary>(
          `/tabs/cashier/summary?scope=${summaryScope}`,
        ),
      ]);
      setTables(tablesRes.data);
      setCounterTabs(counterRes.data);
      setKitchenQueue(queueRes.data);
      setSummary(summaryRes.data);
      setNowMs(Date.now());
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar os dados do caixa.',
      );
    }
  }, [summaryScope]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useRealtimeSync(
    ['tables:updated', 'tabs:updated', 'orders:updated'],
    fetchData,
  );

  const pickupGroups = groupPickupQueueItems(kitchenQueue);

  const hasActiveTabs =
    tables.some((table) => table.activeTab !== null) ||
    counterTabs.length > 0 ||
    pickupGroups.length > 0;

  useEffect(() => {
    if (!hasActiveTabs) return undefined;
    const clockInterval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(clockInterval);
  }, [hasActiveTabs]);

  const handleDeliverPickupGroup = async (group: PickupOrderGroup) => {
    if (group.readyItemIds.length === 0) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setDeliveringPickupTabId(group.tabId);
    try {
      await axiosServices.patch('/orders/items/status/batch', {
        itemIds: group.readyItemIds,
        status: 'DELIVERED',
      });
      const label = formatTabOriginLabel({
        type: group.tabType,
        customerName: group.customerName,
      });
      setSuccessMessage(`Pedido entregue ao cliente (${label})!`);
      await fetchData();
      onDataChanged?.();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao confirmar entrega do pedido.',
      );
    } finally {
      setDeliveringPickupTabId(null);
    }
  };

  const handleOpenCashSession = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setShiftActionLoading(true);
    try {
      await axiosServices.post('/tabs/cashier/session/open', {
        openingBalance: parseMoneyInput(openingBalanceInput),
      });
      setOpenSessionModal(false);
      setOpeningBalanceInput('');
      setSummaryScope('shift');
      setSuccessMessage('Turno de caixa aberto com sucesso!');
      await fetchData();
      onDataChanged?.();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao abrir turno de caixa.');
    } finally {
      setShiftActionLoading(false);
    }
  };

  const handleCreateCashMovement = async () => {
    if (!movementModalType) return;
    const amount = parseMoneyInput(movementAmountInput);
    if (amount <= 0) {
      setErrorMessage('Informe um valor maior que zero.');
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);
    setShiftActionLoading(true);
    try {
      await axiosServices.post('/tabs/cashier/session/movements', {
        type: movementModalType,
        amount,
        description: movementDescription.trim() || null,
      });
      const label =
        movementModalType === 'SUPPLY' ? 'Suprimento' : 'Sangria';
      setMovementModalType(null);
      setMovementAmountInput('');
      setMovementDescription('');
      setSuccessMessage(`${label} de ${formatBRL(amount)} registrado!`);
      await fetchData();
      onDataChanged?.();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao registrar movimentação de caixa.',
      );
    } finally {
      setShiftActionLoading(false);
    }
  };

  const handleCloseCashSession = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setShiftActionLoading(true);
    try {
      const closingBalance = closingBalanceInput.trim()
        ? parseMoneyInput(closingBalanceInput)
        : null;
      const response = await axiosServices.post<CashSessionData>(
        '/tabs/cashier/session/close',
        {
          closingBalance,
          closingNotes: closingNotes.trim() || null,
        },
      );
      if (printOnCloseShift) {
        printCashSessionReport(response.data);
      }
      setCloseSessionModal(false);
      setClosingBalanceInput('');
      setClosingNotes('');
      setSummaryScope('day');
      setSuccessMessage('Turno de caixa encerrado com sucesso!');
      await fetchData();
      onDataChanged?.();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao encerrar turno de caixa.');
    } finally {
      setShiftActionLoading(false);
    }
  };

  const tabsWithTable: CashierTabCardData[] = [];
  tables.forEach((table) => {
    if (table.activeTab) {
      tabsWithTable.push({ table, tab: table.activeTab });
    }
  });

  // Quem pediu a conta há mais tempo aparece primeiro
  const closingTabs = tabsWithTable
    .filter((item) => item.tab.status === 'CLOSING')
    .sort(
      (a, b) =>
        new Date(a.tab.openedAt).getTime() - new Date(b.tab.openedAt).getTime(),
    );

  const occupiedTabs = tabsWithTable
    .filter((item) => item.tab.status === 'OPEN')
    .sort((a, b) => a.table.number - b.table.number);

  const totalActiveCount = tabsWithTable.length + counterTabs.length;
  const activeSession = summary?.activeSession ?? null;
  const isShiftScope = summaryScope === 'shift' && Boolean(activeSession);

  const handleModalChanged = () => {
    fetchData();
    onDataChanged?.();
  };

  const handleCounterModalCompleted = (createdTab?: TabDetails) => {
    if (createdTab) {
      setLastCreatedOrder(createdTab);
      const label = formatTabOriginLabel({
        type: createdTab.type,
        customerName: createdTab.customerName,
      });
      setSuccessMessage(
        createdTab.status === 'CLOSED'
          ? `Venda confirmada (${label})!`
          : `Pedido aberto (${label})!`,
      );
    }
    handleModalChanged();
  };

  const lastCreatedKitchenItems =
    lastCreatedOrder?.items.filter(
      (item) =>
        item.status !== 'CANCELED' && resolveTabItemGoesToKitchen(item),
    ) ?? [];

  const handlePrintLastCreatedKitchen = () => {
    if (!lastCreatedOrder || lastCreatedKitchenItems.length === 0) return;

    printThermalKitchenTicket({
      originLabel: formatTabOriginLabel({
        type: lastCreatedOrder.type,
        customerName: lastCreatedOrder.customerName,
      }),
      tabType: lastCreatedOrder.type,
      customerName: lastCreatedOrder.customerName,
      customerPhone: lastCreatedOrder.customerPhone,
      createdAtIso: lastCreatedOrder.openedAt,
      waiterNames: lastCreatedOrder.openedBy?.name
        ? [lastCreatedOrder.openedBy.name]
        : [],
      ticketKind: 'NEW',
      items: lastCreatedKitchenItems.map((item) => ({
        quantity: item.quantity,
        name: item.product.name,
        notes: item.notes,
        categoryName: item.product.category?.name,
      })),
    });
  };

  const content = (
    <>
      <DashboardCard
        title="Frente de Caixa"
        subtitle="Confira comandas em fechamento, acompanhe retiradas, gerencie o turno de caixa e registre vendas rápidas"
        action={
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              variant="contained"
              size="small"
              startIcon={<IconPackage size={16} />}
              onClick={() => {
                setCounterModalInitialType('TAKEOUT');
                setCounterModalOpen(true);
              }}
              sx={{
                minHeight: 38,
                fontWeight: 700,
                bgcolor: theme.palette.operational.takeoutTab,
                '&:hover': {
                  bgcolor: theme.palette.operational.takeoutTab,
                  filter: 'brightness(0.92)',
                },
              }}
            >
              Pedido Retirada
            </Button>
            <Button
              variant="contained"
              color="primary"
              size="small"
              startIcon={<IconPlus size={16} />}
              onClick={() => {
                setCounterModalInitialType('COUNTER');
                setCounterModalOpen(true);
              }}
              sx={{ minHeight: 38, fontWeight: 700 }}
            >
              Venda Balcão
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<IconRefresh size={16} />}
              onClick={fetchData}
              sx={{ minHeight: 38 }}
            >
              Atualizar
            </Button>
          </Stack>
        }
      >
        <Box>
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
              onClose={() => {
                setSuccessMessage(null);
                setLastCreatedOrder(null);
              }}
              action={
                lastCreatedOrder && lastCreatedKitchenItems.length > 0 ? (
                  <Button
                    color="inherit"
                    size="small"
                    startIcon={<IconPrinter size={15} />}
                    onClick={handlePrintLastCreatedKitchen}
                    sx={{ fontWeight: 700 }}
                  >
                    Via Cozinha ({lastCreatedKitchenItems.length})
                  </Button>
                ) : undefined
              }
            >
              {successMessage}
            </Alert>
          ) : null}

          {/* Painel de Turno de Caixa (Ideal para bares/restaurantes que viram a meia-noite) */}
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              mb: 2.5,
              borderRadius: 2,
              borderLeft: `6px solid ${
                activeSession
                  ? theme.palette.success.main
                  : theme.palette.operational.neutralMuted
              }`,
            }}
          >
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', md: 'center' }}
              spacing={2}
            >
              <Box>
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                >
                  <Chip
                    size="small"
                    color={activeSession ? 'success' : 'default'}
                    icon={
                      activeSession ? (
                        <IconLockOpen size={15} />
                      ) : (
                        <IconLock size={15} />
                      )
                    }
                    label={
                      activeSession
                        ? 'Turno de Caixa Aberto'
                        : 'Turno de Caixa Fechado'
                    }
                    sx={{ fontWeight: 700 }}
                  />
                  {activeSession ? (
                    <Typography variant="caption" color="textSecondary">
                      Aberto em{' '}
                      {new Date(activeSession.openedAt).toLocaleString(
                        'pt-BR',
                        {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        },
                      )}
                      {activeSession.openedByName
                        ? ` por ${activeSession.openedByName}`
                        : ''}
                    </Typography>
                  ) : (
                    <Typography variant="caption" color="textSecondary">
                      Abra um turno para controlar fundo de troco, sangrias e
                      operações que passam da meia-noite
                    </Typography>
                  )}
                </Stack>

                {activeSession ? (
                  <Stack
                    direction="row"
                    spacing={2}
                    mt={1}
                    flexWrap="wrap"
                    useFlexGap
                  >
                    <Typography variant="body2">
                      Fundo inicial:{' '}
                      <strong>{formatBRL(activeSession.openingBalance)}</strong>
                    </Typography>
                    <Typography variant="body2" color="success.main">
                      (+) Suprimentos:{' '}
                      <strong>{formatBRL(activeSession.totalSupplies)}</strong>
                    </Typography>
                    <Typography variant="body2" color="error.main">
                      (-) Sangrias:{' '}
                      <strong>
                        {formatBRL(activeSession.totalWithdrawals)}
                      </strong>
                    </Typography>
                    <Typography variant="body2" color="primary.main">
                      Dinheiro esperado na gaveta:{' '}
                      <strong>
                        {formatBRL(activeSession.expectedDrawerCash)}
                      </strong>
                    </Typography>
                  </Stack>
                ) : null}
              </Box>

              <Stack
                direction="row"
                spacing={1}
                flexWrap="wrap"
                alignItems="center"
                useFlexGap
              >
                {activeSession ? (
                  <>
                    <ButtonGroup size="small" variant="outlined">
                      <Button
                        variant={
                          summaryScope === 'shift' ? 'contained' : 'outlined'
                        }
                        onClick={() => setSummaryScope('shift')}
                      >
                        Turno Atual
                      </Button>
                      <Button
                        variant={
                          summaryScope === 'day' ? 'contained' : 'outlined'
                        }
                        onClick={() => setSummaryScope('day')}
                      >
                        Dia Civil
                      </Button>
                    </ButtonGroup>

                    <Button
                      size="small"
                      variant="outlined"
                      color="success"
                      startIcon={<IconArrowDownLeft size={16} />}
                      onClick={() => {
                        setMovementAmountInput('');
                        setMovementDescription('');
                        setMovementModalType('SUPPLY');
                      }}
                    >
                      Suprimento
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="warning"
                      startIcon={<IconArrowUpRight size={16} />}
                      onClick={() => {
                        setMovementAmountInput('');
                        setMovementDescription('');
                        setMovementModalType('WITHDRAWAL');
                      }}
                    >
                      Sangria
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      color="error"
                      startIcon={<IconLock size={16} />}
                      onClick={() => {
                        setClosingBalanceInput(
                          String(activeSession.expectedDrawerCash),
                        );
                        setClosingNotes('');
                        setCloseSessionModal(true);
                      }}
                    >
                      Fechar Turno
                    </Button>
                  </>
                ) : (
                  <Button
                    size="small"
                    variant="contained"
                    color="success"
                    startIcon={<IconLockOpen size={16} />}
                    onClick={() => {
                      setOpeningBalanceInput('');
                      setOpenSessionModal(true);
                    }}
                    sx={{ fontWeight: 700 }}
                  >
                    Abrir Turno de Caixa
                  </Button>
                )}
              </Stack>
            </Stack>
          </Paper>

          {/* Resumo do período selecionado (Turno Atual ou Dia Civil) */}
          <Grid container spacing={2} mb={3}>
            <Grid item xs={6} md={3}>
              <SummaryCard
                label={
                  isShiftScope
                    ? 'Total recebido no turno'
                    : 'Total recebido hoje'
                }
                value={formatBRL(summary?.totalReceived ?? 0)}
                color={theme.palette.operational.orderReady}
                icon={
                  <IconReceipt2
                    size={18}
                    color={theme.palette.operational.orderReady}
                  />
                }
              />
            </Grid>
            <Grid item xs={6} md={2}>
              <SummaryCard
                label="PIX"
                value={formatBRL(summary?.totalsByMethod.PIX ?? 0)}
                color={theme.palette.operational.paymentPix}
                icon={
                  <IconQrcode
                    size={18}
                    color={theme.palette.operational.paymentPix}
                  />
                }
              />
            </Grid>
            <Grid item xs={6} md={2}>
              <SummaryCard
                label="Cartão"
                value={formatBRL(summary?.totalsByMethod.CARD ?? 0)}
                color={theme.palette.operational.paymentCard}
                icon={
                  <IconCreditCard
                    size={18}
                    color={theme.palette.operational.paymentCard}
                  />
                }
              />
            </Grid>
            <Grid item xs={6} md={2}>
              <SummaryCard
                label="Dinheiro"
                value={formatBRL(summary?.totalsByMethod.CASH ?? 0)}
                color={theme.palette.operational.paymentCash}
                icon={
                  <IconCash
                    size={18}
                    color={theme.palette.operational.paymentCash}
                  />
                }
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <SummaryCard
                label={
                  isShiftScope
                    ? 'Comandas no turno'
                    : 'Comandas fechadas hoje'
                }
                value={String(summary?.closedTabsCount ?? 0)}
                color={theme.palette.operational.counterTab}
                icon={
                  <IconReceipt2
                    size={18}
                    color={theme.palette.operational.counterTab}
                  />
                }
              />
            </Grid>
          </Grid>

          <Tabs
            value={view}
            onChange={(_event, value: CashierView) => setView(value)}
            sx={{ mb: 2.5 }}
          >
            <Tab
              value="ACTIVE"
              label={`Comandas Ativas (${totalActiveCount})`}
            />
            <Tab
              value="HISTORY"
              label={
                isShiftScope
                  ? `Histórico do Turno (${summary?.closedTabsCount ?? 0})`
                  : `Histórico do Dia (${summary?.closedTabsCount ?? 0})`
              }
            />
          </Tabs>

          {view === 'ACTIVE' ? (
            <Box>
              {/* Destaque: comandas que pediram a conta */}
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  mb: 3,
                  borderRadius: 2,
                  borderColor: closingSurface.borderColor,
                  borderLeft: `6px solid ${closingSurface.accentColor}`,
                  bgcolor: closingSurface.backgroundColor,
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" mb={1.5}>
                  <IconBellRinging size={22} color={closingSurface.accentColor} />
                  <Typography
                    variant="subtitle1"
                    fontWeight={800}
                    color="error.main"
                  >
                    Pedindo a Conta ({closingTabs.length})
                  </Typography>
                </Stack>

                {closingTabs.length === 0 ? (
                  <Typography variant="body2" color="textSecondary">
                    Nenhuma mesa pediu a conta neste momento.
                  </Typography>
                ) : (
                  <Grid container spacing={{ xs: 1.5, sm: 2 }}>
                    {closingTabs.map((item) => (
                      <Grid item xs={12} sm={6} md={4} lg={3} key={item.tab.id}>
                        <TabCard
                          data={item}
                          nowMs={nowMs}
                          highlight
                          selected={item.tab.id === selectedTabId}
                          onSelect={setSelectedTabId}
                        />
                      </Grid>
                    ))}
                  </Grid>
                )}
              </Paper>

              {/* Retiradas em Preparo / Prontas para Entrega (inclui pedidos já pagos na cozinha) */}
              {pickupGroups.length > 0 ? (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    mb: 3,
                    borderRadius: 2,
                    borderColor: takeoutSurface.borderColor,
                    borderLeft: `6px solid ${takeoutSurface.accentColor}`,
                    bgcolor: takeoutSurface.backgroundColor,
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    mb={1.5}
                    flexWrap="wrap"
                    useFlexGap
                  >
                    <IconPackage size={20} color={takeoutSurface.accentColor} />
                    <Typography
                      variant="subtitle1"
                      fontWeight={800}
                      sx={{ color: takeoutSurface.accentColor }}
                    >
                      Retiradas na Cozinha / Prontas para Entrega (
                      {pickupGroups.length})
                    </Typography>
                  </Stack>

                  <Grid container spacing={{ xs: 1.5, sm: 2 }}>
                    {pickupGroups.map((group) => {
                      const hasReady = group.readyItemIds.length > 0;
                      const isPaid = group.tabStatus === 'CLOSED';
                      const isTakeoutGroup = group.tabType === 'TAKEOUT';
                      const isDelivering =
                        deliveringPickupTabId === group.tabId;
                      const cardSurface = hasReady
                        ? readySurface
                        : isTakeoutGroup
                          ? takeoutSurface
                          : counterSurface;
                      const originLabel = formatTabOriginLabel({
                        type: group.tabType,
                        customerName: group.customerName,
                      });

                      return (
                        <Grid
                          item
                          xs={12}
                          sm={6}
                          md={4}
                          lg={3}
                          key={group.tabId}
                        >
                          <Card
                            variant="outlined"
                            sx={{
                              borderTop: `6px solid ${cardSurface.accentColor}`,
                              bgcolor: 'background.paper',
                              borderColor: cardSurface.borderColor,
                              borderRadius: 2,
                              height: '100%',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                            }}
                          >
                            <CardContent sx={{ p: 1.75 }}>
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="flex-start"
                                spacing={0.75}
                                mb={1}
                              >
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography
                                    fontWeight={800}
                                    sx={{ fontSize: '1.05rem' }}
                                    noWrap
                                  >
                                    {group.customerName ||
                                      (isTakeoutGroup ? 'Retirada' : 'Balcão')}
                                  </Typography>
                                  {group.customerPhone ? (
                                    <Typography
                                      variant="caption"
                                      color="textSecondary"
                                      sx={{ display: 'block' }}
                                    >
                                      {group.customerPhone}
                                    </Typography>
                                  ) : null}
                                </Box>
                                <Stack direction="row" spacing={0.5} flexShrink={0}>
                                  <Chip
                                    size="small"
                                    label={isPaid ? 'Pago' : 'A Pagar'}
                                    color={isPaid ? 'success' : 'warning'}
                                    variant={isPaid ? 'filled' : 'outlined'}
                                    sx={{ fontWeight: 700, height: 22 }}
                                  />
                                </Stack>
                              </Stack>

                              <Stack
                                direction="row"
                                spacing={0.5}
                                mb={1}
                                flexWrap="wrap"
                                useFlexGap
                              >
                                <Chip
                                  size="small"
                                  label={isTakeoutGroup ? 'Retirada' : 'Balcão'}
                                  sx={{
                                    height: 22,
                                    fontWeight: 700,
                                    ...(isTakeoutGroup
                                      ? {
                                          bgcolor:
                                            theme.palette.operational.takeoutTab,
                                          color: '#fff',
                                        }
                                      : {}),
                                  }}
                                />
                                <Chip
                                  size="small"
                                  color={
                                    hasReady
                                      ? 'success'
                                      : group.hasPreparing
                                        ? 'info'
                                        : 'warning'
                                  }
                                  label={
                                    hasReady
                                      ? `Pronto (${group.readyItemIds.length})`
                                      : group.hasPreparing
                                        ? 'Em preparo'
                                        : 'Na fila'
                                  }
                                  sx={{ height: 22, fontWeight: 700 }}
                                />
                              </Stack>

                              <Stack spacing={0.35} mb={1.25}>
                                {group.items.map((item) => (
                                  <Typography
                                    key={item.id}
                                    variant="caption"
                                    fontWeight={
                                      item.status === 'READY' ? 800 : 600
                                    }
                                    color={
                                      item.status === 'READY'
                                        ? 'success.main'
                                        : 'textPrimary'
                                    }
                                  >
                                    {item.quantity}x {item.product.name}
                                    {item.status === 'READY' ? ' ✓' : ''}
                                  </Typography>
                                ))}
                              </Stack>

                              <Typography
                                variant="caption"
                                color="textSecondary"
                                sx={{ display: 'block', mb: 1 }}
                              >
                                Pedido há {formatDuration(group.oldestCreatedAt, nowMs)}
                              </Typography>

                              <Stack direction="row" spacing={0.75}>
                                {hasReady ? (
                                  <Button
                                    size="small"
                                    variant="contained"
                                    color="success"
                                    fullWidth
                                    disabled={isDelivering}
                                    startIcon={<IconCheck size={15} />}
                                    onClick={() =>
                                      handleDeliverPickupGroup(group)
                                    }
                                    sx={{ fontWeight: 700 }}
                                  >
                                    {isDelivering
                                      ? 'Salvando...'
                                      : 'Entregue ao Cliente'}
                                  </Button>
                                ) : !isPaid ? (
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="primary"
                                    fullWidth
                                    onClick={() => setSelectedTabId(group.tabId)}
                                    sx={{ fontWeight: 700 }}
                                  >
                                    Abrir Comanda
                                  </Button>
                                ) : null}

                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="inherit"
                                  aria-label="Imprimir ticket da cozinha"
                                  onClick={() =>
                                    printThermalKitchenTicket({
                                      originLabel,
                                      tabType: group.tabType,
                                      customerName: group.customerName,
                                      customerPhone: group.customerPhone,
                                      createdAtIso: group.oldestCreatedAt,
                                      waiterNames: group.waiterNames,
                                      items: group.items.map((item) => ({
                                        quantity: item.quantity,
                                        name: item.product.name,
                                        notes: item.notes,
                                        categoryName:
                                          item.product.category.name,
                                      })),
                                    })
                                  }
                                  sx={{ minWidth: 36, px: 1 }}
                                >
                                  <IconPrinter size={16} />
                                </Button>
                              </Stack>
                            </CardContent>
                          </Card>
                        </Grid>
                      );
                    })}
                  </Grid>
                </Paper>
              ) : null}

              {/* Comandas de Retirada e Balcão Abertas (sem mesa) */}
              {counterTabs.length > 0 ? (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    mb: 3,
                    borderRadius: 2,
                    borderColor: counterSurface.borderColor,
                    borderLeft: `6px solid ${counterSurface.accentColor}`,
                    bgcolor: counterSurface.backgroundColor,
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                    mb={1.5}
                  >
                    <IconShoppingBag size={20} color={counterSurface.accentColor} />
                    <Typography
                      variant="subtitle1"
                      fontWeight={800}
                      sx={{ color: counterSurface.accentColor }}
                    >
                      Retiradas e Balcão em Aberto ({counterTabs.length})
                    </Typography>
                  </Stack>

                  <Grid container spacing={{ xs: 1.5, sm: 2 }}>
                    {counterTabs.map((ctab) => {
                      const isTakeout = ctab.type === 'TAKEOUT';
                      const isClosing = ctab.status === 'CLOSING';
                      const cardSurface = isClosing
                        ? closingSurface
                        : isTakeout
                          ? takeoutSurface
                          : counterSurface;
                      const readyCount = ctab.readyItemsCount ?? 0;
                      const pendingCount = ctab.kitchenPendingCount ?? 0;

                      return (
                        <Grid item xs={12} sm={6} md={4} lg={3} key={ctab.id}>
                          <Card
                            variant="outlined"
                            sx={{
                              borderTop: `6px solid ${cardSurface.accentColor}`,
                              bgcolor: cardSurface.backgroundColor,
                              borderColor:
                                ctab.id === selectedTabId
                                  ? cardSurface.accentColor
                                  : cardSurface.borderColor,
                              borderRadius: 2,
                              height: '100%',
                              outline:
                                ctab.id === selectedTabId
                                  ? `2px solid ${cardSurface.accentColor}`
                                  : 'none',
                            }}
                          >
                            <CardActionArea
                              onClick={() => setSelectedTabId(ctab.id)}
                              sx={{ height: '100%' }}
                            >
                              <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
                                <Stack
                                  direction="row"
                                  justifyContent="space-between"
                                  alignItems="center"
                                  mb={0.75}
                                  spacing={1}
                                >
                                  <Typography
                                    fontWeight={800}
                                    sx={{ fontSize: '1.1rem' }}
                                    noWrap
                                  >
                                    {ctab.customerName ||
                                      (isTakeout ? 'Retirada' : 'Balcão')}
                                  </Typography>
                                  <Chip
                                    size="small"
                                    color={isTakeout ? 'default' : 'secondary'}
                                    label={isTakeout ? 'Retirada' : 'Balcão'}
                                    sx={{
                                      fontWeight: 700,
                                      ...(isTakeout
                                        ? {
                                            bgcolor:
                                              theme.palette.operational
                                                .takeoutTab,
                                            color: '#fff',
                                          }
                                        : {}),
                                    }}
                                  />
                                </Stack>

                                {ctab.customerPhone ? (
                                  <Typography
                                    variant="caption"
                                    color="textSecondary"
                                    sx={{ display: 'block', mb: 0.75 }}
                                  >
                                    Tel: {ctab.customerPhone}
                                  </Typography>
                                ) : null}

                                {isClosing || readyCount > 0 || pendingCount > 0 ? (
                                  <Stack
                                    direction="row"
                                    spacing={0.5}
                                    mb={1}
                                    flexWrap="wrap"
                                    useFlexGap
                                  >
                                    {isClosing ? (
                                      <Chip
                                        size="small"
                                        color="error"
                                        label="Pediu a conta"
                                        sx={{ height: 22, fontWeight: 700 }}
                                      />
                                    ) : null}
                                    {readyCount > 0 ? (
                                      <Chip
                                        size="small"
                                        color="success"
                                        label={`${readyCount} pronto${readyCount > 1 ? 's' : ''}`}
                                        sx={{ height: 22, fontWeight: 700 }}
                                      />
                                    ) : null}
                                    {pendingCount > 0 ? (
                                      <Chip
                                        size="small"
                                        color="warning"
                                        variant="outlined"
                                        label={`${pendingCount} na cozinha`}
                                        sx={{ height: 22, fontWeight: 700 }}
                                      />
                                    ) : null}
                                  </Stack>
                                ) : null}

                                <Stack spacing={0.75}>
                                  <Stack
                                    direction="row"
                                    justifyContent="space-between"
                                  >
                                    <Stack
                                      direction="row"
                                      spacing={0.5}
                                      alignItems="center"
                                    >
                                      <IconReceipt2 size={15} />
                                      <Typography
                                        variant="caption"
                                        color="textSecondary"
                                      >
                                        Total:
                                      </Typography>
                                    </Stack>
                                    <Typography
                                      variant="subtitle1"
                                      fontWeight={800}
                                    >
                                      {formatBRL(ctab.total)}
                                    </Typography>
                                  </Stack>

                                  <Stack
                                    direction="row"
                                    justifyContent="space-between"
                                  >
                                    <Stack
                                      direction="row"
                                      spacing={0.5}
                                      alignItems="center"
                                    >
                                      <IconToolsKitchen2 size={15} />
                                      <Typography
                                        variant="caption"
                                        color="textSecondary"
                                      >
                                        Itens:
                                      </Typography>
                                    </Stack>
                                    <Typography
                                      variant="caption"
                                      fontWeight={700}
                                    >
                                      {ctab.itemsCount}
                                    </Typography>
                                  </Stack>

                                  <Stack
                                    direction="row"
                                    justifyContent="space-between"
                                  >
                                    <Stack
                                      direction="row"
                                      spacing={0.5}
                                      alignItems="center"
                                    >
                                      <IconClock size={15} />
                                      <Typography
                                        variant="caption"
                                        color="textSecondary"
                                      >
                                        Aberta há:
                                      </Typography>
                                    </Stack>
                                    <Typography
                                      variant="caption"
                                      fontWeight={700}
                                    >
                                      {formatDuration(ctab.openedAt, nowMs)}
                                    </Typography>
                                  </Stack>
                                </Stack>
                              </CardContent>
                            </CardActionArea>
                          </Card>
                        </Grid>
                      );
                    })}
                  </Grid>
                </Paper>
              ) : null}

              {/* Mesas ocupadas (cliente pode pagar direto no balcão) */}
              <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
                Mesas Ocupadas ({occupiedTabs.length})
              </Typography>

              {occupiedTabs.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
                  <Typography color="textSecondary">
                    Nenhuma mesa ocupada no momento.
                  </Typography>
                </Paper>
              ) : (
                <Grid container spacing={{ xs: 1.5, sm: 2 }}>
                  {occupiedTabs.map((item) => (
                    <Grid item xs={12} sm={6} md={4} lg={3} key={item.tab.id}>
                      <TabCard
                        data={item}
                        nowMs={nowMs}
                        highlight={false}
                        selected={item.tab.id === selectedTabId}
                        onSelect={setSelectedTabId}
                      />
                    </Grid>
                  ))}
                </Grid>
              )}
            </Box>
          ) : (
            <CashierHistoryTab
              tabs={summary ? summary.closedTabs : []}
              scopeLabel={isShiftScope ? 'Total do turno' : 'Total do dia'}
            />
          )}
        </Box>
      </DashboardCard>

      {/* Modal: Abrir Turno de Caixa */}
      <Dialog
        open={openSessionModal}
        onClose={() => !shiftActionLoading && setOpenSessionModal(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Abrir Turno de Caixa</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={0.5}>
            <Typography variant="body2" color="textSecondary">
              Informe o valor inicial em dinheiro na gaveta (fundo de troco):
            </Typography>
            <TextField
              label="Fundo de Troco Inicial (R$)"
              placeholder="0,00"
              fullWidth
              size="small"
              value={openingBalanceInput}
              onChange={(e) => setOpeningBalanceInput(e.target.value)}
              inputProps={{ inputMode: 'decimal' }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            color="inherit"
            disabled={shiftActionLoading}
            onClick={() => setOpenSessionModal(false)}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={shiftActionLoading}
            onClick={handleOpenCashSession}
          >
            {shiftActionLoading ? 'Abrindo...' : 'Confirmar Abertura'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal: Sangria ou Suprimento */}
      <Dialog
        open={movementModalType !== null}
        onClose={() => !shiftActionLoading && setMovementModalType(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          {movementModalType === 'SUPPLY'
            ? 'Registrar Suprimento (Entrada)'
            : 'Registrar Sangria (Retirada)'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={0.5}>
            <TextField
              label="Valor (R$)"
              placeholder="0,00"
              fullWidth
              required
              size="small"
              value={movementAmountInput}
              onChange={(e) => setMovementAmountInput(e.target.value)}
              inputProps={{ inputMode: 'decimal' }}
            />
            <TextField
              label="Motivo / Observação (opcional)"
              placeholder={
                movementModalType === 'SUPPLY'
                  ? 'Ex: Troco extra adicionado'
                  : 'Ex: Pagamento fornecedor de gelo'
              }
              fullWidth
              size="small"
              value={movementDescription}
              onChange={(e) => setMovementDescription(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            color="inherit"
            disabled={shiftActionLoading}
            onClick={() => setMovementModalType(null)}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            color={movementModalType === 'SUPPLY' ? 'success' : 'warning'}
            disabled={shiftActionLoading}
            onClick={handleCreateCashMovement}
          >
            {shiftActionLoading ? 'Salvando...' : 'Confirmar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal: Fechar Turno de Caixa */}
      <Dialog
        open={closeSessionModal}
        onClose={() => !shiftActionLoading && setCloseSessionModal(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Encerrar Turno de Caixa</DialogTitle>
        <DialogContent dividers>
          {activeSession ? (
            <Stack spacing={2}>
              <Paper
                variant="outlined"
                sx={{ p: 1.5, bgcolor: 'background.default' }}
              >
                <Stack spacing={0.5}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="textSecondary">
                      Vendas no Turno ({activeSession.shiftClosedTabsCount}{' '}
                      comandas):
                    </Typography>
                    <Typography variant="body2" fontWeight={700}>
                      {formatBRL(activeSession.shiftTotalReceived)}
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="textSecondary">
                      Fundo Inicial:
                    </Typography>
                    <Typography variant="body2">
                      {formatBRL(activeSession.openingBalance)}
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="textSecondary">
                      Vendas em Dinheiro:
                    </Typography>
                    <Typography variant="body2">
                      {formatBRL(activeSession.shiftTotalsByMethod.CASH)}
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="success.main">
                      (+) Suprimentos:
                    </Typography>
                    <Typography variant="body2" color="success.main">
                      {formatBRL(activeSession.totalSupplies)}
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="error.main">
                      (-) Sangrias:
                    </Typography>
                    <Typography variant="body2" color="error.main">
                      - {formatBRL(activeSession.totalWithdrawals)}
                    </Typography>
                  </Stack>
                  <Divider sx={{ my: 0.5 }} />
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="subtitle2" fontWeight={800}>
                      Esperado na Gaveta:
                    </Typography>
                    <Typography
                      variant="subtitle2"
                      fontWeight={800}
                      color="primary.main"
                    >
                      {formatBRL(activeSession.expectedDrawerCash)}
                    </Typography>
                  </Stack>
                </Stack>
              </Paper>

              <TextField
                label="Valor Contado na Gaveta (R$)"
                placeholder="0,00"
                fullWidth
                size="small"
                value={closingBalanceInput}
                onChange={(e) => setClosingBalanceInput(e.target.value)}
                inputProps={{ inputMode: 'decimal' }}
              />

              <TextField
                label="Observações do Fechamento (opcional)"
                fullWidth
                size="small"
                multiline
                rows={2}
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
              />

              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={printOnCloseShift}
                    onChange={(e) => setPrintOnCloseShift(e.target.checked)}
                  />
                }
                label={
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <IconPrinter size={16} />
                    <Typography variant="body2">
                      Imprimir relatório de fechamento do turno
                    </Typography>
                  </Stack>
                }
              />
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            color="inherit"
            disabled={shiftActionLoading}
            onClick={() => setCloseSessionModal(false)}
          >
            Voltar
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={shiftActionLoading}
            onClick={handleCloseCashSession}
          >
            {shiftActionLoading ? 'Encerrando...' : 'Confirmar Fechamento'}
          </Button>
        </DialogActions>
      </Dialog>

      <CashierTabModal
        open={selectedTabId !== null}
        tabId={selectedTabId}
        onClose={() => setSelectedTabId(null)}
        onChanged={handleModalChanged}
      />

      <CounterSaleModal
        open={counterModalOpen}
        initialTabType={counterModalInitialType}
        onClose={() => setCounterModalOpen(false)}
        onCompleted={handleCounterModalCompleted}
      />
    </>
  );

  if (embedded) {
    return content;
  }

  return (
    <PageContainer
      title="Frente de Caixa | Tavola"
      description="Frente de Caixa: comandas em fechamento e resumo do dia"
    >
      {content}
    </PageContainer>
  );
};

export default CashierDashboard;
