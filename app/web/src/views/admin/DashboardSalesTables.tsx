import {
  Alert,
  Chip,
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
import { IconReceipt2 } from '@tabler/icons-react';
import DashboardCard from 'src/components/shared/DashboardCard';
import {
  formatCurrency,
  formatDateTime,
  PAYMENT_METHOD_INFO,
  RecentSaleItem,
  TopProductItem,
} from './dashboard.types';

interface DashboardTopProductsTableProps {
  topProducts: TopProductItem[];
}

export const DashboardTopProductsTable = ({
  topProducts,
}: DashboardTopProductsTableProps) => (
  <DashboardCard
    title="Ranking dos Pratos e Produtos que Mais Saíram"
    subtitle="Produtos ordenados pela quantidade total vendida no período"
  >
    {topProducts.length === 0 ? (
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
            {topProducts.slice(0, 10).map((item, index) => (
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
);

interface DashboardRecentSalesTableProps {
  recentSales: RecentSaleItem[];
}

export const DashboardRecentSalesTable = ({
  recentSales,
}: DashboardRecentSalesTableProps) => {
  const theme = useTheme();

  return (
    <DashboardCard
      title="Últimas Vendas Concluídas"
      subtitle="Histórico recente das comandas fechadas e pagas"
    >
      {recentSales.length === 0 ? (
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
              {recentSales.map((sale) => {
                const payInfo = sale.paymentMethod
                  ? PAYMENT_METHOD_INFO[sale.paymentMethod]
                  : null;
                return (
                  <TableRow key={sale.id} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <IconReceipt2
                          size={18}
                          color={theme.palette.primary.main}
                        />
                        {sale.tableNumber !== null ? (
                          <Typography variant="subtitle2" fontWeight={700}>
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
                              <Typography variant="subtitle2" fontWeight={600}>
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
  );
};
