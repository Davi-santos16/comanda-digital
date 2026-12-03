import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  IconArmchair,
  IconCash,
  IconDeviceDesktop,
  IconFlame,
  IconShoppingBag,
  IconTrendingUp,
  IconTrophy,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import {
  DashboardLiveOperationData,
  DashboardSummaryData,
  formatCurrency,
  TopProductItem,
} from './dashboard.types';

interface DashboardSummaryProps {
  summary: DashboardSummaryData;
  live: DashboardLiveOperationData;
  topProduct: TopProductItem | null;
}

const DashboardSummary = ({
  summary,
  live,
  topProduct,
}: DashboardSummaryProps) => {
  const theme = useTheme();
  const navigate = useNavigate();

  return (
    <>
      {/* Faixa de Operação em Tempo Real */}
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
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={2}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Avatar
                sx={{
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  width: 38,
                  height: 38,
                }}
              >
                <IconArmchair size={20} />
              </Avatar>
              <Box>
                <Typography
                  variant="subtitle1"
                  fontWeight={600}
                  color="text.primary"
                >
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
                sx={{ fontWeight: 600 }}
              >
                Abrir Operação
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* 4 Cards Principais */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {/* 1. O Quanto Vendeu (Faturamento Total) */}
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ height: '100%', p: 0 }} elevation={1}>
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
                    fontWeight={700}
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
              <Stack
                direction="row"
                justifyContent="space-between"
                spacing={1}
                flexWrap="wrap"
              >
                <Typography variant="caption" color="textSecondary">
                  Produtos:{' '}
                  <strong>{formatCurrency(summary.subtotalRevenue)}</strong>
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Taxa 10%:{' '}
                  <strong>{formatCurrency(summary.serviceFeeRevenue)}</strong>
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* 2. Quantos Vendeu (Vendas & Itens) */}
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ height: '100%', p: 0 }} elevation={1}>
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
                  <Typography variant="h4" fontWeight={700} mt={1} noWrap>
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
              <Stack
                direction="row"
                justifyContent="space-between"
                spacing={1}
                flexWrap="wrap"
              >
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
          <Card sx={{ height: '100%', p: 0 }} elevation={1}>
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
                    fontWeight={700}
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
              borderTop: topProduct
                ? `3px solid ${theme.palette.warning.main}`
                : undefined,
            }}
            elevation={1}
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
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  spacing={1}
                  flexWrap="wrap"
                >
                  <Typography variant="caption" color="textSecondary">
                    Saíram: <strong>{topProduct.quantitySold} un.</strong> (
                    {topProduct.sharePercentage}%)
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    Receita:{' '}
                    <strong>{formatCurrency(topProduct.totalRevenue)}</strong>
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
    </>
  );
};

export default DashboardSummary;
