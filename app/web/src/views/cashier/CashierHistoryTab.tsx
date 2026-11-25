import {
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { CashierClosedTab, CashierPaymentMethod } from './CashierDashboard';

interface CashierHistoryTabProps {
  tabs: CashierClosedTab[];
}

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

const CashierHistoryTab = ({ tabs }: CashierHistoryTabProps) => {
  if (tabs.length === 0) {
    return (
      <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="textSecondary">
          Nenhuma comanda foi fechada hoje até o momento.
        </Typography>
      </Paper>
    );
  }

  const totalOfDay = tabs.reduce((sum, tab) => sum + tab.total, 0);

  return (
    <Stack spacing={1.5}>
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
              <TableCell align="right">Total</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {tabs.map((tab) => (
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
                  <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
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
                <TableCell align="right">{formatBRL(tab.subtotal)}</TableCell>
                <TableCell align="right">{formatBRL(tab.serviceFee)}</TableCell>
                <TableCell align="right">
                  <Typography fontWeight={800}>{formatBRL(tab.total)}</Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Typography textAlign="right" fontWeight={800}>
        Total do dia: {formatBRL(totalOfDay)}
      </Typography>
    </Stack>
  );
};

export default CashierHistoryTab;
