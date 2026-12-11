import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconBellRinging,
  IconCash,
  IconChefHat,
  IconClipboardList,
  IconLock,
  IconLockOpen,
  IconPackage,
  IconPlus,
} from '@tabler/icons-react';
import { useSearchParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import axiosServices from 'src/utils/axios';
import { RestaurantTableItem } from './Tables';
import WaiterTables from '../waiter/WaiterTables';
import KitchenQueue, { KitchenQueueItem } from '../kitchen/KitchenQueue';
import CashierDashboard, { CashierSummary } from '../cashier/CashierDashboard';
import CounterSaleModal, {
  NonTableTabType,
} from '../cashier/CounterSaleModal';

type OperationTab = 'waiter' | 'kitchen' | 'cashier';

interface OperationCounters {
  totalTables: number;
  occupiedTables: number;
  closingTables: number;
  kitchenActiveGroups: number;
  readyItems: number;
  cashSessionOpen: boolean;
}

function parseOperationTab(value: string | null): OperationTab {
  if (value === 'kitchen' || value === 'cashier' || value === 'waiter') {
    return value;
  }
  return 'waiter';
}

const OperationHub = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseOperationTab(searchParams.get('tab'));
  const [counterModalOpen, setCounterModalOpen] = useState(false);
  const [counterModalInitialType, setCounterModalInitialType] =
    useState<NonTableTabType>('COUNTER');

  const [counters, setCounters] = useState<OperationCounters>({
    totalTables: 0,
    occupiedTables: 0,
    closingTables: 0,
    kitchenActiveGroups: 0,
    readyItems: 0,
    cashSessionOpen: false,
  });

  const fetchCounters = useCallback(async () => {
    try {
      const [tablesRes, queueRes, summaryRes] = await Promise.all([
        axiosServices.get<RestaurantTableItem[]>('/tables?onlyActive=true'),
        axiosServices.get<KitchenQueueItem[]>('/orders/queue'),
        axiosServices.get<CashierSummary>('/tabs/cashier/summary?scope=day'),
      ]);

      const tables = tablesRes.data;
      const queue = queueRes.data;

      const occupiedTables = tables.filter((t) => t.status !== 'FREE').length;
      const closingTables = tables.filter(
        (t) => t.activeTab?.status === 'CLOSING',
      ).length;

      const activeKitchenGroupKeys = new Set<string>();
      let readyItems = 0;

      for (const item of queue) {
        if (item.status === 'READY') {
          readyItems += 1;
        } else if (item.status === 'PENDING' || item.status === 'PREPARING') {
          activeKitchenGroupKeys.add(`${item.tabId}:${item.status}`);
        }
      }

      setCounters({
        totalTables: tables.length,
        occupiedTables,
        closingTables,
        kitchenActiveGroups: activeKitchenGroupKeys.size,
        readyItems,
        cashSessionOpen: Boolean(summaryRes.data.activeSession),
      });
    } catch {
      // Erros de rede já são exibidos pelo módulo ativo
    }
  }, []);

  useEffect(() => {
    fetchCounters();
  }, [fetchCounters]);

  useRealtimeSync(
    ['tables:updated', 'tabs:updated', 'orders:updated'],
    fetchCounters,
  );

  const handleTabChange = (_event: React.SyntheticEvent, nextTab: OperationTab) => {
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  return (
    <PageContainer
      title="Central Operacional | Tavola"
      description="Operação unificada de Mesas, Cozinha e Caixa em uma única tela"
    >
      <Box>
        <Paper
          variant="outlined"
          sx={{
            mb: 2.5,
            borderRadius: `${DESIGN_TOKENS.radius.card}px`,
            borderColor: 'divider',
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              px: { xs: 2, sm: 3 },
              pt: 2.25,
              pb: 1.75,
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', md: 'center' }}
              spacing={1.5}
            >
              <Box>
                <Typography variant="h5" fontWeight={800}>
                  Central Operacional (Tela Única)
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Alterne rapidamente entre Garçom, Cozinha, Caixa e Venda Balcão no mesmo dispositivo
                </Typography>
              </Box>

              <Stack
                direction="row"
                spacing={1}
                flexWrap="wrap"
                alignItems="center"
                useFlexGap
              >
                <Chip
                  size="small"
                  color={counters.cashSessionOpen ? 'success' : 'default'}
                  variant={counters.cashSessionOpen ? 'filled' : 'outlined'}
                  icon={
                    counters.cashSessionOpen ? (
                      <IconLockOpen size={15} />
                    ) : (
                      <IconLock size={15} />
                    )
                  }
                  label={
                    counters.cashSessionOpen ? 'Turno Aberto' : 'Turno Fechado'
                  }
                  onClick={() =>
                    setSearchParams({ tab: 'cashier' }, { replace: true })
                  }
                  sx={{ fontWeight: 700, cursor: 'pointer' }}
                />
                {counters.readyItems > 0 ? (
                  <Chip
                    size="small"
                    color="success"
                    icon={<IconBellRinging size={15} />}
                    label={`${counters.readyItems} pronto(s) na cozinha`}
                    onClick={() => setSearchParams({ tab: 'waiter' }, { replace: true })}
                    sx={{ fontWeight: 700, cursor: 'pointer' }}
                  />
                ) : null}
                {counters.closingTables > 0 ? (
                  <Chip
                    size="small"
                    color="error"
                    icon={<IconCash size={15} />}
                    label={`${counters.closingTables} pedindo a conta`}
                    onClick={() => setSearchParams({ tab: 'cashier' }, { replace: true })}
                    sx={{ fontWeight: 700, cursor: 'pointer' }}
                  />
                ) : null}
                <Button
                  variant="contained"
                  color="secondary"
                  size="small"
                  startIcon={<IconPackage size={16} />}
                  onClick={() => {
                    setCounterModalInitialType('TAKEOUT');
                    setCounterModalOpen(true);
                  }}
                  sx={{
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
                  sx={{ fontWeight: 700 }}
                >
                  Venda Balcão
                </Button>
              </Stack>
            </Stack>
          </Box>

          <Tabs
            value={activeTab}
            onChange={handleTabChange}
            variant="fullWidth"
            TabIndicatorProps={{
              sx: {
                height: 3,
                borderRadius: '3px 3px 0 0',
              },
            }}
            sx={{
              minHeight: 56,
              bgcolor: isDark
                ? alpha(theme.palette.background.default, 0.55)
                : alpha(theme.palette.primary.main, 0.03),
              '& .MuiTab-root': {
                minHeight: 56,
                fontWeight: 700,
                textTransform: 'none',
                fontSize: { xs: '0.85rem', sm: '0.95rem' },
                color: 'text.secondary',
                transition: theme.transitions.create(
                  ['background-color', 'color'],
                  { duration: theme.transitions.duration.shortest },
                ),
                '&:hover': {
                  bgcolor: alpha(
                    theme.palette.primary.main,
                    isDark ? 0.1 : 0.05,
                  ),
                },
                '&.Mui-selected': {
                  color: 'primary.main',
                  bgcolor: 'background.paper',
                },
              },
            }}
          >
            <Tab
              value="waiter"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <IconClipboardList size={19} />
                  <span>Mesas / Garçom</span>
                  {counters.readyItems > 0 ? (
                    <Chip
                      size="small"
                      color="success"
                      label={`${counters.readyItems} pronto${counters.readyItems > 1 ? 's' : ''}`}
                      sx={{ height: 22, fontWeight: 800 }}
                    />
                  ) : counters.totalTables > 0 ? (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`${counters.occupiedTables}/${counters.totalTables}`}
                      sx={{ height: 22, fontWeight: 700 }}
                    />
                  ) : null}
                </Stack>
              }
            />

            <Tab
              value="kitchen"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <IconChefHat size={19} />
                  <span>Cozinha (KDS)</span>
                  {counters.kitchenActiveGroups > 0 ? (
                    <Chip
                      size="small"
                      color="warning"
                      label={counters.kitchenActiveGroups}
                      sx={{ height: 22, fontWeight: 800 }}
                    />
                  ) : null}
                </Stack>
              }
            />

            <Tab
              value="cashier"
              label={
                <Stack direction="row" spacing={1} alignItems="center">
                  <IconCash size={19} />
                  <span>Frente de Caixa</span>
                  {counters.closingTables > 0 ? (
                    <Chip
                      size="small"
                      color="error"
                      label={counters.closingTables}
                      sx={{ height: 22, fontWeight: 800 }}
                    />
                  ) : null}
                </Stack>
              }
            />
          </Tabs>
        </Paper>

        {activeTab === 'waiter' ? (
          <WaiterTables embedded onDataChanged={fetchCounters} />
        ) : null}
        {activeTab === 'kitchen' ? (
          <KitchenQueue embedded onDataChanged={fetchCounters} />
        ) : null}
        {activeTab === 'cashier' ? (
          <CashierDashboard embedded onDataChanged={fetchCounters} />
        ) : null}

        <CounterSaleModal
          open={counterModalOpen}
          initialTabType={counterModalInitialType}
          onClose={() => setCounterModalOpen(false)}
          onCompleted={() => fetchCounters()}
        />
      </Box>
    </PageContainer>
  );
};

export default OperationHub;
