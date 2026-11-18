import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  IconArrowLeft,
  IconCheck,
  IconCreditCard,
  IconPlus,
  IconReceipt,
  IconRefresh,
} from '@tabler/icons-react';
import { useNavigate, useParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';

export type OrderItemStatus = 'PENDING' | 'PREPARING' | 'READY' | 'CANCELED';
export type PaymentMethodType = 'CARD' | 'PIX' | 'CASH';

export interface TabOrderItem {
  id: string;
  tabId: string;
  productId: string;
  waiterId: string | null;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  status: OrderItemStatus;
  createdAt: string;
  product: {
    id: string;
    name: string;
  };
  waiter: {
    id: string;
    name: string;
  } | null;
}

export interface TabDetails {
  id: string;
  tableId: string;
  status: 'OPEN' | 'CLOSING' | 'CLOSED' | 'CANCELED';
  serviceFeeApplied: boolean;
  subtotal: number;
  serviceFee: number;
  total: number;
  openedAt: string;
  table: {
    id: string;
    number: number;
    status: 'FREE' | 'OCCUPIED' | 'CLOSING';
  };
  openedBy: {
    id: string;
    name: string;
  } | null;
  items: TabOrderItem[];
}

const ITEM_STATUS_BADGE: Record<
  OrderItemStatus,
  { label: string; color: 'warning' | 'info' | 'success' | 'error' }
> = {
  PENDING: { label: 'Na Fila (Pendente)', color: 'warning' },
  PREPARING: { label: 'Preparando', color: 'info' },
  READY: { label: 'Pronto p/ Servir', color: 'success' },
  CANCELED: { label: 'Cancelado', color: 'error' },
};

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

const WaiterTabDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabDetails | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [requestingBill, setRequestingBill] = useState(false);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [alreadyPaid, setAlreadyPaid] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('CARD');
  const [applyServiceFee, setApplyServiceFee] = useState(true);
  const [closingTab, setClosingTab] = useState(false);

  const fetchTab = useCallback(async () => {
    if (!id) return;
    try {
      const response = await axiosServices.get<TabDetails>(`/tabs/${id}`);
      setTab(response.data);
      setApplyServiceFee(response.data.serviceFeeApplied);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar os dados da comanda.',
      );
    }
  }, [id]);

  useEffect(() => {
    fetchTab();
    const interval = setInterval(fetchTab, 10000);
    return () => clearInterval(interval);
  }, [fetchTab]);

  const handleRequestBill = async () => {
    if (!tab) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setRequestingBill(true);

    try {
      const response = await axiosServices.patch<TabDetails>(
        `/tabs/${tab.id}/request-bill`,
      );
      setTab(response.data);
      setSuccessMessage(
        'Conta solicitada! A mesa foi destacada em vermelho para o Caixa.',
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao solicitar fechamento da conta.',
      );
    } finally {
      setRequestingBill(false);
    }
  };

  const handleCloseAndReleaseTable = async (paidOverride?: boolean) => {
    if (!tab) return;
    setErrorMessage(null);
    setClosingTab(true);

    const isPaid =
      paidOverride !== undefined
        ? paidOverride
        : tab.items.length > 0 && alreadyPaid;

    try {
      await axiosServices.patch<TabDetails>(`/tabs/${tab.id}/close`, {
        paid: isPaid,
        ...(isPaid
          ? {
              paymentMethod,
              serviceFeeApplied: applyServiceFee,
            }
          : {}),
      });
      setCloseModalOpen(false);
      navigate('/garcom/mesas', { replace: true });
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao finalizar e desocupar a mesa.',
      );
    } finally {
      setClosingTab(false);
    }
  };

  const tableNumberLabel = tab
    ? `Mesa ${String(tab.table.number).padStart(2, '0')}`
    : 'Comanda';

  const modalServiceFee =
    tab && applyServiceFee ? Number((tab.subtotal * 0.1).toFixed(2)) : 0;
  const modalTotal = tab
    ? Number((tab.subtotal + modalServiceFee).toFixed(2))
    : 0;

  return (
    <PageContainer
      title={`${tableNumberLabel} | Comanda`}
      description="Detalhes da Comanda do Garçom"
    >
      <DashboardCard
        title={`${tableNumberLabel} — Comanda`}
        subtitle={
          tab?.openedBy
            ? `Aberta por ${tab.openedBy.name}`
            : 'Itens pedidos e fechamento parcial'
        }
        action={
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<IconArrowLeft size={16} />}
              onClick={() => navigate('/garcom/mesas')}
            >
              Mesas
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<IconRefresh size={16} />}
              onClick={fetchTab}
            >
              Atualizar
            </Button>
          </Stack>
        }
      >
        <Box>
          {errorMessage ? (
            <Alert
              severity="error"
              sx={{ mb: 2 }}
              onClose={() => setErrorMessage(null)}
            >
              {errorMessage}
            </Alert>
          ) : null}

          {successMessage ? (
            <Alert
              severity="success"
              sx={{ mb: 2 }}
              onClose={() => setSuccessMessage(null)}
            >
              {successMessage}
            </Alert>
          ) : null}

          {tab ? (
            <>
              {/* Barra de Status e Ações Principais */}
              <Paper
                variant="outlined"
                sx={{
                  p: 2.5,
                  mb: 3,
                  borderLeft: `6px solid ${
                    tab.status === 'CLOSING' ? '#d32f2f' : '#ed6c02'
                  }`,
                }}
              >
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={12} md={4}>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Typography variant="h5" fontWeight={800}>
                        {tableNumberLabel}
                      </Typography>
                      <Chip
                        color={tab.status === 'CLOSING' ? 'error' : 'warning'}
                        label={
                          tab.status === 'CLOSING'
                            ? 'Fechando (Pediu a Conta)'
                            : 'Comanda Aberta'
                        }
                        sx={{ fontWeight: 700 }}
                      />
                    </Stack>
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      display="block"
                      mt={0.5}
                    >
                      Aberta às{' '}
                      {new Date(tab.openedAt).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Typography>
                  </Grid>

                  <Grid item xs={12} md={8}>
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={1.5}
                      justifyContent="flex-end"
                      flexWrap="wrap"
                    >
                      <Button
                        variant="contained"
                        color="primary"
                        size="large"
                        startIcon={<IconPlus size={18} />}
                        onClick={() =>
                          navigate(`/garcom/comanda/${tab.id}/adicionar`)
                        }
                      >
                        Adicionar Itens
                      </Button>

                      <Button
                        variant="contained"
                        color="error"
                        size="large"
                        startIcon={<IconReceipt size={18} />}
                        disabled={
                          requestingBill ||
                          tab.status === 'CLOSING' ||
                          tab.items.length === 0
                        }
                        onClick={handleRequestBill}
                      >
                        {tab.status === 'CLOSING'
                          ? 'Conta Solicitada'
                          : requestingBill
                            ? 'Solicitando...'
                            : 'Pedir Conta'}
                      </Button>

                      {tab.items.length === 0 ? (
                        <Button
                          variant="contained"
                          color="success"
                          size="large"
                          startIcon={<IconCheck size={18} />}
                          disabled={closingTab}
                          onClick={() => handleCloseAndReleaseTable(false)}
                        >
                          {closingTab ? 'Liberando...' : 'Desocupar Mesa'}
                        </Button>
                      ) : (
                        <Button
                          variant="contained"
                          color="success"
                          size="large"
                          startIcon={<IconCreditCard size={18} />}
                          disabled={closingTab}
                          onClick={() => {
                            setAlreadyPaid(true);
                            setApplyServiceFee(tab.serviceFeeApplied);
                            setCloseModalOpen(true);
                          }}
                        >
                          Pago / Desocupar
                        </Button>
                      )}
                    </Stack>
                  </Grid>
                </Grid>
              </Paper>

              {/* Lista de Itens Pedidos */}
              <Typography variant="h6" fontWeight={700} mb={1.5}>
                Itens Já Pedidos ({tab.items.length})
              </Typography>

              <TableContainer component={Paper} variant="outlined" sx={{ mb: 3 }}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Qtd / Produto</TableCell>
                      <TableCell>Observação</TableCell>
                      <TableCell align="center">Status Cozinha</TableCell>
                      <TableCell align="right">Unitário</TableCell>
                      <TableCell align="right">Subtotal</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tab.items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} align="center">
                          <Box py={3}>
                            <Typography color="textSecondary" mb={1.5}>
                              Nenhum item lançado nesta comanda ainda.
                            </Typography>
                            <Button
                              variant="contained"
                              color="primary"
                              startIcon={<IconPlus size={18} />}
                              onClick={() =>
                                navigate(`/garcom/comanda/${tab.id}/adicionar`)
                              }
                            >
                              Lançar Primeiro Pedido
                            </Button>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ) : (
                      tab.items.map((item) => {
                        const statusInfo = ITEM_STATUS_BADGE[item.status];
                        const lineTotal = item.quantity * item.unitPrice;
                        const isCanceled = item.status === 'CANCELED';

                        return (
                          <TableRow
                            key={item.id}
                            sx={{
                              opacity: isCanceled ? 0.5 : 1,
                              textDecoration: isCanceled
                                ? 'line-through'
                                : 'none',
                            }}
                          >
                            <TableCell>
                              <Typography fontWeight={700}>
                                {item.quantity}x {item.product.name}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              {item.notes ? (
                                <Chip
                                  size="small"
                                  color="secondary"
                                  variant="outlined"
                                  label={item.notes}
                                />
                              ) : (
                                <Typography
                                  variant="caption"
                                  color="textSecondary"
                                >
                                  —
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell align="center">
                              <Chip
                                size="small"
                                color={statusInfo.color}
                                label={statusInfo.label}
                              />
                            </TableCell>
                            <TableCell align="right">
                              {formatBRL(item.unitPrice)}
                            </TableCell>
                            <TableCell align="right">
                              <Typography fontWeight={700}>
                                {formatBRL(lineTotal)}
                              </Typography>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              {/* Resumo Financeiro da Comanda */}
              <Paper variant="outlined" sx={{ p: 2.5 }}>
                <Grid container spacing={2} justifyContent="flex-end">
                  <Grid item xs={12} sm={6} md={4}>
                    <Stack spacing={1}>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                      >
                        <Typography color="textSecondary">
                          Subtotal dos Itens:
                        </Typography>
                        <Typography variant="h6" fontWeight={700}>
                          {formatBRL(tab.subtotal)}
                        </Typography>
                      </Stack>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                      >
                        <Typography variant="body2" color="textSecondary">
                          Taxa de Serviço (10%):
                        </Typography>
                        <Typography variant="body2" fontWeight={600}>
                          {formatBRL(tab.serviceFee)}
                        </Typography>
                      </Stack>
                      <Divider />
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                      >
                        <Typography variant="h6" fontWeight={800}>
                          Total Estimado:
                        </Typography>
                        <Typography
                          variant="h5"
                          fontWeight={800}
                          color="primary.main"
                        >
                          {formatBRL(tab.total)}
                        </Typography>
                      </Stack>
                    </Stack>
                  </Grid>
                </Grid>
              </Paper>
            </>
          ) : (
            <Typography color="textSecondary">
              Carregando comanda...
            </Typography>
          )}
        </Box>
      </DashboardCard>

      <Dialog
        open={closeModalOpen}
        onClose={() => !closingTab && setCloseModalOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          Finalizar e Desocupar {tableNumberLabel}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            <FormControlLabel
              control={
                <Switch
                  checked={alreadyPaid}
                  color="success"
                  onChange={(e) => setAlreadyPaid(e.target.checked)}
                />
              }
              label={
                <Typography fontWeight={700}>
                  Conta já foi paga na mesa (Maquininha / PIX / Dinheiro)
                </Typography>
              }
            />

            {alreadyPaid ? (
              <>
                <FormControl fullWidth size="small">
                  <InputLabel id="payment-method-label">
                    Forma de Pagamento
                  </InputLabel>
                  <Select
                    labelId="payment-method-label"
                    label="Forma de Pagamento"
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethodType)
                    }
                  >
                    <MenuItem value="CARD">Cartão (Maquininha)</MenuItem>
                    <MenuItem value="PIX">PIX</MenuItem>
                    <MenuItem value="CASH">Dinheiro</MenuItem>
                  </Select>
                </FormControl>

                <FormControlLabel
                  control={
                    <Switch
                      checked={applyServiceFee}
                      color="primary"
                      onChange={(e) => setApplyServiceFee(e.target.checked)}
                    />
                  }
                  label="Incluir Taxa de Serviço (10%)"
                />

                <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.50' }}>
                  <Stack spacing={0.5}>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2" color="textSecondary">
                        Subtotal:
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {formatBRL(tab?.subtotal ?? 0)}
                      </Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2" color="textSecondary">
                        Taxa 10%:
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {formatBRL(modalServiceFee)}
                      </Typography>
                    </Stack>
                    <Divider sx={{ my: 0.5 }} />
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="subtitle1" fontWeight={800}>
                        Total Pago:
                      </Typography>
                      <Typography
                        variant="subtitle1"
                        fontWeight={800}
                        color="success.main"
                      >
                        {formatBRL(modalTotal)}
                      </Typography>
                    </Stack>
                  </Stack>
                </Paper>
              </>
            ) : (
              <Alert severity="warning">
                A mesa será liberada (Livre) e esta comanda será encerrada sem
                registro de pagamento (cancelada).
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            variant="outlined"
            color="inherit"
            disabled={closingTab}
            onClick={() => setCloseModalOpen(false)}
          >
            Voltar
          </Button>
          <Button
            variant="contained"
            color={alreadyPaid ? 'success' : 'warning'}
            disabled={closingTab}
            startIcon={<IconCheck size={18} />}
            onClick={() => handleCloseAndReleaseTable()}
          >
            {closingTab
              ? 'Finalizando...'
              : alreadyPaid
                ? 'Confirmar Pago e Liberar Mesa'
                : 'Desocupar sem Pagamento'}
          </Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
};

export default WaiterTabDetail;
