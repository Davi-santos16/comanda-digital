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
  useTheme,
} from '@mui/material';
import {
  IconArrowLeft,
  IconCash,
  IconCheck,
  IconCreditCard,
  IconPlus,
  IconReceipt,
  IconRefresh,
} from '@tabler/icons-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import { getStatusSurfaceStyle } from 'src/theme/tokens';
import axiosServices, { getStoredAuthUser } from 'src/utils/axios';
import {
  notifyReadyOrderItems,
  unlockAudioOnInteraction,
} from 'src/utils/notificationSound';
import CashierTabModal from '../cashier/CashierTabModal';

interface TabDetailLocationState {
  returnTo?: string;
}

export type OrderItemStatus =
  | 'PENDING'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERED'
  | 'CANCELED';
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
  type: 'TABLE' | 'COUNTER';
  tableId: string | null;
  customerName: string | null;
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
  } | null;
  openedBy: {
    id: string;
    name: string;
  } | null;
  items: TabOrderItem[];
}

const ITEM_STATUS_BADGE: Record<
  OrderItemStatus,
  {
    label: string;
    color: 'warning' | 'info' | 'success' | 'default' | 'error';
  }
> = {
  PENDING: { label: 'Na Fila (Pendente)', color: 'warning' },
  PREPARING: { label: 'Preparando na Cozinha', color: 'info' },
  READY: { label: 'Pronto na Cozinha (Buscar!)', color: 'success' },
  DELIVERED: { label: 'Entregue na Mesa', color: 'default' },
  CANCELED: { label: 'Cancelado', color: 'error' },
};

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

const WaiterTabDetail = () => {
  const theme = useTheme();
  const readySurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.orderReady,
  );
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as TabDetailLocationState | null) ?? null;
  const returnTo = locationState?.returnTo || '/garcom/mesas';
  const userRole = getStoredAuthUser()?.role;
  const isAdmin = userRole === 'ADMIN';
  const canCancelWithConsumption =
    userRole === 'CASHIER' || userRole === 'ADMIN' || userRole === 'MASTER';

  const [tab, setTab] = useState<TabDetails | null>(null);
  const [deliveringItemId, setDeliveringItemId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [requestingBill, setRequestingBill] = useState(false);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [cashierModalOpen, setCashierModalOpen] = useState(false);
  const [alreadyPaid, setAlreadyPaid] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('CARD');
  const [applyServiceFee, setApplyServiceFee] = useState(true);
  const [closingTab, setClosingTab] = useState(false);

  useEffect(() => {
    unlockAudioOnInteraction();
  }, []);

  const fetchTab = useCallback(async () => {
    if (!id) return;
    try {
      const response = await axiosServices.get<TabDetails>(`/tabs/${id}`);
      setTab(response.data);
      setApplyServiceFee(response.data.serviceFeeApplied);
      notifyReadyOrderItems(
        response.data.items
          .filter((item) => item.status === 'READY')
          .map((item) => item.id),
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar os dados da comanda.',
      );
    }
  }, [id]);

  useEffect(() => {
    fetchTab();
  }, [fetchTab]);

  useRealtimeSync(['tabs:updated', 'orders:updated'], fetchTab, {
    enabled: Boolean(id),
    shouldSync: (message) => {
      if (!id) return false;
      if (message.event === 'tabs:updated') {
        return message.payload.tabId === id;
      }
      return (
        message.payload.tabId === id ||
        Boolean(message.payload.tabIds?.includes(id))
      );
    },
  });

  const readyItemIds =
    tab?.items
      .filter((item) => item.status === 'READY')
      .map((item) => item.id) ?? [];
  const readyIdsKey = readyItemIds.join('|');

  useEffect(() => {
    if (!readyIdsKey) return undefined;
    const ids = readyIdsKey.split('|');
    const reminderInterval = window.setInterval(() => {
      notifyReadyOrderItems(ids);
    }, 10000);
    return () => window.clearInterval(reminderInterval);
  }, [readyIdsKey]);

  const handleMarkItemDelivered = async (itemId: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setDeliveringItemId(itemId);
    try {
      await axiosServices.patch(`/orders/items/${itemId}/status`, {
        status: 'DELIVERED',
      });
      setSuccessMessage('Pedido retirado na cozinha e marcado como entregue!');
      await fetchTab();
    } catch (err) {
      const apiError = err as { message?: string; statusCode?: number };
      if (apiError?.statusCode === 409) {
        await fetchTab();
        setSuccessMessage(
          'O status deste item já foi atualizado por outro dispositivo.',
        );
      } else {
        setErrorMessage(
          apiError?.message || 'Erro ao confirmar retirada do pedido.',
        );
      }
    } finally {
      setDeliveringItemId(null);
    }
  };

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
      const apiError = err as { message?: string; statusCode?: number };
      if (apiError?.statusCode === 409) {
        await fetchTab();
        setErrorMessage(
          'Esta comanda já foi encerrada ou atualizada por outro usuário.',
        );
      } else {
        setErrorMessage(
          apiError?.message || 'Erro ao solicitar fechamento da conta.',
        );
      }
    } finally {
      setRequestingBill(false);
    }
  };

  const activeItemsCount =
    tab?.items.filter((item) => item.status !== 'CANCELED').length ?? 0;

  const handleCloseAndReleaseTable = async (paidOverride?: boolean) => {
    if (!tab) return;
    setErrorMessage(null);
    setClosingTab(true);

    const isPaid =
      paidOverride !== undefined
        ? paidOverride
        : activeItemsCount > 0 &&
          (canCancelWithConsumption ? alreadyPaid : true);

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
      navigate(returnTo, { replace: true });
    } catch (err) {
      const apiError = err as { message?: string; statusCode?: number };
      if (apiError?.statusCode === 409) {
        setCloseModalOpen(false);
        await fetchTab();
        setErrorMessage(
          'Esta comanda foi alterada ou já encerrada por outro usuário. Confira os dados atualizados.',
        );
      } else {
        setErrorMessage(
          apiError?.message || 'Erro ao finalizar e desocupar a mesa.',
        );
      }
    } finally {
      setClosingTab(false);
    }
  };

  const handleCashierTabChanged = async () => {
    if (!id) return;
    try {
      const response = await axiosServices.get<TabDetails>(`/tabs/${id}`);
      if (
        response.data.status === 'CLOSED' ||
        response.data.status === 'CANCELED'
      ) {
        setCashierModalOpen(false);
        navigate(returnTo, { replace: true });
        return;
      }
      setTab(response.data);
      setApplyServiceFee(response.data.serviceFeeApplied);
    } catch {
      await fetchTab();
    }
  };

  const tableNumberLabel = tab
    ? tab.table
      ? `Mesa ${String(tab.table.number).padStart(2, '0')}`
      : tab.customerName
        ? `Balcão — ${tab.customerName}`
        : 'Balcão'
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
              onClick={() => navigate(returnTo)}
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
                  p: { xs: 2, sm: 2.5 },
                  mb: 3,
                  borderRadius: 2,
                  borderLeft: `6px solid ${
                    tab.status === 'CLOSING'
                      ? theme.palette.operational.tableClosing
                      : theme.palette.operational.tableOccupied
                  }`,
                }}
              >
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={12} md={4}>
                    <Stack
                      direction="row"
                      spacing={1.5}
                      alignItems="center"
                      flexWrap="wrap"
                    >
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
                    <Grid container spacing={1.5} justifyContent="flex-end">
                      <Grid item xs={12} sm={4}>
                        <Button
                          variant="contained"
                          color="primary"
                          size="large"
                          fullWidth
                          startIcon={<IconPlus size={18} />}
                          sx={{ minHeight: 46, fontWeight: 700 }}
                          onClick={() =>
                            navigate(`/garcom/comanda/${tab.id}/adicionar`, {
                              state: { returnTo },
                            })
                          }
                        >
                          Adicionar Itens
                        </Button>
                      </Grid>

                      <Grid item xs={6} sm={4}>
                        <Button
                          variant="contained"
                          color="error"
                          size="large"
                          fullWidth
                          startIcon={<IconReceipt size={18} />}
                          sx={{ minHeight: 46, fontWeight: 700 }}
                          disabled={
                            requestingBill ||
                            tab.status === 'CLOSING' ||
                            activeItemsCount === 0
                          }
                          onClick={handleRequestBill}
                        >
                          {tab.status === 'CLOSING'
                            ? 'Solicitada'
                            : requestingBill
                              ? 'Pedindo...'
                              : 'Pedir Conta'}
                        </Button>
                      </Grid>

                      <Grid item xs={6} sm={4}>
                        {activeItemsCount === 0 ? (
                          <Button
                            variant="contained"
                            color="success"
                            size="large"
                            fullWidth
                            startIcon={<IconCheck size={18} />}
                            sx={{ minHeight: 46, fontWeight: 700 }}
                            disabled={closingTab}
                            onClick={() => handleCloseAndReleaseTable(false)}
                          >
                            {closingTab ? 'Liberando...' : 'Desocupar'}
                          </Button>
                        ) : isAdmin ? (
                          <Button
                            variant="contained"
                            color="success"
                            size="large"
                            fullWidth
                            startIcon={<IconCash size={18} />}
                            sx={{ minHeight: 46, fontWeight: 700 }}
                            onClick={() => setCashierModalOpen(true)}
                          >
                            Fechar no Caixa
                          </Button>
                        ) : (
                          <Button
                            variant="contained"
                            color="success"
                            size="large"
                            fullWidth
                            startIcon={<IconCreditCard size={18} />}
                            sx={{ minHeight: 46, fontWeight: 700 }}
                            disabled={closingTab}
                            onClick={() => {
                              setAlreadyPaid(true);
                              setApplyServiceFee(tab.serviceFeeApplied);
                              setCloseModalOpen(true);
                            }}
                          >
                            Pago / Liberar
                          </Button>
                        )}
                      </Grid>
                    </Grid>
                  </Grid>
                </Grid>
              </Paper>

              {/* Lista de Itens Pedidos */}
              <Typography variant="h6" fontWeight={700} mb={1.5}>
                Itens Já Pedidos ({tab.items.length})
              </Typography>

              {tab.items.length === 0 ? (
                <Paper
                  variant="outlined"
                  sx={{ p: 4, mb: 3, textAlign: 'center', borderRadius: 2 }}
                >
                  <Typography color="textSecondary" mb={2}>
                    Nenhum item lançado nesta comanda ainda.
                  </Typography>
                  <Button
                    variant="contained"
                    color="primary"
                    size="large"
                    startIcon={<IconPlus size={18} />}
                    onClick={() =>
                      navigate(`/garcom/comanda/${tab.id}/adicionar`, {
                        state: { returnTo },
                      })
                    }
                  >
                    Lançar Primeiro Pedido
                  </Button>
                </Paper>
              ) : (
                <>
                  {/* Visão Mobile (Cards fáceis de ler no celular) */}
                  <Stack
                    spacing={1.5}
                    sx={{ display: { xs: 'flex', md: 'none' }, mb: 3 }}
                  >
                    {tab.items.map((item) => {
                      const statusInfo = ITEM_STATUS_BADGE[item.status];
                      const lineTotal = item.quantity * item.unitPrice;
                      const isCanceled = item.status === 'CANCELED';
                      const isReady = item.status === 'READY';
                      const isDelivering = deliveringItemId === item.id;

                      return (
                        <Paper
                          key={item.id}
                          variant="outlined"
                          sx={{
                            p: 2,
                            borderRadius: 2,
                            borderColor: isReady
                              ? readySurface.borderColor
                              : undefined,
                            borderLeft: isReady
                              ? `5px solid ${readySurface.accentColor}`
                              : undefined,
                            bgcolor: isReady
                              ? readySurface.backgroundColor
                              : undefined,
                            opacity: isCanceled ? 0.5 : 1,
                            textDecoration: isCanceled
                              ? 'line-through'
                              : 'none',
                          }}
                        >
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="flex-start"
                            spacing={1}
                          >
                            <Typography variant="subtitle1" fontWeight={800}>
                              {item.quantity}x {item.product.name}
                            </Typography>
                            <Typography
                              variant="subtitle1"
                              fontWeight={800}
                              color="primary.main"
                            >
                              {formatBRL(lineTotal)}
                            </Typography>
                          </Stack>

                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            flexWrap="wrap"
                            gap={1}
                            mt={1}
                          >
                            <Stack
                              direction="row"
                              spacing={1}
                              alignItems="center"
                              flexWrap="wrap"
                            >
                              <Chip
                                size="small"
                                color={statusInfo.color}
                                label={statusInfo.label}
                                sx={{ fontWeight: 600 }}
                              />
                              {item.notes ? (
                                <Chip
                                  size="small"
                                  color="secondary"
                                  variant="outlined"
                                  label={`Obs: ${item.notes}`}
                                />
                              ) : null}
                            </Stack>
                            <Typography
                              variant="caption"
                              color="textSecondary"
                              fontWeight={600}
                            >
                              Unit: {formatBRL(item.unitPrice)}
                            </Typography>
                          </Stack>

                          {isReady ? (
                            <Button
                              variant="contained"
                              color="success"
                              size="small"
                              fullWidth
                              disabled={isDelivering}
                              startIcon={<IconCheck size={16} />}
                              sx={{ mt: 1.5, fontWeight: 700 }}
                              onClick={() => handleMarkItemDelivered(item.id)}
                            >
                              {isDelivering
                                ? 'Confirmando...'
                                : 'Já Busquei na Cozinha / Entregue'}
                            </Button>
                          ) : null}
                        </Paper>
                      );
                    })}
                  </Stack>

                  {/* Visão Desktop (Tabela Completa) */}
                  <TableContainer
                    component={Paper}
                    variant="outlined"
                    sx={{
                      display: { xs: 'none', md: 'block' },
                      mb: 3,
                      borderRadius: 2,
                    }}
                  >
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
                        {tab.items.map((item) => {
                          const statusInfo = ITEM_STATUS_BADGE[item.status];
                          const lineTotal = item.quantity * item.unitPrice;
                          const isCanceled = item.status === 'CANCELED';
                          const isReady = item.status === 'READY';
                          const isDelivering = deliveringItemId === item.id;

                          return (
                            <TableRow
                              key={item.id}
                              sx={{
                                bgcolor: isReady
                                  ? readySurface.backgroundColor
                                  : undefined,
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
                                <Stack
                                  direction="row"
                                  spacing={1}
                                  justifyContent="center"
                                  alignItems="center"
                                >
                                  <Chip
                                    size="small"
                                    color={statusInfo.color}
                                    label={statusInfo.label}
                                  />
                                  {isReady ? (
                                    <Button
                                      variant="contained"
                                      color="success"
                                      size="small"
                                      disabled={isDelivering}
                                      startIcon={<IconCheck size={15} />}
                                      sx={{ fontWeight: 700 }}
                                      onClick={() =>
                                        handleMarkItemDelivered(item.id)
                                      }
                                    >
                                      {isDelivering
                                        ? '...'
                                        : 'Já Busquei / Entregue'}
                                    </Button>
                                  ) : null}
                                </Stack>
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
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </>
              )}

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
            {canCancelWithConsumption ? (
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
            ) : (
              <Alert severity="info">
                Registre a forma de pagamento recebida na mesa. Para cancelar uma
                comanda com consumo, peça ao Caixa.
              </Alert>
            )}

            {alreadyPaid || !canCancelWithConsumption ? (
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

                <Paper
                  variant="outlined"
                  sx={{ p: 2, bgcolor: 'background.default' }}
                >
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
            color={alreadyPaid || !canCancelWithConsumption ? 'success' : 'warning'}
            disabled={closingTab}
            startIcon={<IconCheck size={18} />}
            onClick={() => handleCloseAndReleaseTable()}
          >
            {closingTab
              ? 'Finalizando...'
              : alreadyPaid || !canCancelWithConsumption
                ? 'Confirmar Pago e Liberar Mesa'
                : 'Desocupar sem Pagamento'}
          </Button>
        </DialogActions>
      </Dialog>

      <CashierTabModal
        open={isAdmin && cashierModalOpen}
        tabId={isAdmin ? (tab?.id ?? null) : null}
        onClose={() => setCashierModalOpen(false)}
        onChanged={handleCashierTabChanged}
      />
    </PageContainer>
  );
};

export default WaiterTabDetail;
