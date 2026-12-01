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
  IconClock,
  IconCreditCard,
  IconLock,
  IconLockOpen,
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
import { ActiveTabSummary, RestaurantTableItem } from '../admin/Tables';
import CashierHistoryTab from './CashierHistoryTab';
import CashierTabModal from './CashierTabModal';
import CounterSaleModal from './CounterSaleModal';

export type CashierPaymentMethod = 'PIX' | 'CARD' | 'CASH';
export type CashierSummaryScope = 'day' | 'shift';

export interface ActiveCounterTab {
  id: string;
  type: 'TABLE' | 'COUNTER';
  customerName: string | null;
  status: 'OPEN' | 'CLOSING';
  subtotal: number;
  total: number;
  openedAt: string;
  openedByName: string | null;
  itemsCount: number;
}

export interface CashierClosedTab {
  id: string;
  tabType: 'TABLE' | 'COUNTER';
  tableNumber: number | null;
  customerName: string | null;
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
  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [counterTabs, setCounterTabs] = useState<ActiveCounterTab[]>([]);
  const [summary, setSummary] = useState<CashierSummary | null>(null);
  const [summaryScope, setSummaryScope] = useState<CashierSummaryScope>('day');
  const [view, setView] = useState<CashierView>('ACTIVE');
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);
  const [counterModalOpen, setCounterModalOpen] = useState(false);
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
      const [tablesRes, counterRes, summaryRes] = await Promise.all([
        axiosServices.get<RestaurantTableItem[]>('/tables?onlyActive=true'),
        axiosServices.get<ActiveCounterTab[]>('/tabs/counter'),
        axiosServices.get<CashierSummary>(
          `/tabs/cashier/summary?scope=${summaryScope}`,
        ),
      ]);
      setTables(tablesRes.data);
      setCounterTabs(counterRes.data);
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

  const hasActiveTabs =
    tables.some((table) => table.activeTab !== null) || counterTabs.length > 0;

  useEffect(() => {
    if (!hasActiveTabs) return undefined;
    const clockInterval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(clockInterval);
  }, [hasActiveTabs]);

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

  const content = (
    <>
      <DashboardCard
        title="Frente de Caixa"
        subtitle="Confira comandas em fechamento, gerencie o turno de caixa (sangria/suprimento) e registre vendas de balcão"
        action={
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              variant="contained"
              color="primary"
              size="small"
              startIcon={<IconPlus size={16} />}
              onClick={() => setCounterModalOpen(true)}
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
              onClose={() => setSuccessMessage(null)}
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

              {/* Comandas de Balcão Abertas (sem mesa) */}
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
                      Comandas de Balcão Abertas ({counterTabs.length})
                    </Typography>
                  </Stack>

                  <Grid container spacing={{ xs: 1.5, sm: 2 }}>
                    {counterTabs.map((ctab) => (
                      <Grid item xs={12} sm={6} md={4} lg={3} key={ctab.id}>
                        <Card
                          variant="outlined"
                          sx={{
                            borderTop: `6px solid ${counterSurface.accentColor}`,
                            bgcolor: counterSurface.backgroundColor,
                            borderColor:
                              ctab.id === selectedTabId
                                ? counterSurface.accentColor
                                : counterSurface.borderColor,
                            borderRadius: 2,
                            height: '100%',
                            outline:
                              ctab.id === selectedTabId
                                ? `2px solid ${counterSurface.accentColor}`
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
                                mb={1}
                                spacing={1}
                              >
                                <Typography
                                  fontWeight={800}
                                  sx={{ fontSize: '1.1rem' }}
                                  noWrap
                                >
                                  {ctab.customerName || 'Balcão'}
                                </Typography>
                                <Chip
                                  size="small"
                                  color="secondary"
                                  label="Balcão"
                                  sx={{ fontWeight: 700 }}
                                />
                              </Stack>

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
                    ))}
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
        onClose={() => setCounterModalOpen(false)}
        onCompleted={handleModalChanged}
      />
    </>
  );

  if (embedded) {
    return content;
  }

  return (
    <PageContainer
      title="Frente de Caixa | Comanda Digital"
      description="Frente de Caixa: comandas em fechamento e resumo do dia"
    >
      {content}
    </PageContainer>
  );
};

export default CashierDashboard;
