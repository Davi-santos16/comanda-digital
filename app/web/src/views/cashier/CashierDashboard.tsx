import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Grid,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconBellRinging,
  IconCash,
  IconClock,
  IconCreditCard,
  IconPlus,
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
  total: number;
  payments: {
    id: string;
    method: CashierPaymentMethod;
    amount: number;
  }[];
}

export interface CashierSummary {
  date: string;
  totalReceived: number;
  closedTabsCount: number;
  totalsByMethod: Record<CashierPaymentMethod, number>;
  closedTabs: CashierClosedTab[];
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
  const [view, setView] = useState<CashierView>('ACTIVE');
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);
  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const fetchData = useCallback(async () => {
    try {
      const [tablesRes, counterRes, summaryRes] = await Promise.all([
        axiosServices.get<RestaurantTableItem[]>('/tables?onlyActive=true'),
        axiosServices.get<ActiveCounterTab[]>('/tabs/counter'),
        axiosServices.get<CashierSummary>('/tabs/cashier/summary'),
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
  }, []);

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

  const handleModalChanged = () => {
    fetchData();
    onDataChanged?.();
  };

  const content = (
    <>
      <DashboardCard
        title="Frente de Caixa"
        subtitle="Confira comandas em fechamento, registre vendas de balcão e acompanhe o caixa do dia"
        action={
          <Stack direction="row" spacing={1}>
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

          {/* Resumo do dia */}
          <Grid container spacing={2} mb={3}>
            <Grid item xs={6} md={3}>
              <SummaryCard
                label="Total recebido hoje"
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
                label="Comandas fechadas"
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
            <Tab value="HISTORY" label="Histórico do Dia" />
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
            <CashierHistoryTab tabs={summary ? summary.closedTabs : []} />
          )}
        </Box>
      </DashboardCard>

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
