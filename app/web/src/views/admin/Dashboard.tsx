import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  Card,
  CircularProgress,
  Grid,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import { IconFileAnalytics, IconRefresh } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import axiosServices from 'src/utils/axios';
import {
  DashboardLiveOperationData,
  DashboardPeriod,
  DashboardReportData,
  DashboardSummaryData,
  PERIOD_LABELS,
} from './dashboard.types';
import {
  DashboardCategoryAndWaiterCards,
  DashboardPaymentMethodsCard,
} from './DashboardSalesBreakdown';
import {
  DashboardRecentSalesTable,
  DashboardTopProductsTable,
} from './DashboardSalesTables';
import DashboardSummary from './DashboardSummary';

const DashboardRevenueChart = lazy(() => import('./DashboardRevenueChart'));

const DEFAULT_SUMMARY: DashboardSummaryData = {
  totalRevenue: 0,
  subtotalRevenue: 0,
  serviceFeeRevenue: 0,
  salesCount: 0,
  averageTicket: 0,
  itemsSoldCount: 0,
  canceledTabsCount: 0,
};

const DEFAULT_LIVE: DashboardLiveOperationData = {
  openTabsCount: 0,
  closingTabsCount: 0,
  openConsumptionTotal: 0,
  occupiedTablesCount: 0,
  totalActiveTablesCount: 0,
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<DashboardPeriod>('7d');
  const [report, setReport] = useState<DashboardReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState<number>(0);

  const fetchReport = useCallback(
    async (
      selectedPeriod: DashboardPeriod,
      options: { silent?: boolean } = {},
    ) => {
      if (!options.silent) {
        setLoading(true);
        setErrorMessage(null);
      }

      try {
        const response = await axiosServices.get<DashboardReportData>(
          '/reports/dashboard',
          {
            params: { period: selectedPeriod },
          },
        );
        setReport(response.data);
        setRefreshKey((prev) => prev + 1);
        if (options.silent) {
          setErrorMessage(null);
        }
      } catch (err) {
        if (!options.silent) {
          const apiError = err as { message?: string };
          setErrorMessage(
            apiError?.message ||
              'Não foi possível carregar os indicadores da dashboard.',
          );
        }
      } finally {
        if (!options.silent) {
          setLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    void fetchReport(period);
  }, [fetchReport, period]);

  const handleSilentSync = useCallback(() => {
    void fetchReport(period, { silent: true });
  }, [fetchReport, period]);

  useRealtimeSync(['tabs:updated', 'tables:updated'], handleSilentSync, {
    debounceMs: 1500,
  });

  const summary = report?.summary ?? DEFAULT_SUMMARY;
  const live = report?.liveOperation ?? DEFAULT_LIVE;
  const topProduct = report?.topProduct ?? null;
  const dailySales = report?.dailySales ?? [];

  return (
    <PageContainer
      title="Dashboard de Vendas | Comanda Digital"
      description="Acompanhe faturamento, quantidade de vendas e os pratos que mais saíram"
    >
      <Box>
        {/* Cabeçalho e filtro de período */}
        <Card sx={{ mb: 3, p: { xs: 2, md: 3 } }} elevation={9}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="h4" fontWeight={700}>
                Dashboard de Vendas
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Visão geral do faturamento, volume de vendas e pratos mais
                pedidos ({PERIOD_LABELS[period]})
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={1.5}
              flexWrap="wrap"
              useFlexGap
              alignItems="center"
            >
              <ButtonGroup variant="outlined" size="small">
                {(Object.keys(PERIOD_LABELS) as DashboardPeriod[]).map(
                  (key) => (
                    <Button
                      key={key}
                      variant={period === key ? 'contained' : 'outlined'}
                      onClick={() => setPeriod(key)}
                    >
                      {PERIOD_LABELS[key]}
                    </Button>
                  ),
                )}
              </ButtonGroup>

              <Button
                variant="outlined"
                size="small"
                startIcon={<IconRefresh size={16} />}
                onClick={() => void fetchReport(period)}
                disabled={loading}
              >
                Atualizar
              </Button>

              <Button
                variant="contained"
                color="primary"
                size="small"
                startIcon={<IconFileAnalytics size={16} />}
                onClick={() =>
                  navigate(`/empresa/relatorios?period=${period}`)
                }
              >
                Exportar PDF / CSV
              </Button>
            </Stack>
          </Stack>
        </Card>

        {errorMessage ? (
          <Alert severity="error" sx={{ mb: 3 }}>
            {errorMessage}
          </Alert>
        ) : null}

        <DashboardSummary
          summary={summary}
          live={live}
          topProduct={topProduct}
        />

        {loading && !report ? (
          <Box display="flex" justifyContent="center" py={8}>
            <CircularProgress />
          </Box>
        ) : (
          <Grid container spacing={3} alignItems="stretch">
            {/* Gráfico de Evolução de Faturamento */}
            <Grid
              item
              xs={12}
              lg={8}
              sx={{
                minWidth: 0,
                '& > .MuiCard-root': { height: '100%' },
              }}
            >
              <Suspense
                fallback={
                  <DashboardCard
                    title="Evolução de Vendas"
                    subtitle={`Faturamento diário em reais (${PERIOD_LABELS[period]})`}
                  >
                    <Skeleton
                      variant="rounded"
                      width="100%"
                      height={320}
                    />
                  </DashboardCard>
                }
              >
                <DashboardRevenueChart
                  period={period}
                  dailySales={dailySales}
                />
              </Suspense>
            </Grid>

            {/* Faturamento por Forma de Pagamento */}
            <Grid
              item
              xs={12}
              lg={4}
              sx={{
                minWidth: 0,
                '& > .MuiCard-root': { height: '100%' },
              }}
            >
              <DashboardPaymentMethodsCard
                salesByPaymentMethod={report?.salesByPaymentMethod ?? []}
                totalRevenue={summary.totalRevenue}
              />
            </Grid>

            {/* Ranking de Pratos / Produtos Mais Vendidos */}
            <Grid item xs={12} lg={7}>
              <DashboardTopProductsTable
                topProducts={report?.topProducts ?? []}
              />
            </Grid>

            {/* Vendas por Categoria e por Garçom */}
            <Grid item xs={12} lg={5}>
              <DashboardCategoryAndWaiterCards
                salesByCategory={report?.salesByCategory ?? []}
                salesByWaiter={report?.salesByWaiter ?? []}
              />
            </Grid>

            {/* Últimas Vendas / Comandas Fechadas */}
            <Grid item xs={12}>
              <DashboardRecentSalesTable
                recentSales={report?.recentSales ?? []}
                period={period}
                totalSalesInPeriod={summary.salesCount}
                refreshKey={refreshKey}
              />
            </Grid>
          </Grid>
        )}
      </Box>
    </PageContainer>
  );
};

export default AdminDashboard;
