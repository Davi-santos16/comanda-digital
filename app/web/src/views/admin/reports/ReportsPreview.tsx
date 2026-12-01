import {
  Alert,
  Box,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconCash,
  IconWallet,
  IconReceipt2,
  IconToolsKitchen2,
  IconUsers,
} from '@tabler/icons-react';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import {
  formatCurrency,
  formatDateTime,
  PAYMENT_METHOD_INFO,
} from '../dashboard.types';
import { enrichWaitersWithCommission } from './reportColumns';
import {
  CustomReportData,
  ReportTabKey,
  SimpleReportFilters,
} from './reportExport.types';

interface ReportsPreviewProps {
  data: CustomReportData;
  filters: SimpleReportFilters;
  onChangeTab: (tab: ReportTabKey) => void;
  onChangeCommissionPercent: (nextRate: number) => void;
}

export const ReportsPreview = ({
  data,
  filters,
  onChangeTab,
  onChangeCommissionPercent,
}: ReportsPreviewProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const discountTotal = data.summary.discountRevenue ?? 0;
  const enrichedWaiters = enrichWaitersWithCommission(
    data,
    filters.commissionPercent,
  );
  const totalCommission = enrichedWaiters.reduce(
    (sum, w) => sum + w.customCommissionAmount,
    0,
  );

  const closedCashSessions = data.cashSessions.filter(
    (s) => s.status === 'CLOSED' && s.difference !== null,
  );
  const openCashSessionsCount = data.cashSessions.filter(
    (s) => s.status === 'OPEN',
  ).length;
  const netCashDifference = Number(
    closedCashSessions
      .reduce((sum, s) => sum + (s.difference ?? 0), 0)
      .toFixed(2),
  );
  const activeDailySales = data.dailySales.filter(
    (d) => d.salesCount > 0 || d.revenue > 0,
  );

  const salesPagination = useClientTablePagination(data.sales, {
    initialRowsPerPage: 10,
    resetDeps: [data.generatedAt, data.sales.length],
  });

  const productsPagination = useClientTablePagination(data.topProducts, {
    initialRowsPerPage: 10,
    resetDeps: [data.generatedAt, data.topProducts.length],
  });

  const cashSessionsPagination = useClientTablePagination(data.cashSessions, {
    initialRowsPerPage: 10,
    resetDeps: [data.generatedAt, data.cashSessions.length],
  });

  return (
    <Stack spacing={2.5}>
      {/* 4 KPIs Executivos Imediatos (visíveis sem rolar a página) */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} lg={3}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              height: '100%',
              borderRadius: 2,
              borderTop: `4px solid ${theme.palette.success.main}`,
            }}
          >
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              mb={0.5}
            >
              <Typography
                variant="caption"
                color="textSecondary"
                fontWeight={700}
              >
                FATURAMENTO LÍQUIDO
              </Typography>
              <IconCash size={18} color={theme.palette.success.main} />
            </Stack>
            <Typography variant="h4" fontWeight={800} color="success.main">
              {formatCurrency(data.summary.totalRevenue)}
            </Typography>
            <Typography
              variant="caption"
              color="textSecondary"
              sx={{ display: 'block', mt: 0.75 }}
            >
              Consumo: {formatCurrency(data.summary.subtotalRevenue)} • Taxa:{' '}
              {formatCurrency(data.summary.serviceFeeRevenue)}
              {discountTotal > 0
                ? ` • Desc.: -${formatCurrency(discountTotal)}`
                : ''}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} lg={3}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              height: '100%',
              borderRadius: 2,
              borderTop: `4px solid ${theme.palette.primary.main}`,
            }}
          >
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              mb={0.5}
            >
              <Typography
                variant="caption"
                color="textSecondary"
                fontWeight={700}
              >
                COMANDAS E TICKET MÉDIO
              </Typography>
              <IconReceipt2 size={18} color={theme.palette.primary.main} />
            </Stack>
            <Typography variant="h4" fontWeight={800}>
              {data.summary.salesCount}{' '}
              <Typography
                component="span"
                variant="body2"
                color="textSecondary"
                fontWeight={600}
              >
                {data.summary.salesCount === 1 ? 'venda' : 'vendas'}
              </Typography>
            </Typography>
            <Typography
              variant="caption"
              color="textSecondary"
              sx={{ display: 'block', mt: 0.75 }}
            >
              Ticket médio: <strong>{formatCurrency(data.summary.averageTicket)}</strong> •{' '}
              {data.summary.itemsSoldCount} itens
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} lg={3}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              height: '100%',
              borderRadius: 2,
              borderTop: `4px solid ${theme.palette.info.main}`,
            }}
          >
            <Typography
              variant="caption"
              color="textSecondary"
              fontWeight={700}
              display="block"
              mb={0.75}
            >
              RECEBIMENTOS POR MEIO
            </Typography>
            <Stack spacing={0.5}>
              {data.salesByPaymentMethod.map((payment) => {
                const info = PAYMENT_METHOD_INFO[payment.method];
                return (
                  <Stack
                    key={payment.method}
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                  >
                    <Typography variant="caption" fontWeight={700}>
                      {info.label} ({payment.percentage}%)
                    </Typography>
                    <Typography variant="caption" fontWeight={800}>
                      {formatCurrency(payment.totalAmount)}
                    </Typography>
                  </Stack>
                );
              })}
            </Stack>
          </Paper>
        </Grid>

        <Grid item xs={12} sm={6} lg={3}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              height: '100%',
              borderRadius: 2,
              borderTop: `4px solid ${
                netCashDifference < 0
                  ? theme.palette.error.main
                  : netCashDifference > 0
                    ? theme.palette.warning.main
                    : theme.palette.secondary.main
              }`,
            }}
          >
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              mb={0.5}
            >
              <Typography
                variant="caption"
                color="textSecondary"
                fontWeight={700}
              >
                TURNOS DE CAIXA
              </Typography>
              <IconWallet size={18} color={theme.palette.text.secondary} />
            </Stack>
            <Typography variant="h4" fontWeight={800}>
              {data.cashSessions.length}{' '}
              <Typography
                component="span"
                variant="body2"
                color="textSecondary"
                fontWeight={600}
              >
                {data.cashSessions.length === 1 ? 'turno' : 'turnos'}
              </Typography>
            </Typography>
            <Typography
              variant="caption"
              fontWeight={700}
              color={
                closedCashSessions.length === 0
                  ? 'textSecondary'
                  : netCashDifference === 0
                    ? 'success.main'
                    : netCashDifference < 0
                      ? 'error.main'
                      : 'warning.main'
              }
              sx={{ display: 'block', mt: 0.75 }}
            >
              {closedCashSessions.length === 0
                ? openCashSessionsCount > 0
                  ? `${openCashSessionsCount} turno aberto agora`
                  : 'Nenhum turno registrado no período'
                : netCashDifference === 0
                  ? 'Fechamentos conferidos sem diferença'
                  : `Diferença acumulada: ${netCashDifference > 0 ? '+' : ''}${formatCurrency(netCashDifference)}`}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Container de Navegação Direta em 4 Abas */}
      <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
        <Tabs
          value={filters.activeTab}
          onChange={(_e, nextTab: ReportTabKey) => onChangeTab(nextTab)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            px: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: alpha(theme.palette.primary.main, isDark ? 0.06 : 0.03),
          }}
        >
          <Tab
            value="FINANCIAL"
            icon={<IconCash size={18} />}
            iconPosition="start"
            label={`Financeiro e Vendas (${data.sales.length})`}
            sx={{ fontWeight: 700, minHeight: 52 }}
          />
          <Tab
            value="WAITERS"
            icon={<IconUsers size={18} />}
            iconPosition="start"
            label={`Garçons e Comissões (${data.waiters.length})`}
            sx={{ fontWeight: 700, minHeight: 52 }}
          />
          <Tab
            value="PRODUCTS"
            icon={<IconToolsKitchen2 size={18} />}
            iconPosition="start"
            label={`Produtos e Categorias (${data.topProducts.length})`}
            sx={{ fontWeight: 700, minHeight: 52 }}
          />
          <Tab
            value="CASH_SESSIONS"
            icon={<IconWallet size={18} />}
            iconPosition="start"
            label={`Turnos de Caixa (${data.cashSessions.length})`}
            sx={{ fontWeight: 700, minHeight: 52 }}
          />
        </Tabs>

        <Box sx={{ p: { xs: 2, md: 2.5 } }}>
          {/* ABA 1: FINANCEIRO E VENDAS */}
          {filters.activeTab === 'FINANCIAL' ? (
            <Stack spacing={3}>
              <Grid container spacing={2}>
                {/* Formas de pagamento */}
                <Grid item xs={12} md={5}>
                  <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
                    <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
                      Recebimentos por Forma de Pagamento
                    </Typography>
                    <Stack spacing={1.5}>
                      {data.salesByPaymentMethod.map((payment) => {
                        const info = PAYMENT_METHOD_INFO[payment.method];
                        return (
                          <Box key={payment.method}>
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              mb={0.5}
                            >
                              <Stack
                                direction="row"
                                spacing={1}
                                alignItems="center"
                              >
                                <Chip
                                  size="small"
                                  color={info.color}
                                  label={info.label}
                                  sx={{ fontWeight: 700 }}
                                />
                                <Typography
                                  variant="caption"
                                  color="textSecondary"
                                >
                                  {payment.count}{' '}
                                  {payment.count === 1 ? 'pagto' : 'pagtos'}
                                </Typography>
                              </Stack>
                              <Typography variant="subtitle2" fontWeight={800}>
                                {formatCurrency(payment.totalAmount)} (
                                {payment.percentage}%)
                              </Typography>
                            </Stack>
                            <LinearProgress
                              variant="determinate"
                              color={info.color}
                              value={Math.min(100, payment.percentage)}
                              sx={{ height: 7, borderRadius: 4 }}
                            />
                          </Box>
                        );
                      })}
                    </Stack>
                  </Paper>
                </Grid>

                {/* Evolução Diária */}
                <Grid item xs={12} md={7}>
                  <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
                    <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
                      Resumo por Dia ({activeDailySales.length}{' '}
                      {activeDailySales.length === 1 ? 'dia' : 'dias'})
                    </Typography>
                    {activeDailySales.length === 0 ? (
                      <Typography variant="body2" color="textSecondary" py={2}>
                        Nenhuma venda fechada no período selecionado.
                      </Typography>
                    ) : (
                      <TableContainer sx={{ maxHeight: 240 }}>
                        <Table size="small" stickyHeader>
                          <TableHead>
                            <TableRow>
                              <TableCell>Dia</TableCell>
                              <TableCell align="center">Comandas</TableCell>
                              <TableCell align="center">Itens</TableCell>
                              <TableCell align="right">Faturamento</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {activeDailySales.map((day) => (
                              <TableRow key={day.date} hover>
                                <TableCell sx={{ fontWeight: 700 }}>
                                  {day.label}
                                </TableCell>
                                <TableCell align="center">
                                  {day.salesCount}
                                </TableCell>
                                <TableCell align="center">
                                  {day.itemsSold} un.
                                </TableCell>
                                <TableCell align="right" sx={{ fontWeight: 800 }}>
                                  {formatCurrency(day.revenue)}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </Paper>
                </Grid>
              </Grid>

              {/* Extrato de Comandas Pagas */}
              <Box>
                <Typography variant="subtitle1" fontWeight={800} mb={1.25}>
                  Extrato de Comandas Pagas ({data.sales.length})
                </Typography>
                {data.sales.length === 0 ? (
                  <Alert severity="info">
                    Nenhuma comanda paga encontrada para os filtros selecionados.
                  </Alert>
                ) : (
                  <Paper variant="outlined">
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Data / Hora</TableCell>
                            <TableCell>Origem</TableCell>
                            <TableCell>Atendente</TableCell>
                            <TableCell align="center">Pagamento</TableCell>
                            <TableCell align="right">Subtotal</TableCell>
                            <TableCell align="right">Taxa 10%</TableCell>
                            <TableCell align="right">Desconto</TableCell>
                            <TableCell align="right">Total Pago</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {salesPagination.paginatedItems.map((sale) => {
                            const origin =
                              sale.tableNumber !== null
                                ? `Mesa ${String(sale.tableNumber).padStart(2, '0')}`
                                : sale.customerName
                                  ? `Balcão — ${sale.customerName}`
                                  : 'Balcão';
                            const paymentInfo = sale.paymentMethod
                              ? PAYMENT_METHOD_INFO[sale.paymentMethod]
                              : null;

                            return (
                              <TableRow key={sale.id} hover>
                                <TableCell>
                                  {formatDateTime(sale.closedAt)}
                                </TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>
                                  {origin}
                                </TableCell>
                                <TableCell>{sale.waiterName || '-'}</TableCell>
                                <TableCell align="center">
                                  {paymentInfo ? (
                                    <Chip
                                      size="small"
                                      color={paymentInfo.color}
                                      variant="outlined"
                                      label={paymentInfo.label}
                                      sx={{ fontWeight: 700 }}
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
                                <TableCell
                                  align="right"
                                  sx={{
                                    color:
                                      (sale.discount ?? 0) > 0
                                        ? 'error.main'
                                        : 'text.secondary',
                                    fontWeight:
                                      (sale.discount ?? 0) > 0 ? 700 : 400,
                                  }}
                                >
                                  {(sale.discount ?? 0) > 0
                                    ? `- ${formatCurrency(sale.discount ?? 0)}`
                                    : '-'}
                                </TableCell>
                                <TableCell
                                  align="right"
                                  sx={{ fontWeight: 800, color: 'success.main' }}
                                >
                                  {formatCurrency(sale.total)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                    {data.sales.length > 5 ? (
                      <TablePagination
                        component="div"
                        count={data.sales.length}
                        page={salesPagination.page}
                        onPageChange={salesPagination.handleChangePage}
                        rowsPerPage={salesPagination.rowsPerPage}
                        onRowsPerPageChange={
                          salesPagination.handleChangeRowsPerPage
                        }
                        rowsPerPageOptions={[10, 25, 50]}
                        labelRowsPerPage="Linhas:"
                      />
                    ) : null}
                  </Paper>
                )}
              </Box>
            </Stack>
          ) : null}

          {/* ABA 2: GARÇONS E COMISSÕES */}
          {filters.activeTab === 'WAITERS' ? (
            <Stack spacing={2}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={1.5}
              >
                <Box>
                  <Typography variant="subtitle1" fontWeight={800}>
                    Desempenho e Repasse de Comissões da Equipe
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    Ajuste o percentual abaixo para calcular instantaneamente o
                    valor a pagar para cada garçom
                  </Typography>
                </Box>

                <Stack direction="row" spacing={1.5} alignItems="center">
                  <TextField
                    label="Comissão (%)"
                    type="number"
                    size="small"
                    inputProps={{ min: 0, max: 100, step: 0.5 }}
                    value={filters.commissionPercent}
                    onChange={(e) =>
                      onChangeCommissionPercent(
                        Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      )
                    }
                    sx={{ width: 135 }}
                  />
                  <Chip
                    color="primary"
                    label={`Total Comissões: ${formatCurrency(totalCommission)}`}
                    sx={{ fontWeight: 800, height: 38 }}
                  />
                </Stack>
              </Stack>

              {enrichedWaiters.length === 0 ? (
                <Alert severity="info">
                  Nenhuma venda atribuída a garçons neste período.
                </Alert>
              ) : (
                <Paper variant="outlined">
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell align="center">#</TableCell>
                          <TableCell>Garçom / Atendente</TableCell>
                          <TableCell align="center">Comandas</TableCell>
                          <TableCell align="center">Itens</TableCell>
                          <TableCell align="right">Consumo (Subtotal)</TableCell>
                          <TableCell align="right">Taxa 10% Gerada</TableCell>
                          <TableCell align="right">
                            Comissão ({filters.commissionPercent}%)
                          </TableCell>
                          <TableCell align="right">Total c/ Taxa</TableCell>
                          <TableCell align="right">Ticket Médio</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {enrichedWaiters.map((waiter) => (
                          <TableRow key={waiter.waiterId} hover>
                            <TableCell align="center" sx={{ fontWeight: 700 }}>
                              {waiter.rank}º
                            </TableCell>
                            <TableCell sx={{ fontWeight: 800 }}>
                              {waiter.waiterName}
                            </TableCell>
                            <TableCell align="center">
                              {waiter.tabsCount}
                            </TableCell>
                            <TableCell align="center">
                              {waiter.itemsSold} un.
                            </TableCell>
                            <TableCell align="right">
                              {formatCurrency(waiter.subtotalRevenue)}
                            </TableCell>
                            <TableCell align="right">
                              {formatCurrency(waiter.serviceFeeGenerated)}
                            </TableCell>
                            <TableCell
                              align="right"
                              sx={{ fontWeight: 800, color: 'primary.main' }}
                            >
                              {formatCurrency(waiter.customCommissionAmount)}
                            </TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700 }}>
                              {formatCurrency(waiter.totalRevenue)}
                            </TableCell>
                            <TableCell align="right">
                              {formatCurrency(waiter.averageTicket)}
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow
                          sx={{
                            bgcolor: alpha(
                              theme.palette.primary.main,
                              isDark ? 0.16 : 0.08,
                            ),
                          }}
                        >
                          <TableCell />
                          <TableCell sx={{ fontWeight: 800 }}>
                            TOTAL DA EQUIPE
                          </TableCell>
                          <TableCell align="center" sx={{ fontWeight: 800 }}>
                            {enrichedWaiters.reduce(
                              (s, w) => s + w.tabsCount,
                              0,
                            )}
                          </TableCell>
                          <TableCell align="center" sx={{ fontWeight: 800 }}>
                            {enrichedWaiters.reduce(
                              (s, w) => s + w.itemsSold,
                              0,
                            )}{' '}
                            un.
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 800 }}>
                            {formatCurrency(
                              enrichedWaiters.reduce(
                                (s, w) => s + w.subtotalRevenue,
                                0,
                              ),
                            )}
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 800 }}>
                            {formatCurrency(
                              enrichedWaiters.reduce(
                                (s, w) => s + w.serviceFeeGenerated,
                                0,
                              ),
                            )}
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{ fontWeight: 800, color: 'primary.main' }}
                          >
                            {formatCurrency(totalCommission)}
                          </TableCell>
                          <TableCell align="right" sx={{ fontWeight: 800 }}>
                            {formatCurrency(
                              enrichedWaiters.reduce(
                                (s, w) => s + w.totalRevenue,
                                0,
                              ),
                            )}
                          </TableCell>
                          <TableCell />
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Paper>
              )}
            </Stack>
          ) : null}

          {/* ABA 3: PRODUTOS E CATEGORIAS */}
          {filters.activeTab === 'PRODUCTS' ? (
            <Grid container spacing={2.5}>
              {/* Ranking de Produtos */}
              <Grid item xs={12} lg={8}>
                <Typography variant="subtitle1" fontWeight={800} mb={1.25}>
                  Produtos Mais Vendidos ({data.topProducts.length})
                </Typography>
                {data.topProducts.length === 0 ? (
                  <Alert severity="info">
                    Nenhum item vendido no período selecionado.
                  </Alert>
                ) : (
                  <Paper variant="outlined">
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell align="center">#</TableCell>
                            <TableCell>Produto</TableCell>
                            <TableCell>Categoria</TableCell>
                            <TableCell align="center">Qtd.</TableCell>
                            <TableCell align="right">Part.</TableCell>
                            <TableCell align="right">Receita</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {productsPagination.paginatedItems.map((prod, i) => {
                            const rank =
                              productsPagination.page *
                                productsPagination.rowsPerPage +
                              i +
                              1;
                            return (
                              <TableRow key={prod.productId} hover>
                                <TableCell
                                  align="center"
                                  sx={{ fontWeight: 700 }}
                                >
                                  {rank}º
                                </TableCell>
                                <TableCell sx={{ fontWeight: 700 }}>
                                  {prod.productName}
                                </TableCell>
                                <TableCell>
                                  <Chip
                                    size="small"
                                    variant="outlined"
                                    label={prod.categoryName}
                                  />
                                </TableCell>
                                <TableCell
                                  align="center"
                                  sx={{ fontWeight: 700 }}
                                >
                                  {prod.quantitySold} un.
                                </TableCell>
                                <TableCell align="right">
                                  {prod.sharePercentage}%
                                </TableCell>
                                <TableCell
                                  align="right"
                                  sx={{ fontWeight: 800, color: 'primary.main' }}
                                >
                                  {formatCurrency(prod.totalRevenue)}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                    {data.topProducts.length > 5 ? (
                      <TablePagination
                        component="div"
                        count={data.topProducts.length}
                        page={productsPagination.page}
                        onPageChange={productsPagination.handleChangePage}
                        rowsPerPage={productsPagination.rowsPerPage}
                        onRowsPerPageChange={
                          productsPagination.handleChangeRowsPerPage
                        }
                        rowsPerPageOptions={[10, 25, 50]}
                        labelRowsPerPage="Linhas:"
                      />
                    ) : null}
                  </Paper>
                )}
              </Grid>

              {/* Participação por Categoria */}
              <Grid item xs={12} lg={4}>
                <Typography variant="subtitle1" fontWeight={800} mb={1.25}>
                  Participação por Categoria
                </Typography>
                <Paper variant="outlined" sx={{ p: 2 }}>
                  {data.salesByCategory.length === 0 ? (
                    <Typography variant="body2" color="textSecondary">
                      Sem vendas por categoria neste período.
                    </Typography>
                  ) : (
                    <Stack spacing={1.75}>
                      {data.salesByCategory.map((cat) => (
                        <Box key={cat.categoryId}>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            mb={0.5}
                          >
                            <Typography variant="subtitle2" fontWeight={700}>
                              {cat.categoryName}
                            </Typography>
                            <Typography variant="subtitle2" fontWeight={800}>
                              {formatCurrency(cat.totalRevenue)}
                            </Typography>
                          </Stack>
                          <LinearProgress
                            variant="determinate"
                            value={Math.min(100, cat.percentage)}
                            sx={{ height: 7, borderRadius: 4, mb: 0.5 }}
                          />
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                          >
                            <Typography variant="caption" color="textSecondary">
                              {cat.quantitySold} un. vendidas
                            </Typography>
                            <Typography
                              variant="caption"
                              fontWeight={700}
                              color="primary.main"
                            >
                              {cat.percentage}% da receita
                            </Typography>
                          </Stack>
                        </Box>
                      ))}
                    </Stack>
                  )}
                </Paper>
              </Grid>
            </Grid>
          ) : null}

          {/* ABA 4: TURNOS DE CAIXA */}
          {filters.activeTab === 'CASH_SESSIONS' ? (
            <Stack spacing={2}>
              <Box>
                <Typography variant="subtitle1" fontWeight={800}>
                  Auditoria de Turnos de Caixa (Abertura, Movimentações e
                  Fechamento Cego)
                </Typography>
                <Typography variant="caption" color="textSecondary">
                  Compare o saldo esperado em dinheiro na gaveta com o valor
                  informado no fechamento de cada turno
                </Typography>
              </Box>

              {data.cashSessions.length === 0 ? (
                <Alert severity="info">
                  Nenhum turno de caixa foi aberto ou encerrado neste período.
                </Alert>
              ) : (
                <Paper variant="outlined">
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Abertura / Fechamento</TableCell>
                          <TableCell>Operador</TableCell>
                          <TableCell align="right">Fundo Inicial</TableCell>
                          <TableCell align="right">Vendas Dinheiro</TableCell>
                          <TableCell align="right">Supr. / Sangria</TableCell>
                          <TableCell align="right">Esperado</TableCell>
                          <TableCell align="right">Contado</TableCell>
                          <TableCell align="center">Conferência</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {cashSessionsPagination.paginatedItems.map(
                          (session) => {
                            const isOpen = session.status === 'OPEN';
                            const diff = session.difference;
                            return (
                              <TableRow key={session.id} hover>
                                <TableCell>
                                  <Typography variant="body2" fontWeight={700}>
                                    {formatDateTime(session.openedAt)}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="textSecondary"
                                  >
                                    {isOpen
                                      ? 'Turno aberto agora'
                                      : `Fechou: ${formatDateTime(session.closedAt)}`}
                                  </Typography>
                                </TableCell>
                                <TableCell>
                                  <Typography variant="body2" fontWeight={600}>
                                    {session.closedByName ||
                                      session.openedByName ||
                                      '-'}
                                  </Typography>
                                  {session.closingNotes ? (
                                    <Typography
                                      variant="caption"
                                      color="textSecondary"
                                      display="block"
                                    >
                                      Obs: {session.closingNotes}
                                    </Typography>
                                  ) : null}
                                </TableCell>
                                <TableCell align="right">
                                  {formatCurrency(session.openingBalance)}
                                </TableCell>
                                <TableCell align="right">
                                  {formatCurrency(session.cashSales)}
                                </TableCell>
                                <TableCell align="right">
                                  <Typography
                                    variant="caption"
                                    color="success.main"
                                    display="block"
                                  >
                                    + {formatCurrency(session.totalSupplies)}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    color="error.main"
                                    display="block"
                                  >
                                    - {formatCurrency(session.totalWithdrawals)}
                                  </Typography>
                                </TableCell>
                                <TableCell
                                  align="right"
                                  sx={{ fontWeight: 700 }}
                                >
                                  {formatCurrency(session.expectedDrawerCash)}
                                </TableCell>
                                <TableCell
                                  align="right"
                                  sx={{ fontWeight: 700 }}
                                >
                                  {session.closingBalance !== null
                                    ? formatCurrency(session.closingBalance)
                                    : '-'}
                                </TableCell>
                                <TableCell align="center">
                                  {isOpen || diff === null ? (
                                    <Chip
                                      size="small"
                                      color="info"
                                      variant="outlined"
                                      label="Aberto"
                                      sx={{ fontWeight: 700 }}
                                    />
                                  ) : diff === 0 ? (
                                    <Chip
                                      size="small"
                                      color="success"
                                      label="Bateu"
                                      sx={{ fontWeight: 700 }}
                                    />
                                  ) : diff > 0 ? (
                                    <Chip
                                      size="small"
                                      color="warning"
                                      label={`Sobra +${formatCurrency(diff)}`}
                                      sx={{ fontWeight: 700 }}
                                    />
                                  ) : (
                                    <Chip
                                      size="small"
                                      color="error"
                                      label={`Falta ${formatCurrency(diff)}`}
                                      sx={{ fontWeight: 700 }}
                                    />
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          },
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  {data.cashSessions.length > 5 ? (
                    <TablePagination
                      component="div"
                      count={data.cashSessions.length}
                      page={cashSessionsPagination.page}
                      onPageChange={cashSessionsPagination.handleChangePage}
                      rowsPerPage={cashSessionsPagination.rowsPerPage}
                      onRowsPerPageChange={
                        cashSessionsPagination.handleChangeRowsPerPage
                      }
                      rowsPerPageOptions={[10, 25, 50]}
                      labelRowsPerPage="Turnos:"
                    />
                  ) : null}
                </Paper>
              )}

              {data.summary.canceledTabsCount > 0 ? (
                <>
                  <Divider />
                  <Typography variant="caption" color="textSecondary">
                    Comandas canceladas sem pagamento no período:{' '}
                    <strong>{data.summary.canceledTabsCount}</strong>
                  </Typography>
                </>
              ) : null}
            </Stack>
          ) : null}
        </Box>
      </Paper>
    </Stack>
  );
};

export default ReportsPreview;
