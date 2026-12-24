import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconArrowLeft,
  IconArrowsLeftRight,
  IconBolt,
  IconCash,
  IconCheck,
  IconChefHat,
  IconCreditCard,
  IconEdit,
  IconMinus,
  IconPackage,
  IconPlus,
  IconPrinter,
  IconQrcode,
  IconReceipt,
  IconRefresh,
  IconUsers,
} from '@tabler/icons-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import { DESIGN_TOKENS, getStatusSurfaceStyle } from 'src/theme/tokens';
import axiosServices, { getStoredAuthUser } from 'src/utils/axios';
import {
  calculateDiscountAmount,
  formatDiscountPercent,
  parseDiscountPercentInput,
} from 'src/utils/discount';
import {
  notifyReadyOrderItems,
  unlockAudioOnInteraction,
} from 'src/utils/notificationSound';
import {
  formatTabOriginLabel,
  getPrintOnClosePreference,
  setPrintOnClosePreference,
  TabOriginType,
} from 'src/utils/tabOrigin';
import {
  parseOrderNotes,
  printThermalPaymentReceipt,
} from 'src/utils/thermalPrinter';
import type { RestaurantTableItem } from '../admin/Tables';
import CashierTabModal, {
  calculateTotals,
  printTabReceipt,
} from '../cashier/CashierTabModal';

interface TabDetailLocationState {
  returnTo?: string;
  orderSent?: boolean;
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
  goesToKitchen?: boolean;
  product: {
    id: string;
    name: string;
    sendToKitchen?: boolean | null;
    category?: {
      id: string;
      name: string;
      sendToKitchen: boolean;
    };
  };
  waiter: {
    id: string;
    name: string;
  } | null;
}

export function resolveTabItemGoesToKitchen(item: TabOrderItem): boolean {
  if (typeof item.goesToKitchen === 'boolean') return item.goesToKitchen;
  if (
    item.product.sendToKitchen !== undefined &&
    item.product.sendToKitchen !== null
  ) {
    return item.product.sendToKitchen;
  }
  if (item.product.category) {
    return item.product.category.sendToKitchen;
  }
  return item.status !== 'DELIVERED';
}

export interface TabDetails {
  id: string;
  type: TabOriginType;
  tableId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  status: 'OPEN' | 'CLOSING' | 'CLOSED' | 'CANCELED';
  serviceFeeApplied: boolean;
  subtotal: number;
  serviceFee: number;
  discount?: number;
  total: number;
  openedAt: string;
  closedAt?: string | null;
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
  PENDING: { label: 'Na fila', color: 'warning' },
  PREPARING: { label: 'Preparando', color: 'info' },
  READY: { label: 'Pronto!', color: 'success' },
  DELIVERED: { label: 'Entregue', color: 'default' },
  CANCELED: { label: 'Cancelado', color: 'error' },
};

const PAYMENT_OPTIONS: Array<{
  value: PaymentMethodType;
  label: string;
  icon: typeof IconCreditCard;
}> = [
  { value: 'CARD', label: 'Cartão', icon: IconCreditCard },
  { value: 'PIX', label: 'PIX', icon: IconQrcode },
  { value: 'CASH', label: 'Dinheiro', icon: IconCash },
];

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

const WaiterTabDetail = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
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
  const [successMessage, setSuccessMessage] = useState<string | null>(() =>
    locationState?.orderSent ? 'Pedido enviado!' : null,
  );
  const [requestingBill, setRequestingBill] = useState(false);
  const [peopleCount, setPeopleCount] = useState<number>(1);
  const [splitOpen, setSplitOpen] = useState(false);

  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [freeTables, setFreeTables] = useState<RestaurantTableItem[]>([]);
  const [targetTableId, setTargetTableId] = useState('');
  const [loadingTables, setLoadingTables] = useState(false);
  const [transferringTable, setTransferringTable] = useState(false);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [cashierModalOpen, setCashierModalOpen] = useState(false);
  const [alreadyPaid, setAlreadyPaid] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('CARD');
  const [applyServiceFee, setApplyServiceFee] = useState(true);
  const [showDiscountInput, setShowDiscountInput] = useState(false);
  const [discountInput, setDiscountInput] = useState('');
  const [printReceiptOnClose, setPrintReceiptOnClose] = useState<boolean>(() =>
    getPrintOnClosePreference(),
  );
  const [closingTab, setClosingTab] = useState(false);

  const [editCustomerOpen, setEditCustomerOpen] = useState(false);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [savingCustomer, setSavingCustomer] = useState(false);

  useEffect(() => {
    unlockAudioOnInteraction();
  }, []);

  useEffect(() => {
    if (!successMessage) return undefined;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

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

  const handleOpenTransferModal = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoadingTables(true);
    try {
      const response =
        await axiosServices.get<RestaurantTableItem[]>('/tables');
      const available = response.data.filter(
        (t) => t.active && t.status === 'FREE' && t.id !== tab?.tableId,
      );
      setFreeTables(available);
      setTargetTableId(available[0]?.id ?? '');
      setTransferModalOpen(true);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao carregar mesas livres para transferência.',
      );
    } finally {
      setLoadingTables(false);
    }
  };

  const handleConfirmTransferTable = async () => {
    if (!tab || !targetTableId) return;
    setTransferringTable(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await axiosServices.patch<TabDetails>(
        `/tabs/${tab.id}/transfer-table`,
        { targetTableId },
      );
      setTab(response.data);
      setTransferModalOpen(false);
      const newNumber = response.data.table
        ? String(response.data.table.number).padStart(2, '0')
        : '';
      setSuccessMessage(`Transferida para a Mesa ${newNumber}!`);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível transferir a mesa.',
      );
    } finally {
      setTransferringTable(false);
    }
  };

  const handleMarkItemDelivered = async (itemId: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setDeliveringItemId(itemId);
    try {
      await axiosServices.patch(`/orders/items/${itemId}/status`, {
        status: 'DELIVERED',
      });
      setSuccessMessage('Item marcado como entregue!');
      await fetchTab();
    } catch (err) {
      const apiError = err as { message?: string; statusCode?: number };
      if (apiError?.statusCode === 409) {
        await fetchTab();
        setSuccessMessage('Status já atualizado por outro dispositivo.');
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
      setSuccessMessage('Conta solicitada ao Caixa!');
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

  const activeItems =
    tab?.items.filter((item) => item.status !== 'CANCELED') ?? [];
  const activeItemsCount = activeItems.length;
  const kitchenUnitsCount = activeItems
    .filter((item) => resolveTabItemGoesToKitchen(item))
    .reduce((sum, item) => sum + item.quantity, 0);
  const directUnitsCount = activeItems
    .filter((item) => !resolveTabItemGoesToKitchen(item))
    .reduce((sum, item) => sum + item.quantity, 0);

  const modalServiceFee =
    tab && applyServiceFee ? Number((tab.subtotal * 0.1).toFixed(2)) : 0;
  const modalGrossTotal = tab
    ? Number((tab.subtotal + modalServiceFee).toFixed(2))
    : 0;
  const { percent: modalDiscountPercent, invalid: modalDiscountInvalid } =
    parseDiscountPercentInput(discountInput);
  const modalDiscount = calculateDiscountAmount(
    modalGrossTotal,
    modalDiscountPercent,
  );
  const modalTotal = Number((modalGrossTotal - modalDiscount).toFixed(2));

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
              ...(modalTotal > 0 ? { paymentMethod } : {}),
              serviceFeeApplied: applyServiceFee,
              discountPercent: modalDiscountPercent,
            }
          : {}),
      });

      if (isPaid && printReceiptOnClose) {
        const activeItems = tab.items.filter(
          (item) => item.status !== 'CANCELED',
        );
        printThermalPaymentReceipt({
          originLabel: formatTabOriginLabel({
            type: tab.type,
            tableNumber: tab.table ? tab.table.number : null,
            customerName: tab.customerName,
          }),
          tabType: tab.type,
          customerName: tab.customerName,
          customerPhone: tab.customerPhone,
          closedAtIso: new Date().toISOString(),
          operatorName: getStoredAuthUser()?.name ?? null,
          items: activeItems.map((item) => ({
            quantity: item.quantity,
            name: item.product.name,
            unitPrice: item.unitPrice,
            notes: item.notes,
          })),
          subtotal: tab.subtotal,
          serviceFee: modalServiceFee,
          discount: modalDiscount,
          discountPercent: modalDiscountPercent,
          total: modalTotal,
          payments:
            modalTotal > 0
              ? [{ method: paymentMethod, amount: modalTotal }]
              : [],
        });
      }

      setCloseModalOpen(false);
      navigate(returnTo, { replace: true });
    } catch (err) {
      const apiError = err as { message?: string; statusCode?: number };
      if (apiError?.statusCode === 409) {
        setCloseModalOpen(false);
        await fetchTab();
        setErrorMessage(
          'Esta comanda foi alterada ou já encerrada por outro usuário.',
        );
      } else {
        setErrorMessage(
          apiError?.message || 'Erro ao finalizar a comanda.',
        );
      }
    } finally {
      setClosingTab(false);
    }
  };

  const handleOpenEditCustomerModal = () => {
    if (!tab || tab.table) return;
    setEditCustomerName(tab.customerName ?? '');
    setEditCustomerPhone(tab.customerPhone ?? '');
    setEditCustomerOpen(true);
  };

  const handleSaveCustomer = async () => {
    if (!tab) return;
    const trimmedName = editCustomerName.trim();
    if (tab.type === 'TAKEOUT' && trimmedName.length < 2) {
      setErrorMessage(
        'Informe o nome do cliente (mínimo 2 caracteres) para pedidos de retirada.',
      );
      return;
    }

    setSavingCustomer(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await axiosServices.patch<TabDetails>(
        `/tabs/${tab.id}/customer`,
        {
          customerName: trimmedName || null,
          customerPhone: editCustomerPhone.trim() || null,
        },
      );
      setTab(response.data);
      setEditCustomerOpen(false);
      setSuccessMessage('Dados do cliente atualizados!');
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao atualizar os dados do cliente.',
      );
    } finally {
      setSavingCustomer(false);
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

  const handleOpenCloseModal = () => {
    if (!tab) return;
    setAlreadyPaid(true);
    setApplyServiceFee(tab.serviceFeeApplied);
    setDiscountInput('');
    setShowDiscountInput(false);
    setPrintReceiptOnClose(getPrintOnClosePreference());
    setCloseModalOpen(true);
  };

  const handleAddItems = () => {
    if (!tab) return;
    navigate(`/garcom/comanda/${tab.id}/adicionar`, {
      state: { returnTo },
    });
  };

  const isTakeoutTab = tab?.type === 'TAKEOUT';
  const isTableTab = Boolean(tab?.table);

  const tableNumberLabel = tab
    ? formatTabOriginLabel({
        type: tab.type,
        tableNumber: tab.table ? tab.table.number : null,
        customerName: tab.customerName,
        separator: ' · ',
      })
    : 'Comanda';

  const perPersonEstimated = tab
    ? Number((tab.total / Math.max(1, peopleCount)).toFixed(2))
    : 0;

  const iconBtnSx = {
    width: 38,
    height: 38,
    borderRadius: `${DESIGN_TOKENS.radius.button}px`,
    border: '1px solid',
    borderColor: 'divider',
    bgcolor: 'background.paper',
  };

  return (
    <PageContainer
      title={`${tableNumberLabel} | Comanda`}
      description="Detalhes da Comanda do Garçom"
    >
      <Box sx={{ maxWidth: 880, mx: 'auto', pb: { xs: 11, sm: 2 } }}>
        {/* Barra Superior Única e Enxuta */}
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
          mb={2}
        >
          <Stack
            direction="row"
            spacing={1.25}
            alignItems="center"
            sx={{ minWidth: 0 }}
          >
            <Tooltip title="Voltar">
              <IconButton
                aria-label="Voltar"
                onClick={() => navigate(returnTo)}
                sx={iconBtnSx}
              >
                <IconArrowLeft size={19} />
              </IconButton>
            </Tooltip>

            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="h5" fontWeight={800} noWrap>
                  {tableNumberLabel}
                </Typography>
                {isTakeoutTab ? (
                  <Chip
                    size="small"
                    icon={<IconPackage size={13} color="#fff" />}
                    label="Retirada"
                    sx={{
                      fontWeight: 800,
                      height: 22,
                      bgcolor: theme.palette.operational.takeoutTab,
                      color: '#fff',
                    }}
                  />
                ) : null}
                {tab ? (
                  <Chip
                    size="small"
                    color={tab.status === 'CLOSING' ? 'error' : 'warning'}
                    label={tab.status === 'CLOSING' ? 'Fechando' : 'Aberta'}
                    sx={{ fontWeight: 700, height: 22 }}
                  />
                ) : null}
              </Stack>
              {tab ? (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', lineHeight: 1.2, mt: 0.2 }}
                >
                  Aberta às{' '}
                  {new Date(tab.openedAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  {tab.openedBy ? ` · ${tab.openedBy.name}` : ''}
                  {tab.customerPhone ? ` · Tel: ${tab.customerPhone}` : ''}
                </Typography>
              ) : null}
            </Box>
          </Stack>

          <Stack direction="row" spacing={0.75} alignItems="center">
            {tab && !isTableTab ? (
              <Tooltip title="Editar cliente">
                <IconButton
                  aria-label="Editar cliente"
                  onClick={handleOpenEditCustomerModal}
                  sx={iconBtnSx}
                >
                  <IconEdit size={18} />
                </IconButton>
              </Tooltip>
            ) : null}

            {tab ? (
              <Tooltip title={isTableTab ? 'Trocar mesa' : 'Passar para mesa'}>
                <span>
                  <IconButton
                    aria-label={isTableTab ? 'Trocar mesa' : 'Passar para mesa'}
                    disabled={loadingTables}
                    onClick={handleOpenTransferModal}
                    sx={iconBtnSx}
                  >
                    <IconArrowsLeftRight size={18} />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}

            {tab && activeItemsCount > 0 ? (
              <Tooltip
                title={
                  isTakeoutTab
                    ? 'Imprimir comprovante de retirada'
                    : 'Imprimir pré-conta'
                }
              >
                <IconButton
                  aria-label="Imprimir comprovante"
                  onClick={() =>
                    printTabReceipt(
                      tab,
                      calculateTotals(tab.items, tab.serviceFeeApplied, 0),
                      tab.serviceFeeApplied,
                      peopleCount,
                    )
                  }
                  sx={iconBtnSx}
                >
                  <IconPrinter size={18} />
                </IconButton>
              </Tooltip>
            ) : null}

            <Tooltip title="Atualizar comanda">
              <IconButton
                aria-label="Atualizar comanda"
                onClick={fetchTab}
                sx={iconBtnSx}
              >
                <IconRefresh size={18} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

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

        {!tab ? (
          <Stack spacing={2}>
            <Skeleton variant="rounded" height={96} sx={{ borderRadius: 2 }} />
            <Skeleton variant="rounded" height={220} sx={{ borderRadius: 2 }} />
          </Stack>
        ) : (
          <>
            {/* Resumo Total + Ações Principais (Desktop inline / Mobile no rodapé fixo) */}
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 2, sm: 2.25 },
                mb: 2,
                borderRadius: 2,
                borderLeft: `4px solid ${
                  tab.status === 'CLOSING'
                    ? theme.palette.operational.tableClosing
                    : theme.palette.operational.tableOccupied
                }`,
              }}
            >
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={2}
              >
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    fontWeight={600}
                    sx={{ display: 'block' }}
                  >
                    Total estimado
                  </Typography>
                  <Typography
                    variant="h4"
                    fontWeight={800}
                    color="primary.main"
                    sx={{ lineHeight: 1.15, mt: 0.25 }}
                  >
                    {formatBRL(tab.total)}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mt: 0.35 }}
                  >
                    {activeItemsCount === 0
                      ? 'Nenhum item lançado ainda'
                      : tab.serviceFeeApplied
                        ? `Subtotal ${formatBRL(tab.subtotal)} + 10% (${formatBRL(tab.serviceFee)})`
                        : `Subtotal ${formatBRL(tab.subtotal)} · sem 10%`}
                  </Typography>
                </Box>

                {/* Ações em telas sm+ */}
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ display: { xs: 'none', sm: 'flex' }, flexShrink: 0 }}
                >
                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={<IconPlus size={18} />}
                    sx={{ minHeight: 42, fontWeight: 700, px: 2 }}
                    onClick={handleAddItems}
                  >
                    Lançar Itens
                  </Button>

                  {activeItemsCount > 0 ? (
                    <Button
                      variant="outlined"
                      color="error"
                      startIcon={<IconReceipt size={18} />}
                      sx={{ minHeight: 42, fontWeight: 700 }}
                      disabled={requestingBill || tab.status === 'CLOSING'}
                      onClick={handleRequestBill}
                    >
                      {tab.status === 'CLOSING'
                        ? 'Conta pedida'
                        : requestingBill
                          ? 'Pedindo...'
                          : 'Pedir Conta'}
                    </Button>
                  ) : null}

                  {activeItemsCount === 0 ? (
                    <Button
                      variant="outlined"
                      color="success"
                      startIcon={<IconCheck size={18} />}
                      sx={{ minHeight: 42, fontWeight: 700 }}
                      disabled={closingTab}
                      onClick={() => handleCloseAndReleaseTable(false)}
                    >
                      {closingTab
                        ? isTableTab
                          ? 'Liberando...'
                          : 'Cancelando...'
                        : isTableTab
                          ? 'Desocupar'
                          : 'Cancelar'}
                    </Button>
                  ) : isAdmin ? (
                    <Button
                      variant="contained"
                      color="success"
                      startIcon={<IconCash size={18} />}
                      sx={{ minHeight: 42, fontWeight: 700 }}
                      onClick={() => setCashierModalOpen(true)}
                    >
                      Caixa
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      color="success"
                      startIcon={<IconCreditCard size={18} />}
                      sx={{ minHeight: 42, fontWeight: 700 }}
                      disabled={closingTab}
                      onClick={handleOpenCloseModal}
                    >
                      Receber
                    </Button>
                  )}
                </Stack>
              </Stack>
            </Paper>

            {/* Cabeçalho da Lista de Itens */}
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
              gap={1}
              mb={1}
            >
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="subtitle1" fontWeight={800}>
                  Itens ({tab.items.length})
                </Typography>
                {kitchenUnitsCount > 0 ? (
                  <Chip
                    size="small"
                    icon={<IconChefHat size={13} />}
                    color="warning"
                    variant="outlined"
                    label={`${kitchenUnitsCount} Cozinha`}
                    sx={{ fontWeight: 700, height: 22, fontSize: '0.72rem' }}
                  />
                ) : null}
                {directUnitsCount > 0 ? (
                  <Chip
                    size="small"
                    icon={<IconBolt size={13} />}
                    color="info"
                    variant="outlined"
                    label={`${directUnitsCount} Direto`}
                    sx={{ fontWeight: 700, height: 22, fontSize: '0.72rem' }}
                  />
                ) : null}
              </Stack>
              {readyItemIds.length > 0 ? (
                <Chip
                  size="small"
                  color="success"
                  label={`${readyItemIds.length} pronto${readyItemIds.length > 1 ? 's' : ''}`}
                  sx={{ fontWeight: 700, height: 22 }}
                />
              ) : null}
            </Stack>

            {tab.items.length === 0 ? (
              <Paper
                variant="outlined"
                sx={{ p: 4, mb: 2, textAlign: 'center', borderRadius: 2 }}
              >
                <Typography color="text.secondary" mb={2}>
                  {isTakeoutTab
                    ? 'Pedido de retirada vazio. Lance o primeiro item do cliente.'
                    : isTableTab
                      ? 'Comanda vazia. Lance o primeiro pedido da mesa.'
                      : 'Comanda vazia. Lance o primeiro item do balcão.'}
                </Typography>
                <Button
                  variant="contained"
                  color="primary"
                  size="large"
                  startIcon={<IconPlus size={18} />}
                  sx={{ fontWeight: 700, minHeight: 44 }}
                  onClick={handleAddItems}
                >
                  Lançar Pedido
                </Button>
              </Paper>
            ) : (
              <>
                {/* Lista Limpa no Mobile */}
                <Paper
                  variant="outlined"
                  sx={{
                    display: { xs: 'block', md: 'none' },
                    mb: 2,
                    borderRadius: 2,
                    overflow: 'hidden',
                  }}
                >
                  {tab.items.map((item, idx) => {
                    const statusInfo = ITEM_STATUS_BADGE[item.status];
                    const lineTotal = item.quantity * item.unitPrice;
                    const isCanceled = item.status === 'CANCELED';
                    const isReady = item.status === 'READY';
                    const isDelivering = deliveringItemId === item.id;
                    const goesToKitchen = resolveTabItemGoesToKitchen(item);
                    const isDirectItem = !goesToKitchen && item.status === 'DELIVERED';
                    const parsedNotes = parseOrderNotes(item.notes);
                    const detailsText = [
                      ...parsedNotes.addons.map((a) => `+ ${a}`),
                      parsedNotes.observation
                        ? `Obs: ${parsedNotes.observation}`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <Fragment key={item.id}>
                        {idx > 0 ? <Divider /> : null}
                        <Box
                          sx={{
                            p: 1.75,
                            bgcolor: isReady
                              ? readySurface.backgroundColor
                              : 'background.paper',
                            borderLeft: isReady
                              ? `4px solid ${readySurface.accentColor}`
                              : 'none',
                            opacity: isCanceled ? 0.5 : 1,
                          }}
                        >
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="flex-start"
                            spacing={1}
                          >
                            <Typography
                              variant="subtitle2"
                              fontWeight={800}
                              sx={{
                                textDecoration: isCanceled
                                  ? 'line-through'
                                  : 'none',
                              }}
                            >
                              {item.quantity}x {item.product.name}
                            </Typography>
                            <Typography
                              variant="subtitle2"
                              fontWeight={800}
                              sx={{
                                flexShrink: 0,
                                textDecoration: isCanceled
                                  ? 'line-through'
                                  : 'none',
                              }}
                            >
                              {formatBRL(lineTotal)}
                            </Typography>
                          </Stack>

                          {detailsText ? (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ display: 'block', mt: 0.35 }}
                            >
                              {detailsText}
                            </Typography>
                          ) : null}

                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            mt={0.85}
                          >
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              {isDirectItem ? (
                                <Chip
                                  size="small"
                                  icon={<IconBolt size={13} />}
                                  color="info"
                                  variant="outlined"
                                  label="Entrega direta"
                                  sx={{
                                    fontWeight: 700,
                                    height: 22,
                                    fontSize: '0.72rem',
                                  }}
                                />
                              ) : (
                                <>
                                  <Chip
                                    size="small"
                                    color={statusInfo.color}
                                    label={statusInfo.label}
                                    sx={{
                                      fontWeight: 700,
                                      height: 22,
                                      fontSize: '0.72rem',
                                    }}
                                  />
                                  {!isCanceled && goesToKitchen ? (
                                    <Chip
                                      size="small"
                                      icon={<IconChefHat size={12} />}
                                      variant="outlined"
                                      color="warning"
                                      label="Cozinha"
                                      sx={{
                                        fontWeight: 700,
                                        height: 20,
                                        fontSize: '0.67rem',
                                      }}
                                    />
                                  ) : null}
                                </>
                              )}
                            </Stack>
                            {item.quantity > 1 ? (
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                {formatBRL(item.unitPrice)} un.
                              </Typography>
                            ) : null}
                          </Stack>

                          {isReady ? (
                            <Button
                              variant="contained"
                              color="success"
                              size="small"
                              fullWidth
                              disabled={isDelivering}
                              startIcon={<IconCheck size={16} />}
                              sx={{ mt: 1.25, minHeight: 38, fontWeight: 700 }}
                              onClick={() => handleMarkItemDelivered(item.id)}
                            >
                              {isDelivering
                                ? 'Confirmando...'
                                : 'Confirmar Entrega'}
                            </Button>
                          ) : null}
                        </Box>
                      </Fragment>
                    );
                  })}
                </Paper>

                {/* Tabela Limpa no Desktop */}
                <TableContainer
                  component={Paper}
                  variant="outlined"
                  sx={{
                    display: { xs: 'none', md: 'block' },
                    mb: 2,
                    borderRadius: 2,
                  }}
                >
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Produto</TableCell>
                        <TableCell>Detalhes</TableCell>
                        <TableCell align="center">Status</TableCell>
                        <TableCell align="right">Valor</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tab.items.map((item) => {
                        const statusInfo = ITEM_STATUS_BADGE[item.status];
                        const lineTotal = item.quantity * item.unitPrice;
                        const isCanceled = item.status === 'CANCELED';
                        const isReady = item.status === 'READY';
                        const isDelivering = deliveringItemId === item.id;
                        const goesToKitchen = resolveTabItemGoesToKitchen(item);
                        const isDirectItem = !goesToKitchen && item.status === 'DELIVERED';
                        const parsedNotes = parseOrderNotes(item.notes);
                        const detailsText = [
                          ...parsedNotes.addons.map((a) => `+ ${a}`),
                          parsedNotes.observation
                            ? `Obs: ${parsedNotes.observation}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ');

                        return (
                          <TableRow
                            key={item.id}
                            sx={{
                              bgcolor: isReady
                                ? readySurface.backgroundColor
                                : undefined,
                              opacity: isCanceled ? 0.5 : 1,
                            }}
                          >
                            <TableCell sx={{ py: 1.4 }}>
                              <Typography
                                variant="subtitle2"
                                fontWeight={700}
                                sx={{
                                  textDecoration: isCanceled
                                    ? 'line-through'
                                    : 'none',
                                }}
                              >
                                {item.quantity}x {item.product.name}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                {detailsText || '—'}
                              </Typography>
                            </TableCell>
                            <TableCell align="center">
                              <Stack
                                direction="row"
                                spacing={0.75}
                                justifyContent="center"
                                alignItems="center"
                                flexWrap="wrap"
                                useFlexGap
                              >
                                {isDirectItem ? (
                                  <Chip
                                    size="small"
                                    icon={<IconBolt size={13} />}
                                    color="info"
                                    variant="outlined"
                                    label="Entrega direta"
                                    sx={{ fontWeight: 700, height: 24 }}
                                  />
                                ) : (
                                  <>
                                    <Chip
                                      size="small"
                                      color={statusInfo.color}
                                      label={statusInfo.label}
                                      sx={{ fontWeight: 700, height: 24 }}
                                    />
                                    {!isCanceled && goesToKitchen ? (
                                      <Chip
                                        size="small"
                                        icon={<IconChefHat size={12} />}
                                        variant="outlined"
                                        color="warning"
                                        label="Cozinha"
                                        sx={{
                                          fontWeight: 700,
                                          height: 22,
                                          fontSize: '0.7rem',
                                        }}
                                      />
                                    ) : null}
                                  </>
                                )}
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
                                    {isDelivering ? '...' : 'Entregue'}
                                  </Button>
                                ) : null}
                              </Stack>
                            </TableCell>
                            <TableCell align="right">
                              <Typography
                                variant="subtitle2"
                                fontWeight={700}
                                sx={{
                                  textDecoration: isCanceled
                                    ? 'line-through'
                                    : 'none',
                                }}
                              >
                                {formatBRL(lineTotal)}
                              </Typography>
                              {item.quantity > 1 ? (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  display="block"
                                >
                                  {formatBRL(item.unitPrice)} un.
                                </Typography>
                              ) : null}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>

                {/* Dividir Conta (Enxuto e sob demanda) */}
                {activeItemsCount > 0 ? (
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      onClick={() => {
                        if (!splitOpen) {
                          setSplitOpen(true);
                          if (peopleCount === 1) setPeopleCount(2);
                        } else {
                          setSplitOpen(false);
                          setPeopleCount(1);
                        }
                      }}
                      sx={{ cursor: 'pointer', userSelect: 'none' }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <IconUsers size={18} />
                        <Typography variant="subtitle2" fontWeight={700}>
                          Dividir conta
                        </Typography>
                      </Stack>

                      {peopleCount > 1 ? (
                        <Typography
                          variant="subtitle2"
                          fontWeight={800}
                          color="primary.main"
                        >
                          {formatBRL(perPersonEstimated)} / pessoa ({peopleCount}x)
                        </Typography>
                      ) : (
                        <Typography variant="caption" color="text.secondary">
                          Calcular por pessoa
                        </Typography>
                      )}
                    </Stack>

                    <Collapse in={splitOpen}>
                      <Stack
                        direction="row"
                        spacing={0.75}
                        alignItems="center"
                        justifyContent="space-between"
                        flexWrap="wrap"
                        useFlexGap
                        mt={1.5}
                      >
                        <Stack direction="row" spacing={0.75}>
                          {[2, 3, 4, 5, 6].map((n) => (
                            <Button
                              key={n}
                              size="small"
                              variant={
                                peopleCount === n ? 'contained' : 'outlined'
                              }
                              onClick={() => setPeopleCount(n)}
                              sx={{
                                minWidth: 40,
                                minHeight: 34,
                                fontWeight: 700,
                                px: 1,
                              }}
                            >
                              {n}x
                            </Button>
                          ))}
                        </Stack>

                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <IconButton
                            size="small"
                            aria-label="Menos pessoas"
                            onClick={() =>
                              setPeopleCount((prev) => Math.max(1, prev - 1))
                            }
                            sx={{
                              width: 34,
                              height: 34,
                              border: '1px solid',
                              borderColor: 'divider',
                            }}
                          >
                            <IconMinus size={15} />
                          </IconButton>
                          <Typography
                            variant="subtitle2"
                            fontWeight={800}
                            sx={{ minWidth: 28, textAlign: 'center' }}
                          >
                            {peopleCount}
                          </Typography>
                          <IconButton
                            size="small"
                            aria-label="Mais pessoas"
                            onClick={() =>
                              setPeopleCount((prev) => Math.min(50, prev + 1))
                            }
                            sx={{
                              width: 34,
                              height: 34,
                              border: '1px solid',
                              borderColor: 'divider',
                            }}
                          >
                            <IconPlus size={15} />
                          </IconButton>
                        </Stack>
                      </Stack>
                    </Collapse>
                  </Paper>
                ) : null}
              </>
            )}

            {/* Barra Fixa Inferior no Mobile (Zona do Polegar) */}
            <Paper
              elevation={8}
              sx={{
                display: { xs: 'block', sm: 'none' },
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 1200,
                px: 1.5,
                py: 1.25,
                borderTop: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                borderRadius: 0,
              }}
            >
              <Stack direction="row" spacing={1}>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<IconPlus size={18} />}
                  onClick={handleAddItems}
                  sx={{
                    flex: 1.35,
                    minHeight: 46,
                    fontWeight: 800,
                  }}
                >
                  Itens
                </Button>

                {activeItemsCount > 0 ? (
                  <Button
                    variant="outlined"
                    color="error"
                    startIcon={<IconReceipt size={17} />}
                    disabled={requestingBill || tab.status === 'CLOSING'}
                    onClick={handleRequestBill}
                    sx={{
                      flex: 1,
                      minHeight: 46,
                      fontWeight: 700,
                      px: 1,
                    }}
                  >
                    {tab.status === 'CLOSING' ? 'Pedida' : 'Conta'}
                  </Button>
                ) : null}

                {activeItemsCount === 0 ? (
                  <Button
                    variant="outlined"
                    color="success"
                    startIcon={<IconCheck size={17} />}
                    disabled={closingTab}
                    onClick={() => handleCloseAndReleaseTable(false)}
                    sx={{ flex: 1, minHeight: 46, fontWeight: 700 }}
                  >
                    {closingTab ? '...' : isTableTab ? 'Desocupar' : 'Cancelar'}
                  </Button>
                ) : isAdmin ? (
                  <Button
                    variant="contained"
                    color="success"
                    startIcon={<IconCash size={17} />}
                    onClick={() => setCashierModalOpen(true)}
                    sx={{ flex: 1, minHeight: 46, fontWeight: 700 }}
                  >
                    Caixa
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    color="success"
                    startIcon={<IconCreditCard size={17} />}
                    disabled={closingTab}
                    onClick={handleOpenCloseModal}
                    sx={{ flex: 1, minHeight: 46, fontWeight: 700 }}
                  >
                    Receber
                  </Button>
                )}
              </Stack>
            </Paper>
          </>
        )}
      </Box>

      {/* Modal Rápido de Transferência de Mesa (Grade de Toque) */}
      <Dialog
        open={transferModalOpen}
        onClose={() => !transferringTable && setTransferModalOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          {isTableTab
            ? `Trocar ${tableNumberLabel}`
            : `Passar ${tableNumberLabel} para Mesa`}
        </DialogTitle>
        <DialogContent dividers>
          {freeTables.length === 0 ? (
            <Alert severity="info">
              Não há outras mesas livres no momento.
            </Alert>
          ) : (
            <Box>
              <Typography
                variant="body2"
                color="text.secondary"
                mb={1.5}
              >
                Toque na mesa livre de destino:
              </Typography>
              <Grid container spacing={1}>
                {freeTables.map((t) => {
                  const selected = targetTableId === t.id;
                  return (
                    <Grid item xs={4} key={t.id}>
                      <Button
                        fullWidth
                        variant={selected ? 'contained' : 'outlined'}
                        color={selected ? 'primary' : 'inherit'}
                        onClick={() => setTargetTableId(t.id)}
                        sx={{
                          minHeight: 48,
                          fontWeight: 800,
                          borderColor: selected ? 'primary.main' : 'divider',
                        }}
                      >
                        Mesa {String(t.number).padStart(2, '0')}
                      </Button>
                    </Grid>
                  );
                })}
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            color="inherit"
            disabled={transferringTable}
            onClick={() => setTransferModalOpen(false)}
          >
            Cancelar
          </Button>
          {freeTables.length > 0 ? (
            <Button
              variant="contained"
              disabled={transferringTable || !targetTableId}
              startIcon={<IconArrowsLeftRight size={17} />}
              onClick={handleConfirmTransferTable}
              sx={{ fontWeight: 700, minHeight: 40 }}
            >
              {transferringTable ? 'Transferindo...' : 'Confirmar Troca'}
            </Button>
          ) : null}
        </DialogActions>
      </Dialog>

      {/* Modal Rápido de Pagamento / Liberação */}
      <Dialog
        open={closeModalOpen}
        onClose={() => !closingTab && setCloseModalOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          Receber · {tableNumberLabel}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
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
                  <Typography variant="body2" fontWeight={700}>
                    {isTableTab ? 'Conta paga na mesa' : 'Pagamento recebido'}
                  </Typography>
                }
              />
            ) : null}

            {alreadyPaid || !canCancelWithConsumption ? (
              <>
                {modalTotal === 0 &&
                modalGrossTotal > 0 &&
                !modalDiscountInvalid ? (
                  <Alert severity="success">
                    Desconto de 100% aplicado. Nenhum valor pendente.
                  </Alert>
                ) : (
                  <Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      fontWeight={700}
                      sx={{ display: 'block', mb: 1 }}
                    >
                      Forma de pagamento
                    </Typography>
                    <Grid container spacing={1}>
                      {PAYMENT_OPTIONS.map((option) => {
                        const IconComp = option.icon;
                        const selected = paymentMethod === option.value;
                        return (
                          <Grid item xs={4} key={option.value}>
                            <Button
                              fullWidth
                              variant="outlined"
                              onClick={() => setPaymentMethod(option.value)}
                              sx={{
                                flexDirection: 'column',
                                gap: 0.5,
                                py: 1.25,
                                fontWeight: 700,
                                borderWidth: selected ? 2 : 1,
                                borderColor: selected
                                  ? 'primary.main'
                                  : 'divider',
                                color: selected
                                  ? 'primary.main'
                                  : 'text.secondary',
                                bgcolor: selected
                                  ? alpha(
                                      theme.palette.primary.main,
                                      isDark ? 0.16 : 0.08,
                                    )
                                  : 'transparent',
                              }}
                            >
                              <IconComp size={20} />
                              <span>{option.label}</span>
                            </Button>
                          </Grid>
                        );
                      })}
                    </Grid>
                  </Box>
                )}

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <FormControlLabel
                    control={
                      <Switch
                        checked={applyServiceFee}
                        color="primary"
                        onChange={(e) => setApplyServiceFee(e.target.checked)}
                      />
                    }
                    label={
                      <Typography variant="body2" fontWeight={600}>
                        Taxa de serviço (10%)
                      </Typography>
                    }
                  />
                  {!showDiscountInput ? (
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => setShowDiscountInput(true)}
                      sx={{ fontWeight: 600, fontSize: '0.78rem' }}
                    >
                      + Desconto
                    </Button>
                  ) : null}
                </Stack>

                <Collapse in={showDiscountInput}>
                  <TextField
                    size="small"
                    label="Desconto (%)"
                    placeholder="0"
                    fullWidth
                    value={discountInput}
                    error={modalDiscountInvalid}
                    helperText={
                      modalDiscountInvalid
                        ? 'Informe um valor entre 0% e 100%'
                        : undefined
                    }
                    onChange={(e) => setDiscountInput(e.target.value)}
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">%</InputAdornment>
                      ),
                    }}
                    inputProps={{ inputMode: 'decimal' }}
                  />
                </Collapse>

                <Paper
                  variant="outlined"
                  sx={{ p: 1.75, bgcolor: 'background.default', borderRadius: 2 }}
                >
                  <Stack spacing={0.5}>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption" color="text.secondary">
                        Subtotal
                      </Typography>
                      <Typography variant="caption" fontWeight={700}>
                        {formatBRL(tab?.subtotal ?? 0)}
                      </Typography>
                    </Stack>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption" color="text.secondary">
                        Taxa 10%
                      </Typography>
                      <Typography variant="caption" fontWeight={700}>
                        {formatBRL(modalServiceFee)}
                      </Typography>
                    </Stack>
                    {modalDiscount > 0 ? (
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="caption" color="error.main">
                          Desconto ({formatDiscountPercent(modalDiscountPercent)})
                        </Typography>
                        <Typography
                          variant="caption"
                          fontWeight={700}
                          color="error.main"
                        >
                          - {formatBRL(modalDiscount)}
                        </Typography>
                      </Stack>
                    ) : null}
                    <Divider sx={{ my: 0.5 }} />
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="subtitle1" fontWeight={800}>
                        Total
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

                <FormControlLabel
                  control={
                    <Switch
                      checked={printReceiptOnClose}
                      color="primary"
                      onChange={(e) => {
                        setPrintReceiptOnClose(e.target.checked);
                        setPrintOnClosePreference(e.target.checked);
                      }}
                    />
                  }
                  label={
                    <Typography variant="body2" fontWeight={600}>
                      Imprimir comprovante térmico ao confirmar
                    </Typography>
                  }
                />
              </>
            ) : (
              <Alert severity="warning">
                {isTableTab
                  ? 'A mesa será liberada sem registro de pagamento (comanda cancelada).'
                  : 'Esta comanda será cancelada sem registro de pagamento.'}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            color="inherit"
            disabled={closingTab}
            onClick={() => setCloseModalOpen(false)}
          >
            Voltar
          </Button>
          <Button
            variant="contained"
            color={alreadyPaid || !canCancelWithConsumption ? 'success' : 'warning'}
            disabled={
              closingTab ||
              ((alreadyPaid || !canCancelWithConsumption) &&
                modalDiscountInvalid)
            }
            startIcon={<IconCheck size={18} />}
            sx={{ fontWeight: 700, minHeight: 42, px: 2 }}
            onClick={() => handleCloseAndReleaseTable()}
          >
            {closingTab
              ? 'Finalizando...'
              : alreadyPaid || !canCancelWithConsumption
                ? `Confirmar · ${formatBRL(modalTotal)}`
                : isTableTab
                  ? 'Desocupar sem Pagamento'
                  : 'Cancelar sem Pagamento'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal de Edição de Dados do Cliente (Balcão / Retirada) */}
      <Dialog
        open={editCustomerOpen}
        onClose={() => !savingCustomer && setEditCustomerOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          Editar Cliente · {isTakeoutTab ? 'Retirada' : 'Balcão'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} pt={0.5}>
            <TextField
              label={
                isTakeoutTab
                  ? 'Nome do cliente *'
                  : 'Nome do cliente (opcional)'
              }
              placeholder="Ex: João Silva"
              fullWidth
              autoFocus
              value={editCustomerName}
              onChange={(e) => setEditCustomerName(e.target.value)}
              disabled={savingCustomer}
              helperText={
                isTakeoutTab
                  ? 'Obrigatório para identificar o pedido na cozinha e na retirada.'
                  : undefined
              }
            />
            <TextField
              label="Telefone / WhatsApp (opcional)"
              placeholder="Ex: (11) 99999-9999"
              fullWidth
              value={editCustomerPhone}
              onChange={(e) => setEditCustomerPhone(e.target.value)}
              disabled={savingCustomer}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            color="inherit"
            disabled={savingCustomer}
            onClick={() => setEditCustomerOpen(false)}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={
              savingCustomer ||
              (isTakeoutTab && editCustomerName.trim().length < 2)
            }
            onClick={handleSaveCustomer}
            sx={{ fontWeight: 700, minHeight: 40 }}
          >
            {savingCustomer ? 'Salvando...' : 'Salvar'}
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
