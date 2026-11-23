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
} from '@mui/material';
import {
  IconBellRinging,
  IconCash,
  IconClock,
  IconCreditCard,
  IconQrcode,
  IconReceipt2,
  IconRefresh,
  IconToolsKitchen2,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';
import { ActiveTabSummary, RestaurantTableItem } from '../admin/Tables';
import CashierHistoryTab from './CashierHistoryTab';
import CashierTabModal from './CashierTabModal';

export type CashierPaymentMethod = 'PIX' | 'CARD' | 'CASH';

export interface CashierClosedTab {
  id: string;
  tableNumber: number;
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

const POLLING_INTERVAL_MS = 5000;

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
  const { table, tab } = data;
  const accentColor = highlight ? '#d32f2f' : '#ed6c02';
  const backgroundColor = highlight
    ? 'rgba(211, 47, 47, 0.10)'
    : 'rgba(237, 108, 2, 0.08)';

  return (
    <Card
      variant="outlined"
      sx={{
        borderTop: `6px solid ${accentColor}`,
        bgcolor: backgroundColor,
        borderRadius: 2,
        height: '100%',
        outline: selected ? `2px solid ${accentColor}` : 'none',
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
  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [summary, setSummary] = useState<CashierSummary | null>(null);
  const [view, setView] = useState<CashierView>('ACTIVE');
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const fetchData = useCallback(async () => {
    try {
      const [tablesRes, summaryRes] = await Promise.all([
        axiosServices.get<RestaurantTableItem[]>('/tables?onlyActive=true'),
        axiosServices.get<CashierSummary>('/tabs/cashier/summary'),
      ]);
      setTables(tablesRes.data);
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
    const interval = setInterval(fetchData, POLLING_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchData]);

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

  const handleModalChanged = () => {
    fetchData();
    onDataChanged?.();
  };

  const content = (
    <>
      <DashboardCard
        title="Frente de Caixa"
        subtitle="Confira comandas em fechamento e acompanhe o caixa do dia"
        action={
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconRefresh size={16} />}
            onClick={fetchData}
            sx={{ minHeight: 38 }}
          >
            Atualizar
          </Button>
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
                color="#2e7d32"
                icon={<IconReceipt2 size={18} color="#2e7d32" />}
              />
            </Grid>
            <Grid item xs={6} md={2}>
              <SummaryCard
                label="PIX"
                value={formatBRL(summary?.totalsByMethod.PIX ?? 0)}
                color="#00897b"
                icon={<IconQrcode size={18} color="#00897b" />}
              />
            </Grid>
            <Grid item xs={6} md={2}>
              <SummaryCard
                label="Cartão"
                value={formatBRL(summary?.totalsByMethod.CARD ?? 0)}
                color="#1976d2"
                icon={<IconCreditCard size={18} color="#1976d2" />}
              />
            </Grid>
            <Grid item xs={6} md={2}>
              <SummaryCard
                label="Dinheiro"
                value={formatBRL(summary?.totalsByMethod.CASH ?? 0)}
                color="#ed6c02"
                icon={<IconCash size={18} color="#ed6c02" />}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <SummaryCard
                label="Comandas fechadas"
                value={String(summary?.closedTabsCount ?? 0)}
                color="#6a1b9a"
                icon={<IconReceipt2 size={18} color="#6a1b9a" />}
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
              label={`Comandas Ativas (${tabsWithTable.length})`}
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
                  borderLeft: '6px solid #d32f2f',
                  bgcolor: 'rgba(211, 47, 47, 0.04)',
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" mb={1.5}>
                  <IconBellRinging size={22} color="#d32f2f" />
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
