import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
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
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconArrowsLeftRight,
  IconBolt,
  IconChefHat,
  IconEdit,
  IconPackage,
  IconPlus,
  IconPrinter,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import axiosServices, { getStoredAuthUser } from 'src/utils/axios';
import {
  calculateDiscountAmount,
  formatDiscountPercent,
  parseDiscountPercentInput,
} from 'src/utils/discount';
import {
  formatTabOriginLabel as formatSharedTabOriginLabel,
  getPrintOnClosePreference,
  setPrintOnClosePreference,
} from 'src/utils/tabOrigin';
import {
  getThermalPaperWidth,
  printThermalKitchenTicket,
  printThermalPaymentReceipt,
  printThermalPreBill,
  setThermalPaperWidth,
  ThermalPaperWidth,
} from 'src/utils/thermalPrinter';
import type { RestaurantTableItem } from '../admin/Tables';
import {
  resolveTabItemGoesToKitchen,
  type OrderItemStatus,
  type PaymentMethodType,
  type TabDetails,
  type TabOrderItem,
} from '../waiter/WaiterTabDetail';

interface CashierTabModalProps {
  open: boolean;
  tabId: string | null;
  onClose: () => void;
  onChanged: () => void;
}

interface SplitPaymentRow {
  key: number;
  method: PaymentMethodType;
  amount: string;
}

interface PaymentPayload {
  method: PaymentMethodType;
  amount: number;
}

type PendingAction =
  | { type: 'CANCEL_ITEM'; item: TabOrderItem }
  | { type: 'CANCEL_TAB' }
  | null;

const ITEM_STATUS_LABEL: Record<
  OrderItemStatus,
  { label: string; color: 'warning' | 'info' | 'success' | 'default' | 'error' }
> = {
  PENDING: { label: 'Na fila', color: 'warning' },
  PREPARING: { label: 'Preparando', color: 'info' },
  READY: { label: 'Pronto', color: 'success' },
  DELIVERED: { label: 'Entregue', color: 'default' },
  CANCELED: { label: 'Cancelado', color: 'error' },
};

const SERVICE_FEE_RATE = 0.1;

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function parseMoneyInput(value: string): number {
  const parsed = parseFloat(value.replace(',', '.'));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function toCents(value: number): number {
  return Math.round(value * 100);
}

export interface TabTotals {
  subtotal: number;
  serviceFee: number;
  discountPercent: number;
  discount: number;
  total: number;
}

// Mesma regra de cálculo usada pelo backend ao fechar a comanda
export function calculateTotals(
  items: TabOrderItem[],
  serviceFeeApplied: boolean,
  discountPercent = 0,
): TabTotals {
  const subtotal = Number(
    items
      .filter((item) => item.status !== 'CANCELED')
      .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
      .toFixed(2),
  );
  const serviceFee = serviceFeeApplied
    ? Number((subtotal * SERVICE_FEE_RATE).toFixed(2))
    : 0;
  const grossTotal = Number((subtotal + serviceFee).toFixed(2));
  const normalizedPercent = Math.min(
    100,
    Math.max(0, Number(discountPercent.toFixed(2))),
  );
  const discount = calculateDiscountAmount(grossTotal, normalizedPercent);
  const total = Number((grossTotal - discount).toFixed(2));

  return {
    subtotal,
    serviceFee,
    discountPercent: normalizedPercent,
    discount,
    total,
  };
}

function formatTabOriginLabel(tab: TabDetails): string {
  return formatSharedTabOriginLabel({
    type: tab.type,
    tableNumber: tab.table ? tab.table.number : null,
    customerName: tab.customerName,
  });
}

export function printTabReceipt(
  tab: TabDetails,
  totals: TabTotals,
  serviceFeeApplied: boolean,
  peopleCount = 1,
  paperWidth?: ThermalPaperWidth,
): void {
  const originLabel = formatTabOriginLabel(tab);
  const activeItems = tab.items.filter((item) => item.status !== 'CANCELED');

  printThermalPreBill({
    originLabel,
    tabType: tab.type,
    customerName: tab.customerName,
    customerPhone: tab.customerPhone,
    openedAtIso: tab.openedAt,
    waiterName: tab.openedBy?.name ?? null,
    items: activeItems.map((item) => ({
      quantity: item.quantity,
      name: item.product.name,
      unitPrice: item.unitPrice,
      notes: item.notes,
    })),
    subtotal: totals.subtotal,
    serviceFee: totals.serviceFee,
    serviceFeeApplied,
    discount: totals.discount,
    discountPercent: totals.discountPercent,
    total: totals.total,
    peopleCount,
    paperWidth,
  });
}

const CashierTabModal = ({
  open,
  tabId,
  onClose,
  onChanged,
}: CashierTabModalProps) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const authUser = getStoredAuthUser();
  const canAddItems =
    authUser?.role === 'ADMIN' || authUser?.role === 'CASHIER';

  const [tab, setTab] = useState<TabDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [applyServiceFee, setApplyServiceFee] = useState(true);
  const [discountInput, setDiscountInput] = useState('');
  const [peopleCount, setPeopleCount] = useState<number>(1);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const [transferMode, setTransferMode] = useState(false);
  const [freeTables, setFreeTables] = useState<RestaurantTableItem[]>([]);
  const [targetTableId, setTargetTableId] = useState('');
  const [loadingTables, setLoadingTables] = useState(false);

  const [editCustomerMode, setEditCustomerMode] = useState(false);
  const [editTabType, setEditTabType] = useState<'COUNTER' | 'TAKEOUT'>('COUNTER');
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');

  const [splitMode, setSplitMode] = useState(false);
  const [singleMethod, setSingleMethod] = useState<PaymentMethodType>('CARD');
  const [splitRows, setSplitRows] = useState<SplitPaymentRow[]>([]);
  const [nextRowKey, setNextRowKey] = useState(1);
  const [cashReceived, setCashReceived] = useState('');
  const [paperWidth, setPaperWidth] = useState<ThermalPaperWidth>(() =>
    getThermalPaperWidth(),
  );
  const [printReceiptOnClose, setPrintReceiptOnClose] = useState<boolean>(() =>
    getPrintOnClosePreference(),
  );

  const loadTab = useCallback(async (id: string) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await axiosServices.get<TabDetails>(`/tabs/${id}`);
      setTab(response.data);
      setApplyServiceFee(response.data.serviceFeeApplied);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Não foi possível carregar a comanda.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshTab = useCallback(async () => {
    if (!tabId) return;
    try {
      const response = await axiosServices.get<TabDetails>(`/tabs/${tabId}`);
      if (
        response.data.status === 'CLOSED' ||
        response.data.status === 'CANCELED'
      ) {
        onChanged();
        onClose();
        return;
      }
      setTab(response.data);
    } catch {
      // Mantém estado atual em falhas transitórias durante atualização em segundo plano
    }
  }, [tabId, onChanged, onClose]);

  useEffect(() => {
    if (!open || !tabId) return;

    setTab(null);
    setPendingAction(null);
    setSuccessMessage(null);
    setDiscountInput('');
    setPeopleCount(1);
    setTransferMode(false);
    setTargetTableId('');
    setEditCustomerMode(false);
    setEditCustomerName('');
    setEditCustomerPhone('');
    setSplitMode(false);
    setSingleMethod('CARD');
    setSplitRows([]);
    setCashReceived('');
    loadTab(tabId);
  }, [open, tabId, loadTab]);

  useRealtimeSync(['tabs:updated', 'orders:updated'], refreshTab, {
    enabled: open && Boolean(tabId),
    shouldSync: (message) => {
      if (!tabId) return false;
      if (message.event === 'tabs:updated') {
        return message.payload.tabId === tabId;
      }
      return (
        message.payload.tabId === tabId ||
        Boolean(message.payload.tabIds?.includes(tabId))
      );
    },
  });

  const { percent: discountPercent, invalid: discountInvalid } =
    parseDiscountPercentInput(discountInput);
  const totals: TabTotals = tab
    ? calculateTotals(tab.items, applyServiceFee, discountPercent)
    : { subtotal: 0, serviceFee: 0, discountPercent: 0, discount: 0, total: 0 };
  const totalCents = toCents(totals.total);
  const grossCents = toCents(totals.subtotal + totals.serviceFee);
  const activeItemsCount = tab
    ? tab.items.filter((item) => item.status !== 'CANCELED').length
    : 0;
  const hasConsumption = activeItemsCount > 0 && grossCents > 0;
  const perPersonAmount = Number(
    (totals.total / Math.max(1, peopleCount)).toFixed(2),
  );

  const payments: PaymentPayload[] =
    totalCents === 0
      ? []
      : splitMode
        ? splitRows.map((row) => ({
            method: row.method,
            amount: parseMoneyInput(row.amount),
          }))
        : [{ method: singleMethod, amount: totals.total }];

  const paidCents = payments.reduce(
    (sum, payment) => sum + toCents(payment.amount),
    0,
  );
  const remainingCents = totalCents - paidCents;
  const hasInvalidRow = payments.some((payment) => payment.amount <= 0);

  const cashCents = payments
    .filter((payment) => payment.method === 'CASH')
    .reduce((sum, payment) => sum + toCents(payment.amount), 0);
  const receivedCents = toCents(parseMoneyInput(cashReceived));
  const changeCents = receivedCents > cashCents ? receivedCents - cashCents : 0;
  const receivedIsLow = receivedCents > 0 && receivedCents < cashCents;

  const canConfirmPayment =
    hasConsumption &&
    !discountInvalid &&
    (totalCents === 0 ||
      (payments.length > 0 && !hasInvalidRow && remainingCents === 0));

  const handleToggleSplit = (enabled: boolean) => {
    setSplitMode(enabled);
    if (enabled) {
      setSplitRows([
        { key: nextRowKey, method: singleMethod, amount: String(totals.total) },
      ]);
      setNextRowKey(nextRowKey + 1);
    }
  };

  const handleAddRow = () => {
    const remaining = remainingCents > 0 ? remainingCents / 100 : 0;
    setSplitRows([
      ...splitRows,
      {
        key: nextRowKey,
        method: 'PIX',
        amount: remaining > 0 ? String(remaining) : '',
      },
    ]);
    setNextRowKey(nextRowKey + 1);
  };

  const handleUpdateRow = (
    key: number,
    changes: Partial<Pick<SplitPaymentRow, 'method' | 'amount'>>,
  ) => {
    setSplitRows(
      splitRows.map((row) => (row.key === key ? { ...row, ...changes } : row)),
    );
  };

  const handleRemoveRow = (key: number) => {
    setSplitRows(splitRows.filter((row) => row.key !== key));
  };

  const handleOpenTransfer = async () => {
    if (transferMode) {
      setTransferMode(false);
      return;
    }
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
      setTransferMode(true);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao carregar mesas livres para transferência.',
      );
    } finally {
      setLoadingTables(false);
    }
  };

  const handleConfirmTransfer = async () => {
    if (!tab || !targetTableId) return;
    setSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await axiosServices.patch<TabDetails>(
        `/tabs/${tab.id}/transfer-table`,
        { targetTableId },
      );
      setTab(response.data);
      setTransferMode(false);
      setSuccessMessage(
        `Comanda transferida para ${formatTabOriginLabel(response.data)}!`,
      );
      onChanged();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível transferir a mesa.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelItem = async (item: TabOrderItem) => {
    if (!tab) return;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const response = await axiosServices.patch<TabDetails>(
        `/tabs/${tab.id}/items/${item.id}/cancel`,
      );
      setTab(response.data);
      setPendingAction(null);
      onChanged();
    } catch (err) {
      const apiError = err as { message?: string; statusCode?: number };
      if (apiError?.statusCode === 409) {
        setPendingAction(null);
        await refreshTab();
        onChanged();
        setErrorMessage(
          'Esta comanda foi alterada por outro usuário. Os itens e o total foram atualizados.',
        );
      } else {
        setErrorMessage(apiError?.message || 'Erro ao cancelar o item.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePaperWidth = (nextWidth: ThermalPaperWidth) => {
    setPaperWidth(nextWidth);
    setThermalPaperWidth(nextWidth);
  };

  const handleTogglePrintOnClose = (enabled: boolean) => {
    setPrintReceiptOnClose(enabled);
    setPrintOnClosePreference(enabled);
  };

  const handleOpenEditCustomer = () => {
    if (!tab || tab.table) return;
    if (editCustomerMode) {
      setEditCustomerMode(false);
      return;
    }
    setTransferMode(false);
    setEditTabType(tab.type === 'TAKEOUT' ? 'TAKEOUT' : 'COUNTER');
    setEditCustomerName(tab.customerName ?? '');
    setEditCustomerPhone(tab.customerPhone ?? '');
    setEditCustomerMode(true);
  };

  const handleSaveCustomerInfo = async () => {
    if (!tab) return;
    const trimmedName = editCustomerName.trim();
    if (editTabType === 'TAKEOUT' && trimmedName.length < 2) {
      setErrorMessage(
        'Informe o nome do cliente (mínimo 2 caracteres) para pedidos de retirada.',
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await axiosServices.patch<TabDetails>(
        `/tabs/${tab.id}/customer`,
        {
          type: editTabType,
          customerName: trimmedName || null,
          customerPhone: editCustomerPhone.trim() || null,
        },
      );
      setTab(response.data);
      setEditCustomerMode(false);
      setSuccessMessage('Dados do cliente atualizados com sucesso!');
      onChanged();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível atualizar os dados do cliente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const kitchenActiveItems =
    tab?.items.filter(
      (item) =>
        item.status !== 'CANCELED' && resolveTabItemGoesToKitchen(item),
    ) ?? [];

  const handlePrintKitchenCopy = () => {
    if (!tab) return;
    if (kitchenActiveItems.length === 0) {
      setErrorMessage(
        'Esta comanda só possui itens de entrega direta (nenhum item vai para a cozinha).',
      );
      return;
    }

    const waiterNames = Array.from(
      new Set(
        kitchenActiveItems
          .map((item) => item.waiter?.name)
          .filter((name): name is string => Boolean(name)),
      ),
    );

    printThermalKitchenTicket({
      originLabel: formatTabOriginLabel(tab),
      tabType: tab.type,
      customerName: tab.customerName,
      customerPhone: tab.customerPhone,
      createdAtIso: tab.openedAt,
      waiterNames,
      ticketKind: 'REPRINT',
      items: kitchenActiveItems.map((item) => ({
        quantity: item.quantity,
        name: item.product.name,
        notes: item.notes,
        categoryName: item.product.category?.name,
      })),
      paperWidth,
    });
  };

  const closeTab = async (paid: boolean) => {
    if (!tab) return;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await axiosServices.patch<TabDetails>(`/tabs/${tab.id}/close`, {
        paid,
        serviceFeeApplied: applyServiceFee,
        ...(paid
          ? {
              discountPercent: totals.discountPercent,
              ...(payments.length > 0
                ? {
                    payments: payments.map((payment) => ({
                      method: payment.method,
                      amount: payment.amount,
                    })),
                  }
                : {}),
            }
          : {}),
      });

      if (paid && printReceiptOnClose) {
        const activeItems = tab.items.filter(
          (item) => item.status !== 'CANCELED',
        );
        printThermalPaymentReceipt({
          originLabel: formatTabOriginLabel(tab),
          tabType: tab.type,
          customerName: tab.customerName,
          customerPhone: tab.customerPhone,
          closedAtIso: new Date().toISOString(),
          operatorName: authUser?.name ?? null,
          items: activeItems.map((item) => ({
            quantity: item.quantity,
            name: item.product.name,
            unitPrice: item.unitPrice,
            notes: item.notes,
          })),
          subtotal: totals.subtotal,
          serviceFee: totals.serviceFee,
          discount: totals.discount,
          discountPercent: totals.discountPercent,
          total: totals.total,
          payments: payments.map((payment) => ({
            method: payment.method,
            amount: payment.amount,
          })),
          cashReceived:
            cashCents > 0 && receivedCents > 0 ? receivedCents / 100 : undefined,
          changeAmount:
            cashCents > 0 && receivedCents > 0 ? changeCents / 100 : undefined,
          paperWidth,
        });
      }

      onChanged();
      onClose();
    } catch (err) {
      const apiError = err as { message?: string; statusCode?: number };
      if (apiError?.statusCode === 409) {
        setPendingAction(null);
        await refreshTab();
        onChanged();
        setErrorMessage(
          'Esta comanda foi alterada por outro usuário. Confira o total antes de finalizar.',
        );
      } else {
        setErrorMessage(apiError?.message || 'Erro ao finalizar a comanda.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPending = () => {
    if (!pendingAction) return;
    if (pendingAction.type === 'CANCEL_ITEM') {
      handleCancelItem(pendingAction.item);
      return;
    }
    closeTab(false);
  };

  const isTakeoutTab = tab?.type === 'TAKEOUT';
  const isTableTab = Boolean(tab?.table);

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth="md"
    >
      <DialogTitle sx={{ fontWeight: 800 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={1}
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <span>
                {tab
                  ? `Conferência - ${formatTabOriginLabel(tab)}`
                  : 'Conferência da Comanda'}
              </span>
              {isTakeoutTab ? (
                <Chip
                  size="small"
                  icon={<IconPackage size={14} color="#fff" />}
                  label="Retirada"
                  sx={{
                    fontWeight: 800,
                    bgcolor: theme.palette.operational.takeoutTab,
                    color: '#fff',
                  }}
                />
              ) : null}
              {tab ? (
                <Chip
                  size="small"
                  color={tab.status === 'CLOSING' ? 'error' : 'warning'}
                  label={tab.status === 'CLOSING' ? 'Pediu a conta' : 'Aberta'}
                  sx={{ fontWeight: 700 }}
                />
              ) : null}
            </Stack>
            {tab?.customerPhone ? (
              <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mt: 0.25 }}>
                Tel / WhatsApp: {tab.customerPhone}
              </Typography>
            ) : null}
          </Box>
          {tab ? (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {activeItemsCount > 0 ? (
                <Tooltip
                  title={
                    kitchenActiveItems.length > 0
                      ? `Imprimir via da cozinha (${kitchenActiveItems.length} item${kitchenActiveItems.length > 1 ? 's' : ''} de preparo)`
                      : 'Nenhum item desta comanda vai para a cozinha (apenas entrega direta)'
                  }
                >
                  <span>
                    <Button
                      size="small"
                      variant="outlined"
                      color={kitchenActiveItems.length > 0 ? 'warning' : 'inherit'}
                      startIcon={<IconPrinter size={15} />}
                      disabled={submitting || kitchenActiveItems.length === 0}
                      onClick={handlePrintKitchenCopy}
                    >
                      Via Cozinha
                      {kitchenActiveItems.length > 0
                        ? ` (${kitchenActiveItems.length})`
                        : ''}
                    </Button>
                  </span>
                </Tooltip>
              ) : null}
              {!isTableTab ? (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<IconEdit size={16} />}
                  disabled={submitting}
                  onClick={handleOpenEditCustomer}
                >
                  Editar Cliente
                </Button>
              ) : null}
              <Button
                size="small"
                variant="outlined"
                startIcon={<IconArrowsLeftRight size={16} />}
                disabled={submitting || loadingTables}
                onClick={handleOpenTransfer}
              >
                {loadingTables
                  ? 'Buscando mesas...'
                  : isTableTab
                    ? 'Trocar Mesa'
                    : 'Passar p/ Mesa'}
              </Button>
            </Stack>
          ) : null}
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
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

        {loading || !tab ? (
          <Box py={6} textAlign="center">
            {loading ? <CircularProgress /> : null}
          </Box>
        ) : (
          <Stack spacing={2.5}>
            {editCustomerMode && !isTableTab ? (
              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'background.default' }}>
                <Stack spacing={1.5}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    Editar Identificação e Tipo da Comanda
                  </Typography>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    alignItems={{ xs: 'stretch', sm: 'center' }}
                  >
                    <FormControl size="small" sx={{ minWidth: 150 }}>
                      <InputLabel id="edit-tab-type-label">Tipo</InputLabel>
                      <Select
                        labelId="edit-tab-type-label"
                        label="Tipo"
                        value={editTabType}
                        onChange={(e) =>
                          setEditTabType(e.target.value as 'COUNTER' | 'TAKEOUT')
                        }
                      >
                        <MenuItem value="TAKEOUT">Retirada</MenuItem>
                        <MenuItem value="COUNTER">Balcão</MenuItem>
                      </Select>
                    </FormControl>

                    <TextField
                      size="small"
                      label={
                        editTabType === 'TAKEOUT'
                          ? 'Nome do Cliente (obrigatório)'
                          : 'Nome do Cliente (opcional)'
                      }
                      required={editTabType === 'TAKEOUT'}
                      value={editCustomerName}
                      onChange={(e) => setEditCustomerName(e.target.value)}
                      fullWidth
                    />

                    <TextField
                      size="small"
                      label="Telefone (opcional)"
                      value={editCustomerPhone}
                      onChange={(e) => setEditCustomerPhone(e.target.value)}
                      sx={{ minWidth: { sm: 170 } }}
                    />
                  </Stack>

                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Button
                      size="small"
                      color="inherit"
                      disabled={submitting}
                      onClick={() => setEditCustomerMode(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      disabled={
                        submitting ||
                        (editTabType === 'TAKEOUT' &&
                          editCustomerName.trim().length < 2)
                      }
                      onClick={handleSaveCustomerInfo}
                    >
                      Salvar Alterações
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            ) : null}

            {transferMode ? (
              <Paper variant="outlined" sx={{ p: 2, bgcolor: 'background.default' }}>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1.5}
                  alignItems={{ xs: 'stretch', sm: 'center' }}
                  justifyContent="space-between"
                >
                  {freeTables.length === 0 ? (
                    <Typography variant="body2" color="textSecondary">
                      Não há outras mesas livres no momento para transferência.
                    </Typography>
                  ) : (
                    <FormControl size="small" sx={{ minWidth: 220 }}>
                      <InputLabel id="transfer-table-select-label">
                        Transferir para Mesa Livre
                      </InputLabel>
                      <Select
                        labelId="transfer-table-select-label"
                        label="Transferir para Mesa Livre"
                        value={targetTableId}
                        onChange={(e) => setTargetTableId(e.target.value)}
                      >
                        {freeTables.map((t) => (
                          <MenuItem key={t.id} value={t.id}>
                            Mesa {String(t.number).padStart(2, '0')} (Livre)
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  <Stack direction="row" spacing={1}>
                    <Button
                      size="small"
                      color="inherit"
                      disabled={submitting}
                      onClick={() => setTransferMode(false)}
                    >
                      Cancelar
                    </Button>
                    {freeTables.length > 0 ? (
                      <Button
                        size="small"
                        variant="contained"
                        disabled={submitting || !targetTableId}
                        onClick={handleConfirmTransfer}
                      >
                        Confirmar Troca
                      </Button>
                    ) : null}
                  </Stack>
                </Stack>
              </Paper>
            ) : null}

            {pendingAction ? (
              <Alert
                severity="warning"
                action={
                  <Stack direction="row" spacing={1}>
                    <Button
                      size="small"
                      color="inherit"
                      disabled={submitting}
                      onClick={() => setPendingAction(null)}
                    >
                      Voltar
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      variant="contained"
                      disabled={submitting}
                      onClick={handleConfirmPending}
                    >
                      Confirmar
                    </Button>
                  </Stack>
                }
              >
                {pendingAction.type === 'CANCEL_ITEM'
                  ? `Cancelar o item "${pendingAction.item.quantity}x ${pendingAction.item.product.name}"? O total será recalculado.`
                  : isTableTab
                    ? 'Cancelar esta comanda sem registrar pagamento e liberar a mesa?'
                    : isTakeoutTab
                      ? 'Cancelar este pedido para retirada sem registrar pagamento?'
                      : 'Cancelar esta comanda de balcão sem registrar pagamento?'}
              </Alert>
            ) : null}

            {/* Itens da comanda */}
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Item</TableCell>
                    <TableCell align="center">Qtd</TableCell>
                    <TableCell align="right">Unit.</TableCell>
                    <TableCell align="right">Subtotal</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Garçom</TableCell>
                    <TableCell align="center">Ação</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tab.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center">
                        <Typography variant="body2" color="textSecondary">
                          Nenhum item lançado nesta comanda.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    tab.items.map((item) => {
                      const isCanceled = item.status === 'CANCELED';
                      const statusCfg = ITEM_STATUS_LABEL[item.status];
                      const goesToKitchen = resolveTabItemGoesToKitchen(item);
                      const isDirectDelivered =
                        !goesToKitchen && item.status === 'DELIVERED';

                      return (
                        <TableRow key={item.id} sx={{ opacity: isCanceled ? 0.55 : 1 }}>
                          <TableCell>
                            <Typography
                              variant="body2"
                              fontWeight={700}
                              sx={{
                                textDecoration: isCanceled ? 'line-through' : 'none',
                              }}
                            >
                              {item.product.name}
                            </Typography>
                            {item.notes ? (
                              <Typography variant="caption" color="textSecondary">
                                Obs: {item.notes}
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell align="center">{item.quantity}</TableCell>
                          <TableCell align="right">
                            {formatBRL(item.unitPrice)}
                          </TableCell>
                          <TableCell align="right">
                            {formatBRL(item.unitPrice * item.quantity)}
                          </TableCell>
                          <TableCell>
                            {isDirectDelivered ? (
                              <Chip
                                size="small"
                                icon={<IconBolt size={12} />}
                                color="info"
                                variant="outlined"
                                label="Entrega direta"
                              />
                            ) : (
                              <Stack
                                direction="row"
                                spacing={0.5}
                                alignItems="center"
                                flexWrap="wrap"
                                useFlexGap
                              >
                                <Chip
                                  size="small"
                                  color={statusCfg.color}
                                  label={statusCfg.label}
                                />
                                {!isCanceled && goesToKitchen ? (
                                  <Tooltip title="Item roteado para a Cozinha (KDS)">
                                    <IconChefHat size={14} />
                                  </Tooltip>
                                ) : null}
                              </Stack>
                            )}
                          </TableCell>
                          <TableCell>{item.waiter ? item.waiter.name : '-'}</TableCell>
                          <TableCell align="center">
                            {isCanceled ? null : (
                              <Tooltip title="Cancelar item">
                                <span>
                                  <IconButton
                                    size="small"
                                    color="error"
                                    disabled={submitting}
                                    onClick={() =>
                                      setPendingAction({
                                        type: 'CANCEL_ITEM',
                                        item,
                                      })
                                    }
                                  >
                                    <IconTrash size={18} />
                                  </IconButton>
                                </span>
                              </Tooltip>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            {/* Totais, taxa de serviço, desconto e divisão por pessoas */}
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1.25}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography>Subtotal</Typography>
                  <Typography fontWeight={700}>
                    {formatBRL(totals.subtotal)}
                  </Typography>
                </Stack>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <FormControlLabel
                    control={
                      <Switch
                        checked={applyServiceFee}
                        disabled={submitting}
                        onChange={(event) =>
                          setApplyServiceFee(event.target.checked)
                        }
                      />
                    }
                    label="Taxa de serviço (10%)"
                  />
                  <Typography fontWeight={700}>
                    {formatBRL(totals.serviceFee)}
                  </Typography>
                </Stack>

                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={2}
                  justifyContent="space-between"
                  alignItems={{ xs: 'stretch', sm: 'center' }}
                >
                  <TextField
                    size="small"
                    label="Desconto (%)"
                    placeholder="0"
                    value={discountInput}
                    error={discountInvalid}
                    helperText={
                      discountInvalid
                        ? 'Informe um valor entre 0% e 100%'
                        : undefined
                    }
                    disabled={submitting || !hasConsumption}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">%</InputAdornment>
                      ),
                    }}
                    inputProps={{ inputMode: 'decimal' }}
                    sx={{ maxWidth: { sm: 200 } }}
                  />

                  <Stack direction="row" spacing={1} alignItems="center">
                    <IconUsers size={18} />
                    <TextField
                      size="small"
                      type="number"
                      label="Dividir p/ pessoas"
                      value={peopleCount}
                      onChange={(e) =>
                        setPeopleCount(
                          Math.min(50, Math.max(1, Number(e.target.value) || 1)),
                        )
                      }
                      inputProps={{ min: 1, max: 50 }}
                      sx={{ width: 140 }}
                    />
                    {peopleCount > 1 ? (
                      <Chip
                        color="info"
                        label={`${formatBRL(perPersonAmount)} / pessoa`}
                        sx={{ fontWeight: 700 }}
                      />
                    ) : null}
                  </Stack>
                </Stack>

                {totals.discount > 0 ? (
                  <Stack direction="row" justifyContent="space-between">
                    <Typography color="error.main">
                      Desconto ({formatDiscountPercent(totals.discountPercent)})
                    </Typography>
                    <Typography fontWeight={700} color="error.main">
                      - {formatBRL(totals.discount)}
                    </Typography>
                  </Stack>
                ) : null}

                <Divider />
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="h6" fontWeight={800}>
                    Total a pagar
                  </Typography>
                  <Typography variant="h6" fontWeight={800} color="success.main">
                    {formatBRL(totals.total)}
                  </Typography>
                </Stack>
              </Stack>
            </Paper>

            {/* Pagamento */}
            {hasConsumption ? (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={1.5}
                >
                  <Typography variant="subtitle1" fontWeight={800}>
                    Pagamento
                  </Typography>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={splitMode}
                        disabled={submitting || totalCents === 0}
                        onChange={(event) => handleToggleSplit(event.target.checked)}
                      />
                    }
                    label="Dividir pagamento"
                  />
                </Stack>

                {totalCents === 0 ? (
                  <Alert severity="success">
                    Desconto de 100% aplicado. Nenhum valor pendente para cobrança.
                  </Alert>
                ) : splitMode ? (
                  <Stack spacing={1.5}>
                    {splitRows.map((row) => (
                      <Stack
                        key={row.key}
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1.5}
                        alignItems={{ xs: 'stretch', sm: 'center' }}
                      >
                        <FormControl size="small" sx={{ minWidth: 160 }}>
                          <InputLabel>Forma</InputLabel>
                          <Select
                            label="Forma"
                            value={row.method}
                            onChange={(event) =>
                              handleUpdateRow(row.key, {
                                method: event.target.value as PaymentMethodType,
                              })
                            }
                          >
                            <MenuItem value="PIX">PIX</MenuItem>
                            <MenuItem value="CARD">Cartão</MenuItem>
                            <MenuItem value="CASH">Dinheiro</MenuItem>
                          </Select>
                        </FormControl>
                        <TextField
                          size="small"
                          label="Valor (R$)"
                          value={row.amount}
                          onChange={(event) =>
                            handleUpdateRow(row.key, { amount: event.target.value })
                          }
                          inputProps={{ inputMode: 'decimal' }}
                        />
                        <IconButton
                          color="error"
                          disabled={splitRows.length <= 1}
                          onClick={() => handleRemoveRow(row.key)}
                        >
                          <IconTrash size={18} />
                        </IconButton>
                      </Stack>
                    ))}

                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                    >
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<IconPlus size={16} />}
                        onClick={handleAddRow}
                      >
                        Adicionar forma
                      </Button>
                      <Typography
                        fontWeight={700}
                        color={remainingCents === 0 ? 'success.main' : 'error.main'}
                      >
                        {remainingCents === 0
                          ? 'Valor completo'
                          : remainingCents > 0
                            ? `Restante: ${formatBRL(remainingCents / 100)}`
                            : `Excedente: ${formatBRL(Math.abs(remainingCents) / 100)}`}
                      </Typography>
                    </Stack>
                  </Stack>
                ) : (
                  <FormControl size="small" sx={{ minWidth: 220 }}>
                    <InputLabel>Forma de pagamento</InputLabel>
                    <Select
                      label="Forma de pagamento"
                      value={singleMethod}
                      onChange={(event) =>
                        setSingleMethod(event.target.value as PaymentMethodType)
                      }
                    >
                      <MenuItem value="PIX">PIX</MenuItem>
                      <MenuItem value="CARD">Cartão</MenuItem>
                      <MenuItem value="CASH">Dinheiro</MenuItem>
                    </Select>
                  </FormControl>
                )}

                {/* Calculadora de troco */}
                {cashCents > 0 ? (
                  <Box mt={2}>
                    <Divider sx={{ mb: 2 }} />
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={2}
                      alignItems={{ xs: 'stretch', sm: 'center' }}
                    >
                      <TextField
                        size="small"
                        label={`Valor recebido em dinheiro (devido ${formatBRL(cashCents / 100)})`}
                        value={cashReceived}
                        onChange={(event) => setCashReceived(event.target.value)}
                        inputProps={{ inputMode: 'decimal' }}
                        sx={{ minWidth: 320 }}
                      />
                      <Typography
                        variant="h6"
                        fontWeight={800}
                        color={receivedIsLow ? 'error.main' : 'primary.main'}
                      >
                        {receivedIsLow
                          ? 'Valor recebido insuficiente'
                          : `Troco: ${formatBRL(changeCents / 100)}`}
                      </Typography>
                    </Stack>
                  </Box>
                ) : null}

                <Divider sx={{ my: 2 }} />
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={1.5}
                >
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={printReceiptOnClose}
                        disabled={submitting}
                        onChange={(e) =>
                          handleTogglePrintOnClose(e.target.checked)
                        }
                      />
                    }
                    label={
                      <Typography variant="body2" fontWeight={600}>
                        Imprimir comprovante térmico ao confirmar pagamento
                      </Typography>
                    }
                  />

                  <FormControl size="small" sx={{ minWidth: 145 }}>
                    <InputLabel id="thermal-paper-width-label">
                      Bobina Térmica
                    </InputLabel>
                    <Select
                      labelId="thermal-paper-width-label"
                      label="Bobina Térmica"
                      value={paperWidth}
                      onChange={(e) =>
                        handleChangePaperWidth(
                          e.target.value as ThermalPaperWidth,
                        )
                      }
                    >
                      <MenuItem value="80mm">80mm (Padrão)</MenuItem>
                      <MenuItem value="58mm">58mm (Compacta)</MenuItem>
                    </Select>
                  </FormControl>
                </Stack>
              </Paper>
            ) : (
              <Alert severity="info">
                {isTableTab
                  ? 'Esta comanda não possui consumo a cobrar. Ao finalizar, ela será cancelada e a mesa liberada.'
                  : 'Esta comanda não possui consumo a cobrar. Ao finalizar, ela será cancelada.'}
              </Alert>
            )}
          </Stack>
        )}
      </DialogContent>

      <DialogActions sx={{ p: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={onClose} disabled={submitting} color="inherit">
          Fechar
        </Button>
        {canAddItems && tab ? (
          <Button
            variant="outlined"
            color="primary"
            startIcon={<IconPlus size={18} />}
            disabled={submitting}
            onClick={() => {
              const backTo = `${location.pathname}${location.search}`;
              onClose();
              navigate(`/garcom/comanda/${tab.id}/adicionar`, {
                state: { backTo },
              });
            }}
          >
            Adicionar Itens
          </Button>
        ) : null}
        <Button
          variant="outlined"
          color="error"
          disabled={!tab || submitting}
          onClick={() => setPendingAction({ type: 'CANCEL_TAB' })}
        >
          {isTakeoutTab ? 'Cancelar Retirada' : 'Cancelar Comanda'}
        </Button>
        <Button
          variant="outlined"
          startIcon={<IconPrinter size={18} />}
          disabled={!tab || submitting}
          onClick={() => {
            if (tab) {
              printTabReceipt(
                tab,
                totals,
                applyServiceFee,
                peopleCount,
                paperWidth,
              );
            }
          }}
        >
          {isTakeoutTab ? 'Imprimir Comprovante' : 'Imprimir Conferência'}
        </Button>
        {hasConsumption ? (
          <Button
            variant="contained"
            color="success"
            disabled={!canConfirmPayment || submitting}
            onClick={() => closeTab(true)}
            sx={{ fontWeight: 800 }}
          >
            {submitting
              ? 'Processando...'
              : isTableTab
                ? 'Confirmar Pagamento e Liberar Mesa'
                : isTakeoutTab
                  ? 'Confirmar Pagamento e Finalizar Retirada'
                  : 'Confirmar Pagamento e Fechar Balcão'}
          </Button>
        ) : (
          <Button
            variant="contained"
            color="warning"
            disabled={!tab || submitting}
            onClick={() => closeTab(false)}
            sx={{ fontWeight: 800 }}
          >
            {submitting
              ? 'Processando...'
              : isTableTab
                ? 'Cancelar Comanda e Liberar Mesa'
                : isTakeoutTab
                  ? 'Cancelar Retirada'
                  : 'Cancelar Comanda'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default CashierTabModal;
