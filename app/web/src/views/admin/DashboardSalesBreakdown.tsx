import {
  Avatar,
  Box,
  Chip,
  Divider,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconToolsKitchen2, IconUsers } from '@tabler/icons-react';
import DashboardCard from 'src/components/shared/DashboardCard';
import {
  CategorySalesItem,
  formatCurrency,
  PAYMENT_METHOD_INFO,
  PaymentMethodSalesItem,
  WaiterSalesItem,
} from './dashboard.types';

interface DashboardPaymentMethodsCardProps {
  salesByPaymentMethod: PaymentMethodSalesItem[];
  totalRevenue: number;
}

export const DashboardPaymentMethodsCard = ({
  salesByPaymentMethod,
  totalRevenue,
}: DashboardPaymentMethodsCardProps) => (
  <DashboardCard
    title="Formas de Pagamento"
    subtitle="Distribuição do faturamento recebido"
  >
    <Stack spacing={2.5} mt={1}>
      {salesByPaymentMethod.map((payment) => {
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
          {formatCurrency(totalRevenue)}
        </Typography>
      </Stack>
    </Stack>
  </DashboardCard>
);

interface DashboardCategoryAndWaiterCardsProps {
  salesByCategory: CategorySalesItem[];
  salesByWaiter: WaiterSalesItem[];
}

export const DashboardCategoryAndWaiterCards = ({
  salesByCategory,
  salesByWaiter,
}: DashboardCategoryAndWaiterCardsProps) => {
  const theme = useTheme();

  return (
    <Stack spacing={3}>
      {/* Vendas por Categoria */}
      <DashboardCard
        title="Vendas por Categoria"
        subtitle="Desempenho de cada seção do cardápio"
      >
        {salesByCategory.length === 0 ? (
          <Typography variant="body2" color="textSecondary">
            Sem vendas por categoria no período selecionado.
          </Typography>
        ) : (
          <Stack spacing={2}>
            {salesByCategory.map((cat) => (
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
        {salesByWaiter.length === 0 ? (
          <Typography variant="body2" color="textSecondary">
            Sem registros de atendimento no período selecionado.
          </Typography>
        ) : (
          <Stack spacing={1.5}>
            {salesByWaiter.map((waiter, idx) => (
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
  );
};
