import { useMemo, useState } from 'react';
import {
  Chip,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { IconPrinter } from '@tabler/icons-react';
import TableFilterBar from 'src/components/shared/TableFilterBar';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import { CashierClosedTab, CashierPaymentMethod } from './CashierDashboard';

export type CashierClosedTabItem = CashierClosedTab & {
  discount?: number;
};

interface CashierHistoryTabProps {
  tabs: CashierClosedTabItem[];
  scopeLabel?: string;
}

type CashierOriginFilter = 'ALL' | 'TABLE' | 'COUNTER';
type CashierPaymentFilter = 'ALL' | CashierPaymentMethod;

const PAYMENT_METHOD_LABEL: Record<CashierPaymentMethod, string> = {
  PIX: 'PIX',
  CARD: 'Cartão',
  CASH: 'Dinheiro',
};

const PAYMENT_METHOD_COLOR: Record<
  CashierPaymentMethod,
  'success' | 'primary' | 'warning'
> = {
  PIX: 'success',
  CARD: 'primary',
  CASH: 'warning',
};

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatTime(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function printClosedTabReceipt(tab: CashierClosedTabItem): void {
  const originLabel =
    tab.tableNumber !== null
      ? `Mesa ${String(tab.tableNumber).padStart(2, '0')}`
      : tab.customerName
        ? `Balcão — ${tab.customerName}`
        : 'Balcão';
  const discount = tab.discount ?? 0;
  const discountRow =
    discount > 0
      ? `<tr><td>Desconto</td><td style="text-align:right">- ${formatBRL(discount)}</td></tr>`
      : '';
  const paymentRows = tab.payments
    .map(
      (p) =>
        `<tr><td>${escapeHtml(PAYMENT_METHOD_LABEL[p.method])}</td><td style="text-align:right">${formatBRL(p.amount)}</td></tr>`,
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Comprovante - ${escapeHtml(originLabel)}</title>
  <style>
    body { font-family: monospace; font-size: 13px; max-width: 320px; margin: 0 auto; padding: 12px; }
    h1 { font-size: 15px; text-align: center; margin: 0 0 4px; }
    p { margin: 2px 0; text-align: center; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    td { padding: 2px 0; }
    .line { border-top: 1px dashed #000; margin: 8px 0; }
    .total td { font-weight: bold; font-size: 15px; }
  </style>
</head>
<body>
  <h1>COMPROVANTE DE PAGAMENTO</h1>
  <p>${escapeHtml(originLabel)}</p>
  <p>${tab.closedAt ? new Date(tab.closedAt).toLocaleString('pt-BR') : new Date().toLocaleString('pt-BR')}</p>
  ${tab.closedByName ? `<p>Operador: ${escapeHtml(tab.closedByName)}</p>` : ''}
  <div class="line"></div>
  <table>
    <tr><td>Subtotal</td><td style="text-align:right">${formatBRL(tab.subtotal)}</td></tr>
    <tr><td>Taxa de serviço</td><td style="text-align:right">${formatBRL(tab.serviceFee)}</td></tr>
    ${discountRow}
    <tr class="total"><td>TOTAL PAGO</td><td style="text-align:right">${formatBRL(tab.total)}</td></tr>
  </table>
  <div class="line"></div>
  <table>
    ${paymentRows}
  </table>
  <div class="line"></div>
  <p>Documento sem valor fiscal</p>
</body>
</html>`;

  const printWindow = window.open('', '_blank', 'width=400,height=600');
  if (!printWindow) return;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

const CashierHistoryTab = ({
  tabs,
  scopeLabel = 'Total do dia',
}: CashierHistoryTabProps) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [originFilter, setOriginFilter] =
    useState<CashierOriginFilter>('ALL');
  const [paymentFilter, setPaymentFilter] =
    useState<CashierPaymentFilter>('ALL');

  const filteredTabs = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return tabs.filter((tab) => {
      if (originFilter === 'TABLE' && tab.tableNumber === null) {
        return false;
      }
      if (originFilter === 'COUNTER' && tab.tableNumber !== null) {
        return false;
      }
      if (
        paymentFilter !== 'ALL' &&
        !tab.payments.some((p) => p.method === paymentFilter)
      ) {
        return false;
      }

      if (!normalizedQuery) return true;

      const tableLabel =
        tab.tableNumber !== null
          ? `mesa ${String(tab.tableNumber).padStart(2, '0')} mesa #${tab.tableNumber} ${tab.tableNumber}`
          : 'balcao balcão';

      return (
        tableLabel.includes(normalizedQuery) ||
        (tab.customerName ?? '').toLowerCase().includes(normalizedQuery) ||
        (tab.closedByName ?? '').toLowerCase().includes(normalizedQuery)
      );
    });
  }, [tabs, searchQuery, originFilter, paymentFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    originFilter !== 'ALL' ||
    paymentFilter !== 'ALL';

  const handleClearFilters = () => {
    setSearchQuery('');
    setOriginFilter('ALL');
    setPaymentFilter('ALL');
  };

  const {
    page,
    rowsPerPage,
    paginatedItems,
    handleChangePage,
    handleChangeRowsPerPage,
  } = useClientTablePagination(filteredTabs, {
    initialRowsPerPage: 10,
    resetDeps: [searchQuery, originFilter, paymentFilter],
  });

  if (tabs.length === 0) {
    return (
      <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="textSecondary">
          Nenhuma comanda foi fechada neste período até o momento.
        </Typography>
      </Paper>
    );
  }

  const totalOfDay = tabs.reduce((sum, tab) => sum + tab.total, 0);
  const filteredTotal = filteredTabs.reduce((sum, tab) => sum + tab.total, 0);

  return (
    <Stack spacing={1.5}>
      <TableFilterBar
        searchPlaceholder="Buscar por mesa, cliente ou operador..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
        totalCount={tabs.length}
        filteredCount={filteredTabs.length}
        itemLabelSingular="comanda"
        itemLabelPlural="comandas"
      >
        <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 155 } }}>
          <InputLabel id="cashier-history-origin-label">Origem</InputLabel>
          <Select
            labelId="cashier-history-origin-label"
            label="Origem"
            value={originFilter}
            onChange={(e) =>
              setOriginFilter(e.target.value as CashierOriginFilter)
            }
          >
            <MenuItem value="ALL">Todas as origens</MenuItem>
            <MenuItem value="TABLE">Mesa</MenuItem>
            <MenuItem value="COUNTER">Balcão</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 165 } }}>
          <InputLabel id="cashier-history-payment-label">Pagamento</InputLabel>
          <Select
            labelId="cashier-history-payment-label"
            label="Pagamento"
            value={paymentFilter}
            onChange={(e) =>
              setPaymentFilter(e.target.value as CashierPaymentFilter)
            }
          >
            <MenuItem value="ALL">Todos</MenuItem>
            <MenuItem value="PIX">PIX</MenuItem>
            <MenuItem value="CARD">Cartão</MenuItem>
            <MenuItem value="CASH">Dinheiro</MenuItem>
          </Select>
        </FormControl>
      </TableFilterBar>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Mesa / Origem</TableCell>
              <TableCell>Horário</TableCell>
              <TableCell>Operador</TableCell>
              <TableCell>Pagamento</TableCell>
              <TableCell align="right">Subtotal</TableCell>
              <TableCell align="right">Taxa</TableCell>
              <TableCell align="right">Desconto</TableCell>
              <TableCell align="right">Total</TableCell>
              <TableCell align="center">Recibo</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paginatedItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center">
                  <Typography color="textSecondary" py={2}>
                    Nenhuma comanda encontrada para os filtros selecionados.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              paginatedItems.map((tab) => {
                const discount = tab.discount ?? 0;
                return (
                  <TableRow key={tab.id}>
                    <TableCell>
                      {tab.tableNumber !== null ? (
                        <Typography fontWeight={700}>
                          Mesa {String(tab.tableNumber).padStart(2, '0')}
                        </Typography>
                      ) : (
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <Chip
                            size="small"
                            color="secondary"
                            label="Balcão"
                            sx={{ fontWeight: 700 }}
                          />
                          {tab.customerName ? (
                            <Typography variant="body2" fontWeight={600}>
                              {tab.customerName}
                            </Typography>
                          ) : null}
                        </Stack>
                      )}
                    </TableCell>
                    <TableCell>{formatTime(tab.closedAt)}</TableCell>
                    <TableCell>{tab.closedByName ?? '-'}</TableCell>
                    <TableCell>
                      <Stack
                        direction="row"
                        spacing={0.5}
                        flexWrap="wrap"
                        useFlexGap
                      >
                        {tab.payments.map((payment) => (
                          <Chip
                            key={payment.id}
                            size="small"
                            color={PAYMENT_METHOD_COLOR[payment.method]}
                            label={`${PAYMENT_METHOD_LABEL[payment.method]} ${formatBRL(payment.amount)}`}
                          />
                        ))}
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      {formatBRL(tab.subtotal)}
                    </TableCell>
                    <TableCell align="right">
                      {formatBRL(tab.serviceFee)}
                    </TableCell>
                    <TableCell align="right">
                      {discount > 0 ? (
                        <Typography
                          variant="body2"
                          color="error.main"
                          fontWeight={600}
                        >
                          - {formatBRL(discount)}
                        </Typography>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Typography fontWeight={800}>
                        {formatBRL(tab.total)}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Tooltip title="Imprimir comprovante de pagamento">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => printClosedTabReceipt(tab)}
                        >
                          <IconPrinter size={18} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        <TablePagination
          component="div"
          count={filteredTabs.length}
          page={page}
          onPageChange={handleChangePage}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={handleChangeRowsPerPage}
          rowsPerPageOptions={[10, 25, 50]}
          labelRowsPerPage="Comandas por página:"
        />
      </TableContainer>

      <Stack
        direction="row"
        spacing={2}
        justifyContent="flex-end"
        alignItems="center"
        flexWrap="wrap"
      >
        {hasActiveFilters ? (
          <Typography variant="body2" color="textSecondary" fontWeight={700}>
            Total filtrado: {formatBRL(filteredTotal)}
          </Typography>
        ) : null}
        <Typography textAlign="right" fontWeight={800}>
          {scopeLabel}: {formatBRL(totalOfDay)}
        </Typography>
      </Stack>
    </Stack>
  );
};

export default CashierHistoryTab;
