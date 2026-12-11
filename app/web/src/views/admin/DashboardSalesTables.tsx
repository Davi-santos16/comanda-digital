import { ChangeEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconPackage, IconReceipt2 } from '@tabler/icons-react';
import DashboardCard from 'src/components/shared/DashboardCard';
import TableFilterBar from 'src/components/shared/TableFilterBar';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import axiosServices from 'src/utils/axios';
import {
  DashboardPeriod,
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
}: DashboardTopProductsTableProps) => {
  const [search, setSearch] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const item of topProducts) {
      if (item.categoryName) {
        unique.add(item.categoryName);
      }
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [topProducts]);

  const rankedProducts = useMemo(
    () =>
      topProducts.map((item, index) => ({
        ...item,
        rank: index + 1,
      })),
    [topProducts],
  );

  const filteredProducts = useMemo(() => {
    const normalizedQuery = search.trim().toLowerCase();
    return rankedProducts.filter((item) => {
      if (
        categoryFilter !== 'ALL' &&
        item.categoryName !== categoryFilter
      ) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        item.productName.toLowerCase().includes(normalizedQuery) ||
        item.categoryName.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [rankedProducts, search, categoryFilter]);

  const hasActiveFilters =
    Boolean(search.trim()) || categoryFilter !== 'ALL';

  const handleClearFilters = () => {
    setSearch('');
    setCategoryFilter('ALL');
  };

  const {
    page,
    rowsPerPage,
    paginatedItems,
    handleChangePage,
    handleChangeRowsPerPage,
  } = useClientTablePagination(filteredProducts, {
    initialRowsPerPage: 10,
    resetDeps: [search, categoryFilter, topProducts.length],
  });

  return (
    <DashboardCard
      title="Ranking dos Pratos e Produtos que Mais Saíram"
      subtitle="Produtos ordenados pela quantidade total vendida no período"
    >
      {topProducts.length === 0 ? (
        <Alert severity="info">
          Nenhum item vendido em comandas fechadas neste período.
        </Alert>
      ) : (
        <Box>
          <TableFilterBar
            searchPlaceholder="Buscar prato ou categoria..."
            searchValue={search}
            onSearchChange={setSearch}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
            totalCount={topProducts.length}
            filteredCount={filteredProducts.length}
            itemLabelSingular="produto"
            itemLabelPlural="produtos"
          >
            {categories.length > 1 ? (
              <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 170 } }}>
                <InputLabel id="top-products-category-label">
                  Categoria
                </InputLabel>
                <Select
                  labelId="top-products-category-label"
                  label="Categoria"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <MenuItem value="ALL">Todas as categorias</MenuItem>
                  {categories.map((cat) => (
                    <MenuItem key={cat} value={cat}>
                      {cat}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            ) : null}
          </TableFilterBar>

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
                {paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhum produto corresponde aos filtros selecionados.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedItems.map((item) => (
                    <TableRow key={item.productId} hover>
                      <TableCell>
                        <Chip
                          size="small"
                          label={`${item.rank}º`}
                          color={
                            item.rank === 1
                              ? 'warning'
                              : item.rank === 2
                                ? 'primary'
                                : item.rank === 3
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
                            color={item.rank === 1 ? 'warning' : 'primary'}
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
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={filteredProducts.length}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[5, 10, 25]}
            labelRowsPerPage="Itens por página:"
          />
        </Box>
      )}
    </DashboardCard>
  );
};

type SalesTabTypeFilter = 'ALL' | 'TABLE' | 'COUNTER' | 'TAKEOUT';
type SalesPaymentMethodFilter = 'ALL' | 'PIX' | 'CARD' | 'CASH';
type SalesSortBy =
  | 'closedAt_desc'
  | 'closedAt_asc'
  | 'total_desc'
  | 'total_asc';

interface PaginatedSalesResponse {
  items: RecentSaleItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface DashboardRecentSalesTableProps {
  recentSales: RecentSaleItem[];
  period?: DashboardPeriod;
  totalSalesInPeriod?: number;
  refreshKey?: number;
}

export const DashboardRecentSalesTable = ({
  recentSales,
  period = '7d',
  totalSalesInPeriod,
  refreshKey = 0,
}: DashboardRecentSalesTableProps) => {
  const theme = useTheme();

  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [tabTypeFilter, setTabTypeFilter] =
    useState<SalesTabTypeFilter>('ALL');
  const [paymentFilter, setPaymentFilter] =
    useState<SalesPaymentMethodFilter>('ALL');
  const [sortBy, setSortBy] = useState<SalesSortBy>('closedAt_desc');
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const [salesPageData, setSalesPageData] = useState<{
    items: RecentSaleItem[];
    total: number;
  } | null>(null);
  const [loadingSales, setLoadingSales] = useState<boolean>(false);
  const [salesError, setSalesError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [period, debouncedSearch, tabTypeFilter, paymentFilter, sortBy]);

  const fetchSalesPage = useCallback(async () => {
    setLoadingSales(true);
    setSalesError(null);
    try {
      const response = await axiosServices.get<PaginatedSalesResponse>(
        '/reports/sales',
        {
          params: {
            period,
            page: page + 1,
            pageSize: rowsPerPage,
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
            tabType: tabTypeFilter,
            paymentMethod: paymentFilter,
            sortBy,
          },
        },
      );
      setSalesPageData({
        items: response.data.items,
        total: response.data.total,
      });
    } catch (err) {
      const apiError = err as { message?: string };
      setSalesError(
        apiError?.message ||
          'Não foi possível carregar o histórico paginado de vendas.',
      );
    } finally {
      setLoadingSales(false);
    }
  }, [
    period,
    page,
    rowsPerPage,
    debouncedSearch,
    tabTypeFilter,
    paymentFilter,
    sortBy,
  ]);

  useEffect(() => {
    void fetchSalesPage();
  }, [fetchSalesPage, refreshKey]);

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    tabTypeFilter !== 'ALL' ||
    paymentFilter !== 'ALL' ||
    sortBy !== 'closedAt_desc';

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setTabTypeFilter('ALL');
    setPaymentFilter('ALL');
    setSortBy('closedAt_desc');
    setPage(0);
  };

  const handleChangePage = (_event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const nextSize = Number(event.target.value) || 10;
    setRowsPerPage(nextSize);
    setPage(0);
  };

  const displayedSales = salesPageData ? salesPageData.items : recentSales;
  const totalFilteredCount = salesPageData
    ? salesPageData.total
    : (totalSalesInPeriod ?? recentSales.length);
  const periodTotalCount = totalSalesInPeriod ?? totalFilteredCount;

  const isPeriodCompletelyEmpty =
    !hasActiveFilters &&
    !loadingSales &&
    displayedSales.length === 0 &&
    totalFilteredCount === 0;

  return (
    <DashboardCard
      title="Últimas Vendas Concluídas"
      subtitle="Histórico recente das comandas fechadas e pagas"
    >
      {isPeriodCompletelyEmpty ? (
        <Alert severity="info">
          Nenhuma comanda foi fechada neste período ainda.
        </Alert>
      ) : (
        <Box>
          <TableFilterBar
            searchPlaceholder="Buscar por mesa (ex: 1, #18), cliente ou atendente..."
            searchValue={searchInput}
            onSearchChange={setSearchInput}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
            totalCount={periodTotalCount}
            filteredCount={totalFilteredCount}
            itemLabelSingular="venda"
            itemLabelPlural="vendas"
          >
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 150 } }}>
              <InputLabel id="sales-origin-filter-label">Origem</InputLabel>
              <Select
                labelId="sales-origin-filter-label"
                label="Origem"
                value={tabTypeFilter}
                onChange={(e) =>
                  setTabTypeFilter(e.target.value as SalesTabTypeFilter)
                }
              >
                <MenuItem value="ALL">Todas as origens</MenuItem>
                <MenuItem value="TABLE">Mesa</MenuItem>
                <MenuItem value="COUNTER">Balcão</MenuItem>
                <MenuItem value="TAKEOUT">Retirada</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 165 } }}>
              <InputLabel id="sales-payment-filter-label">Pagamento</InputLabel>
              <Select
                labelId="sales-payment-filter-label"
                label="Pagamento"
                value={paymentFilter}
                onChange={(e) =>
                  setPaymentFilter(
                    e.target.value as SalesPaymentMethodFilter,
                  )
                }
              >
                <MenuItem value="ALL">Todos</MenuItem>
                <MenuItem value="PIX">PIX</MenuItem>
                <MenuItem value="CARD">Cartão</MenuItem>
                <MenuItem value="CASH">Dinheiro</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 165 } }}>
              <InputLabel id="sales-sort-filter-label">Ordenar por</InputLabel>
              <Select
                labelId="sales-sort-filter-label"
                label="Ordenar por"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SalesSortBy)}
              >
                <MenuItem value="closedAt_desc">Mais recentes</MenuItem>
                <MenuItem value="closedAt_asc">Mais antigas</MenuItem>
                <MenuItem value="total_desc">Maior valor</MenuItem>
                <MenuItem value="total_asc">Menor valor</MenuItem>
              </Select>
            </FormControl>
          </TableFilterBar>

          {salesError ? (
            <Alert
              severity="error"
              sx={{ mb: 2 }}
              onClose={() => setSalesError(null)}
            >
              {salesError}
            </Alert>
          ) : null}

          {loadingSales ? (
            <LinearProgress sx={{ mb: 1, borderRadius: 1 }} />
          ) : null}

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
                {displayedSales.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhuma venda encontrada para os filtros selecionados.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  displayedSales.map((sale) => {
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
                            {sale.tabType === 'TAKEOUT' ? (
                              <IconPackage
                                size={18}
                                color={theme.palette.operational.takeoutTab}
                              />
                            ) : (
                              <IconReceipt2
                                size={18}
                                color={theme.palette.primary.main}
                              />
                            )}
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
                                {sale.tabType === 'TAKEOUT' ? (
                                  <Chip
                                    size="small"
                                    label="Retirada"
                                    sx={{
                                      fontWeight: 700,
                                      height: 22,
                                      bgcolor:
                                        theme.palette.operational.takeoutTab,
                                      color: '#fff',
                                    }}
                                  />
                                ) : (
                                  <Chip
                                    size="small"
                                    color="secondary"
                                    label="Balcão"
                                    sx={{ fontWeight: 700, height: 22 }}
                                  />
                                )}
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
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={totalFilteredCount}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[10, 25, 50]}
            labelRowsPerPage="Vendas por página:"
          />
        </Box>
      )}
    </DashboardCard>
  );
};
