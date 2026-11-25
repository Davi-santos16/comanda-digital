import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  ButtonGroup,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  IconArmchair,
  IconCash,
  IconCreditCard,
  IconDeviceDesktop,
  IconFlame,
  IconQrcode,
  IconReceipt2,
  IconRefresh,
  IconShoppingBag,
  IconToolsKitchen2,
  IconTrendingUp,
  IconTrophy,
  IconUsers,
} from '@tabler/icons-react';
import Chart from 'react-apexcharts';
import { ApexOptions } from 'apexcharts';
import { useNavigate } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';

export type DashboardPeriod = 'today' | '7d' | '30d' | 'all';

export interface TopProductItem {
  productId: string;
  productName: string;
  categoryName: string;
  unitPrice: number;
  quantitySold: number;
  totalRevenue: number;
  ordersCount: number;
  sharePercentage: number;
}

export interface CategorySalesItem {
  categoryId: string;
  categoryName: string;
  quantitySold: number;
  totalRevenue: number;
  percentage: number;
}

export interface PaymentMethodSalesItem {
  method: 'PIX' | 'CARD' | 'CASH';
  count: number;
  totalAmount: number;
  percentage: number;
}

export interface WaiterSalesItem {
  waiterId: string;
  waiterName: string;
  itemsSold: number;
  totalRevenue: number;
}

export interface DailySalesItem {
  date: string;
  label: string;
  revenue: number;
  salesCount: number;
  itemsSold: number;
}

export interface RecentSaleItem {
  id: string;
  tabType: 'TABLE' | 'COUNTER';
  tableNumber: number | null;
  customerName: string | null;
  waiterName: string | null;
  closedByName: string | null;
  paymentMethod: 'PIX' | 'CARD' | 'CASH' | null;
  itemsCount: number;
  subtotal: number;
  serviceFee: number;
  total: number;
  closedAt: string | null;
}

export interface DashboardReportData {
  period: DashboardPeriod;
  summary: {
    totalRevenue: number;
    subtotalRevenue: number;
    serviceFeeRevenue: number;
    salesCount: number;
    averageTicket: number;
    itemsSoldCount: number;
    canceledTabsCount: number;
  };
  liveOperation: {
    openTabsCount: number;
    closingTabsCount: number;
    openConsumptionTotal: number;
    occupiedTablesCount: number;
    totalActiveTablesCount: number;
  };
  topProduct: TopProductItem | null;
  topProducts: TopProductItem[];
  salesByCategory: CategorySalesItem[];
  salesByPaymentMethod: PaymentMethodSalesItem[];
  salesByWaiter: WaiterSalesItem[];
  dailySales: DailySalesItem[];
  recentSales: RecentSaleItem[];
}

const PERIOD_LABELS: Record<DashboardPeriod, string> = {
  today: 'Hoje',
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  all: 'Todo o período',
};

const PAYMENT_METHOD_INFO: Record<
  'PIX' | 'CARD' | 'CASH',
  {
    label: string;
    color: 'success' | 'primary' | 'warning';
    icon: typeof IconQrcode;
  }
> = {
  PIX: { label: 'PIX', color: 'success', icon: IconQrcode },
  CARD: { label: 'Cartão', color: 'primary', icon: IconCreditCard },
  CASH: { label: 'Dinheiro', color: 'warning', icon: IconCash },
};

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const AdminDashboard = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<DashboardPeriod>('7d');
  const [report, setReport] = useState<DashboardReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchReport = useCallback(async (selectedPeriod: DashboardPeriod) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await axiosServices.get<DashboardReportData>(
        '/reports/dashboard',
        {
          params: { period: selectedPeriod },
        },
      );
      setReport(response.data);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          'Não foi possível carregar os indicadores da dashboard.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport(period);
  }, [fetchReport, period]);

  const dailySales = report?.dailySales ?? [];
  const maxDailyRevenue = dailySales.reduce(
    (max, item) => (item.revenue > max ? item.revenue : max),
    0,
  );
  const isSinglePoint = dailySales.length <= 1;

  const revenueChartOptions: ApexOptions = {
    chart: {
      type: isSinglePoint ? 'bar' : 'area',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      foreColor: theme.palette.text.secondary,
      toolbar: { show: false },
      sparkline: { enabled: false },
      parentHeightOffset: 0,
    },
    colors: [theme.palette.primary.main, theme.palette.secondary.main],
    dataLabels: { enabled: false },
    plotOptions: {
      bar: {
        borderRadius: 6,
        columnWidth: '32%',
      },
    },
    stroke: {
      curve: 'smooth',
      width: isSinglePoint ? 0 : 3,
    },
    markers: {
      size: isSinglePoint ? 0 : 4,
      strokeWidth: 2,
      hover: { size: 6 },
    },
    fill: isSinglePoint
      ? { type: 'solid', opacity: 0.9 }
      : {
          type: 'gradient',
          gradient: {
            shadeIntensity: 0,
            inverseColors: false,
            opacityFrom: 0.35,
            opacityTo: 0.05,
            stops: [20, 100],
          },
        },
    grid: {
      borderColor: theme.palette.divider,
      strokeDashArray: 3,
      padding: {
        left: 8,
        right: 12,
      },
    },
    xaxis: {
      categories: dailySales.map((d) => d.label),
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        hideOverlappingLabels: true,
        trim: true,
        style: {
          colors: theme.palette.text.secondary,
          fontSize: '12px',
        },
      },
    },
    yaxis: {
      min: 0,
      max: maxDailyRevenue === 0 ? 100 : undefined,
      forceNiceScale: true,
      labels: {
        style: {
          colors: theme.palette.text.secondary,
          fontSize: '12px',
        },
        formatter: (val: number) => `R$ ${Math.round(val)}`,
      },
    },
    tooltip: {
      theme: theme.palette.mode === 'dark' ? 'dark' : 'light',
      y: {
        formatter: (val: number) => formatCurrency(val),
      },
    },
  };

  const revenueChartSeries = [
    {
      name: 'Faturamento (R$)',
      data: dailySales.map((d) => d.revenue),
    },
  ];

  const summary = report?.summary ?? {
    totalRevenue: 0,
    subtotalRevenue: 0,
    serviceFeeRevenue: 0,
    salesCount: 0,
    averageTicket: 0,
    itemsSoldCount: 0,
    canceledTabsCount: 0,
  };

  const live = report?.liveOperation ?? {
    openTabsCount: 0,
    closingTabsCount: 0,
    openConsumptionTotal: 0,
    occupiedTablesCount: 0,
    totalActiveTablesCount: 0,
  };

  const topProduct = report?.topProduct ?? null;

  return (
    <PageContainer
      title="Dashboard de Vendas | Comanda Digital"
      description="Acompanhe faturamento, quantidade de vendas e os pratos que mais saíram"
    >
      <Box>
        {/* Cabeçalho e filtro de período */}
        <Card
          sx={{ mb: 3, p: { xs: 2, md: 3 } }}
          elevation={9}
        >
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
                Visão geral do faturamento, volume de vendas e pratos mais pedidos ({PERIOD_LABELS[period]})
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={1.5}
              flexWrap="wrap"
              alignItems="center"
            >
              <ButtonGroup variant="outlined" size="small">
                {(Object.keys(PERIOD_LABELS) as DashboardPeriod[]).map((key) => (
                  <Button
                    key={key}
                    variant={period === key ? 'contained' : 'outlined'}
                    onClick={() => setPeriod(key)}
                  >
                    {PERIOD_LABELS[key]}
                  </Button>
                ))}
              </ButtonGroup>

              <Button
                variant="outlined"
                size="small"
                startIcon={<IconRefresh size={16} />}
                onClick={() => fetchReport(period)}
                disabled={loading}
              >
                Atualizar
              </Button>
            </Stack>
          </Stack>
        </Card>

        {errorMessage && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {errorMessage}
          </Alert>
        )}

        {/* Faixa de Operação em Tempo Real */}
        <Card
          sx={{
            mb: 3,
            p: 0,
            bgcolor: 'primary.light',
            border: `1px solid ${theme.palette.primary.main}`,
          }}
          elevation={0}
        >
          <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              spacing={2}
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Avatar sx={{ bgcolor: 'primary.main', width: 38, height: 38 }}>
                  <IconArmchair size={20} />
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" fontWeight={700} color="primary.main">
                    Operação Agora na Loja
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    Status instantâneo das mesas e comandas em andamento
                  </Typography>
                </Box>
              </Stack>

              <Stack
                direction="row"
                spacing={1.5}
                flexWrap="wrap"
                alignItems="center"
                useFlexGap
              >
                <Chip
                  label={`Mesas ocupadas: ${live.occupiedTablesCount} / ${live.totalActiveTablesCount}`}
                  color="primary"
                  variant="filled"
                  onClick={() => navigate('/empresa/operacao?tab=waiter')}
                  sx={{ cursor: 'pointer' }}
                />
                <Chip
                  label={`Comandas abertas: ${live.openTabsCount + live.closingTabsCount} (${live.closingTabsCount} fechando)`}
                  color={live.closingTabsCount > 0 ? 'warning' : 'info'}
                  variant="filled"
                  onClick={() =>
                    navigate(
                      live.closingTabsCount > 0
                        ? '/empresa/operacao?tab=cashier'
                        : '/empresa/operacao?tab=waiter',
                    )
                  }
                  sx={{ cursor: 'pointer' }}
                />
                <Chip
                  label={`Consumo em aberto: ${formatCurrency(live.openConsumptionTotal)}`}
                  color="success"
                  variant="filled"
                  onClick={() => navigate('/empresa/operacao?tab=cashier')}
                  sx={{ cursor: 'pointer' }}
                />
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<IconDeviceDesktop size={16} />}
                  onClick={() => navigate('/empresa/operacao')}
                  sx={{ fontWeight: 700 }}
                >
                  Abrir Operação
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>

        {/* 4 Cards Principais (Quanto vendeu, Quantos vendeu, Ticket médio, Prato que mais saiu) */}
        <Grid container spacing={3} sx={{ mb: 3 }}>
          {/* 1. O Quanto Vendeu (Faturamento Total) */}
          <Grid item xs={12} sm={6} lg={3}>
            <Card sx={{ height: '100%', p: 0 }} elevation={9}>
              <CardContent>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="flex-start"
                  mb={2}
                >
                  <Box sx={{ minWidth: 0, pr: 1 }}>
                    <Typography
                      variant="subtitle2"
                      color="textSecondary"
                      fontWeight={600}
                    >
                      QUANTO VENDEU (FATURAMENTO)
                    </Typography>
                    <Typography
                      variant="h4"
                      fontWeight={800}
                      mt={1}
                      color="success.main"
                      noWrap
                    >
                      {formatCurrency(summary.totalRevenue)}
                    </Typography>
                  </Box>
                  <Avatar
                    sx={{
                      bgcolor: 'success.light',
                      color: 'success.main',
                      width: 48,
                      height: 48,
                      flexShrink: 0,
                    }}
                  >
                    <IconCash size={26} />
                  </Avatar>
                </Stack>
                <Divider sx={{ my: 1.5 }} />
                <Stack direction="row" justifyContent="space-between" spacing={1} flexWrap="wrap">
                  <Typography variant="caption" color="textSecondary">
                    Produtos: <strong>{formatCurrency(summary.subtotalRevenue)}</strong>
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    Taxa 10%: <strong>{formatCurrency(summary.serviceFeeRevenue)}</strong>
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          {/* 2. Quantos Vendeu (Vendas & Itens) */}
          <Grid item xs={12} sm={6} lg={3}>
            <Card sx={{ height: '100%', p: 0 }} elevation={9}>
              <CardContent>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="flex-start"
                  mb={2}
                >
                  <Box sx={{ minWidth: 0, pr: 1 }}>
                    <Typography
                      variant="subtitle2"
                      color="textSecondary"
                      fontWeight={600}
                    >
                      QUANTOS VENDEU (VENDAS)
                    </Typography>
                    <Typography variant="h4" fontWeight={800} mt={1} noWrap>
                      {summary.salesCount}{' '}
                      <Typography
                        component="span"
                        variant="subtitle1"
                        color="textSecondary"
                        fontWeight={600}
                      >
                        {summary.salesCount === 1 ? 'comanda' : 'comandas'}
                      </Typography>
                    </Typography>
                  </Box>
                  <Avatar
                    sx={{
                      bgcolor: 'primary.light',
                      color: 'primary.main',
                      width: 48,
                      height: 48,
                      flexShrink: 0,
                    }}
                  >
                    <IconShoppingBag size={26} />
                  </Avatar>
                </Stack>
                <Divider sx={{ my: 1.5 }} />
                <Stack direction="row" justifyContent="space-between" spacing={1} flexWrap="wrap">
                  <Typography variant="caption" color="textSecondary">
                    Itens vendidos: <strong>{summary.itemsSoldCount} un.</strong>
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    Canceladas: <strong>{summary.canceledTabsCount}</strong>
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          {/* 3. Ticket Médio */}
          <Grid item xs={12} sm={6} lg={3}>
            <Card sx={{ height: '100%', p: 0 }} elevation={9}>
              <CardContent>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="flex-start"
                  mb={2}
                >
                  <Box sx={{ minWidth: 0, pr: 1 }}>
                    <Typography
                      variant="subtitle2"
                      color="textSecondary"
                      fontWeight={600}
                    >
                      TICKET MÉDIO POR MESA
                    </Typography>
                    <Typography
                      variant="h4"
                      fontWeight={800}
                      mt={1}
                      color="info.main"
                      noWrap
                    >
                      {formatCurrency(summary.averageTicket)}
                    </Typography>
                  </Box>
                  <Avatar
                    sx={{
                      bgcolor: 'info.light',
                      color: 'info.main',
                      width: 48,
                      height: 48,
                      flexShrink: 0,
                    }}
                  >
                    <IconTrendingUp size={26} />
                  </Avatar>
                </Stack>
                <Divider sx={{ my: 1.5 }} />
                <Typography variant="caption" color="textSecondary">
                  Média de{' '}
                  <strong>
                    {summary.salesCount > 0
                      ? (summary.itemsSoldCount / summary.salesCount).toFixed(1)
                      : '0'}{' '}
                    itens
                  </strong>{' '}
                  consumidos por comanda paga
                </Typography>
              </CardContent>
            </Card>
          </Grid>

          {/* 4. O Prato que Mais Saiu (Campeão de Vendas) */}
          <Grid item xs={12} sm={6} lg={3}>
            <Card
              sx={{
                height: '100%',
                p: 0,
                border: topProduct
                  ? `2px solid ${theme.palette.warning.main}`
                  : undefined,
              }}
              elevation={9}
            >
              <CardContent>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="flex-start"
                  mb={1.5}
                >
                  <Box sx={{ pr: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <IconFlame size={16} color={theme.palette.warning.main} />
                      <Typography
                        variant="subtitle2"
                        color="warning.main"
                        fontWeight={700}
                      >
                        PRATO QUE MAIS SAIU
                      </Typography>
                    </Stack>
                    <Typography
                      variant="h5"
                      fontWeight={800}
                      mt={1}
                      noWrap
                      title={topProduct?.productName || 'Sem vendas no período'}
                    >
                      {topProduct ? topProduct.productName : 'Sem vendas ainda'}
                    </Typography>
                    {topProduct && (
                      <Chip
                        size="small"
                        label={topProduct.categoryName}
                        sx={{ mt: 0.5, height: 20, fontSize: '0.7rem' }}
                      />
                    )}
                  </Box>
                  <Avatar
                    sx={{
                      bgcolor: 'warning.light',
                      color: 'warning.main',
                      width: 48,
                      height: 48,
                      flexShrink: 0,
                    }}
                  >
                    <IconTrophy size={26} />
                  </Avatar>
                </Stack>
                <Divider sx={{ my: 1.5 }} />
                {topProduct ? (
                  <Stack direction="row" justifyContent="space-between" spacing={1} flexWrap="wrap">
                    <Typography variant="caption" color="textSecondary">
                      Saíram: <strong>{topProduct.quantitySold} un.</strong> (
                      {topProduct.sharePercentage}%)
                    </Typography>
                    <Typography variant="caption" color="textSecondary">
                      Receita: <strong>{formatCurrency(topProduct.totalRevenue)}</strong>
                    </Typography>
                  </Stack>
                ) : (
                  <Typography variant="caption" color="textSecondary">
                    Feche comandas para visualizar o prato campeão
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>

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
              <DashboardCard
                title="Evolução de Vendas"
                subtitle={`Faturamento diário em reais (${PERIOD_LABELS[period]})`}
              >
                {dailySales.length === 0 ? (
                  <Box py={6} textAlign="center">
                    <Typography variant="body2" color="textSecondary">
                      Sem dados de faturamento para exibir no período selecionado.
                    </Typography>
                  </Box>
                ) : (
                  <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
                    <Chart
                      key={`revenue-${period}-${theme.palette.mode}-${dailySales.length}`}
                      options={revenueChartOptions}
                      series={revenueChartSeries}
                      type={isSinglePoint ? 'bar' : 'area'}
                      width="100%"
                      height={320}
                    />
                  </Box>
                )}
              </DashboardCard>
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
              <DashboardCard
                title="Formas de Pagamento"
                subtitle="Distribuição do faturamento recebido"
              >
                <Stack spacing={2.5} mt={1}>
                  {(report?.salesByPaymentMethod ?? []).map((payment) => {
                    const info = PAYMENT_METHOD_INFO[payment.method];
                    const IconComp = info.icon;
                    return (
                      <Box key={payment.method}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mb={0.75}
                        >
                          <Stack direction="row" spacing={1.5} alignItems="center">
                            <Avatar
                              sx={{
                                bgcolor: `${info.color}.light`,
                                color: `${info.color}.main`,
                                width: 36,
                                height: 36,
                              }}
                            >
                              <IconComp size={18} />
                            </Avatar>
                            <Box>
                              <Typography variant="subtitle2" fontWeight={700}>
                                {info.label}
                              </Typography>
                              <Typography variant="caption" color="textSecondary">
                                {payment.count}{' '}
                                {payment.count === 1 ? 'pagamento' : 'pagamentos'}
                              </Typography>
                            </Box>
                          </Stack>
                          <Box textAlign="right">
                            <Typography variant="subtitle2" fontWeight={700}>
                              {formatCurrency(payment.totalAmount)}
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                              {payment.percentage}%
                            </Typography>
                          </Box>
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(100, payment.percentage)}
                          color={info.color}
                          sx={{ height: 8, borderRadius: 4 }}
                        />
                      </Box>
                    );
                  })}

                  <Divider />
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="textSecondary">
                      Total Recebido
                    </Typography>
                    <Typography variant="subtitle1" fontWeight={700}>
                      {formatCurrency(summary.totalRevenue)}
                    </Typography>
                  </Stack>
                </Stack>
              </DashboardCard>
            </Grid>

            {/* Ranking de Pratos / Produtos Mais Vendidos */}
            <Grid item xs={12} lg={7}>
              <DashboardCard
                title="Ranking dos Pratos e Produtos que Mais Saíram"
                subtitle="Produtos ordenados pela quantidade total vendida no período"
              >
                {(report?.topProducts.length ?? 0) === 0 ? (
                  <Alert severity="info">
                    Nenhum item vendido em comandas fechadas neste período.
                  </Alert>
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>#</TableCell>
                          <TableCell>Prato / Produto</TableCell>
                          <TableCell align="center">Qtd. Vendida</TableCell>
                          <TableCell sx={{ minWidth: 130 }}>Participação</TableCell>
                          <TableCell align="right">Total Vendido</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {report?.topProducts.slice(0, 10).map((item, index) => (
                          <TableRow key={item.productId} hover>
                            <TableCell>
                              <Chip
                                size="small"
                                label={`${index + 1}º`}
                                color={
                                  index === 0
                                    ? 'warning'
                                    : index === 1
                                      ? 'primary'
                                      : index === 2
                                        ? 'secondary'
                                        : 'default'
                                }
                                sx={{ fontWeight: 700 }}
                              />
                            </TableCell>
                            <TableCell>
                              <Typography variant="subtitle2" fontWeight={700}>
                                {item.productName}
                              </Typography>
                              <Typography variant="caption" color="textSecondary">
                                {item.categoryName} • Presente em {item.ordersCount}{' '}
                                {item.ordersCount === 1 ? 'comanda' : 'comandas'}
                              </Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Typography variant="subtitle2" fontWeight={700}>
                                {item.quantitySold} un.
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Stack spacing={0.5}>
                                <LinearProgress
                                  variant="determinate"
                                  value={Math.min(100, item.sharePercentage)}
                                  color={index === 0 ? 'warning' : 'primary'}
                                  sx={{ height: 6, borderRadius: 3 }}
                                />
                                <Typography variant="caption" color="textSecondary">
                                  {item.sharePercentage}% dos itens
                                </Typography>
                              </Stack>
                            </TableCell>
                            <TableCell align="right">
                              <Typography
                                variant="subtitle2"
                                fontWeight={700}
                                color="success.main"
                              >
                                {formatCurrency(item.totalRevenue)}
                              </Typography>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DashboardCard>
            </Grid>

            {/* Vendas por Categoria e por Garçom */}
            <Grid item xs={12} lg={5}>
              <Stack spacing={3}>
                {/* Vendas por Categoria */}
                <DashboardCard
                  title="Vendas por Categoria"
                  subtitle="Desempenho de cada seção do cardápio"
                >
                  {(report?.salesByCategory.length ?? 0) === 0 ? (
                    <Typography variant="body2" color="textSecondary">
                      Sem vendas por categoria no período selecionado.
                    </Typography>
                  ) : (
                    <Stack spacing={2}>
                      {report?.salesByCategory.map((cat) => (
                        <Box key={cat.categoryId}>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            flexWrap="wrap"
                            gap={1}
                            mb={0.5}
                          >
                            <Stack direction="row" spacing={1} alignItems="center">
                              <IconToolsKitchen2
                                size={16}
                                color={theme.palette.primary.main}
                              />
                              <Typography variant="subtitle2" fontWeight={600}>
                                {cat.categoryName}
                              </Typography>
                              <Chip
                                size="small"
                                label={`${cat.quantitySold} un.`}
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            </Stack>
                            <Typography variant="subtitle2" fontWeight={700}>
                              {formatCurrency(cat.totalRevenue)} ({cat.percentage}%)
                            </Typography>
                          </Stack>
                          <LinearProgress
                            variant="determinate"
                            value={Math.min(100, cat.percentage)}
                            color="primary"
                            sx={{ height: 6, borderRadius: 3 }}
                          />
                        </Box>
                      ))}
                    </Stack>
                  )}
                </DashboardCard>

                {/* Desempenho por Garçom */}
                <DashboardCard
                  title="Vendas por Garçom"
                  subtitle="Itens lançados e receita gerada no atendimento"
                >
                  {(report?.salesByWaiter.length ?? 0) === 0 ? (
                    <Typography variant="body2" color="textSecondary">
                      Sem registros de atendimento no período selecionado.
                    </Typography>
                  ) : (
                    <Stack spacing={1.5}>
                      {report?.salesByWaiter.map((waiter, idx) => (
                        <Stack
                          key={waiter.waiterId}
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          sx={{
                            p: 1.25,
                            borderRadius: 2,
                            bgcolor: 'action.hover',
                          }}
                        >
                          <Stack direction="row" spacing={1.5} alignItems="center">
                            <Avatar
                              sx={{
                                width: 32,
                                height: 32,
                                bgcolor: idx === 0 ? 'primary.main' : 'grey.400',
                                fontSize: '0.85rem',
                                fontWeight: 700,
                              }}
                            >
                              <IconUsers size={16} />
                            </Avatar>
                            <Box>
                              <Typography variant="subtitle2" fontWeight={700}>
                                {waiter.waiterName}
                              </Typography>
                              <Typography variant="caption" color="textSecondary">
                                {waiter.itemsSold}{' '}
                                {waiter.itemsSold === 1
                                  ? 'item vendido'
                                  : 'itens vendidos'}
                              </Typography>
                            </Box>
                          </Stack>
                          <Typography
                            variant="subtitle2"
                            fontWeight={700}
                            color="primary.main"
                          >
                            {formatCurrency(waiter.totalRevenue)}
                          </Typography>
                        </Stack>
                      ))}
                    </Stack>
                  )}
                </DashboardCard>
              </Stack>
            </Grid>

            {/* Últimas Vendas / Comandas Fechadas */}
            <Grid item xs={12}>
              <DashboardCard
                title="Últimas Vendas Concluídas"
                subtitle="Histórico recente das comandas fechadas e pagas"
              >
                {(report?.recentSales.length ?? 0) === 0 ? (
                  <Alert severity="info">
                    Nenhuma comanda foi fechada neste período ainda.
                  </Alert>
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Mesa / Origem</TableCell>
                          <TableCell>Atendimento</TableCell>
                          <TableCell align="center">Itens</TableCell>
                          <TableCell align="center">Pagamento</TableCell>
                          <TableCell align="right">Subtotal</TableCell>
                          <TableCell align="right">Taxa (10%)</TableCell>
                          <TableCell align="right">Total Pago</TableCell>
                          <TableCell align="right">Fechada em</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {report?.recentSales.map((sale) => {
                          const payInfo = sale.paymentMethod
                            ? PAYMENT_METHOD_INFO[sale.paymentMethod]
                            : null;
                          return (
                            <TableRow key={sale.id} hover>
                              <TableCell>
                                <Stack
                                  direction="row"
                                  spacing={1}
                                  alignItems="center"
                                >
                                  <IconReceipt2
                                    size={18}
                                    color={theme.palette.primary.main}
                                  />
                                  {sale.tableNumber !== null ? (
                                    <Typography
                                      variant="subtitle2"
                                      fontWeight={700}
                                    >
                                      Mesa #{sale.tableNumber}
                                    </Typography>
                                  ) : (
                                    <Stack
                                      direction="row"
                                      spacing={0.75}
                                      alignItems="center"
                                    >
                                      <Chip
                                        size="small"
                                        color="secondary"
                                        label="Balcão"
                                        sx={{ fontWeight: 700, height: 22 }}
                                      />
                                      {sale.customerName ? (
                                        <Typography
                                          variant="subtitle2"
                                          fontWeight={600}
                                        >
                                          {sale.customerName}
                                        </Typography>
                                      ) : null}
                                    </Stack>
                                  )}
                                </Stack>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2">
                                  {sale.waiterName || 'Não informado'}
                                </Typography>
                              </TableCell>
                              <TableCell align="center">
                                <Chip
                                  size="small"
                                  label={`${sale.itemsCount} un.`}
                                  variant="outlined"
                                />
                              </TableCell>
                              <TableCell align="center">
                                {payInfo ? (
                                  <Chip
                                    size="small"
                                    label={payInfo.label}
                                    color={payInfo.color}
                                  />
                                ) : (
                                  '-'
                                )}
                              </TableCell>
                              <TableCell align="right">
                                {formatCurrency(sale.subtotal)}
                              </TableCell>
                              <TableCell align="right">
                                {formatCurrency(sale.serviceFee)}
                              </TableCell>
                              <TableCell align="right">
                                <Typography
                                  variant="subtitle2"
                                  fontWeight={700}
                                  color="success.main"
                                >
                                  {formatCurrency(sale.total)}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">
                                <Typography variant="caption" color="textSecondary">
                                  {formatDateTime(sale.closedAt)}
                                </Typography>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DashboardCard>
            </Grid>
          </Grid>
        )}
      </Box>
    </PageContainer>
  );
};

export default AdminDashboard;
