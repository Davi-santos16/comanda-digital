import { Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Chart from 'react-apexcharts';
import { ApexOptions } from 'apexcharts';
import DashboardCard from 'src/components/shared/DashboardCard';
import {
  DailySalesItem,
  DashboardPeriod,
  formatCurrency,
  PERIOD_LABELS,
} from './dashboard.types';

interface DashboardRevenueChartProps {
  period: DashboardPeriod;
  dailySales: DailySalesItem[];
}

const DashboardRevenueChart = ({
  period,
  dailySales,
}: DashboardRevenueChartProps) => {
  const theme = useTheme();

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

  return (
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
  );
};

export default DashboardRevenueChart;
