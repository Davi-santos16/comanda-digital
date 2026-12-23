import { useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  IconActivity,
  IconBuildingStore,
  IconCash,
  IconCrown,
  IconReceipt2,
  IconRefresh,
  IconUsers,
} from '@tabler/icons-react';
import Chart from 'react-apexcharts';
import { ApexOptions } from 'apexcharts';
import DashboardCard from 'src/components/shared/DashboardCard';
import {
  formatMasterBRL,
  MasterOverviewResponse,
  MasterPeriodDays,
  PLAN_META,
  SUBSCRIPTION_STATUS_META,
} from './master.types';

type ActivityChartMetric = 'tabs' | 'items' | 'revenue';

interface MasterOverviewChartsProps {
  overview: MasterOverviewResponse;
  periodDays: MasterPeriodDays;
  refreshing: boolean;
  onPeriodChange: (nextPeriod: MasterPeriodDays) => void;
  onRefresh: () => void;
}

const MasterOverviewCharts = ({
  overview,
  periodDays,
  refreshing,
  onPeriodChange,
  onRefresh,
}: MasterOverviewChartsProps) => {
  const theme = useTheme();
  const [chartMetric, setChartMetric] = useState<ActivityChartMetric>('tabs');
  const { summary, dailyActivity, planBreakdown, subscriptionBreakdown } =
    overview;

  const seriesValues = dailyActivity.map((day) => {
    if (chartMetric === 'items') return day.orderItemsCount;
    if (chartMetric === 'revenue') return day.revenue;
    return day.tabsCount;
  });

  const maxSeriesValue = seriesValues.reduce(
    (max, value) => (value > max ? value : max),
    0,
  );

  const chartColor =
    chartMetric === 'revenue'
      ? theme.palette.success.main
      : chartMetric === 'items'
        ? theme.palette.info.main
        : theme.palette.primary.main;

  const seriesName =
    chartMetric === 'revenue'
      ? 'Volume transacionado (R$)'
      : chartMetric === 'items'
        ? 'Itens pedidos'
        : 'Comandas abertas';

  const chartOptions: ApexOptions = {
    chart: {
      type: 'area',
      fontFamily: theme.typography.fontFamily,
      foreColor: theme.palette.text.secondary,
      toolbar: { show: false },
      parentHeightOffset: 0,
    },
    colors: [chartColor],
    dataLabels: { enabled: false },
    stroke: {
      curve: 'smooth',
      width: 2.5,
    },
    markers: {
      size: periodDays <= 30 ? 3 : 0,
      strokeWidth: 2,
      hover: { size: 5 },
    },
    fill: {
      type: 'gradient',
      gradient: {
        shadeIntensity: 0,
        inverseColors: false,
        opacityFrom: 0.2,
        opacityTo: 0.02,
        stops: [10, 100],
      },
    },
    grid: {
      borderColor: theme.palette.divider,
      strokeDashArray: 3,
      padding: { left: 8, right: 12 },
    },
    xaxis: {
      categories: dailyActivity.map((day) => day.label),
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        hideOverlappingLabels: true,
        style: {
          colors: theme.palette.text.secondary,
          fontSize: '12px',
        },
      },
    },
    yaxis: {
      min: 0,
      max: maxSeriesValue === 0 ? 10 : undefined,
      forceNiceScale: true,
      labels: {
        style: {
          colors: theme.palette.text.secondary,
          fontSize: '12px',
        },
        formatter: (value: number) =>
          chartMetric === 'revenue'
            ? `R$ ${Math.round(value)}`
            : `${Math.round(value)}`,
      },
    },
    tooltip: {
      theme: theme.palette.mode === 'dark' ? 'dark' : 'light',
      y: {
        formatter: (value: number) =>
          chartMetric === 'revenue'
            ? formatMasterBRL(value)
            : `${Math.round(value)} ${chartMetric === 'items' ? 'un.' : 'comandas'}`,
      },
    },
  };

  const chartSeries = [
    {
      name: seriesName,
      data: seriesValues,
    },
  ];

  const totalForPercent = Math.max(1, summary.totalCompanies);
  const activeUsersRate =
    summary.totalUsers > 0
      ? Math.round((summary.activeUsers / summary.totalUsers) * 100)
      : 0;

  return (
    <Box mb={3}>
      {/* Faixa de Pulso Global e Filtro de Período */}
      <Card
        sx={{
          mb: 3,
          p: 0,
          bgcolor: 'background.paper',
          border: `1px solid ${theme.palette.divider}`,
          borderLeft: `4px solid ${theme.palette.primary.main}`,
        }}
        elevation={1}
      >
        <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Avatar
                sx={{
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  width: 40,
                  height: 40,
                }}
              >
                <IconActivity size={20} />
              </Avatar>
              <Box>
                <Typography variant="subtitle1" fontWeight={700}>
                  Uso Global da Plataforma (Tavola)
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Consolidado de empresas, operação ao vivo e base de planos ·
                  Atualizado às{' '}
                  {new Date(overview.generatedAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Typography>
              </Box>
            </Stack>

            <Stack
              direction="row"
              spacing={1.25}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <Chip
                size="small"
                color={summary.openTabsNow > 0 ? 'warning' : 'default'}
                label={`Comandas abertas agora: ${summary.openTabsNow}`}
                sx={{ fontWeight: 700 }}
              />
              <Chip
                size="small"
                variant="outlined"
                color="primary"
                label={`Mesas ativas: ${summary.activeTables}/${summary.totalTables}`}
                sx={{ fontWeight: 600 }}
              />
              <Chip
                size="small"
                variant="outlined"
                label={`Produtos: ${summary.totalProducts}`}
                sx={{ fontWeight: 600 }}
              />
              <ToggleButtonGroup
                size="small"
                exclusive
                value={periodDays}
                onChange={(_event, value: MasterPeriodDays | null) => {
                  if (value) onPeriodChange(value);
                }}
              >
                <ToggleButton value={7} sx={{ px: 1.5, fontWeight: 700 }}>
                  7d
                </ToggleButton>
                <ToggleButton value={30} sx={{ px: 1.5, fontWeight: 700 }}>
                  30d
                </ToggleButton>
                <ToggleButton value={90} sx={{ px: 1.5, fontWeight: 700 }}>
                  90d
                </ToggleButton>
              </ToggleButtonGroup>
              <Button
                variant="outlined"
                size="small"
                disabled={refreshing}
                startIcon={<IconRefresh size={16} />}
                onClick={onRefresh}
              >
                {refreshing ? 'Atualizando...' : 'Atualizar'}
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* 4 Cards Principais de KPIs Globais */}
      <Grid container spacing={3} mb={3}>
        {/* 1. Empresas */}
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ height: '100%', p: 0 }} elevation={1}>
            <CardContent>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="flex-start"
                mb={1.75}
              >
                <Box sx={{ minWidth: 0, pr: 1 }}>
                  <Typography
                    variant="subtitle2"
                    color="textSecondary"
                    fontWeight={600}
                  >
                    EMPRESAS ATIVAS
                  </Typography>
                  <Typography
                    variant="h4"
                    fontWeight={800}
                    mt={0.75}
                    color="primary.main"
                  >
                    {summary.activeCompanies}{' '}
                    <Typography
                      component="span"
                      variant="subtitle1"
                      color="textSecondary"
                      fontWeight={600}
                    >
                      / {summary.totalCompanies}
                    </Typography>
                  </Typography>
                </Box>
                <Avatar
                  sx={{
                    bgcolor: 'primary.light',
                    color: 'primary.main',
                    width: 46,
                    height: 46,
                  }}
                >
                  <IconBuildingStore size={24} />
                </Avatar>
              </Stack>
              <Divider sx={{ my: 1.25 }} />
              <Stack
                direction="row"
                justifyContent="space-between"
                spacing={1}
                flexWrap="wrap"
              >
                <Typography variant="caption" color="textSecondary">
                  Inativas: <strong>{summary.inactiveCompanies}</strong>
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Novas ({periodDays}d):{' '}
                  <strong>+{summary.newCompaniesInPeriod}</strong>
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* 2. Comandas e Pedidos */}
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ height: '100%', p: 0 }} elevation={1}>
            <CardContent>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="flex-start"
                mb={1.75}
              >
                <Box sx={{ minWidth: 0, pr: 1 }}>
                  <Typography
                    variant="subtitle2"
                    color="textSecondary"
                    fontWeight={600}
                  >
                    COMANDAS ({periodDays} DIAS)
                  </Typography>
                  <Typography variant="h4" fontWeight={800} mt={0.75}>
                    {summary.tabsInPeriod.toLocaleString('pt-BR')}
                  </Typography>
                </Box>
                <Avatar
                  sx={{
                    bgcolor: 'info.light',
                    color: 'info.main',
                    width: 46,
                    height: 46,
                  }}
                >
                  <IconReceipt2 size={24} />
                </Avatar>
              </Stack>
              <Divider sx={{ my: 1.25 }} />
              <Stack
                direction="row"
                justifyContent="space-between"
                spacing={1}
                flexWrap="wrap"
              >
                <Typography variant="caption" color="textSecondary">
                  Itens pedidos:{' '}
                  <strong>
                    {summary.orderItemsInPeriod.toLocaleString('pt-BR')} un.
                  </strong>
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Histórico:{' '}
                  <strong>
                    {summary.totalTabsAllTime.toLocaleString('pt-BR')}
                  </strong>
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* 3. Usuários Ativos */}
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ height: '100%', p: 0 }} elevation={1}>
            <CardContent>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="flex-start"
                mb={1.75}
              >
                <Box sx={{ minWidth: 0, pr: 1 }}>
                  <Typography
                    variant="subtitle2"
                    color="textSecondary"
                    fontWeight={600}
                  >
                    USUÁRIOS ATIVOS
                  </Typography>
                  <Typography
                    variant="h4"
                    fontWeight={800}
                    mt={0.75}
                    color="secondary.main"
                  >
                    {summary.activeUsers.toLocaleString('pt-BR')}{' '}
                    <Typography
                      component="span"
                      variant="subtitle1"
                      color="textSecondary"
                      fontWeight={600}
                    >
                      / {summary.totalUsers.toLocaleString('pt-BR')}
                    </Typography>
                  </Typography>
                </Box>
                <Avatar
                  sx={{
                    bgcolor: 'secondary.light',
                    color: 'secondary.main',
                    width: 46,
                    height: 46,
                  }}
                >
                  <IconUsers size={24} />
                </Avatar>
              </Stack>
              <Divider sx={{ my: 1.25 }} />
              <Stack
                direction="row"
                justifyContent="space-between"
                spacing={1}
                flexWrap="wrap"
              >
                <Typography variant="caption" color="textSecondary">
                  Ativação: <strong>{activeUsersRate}%</strong>
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Cardápio digital:{' '}
                  <strong>{summary.digitalMenuEnabledCompanies}</strong>
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* 4. Volume Transacionado (GMV) */}
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ height: '100%', p: 0 }} elevation={1}>
            <CardContent>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="flex-start"
                mb={1.75}
              >
                <Box sx={{ minWidth: 0, pr: 1 }}>
                  <Typography
                    variant="subtitle2"
                    color="textSecondary"
                    fontWeight={600}
                  >
                    VOLUME TRANSACIONADO ({periodDays}D)
                  </Typography>
                  <Typography
                    variant="h4"
                    fontWeight={800}
                    mt={0.75}
                    color="success.main"
                    noWrap
                  >
                    {formatMasterBRL(summary.gmvInPeriod)}
                  </Typography>
                </Box>
                <Avatar
                  sx={{
                    bgcolor: 'success.light',
                    color: 'success.main',
                    width: 46,
                    height: 46,
                    flexShrink: 0,
                  }}
                >
                  <IconCash size={24} />
                </Avatar>
              </Stack>
              <Divider sx={{ my: 1.25 }} />
              <Stack
                direction="row"
                justifyContent="space-between"
                spacing={1}
                flexWrap="wrap"
              >
                <Typography variant="caption" color="textSecondary">
                  Fechadas: <strong>{summary.closedTabsInPeriod}</strong>
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Total: <strong>{formatMasterBRL(summary.gmvAllTime)}</strong>
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Gráficos e Distribuição de Planos */}
      <Grid container spacing={3}>
        <Grid item xs={12} lg={8}>
          <DashboardCard
            title="Atividade Global da Plataforma"
            subtitle={`Evolução diária nos últimos ${periodDays} dias`}
            action={
              <ToggleButtonGroup
                size="small"
                exclusive
                value={chartMetric}
                onChange={(_event, value: ActivityChartMetric | null) => {
                  if (value) setChartMetric(value);
                }}
              >
                <ToggleButton value="tabs" sx={{ px: 1.25, fontWeight: 700 }}>
                  Comandas
                </ToggleButton>
                <ToggleButton value="items" sx={{ px: 1.25, fontWeight: 700 }}>
                  Itens
                </ToggleButton>
                <ToggleButton
                  value="revenue"
                  sx={{ px: 1.25, fontWeight: 700 }}
                >
                  Volume (R$)
                </ToggleButton>
              </ToggleButtonGroup>
            }
          >
            <Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>
              <Chart
                key={`master-activity-${periodDays}-${chartMetric}-${theme.palette.mode}`}
                options={chartOptions}
                series={chartSeries}
                type="area"
                width="100%"
                height={290}
              />
            </Box>
          </DashboardCard>
        </Grid>

        <Grid item xs={12} lg={4}>
          <DashboardCard
            title="Base de Planos e Assinaturas"
            subtitle="Distribuição atual preparada para gestão comercial"
            action={<IconCrown size={20} color={theme.palette.warning.main} />}
          >
            <Stack spacing={2}>
              {planBreakdown.map((entry) => {
                const meta = PLAN_META[entry.plan];
                const percentage = Math.round(
                  (entry.totalCount / totalForPercent) * 100,
                );
                return (
                  <Box key={entry.plan}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      mb={0.5}
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Chip
                          size="small"
                          label={meta.label}
                          color={meta.chipColor}
                          variant={
                            entry.plan === 'FREE' ? 'outlined' : 'filled'
                          }
                          sx={{ fontWeight: 700, minWidth: 82 }}
                        />
                        <Typography variant="caption" color="textSecondary">
                          {meta.description}
                        </Typography>
                      </Stack>
                      <Typography variant="subtitle2" fontWeight={800}>
                        {entry.totalCount}{' '}
                        <Typography
                          component="span"
                          variant="caption"
                          color="textSecondary"
                        >
                          ({entry.activeCount} ativas)
                        </Typography>
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={percentage}
                      sx={{ height: 7, borderRadius: 4 }}
                    />
                  </Box>
                );
              })}

              <Divider sx={{ my: 0.5 }} />

              <Box>
                <Typography
                  variant="caption"
                  fontWeight={800}
                  color="textSecondary"
                  display="block"
                  mb={1}
                  sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}
                >
                  Status das assinaturas
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {subscriptionBreakdown.map((item) => {
                    const statusMeta = SUBSCRIPTION_STATUS_META[item.status];
                    return (
                      <Chip
                        key={item.status}
                        size="small"
                        color={statusMeta.chipColor}
                        variant={item.count > 0 ? 'filled' : 'outlined'}
                        label={`${statusMeta.label}: ${item.count}`}
                        sx={{ fontWeight: 700 }}
                      />
                    );
                  })}
                </Stack>
              </Box>
            </Stack>
          </DashboardCard>
        </Grid>
      </Grid>
    </Box>
  );
};

export default MasterOverviewCharts;
