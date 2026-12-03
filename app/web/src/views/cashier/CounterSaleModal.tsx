import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  IconCash,
  IconCheck,
  IconMinus,
  IconPlus,
  IconReceipt2,
  IconShoppingBag,
  IconTrash,
} from '@tabler/icons-react';
import axiosServices from 'src/utils/axios';
import {
  calculateDiscountAmount,
  formatDiscountPercent,
  parseDiscountPercentInput,
} from 'src/utils/discount';
import type { CategoryItem } from '../admin/Categories';
import type { ProductAddonItem, ProductItem } from '../admin/Products';
import type { PaymentMethodType } from '../waiter/WaiterTabDetail';

interface CounterSaleModalProps {
  open: boolean;
  onClose: () => void;
  onCompleted: () => void;
}

type CounterSaleMode = 'PAY_NOW' | 'OPEN_TAB';

interface CartItem {
  cartKey: number;
  product: ProductItem;
  addons: ProductAddonItem[];
  unitPrice: number;
  quantity: number;
  notes: string;
}

interface SplitPaymentRow {
  key: number;
  method: PaymentMethodType;
  amount: string;
}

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

function productGoesToKitchen(product: ProductItem): boolean {
  return product.sendToKitchen ?? product.category?.sendToKitchen ?? true;
}

function computeUnitPrice(
  product: ProductItem,
  addons: ProductAddonItem[],
): number {
  const addonsSum = addons.reduce((sum, addon) => sum + addon.price, 0);
  return Number((product.price + addonsSum).toFixed(2));
}

const CounterSaleModal = ({
  open,
  onClose,
  onCompleted,
}: CounterSaleModalProps) => {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  const [mode, setMode] = useState<CounterSaleMode>('PAY_NOW');
  const [customerName, setCustomerName] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [nextCartKey, setNextCartKey] = useState(1);
  const [cardAddonIds, setCardAddonIds] = useState<Record<string, string[]>>(
    {},
  );
  const [applyServiceFee, setApplyServiceFee] = useState(false);
  const [discountInput, setDiscountInput] = useState('');
  const [sendToKitchen, setSendToKitchen] = useState(true);

  const [splitMode, setSplitMode] = useState(false);
  const [singleMethod, setSingleMethod] = useState<PaymentMethodType>('PIX');
  const [splitRows, setSplitRows] = useState<SplitPaymentRow[]>([]);
  const [nextRowKey, setNextRowKey] = useState(1);
  const [cashReceived, setCashReceived] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setErrorMessage(null);
    try {
      const [categoriesRes, productsRes] = await Promise.all([
        axiosServices.get<CategoryItem[]>('/categories?onlyActive=true'),
        axiosServices.get<ProductItem[]>('/products?onlyAvailable=true'),
      ]);
      setCategories(categoriesRes.data);
      setProducts(productsRes.data);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar o cardápio.',
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;

    setMode('PAY_NOW');
    setCustomerName('');
    setCart([]);
    setNextCartKey(1);
    setCardAddonIds({});
    setSearchQuery('');
    setSelectedCategoryId('ALL');
    setApplyServiceFee(false);
    setDiscountInput('');
    setSendToKitchen(true);
    setSplitMode(false);
    setSingleMethod('PIX');
    setSplitRows([]);
    setCashReceived('');
    setErrorMessage(null);
    loadCatalog();
  }, [open, loadCatalog]);

  const handleToggleCardAddon = (productId: string, addonId: string) => {
    setCardAddonIds((prev) => {
      const current = prev[productId] || [];
      const next = current.includes(addonId)
        ? current.filter((idItem) => idItem !== addonId)
        : [...current, addonId];
      return { ...prev, [productId]: next };
    });
  };

  const handleAddProduct = (product: ProductItem) => {
    const activeAddons = (product.addons ?? []).filter((addon) => addon.active);
    const selectedIds = cardAddonIds[product.id] || [];
    const selectedAddons = activeAddons.filter((addon) =>
      selectedIds.includes(addon.id),
    );
    const sortedKey = selectedAddons
      .map((addon) => addon.id)
      .sort()
      .join(',');
    const unitPrice = computeUnitPrice(product, selectedAddons);
    const allocatedKey = nextCartKey;
    setNextCartKey((prev) => prev + 1);

    setCart((prev) => {
      const existing = prev.find(
        (item) =>
          item.product.id === product.id &&
          item.notes.trim() === '' &&
          item.addons
            .map((addon) => addon.id)
            .sort()
            .join(',') === sortedKey,
      );
      if (existing) {
        return prev.map((item) =>
          item.cartKey === existing.cartKey
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [
        ...prev,
        {
          cartKey: allocatedKey,
          product,
          addons: selectedAddons,
          unitPrice,
          quantity: 1,
          notes: '',
        },
      ];
    });

    if (selectedIds.length > 0) {
      setCardAddonIds((prev) => ({ ...prev, [product.id]: [] }));
    }
  };

  const handleUpdateQty = (cartKey: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleUpdateNote = (cartKey: number, notes: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.cartKey === cartKey ? { ...item, notes } : item,
      ),
    );
  };

  const handleToggleCartItemAddon = (
    cartKey: number,
    addon: ProductAddonItem,
  ) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.cartKey !== cartKey) return item;
        const exists = item.addons.some((a) => a.id === addon.id);
        const nextAddons = exists
          ? item.addons.filter((a) => a.id !== addon.id)
          : [...item.addons, addon];
        return {
          ...item,
          addons: nextAddons,
          unitPrice: computeUnitPrice(item.product, nextAddons),
        };
      }),
    );
  };

  const handleRemoveItem = (cartKey: number) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategoryId === 'ALL' || product.categoryId === selectedCategoryId;
    const matchesSearch =
      !searchQuery.trim() ||
      product.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const subtotal = Number(
    cart
      .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
      .toFixed(2),
  );
  const serviceFee = applyServiceFee
    ? Number((subtotal * SERVICE_FEE_RATE).toFixed(2))
    : 0;
  const grossTotal = Number((subtotal + serviceFee).toFixed(2));
  const parsedDiscount = parseDiscountPercentInput(discountInput);
  const discountPercent = mode === 'PAY_NOW' ? parsedDiscount.percent : 0;
  const discountInvalid = mode === 'PAY_NOW' && parsedDiscount.invalid;
  const discount =
    mode === 'PAY_NOW'
      ? calculateDiscountAmount(grossTotal, discountPercent)
      : 0;
  const total = Number((grossTotal - discount).toFixed(2));
  const totalCents = toCents(total);

  const kitchenItemsCount = cart
    .filter((item) => productGoesToKitchen(item.product))
    .reduce((sum, item) => sum + item.quantity, 0);

  const payments =
    totalCents === 0
      ? []
      : splitMode
        ? splitRows.map((row) => ({
            method: row.method,
            amount: parseMoneyInput(row.amount),
          }))
        : [{ method: singleMethod, amount: total }];

  const paidCents = payments.reduce((sum, p) => sum + toCents(p.amount), 0);
  const remainingCents = totalCents - paidCents;
  const hasInvalidPaymentRow = payments.some((p) => p.amount <= 0);

  const cashCents = payments
    .filter((p) => p.method === 'CASH')
    .reduce((sum, p) => sum + toCents(p.amount), 0);
  const receivedCents = toCents(parseMoneyInput(cashReceived));
  const changeCents = receivedCents > cashCents ? receivedCents - cashCents : 0;
  const receivedIsLow = receivedCents > 0 && receivedCents < cashCents;

  const canSubmitPayNow =
    cart.length > 0 &&
    toCents(grossTotal) > 0 &&
    !discountInvalid &&
    (totalCents === 0 ||
      (payments.length > 0 && !hasInvalidPaymentRow && remainingCents === 0));

  const handleToggleSplit = (enabled: boolean) => {
    setSplitMode(enabled);
    if (enabled) {
      setSplitRows([
        { key: nextRowKey, method: singleMethod, amount: String(total) },
      ]);
      setNextRowKey((prev) => prev + 1);
    }
  };

  const handleAddSplitRow = () => {
    const remaining = remainingCents > 0 ? remainingCents / 100 : 0;
    setSplitRows((prev) => [
      ...prev,
      {
        key: nextRowKey,
        method: 'CARD',
        amount: remaining > 0 ? String(remaining) : '',
      },
    ]);
    setNextRowKey((prev) => prev + 1);
  };

  const handleUpdateSplitRow = (
    key: number,
    changes: Partial<Pick<SplitPaymentRow, 'method' | 'amount'>>,
  ) => {
    setSplitRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...changes } : row)),
    );
  };

  const handleRemoveSplitRow = (key: number) => {
    setSplitRows((prev) => prev.filter((row) => row.key !== key));
  };

  const handleSubmit = async () => {
    setErrorMessage(null);
    setSubmitting(true);

    const itemsPayload = cart.map((item) => ({
      productId: item.product.id,
      quantity: item.quantity,
      notes: item.notes.trim() || null,
      ...(item.addons.length > 0
        ? { addonIds: item.addons.map((addon) => addon.id) }
        : {}),
    }));

    try {
      if (mode === 'PAY_NOW') {
        await axiosServices.post('/tabs/counter-sale', {
          customerName: customerName.trim() || null,
          serviceFeeApplied: applyServiceFee,
          discountPercent,
          sendToKitchen,
          items: itemsPayload,
          ...(payments.length > 0
            ? {
                payments: payments.map((p) => ({
                  method: p.method,
                  amount: p.amount,
                })),
              }
            : {}),
        });
      } else {
        await axiosServices.post('/tabs/counter', {
          customerName: customerName.trim() || null,
          serviceFeeApplied: applyServiceFee,
          items: itemsPayload,
        });
      }

      onCompleted();
      onClose();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao registrar venda de balcão.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth="lg"
    >
      <DialogTitle sx={{ fontWeight: 800 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={1.5}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <IconShoppingBag size={22} />
            <span>Venda Balcão / Rápida (Sem Mesa)</span>
          </Stack>

          <ButtonGroup size="small" variant="outlined">
            <Button
              variant={mode === 'PAY_NOW' ? 'contained' : 'outlined'}
              color="success"
              startIcon={<IconCash size={16} />}
              onClick={() => setMode('PAY_NOW')}
            >
              Pagar na Hora
            </Button>
            <Button
              variant={mode === 'OPEN_TAB' ? 'contained' : 'outlined'}
              color="primary"
              startIcon={<IconReceipt2 size={16} />}
              onClick={() => setMode('OPEN_TAB')}
            >
              Abrir Comanda Balcão
            </Button>
          </ButtonGroup>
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

        {loadingCatalog ? (
          <Box py={6} textAlign="center">
            <CircularProgress />
          </Box>
        ) : (
          <Grid container spacing={2.5}>
            {/* Coluna Esquerda: Cardápio */}
            <Grid item xs={12} md={7}>
              <Paper
                variant="outlined"
                sx={{ mb: 1.5, borderRadius: 2, overflow: 'hidden' }}
              >
                <Tabs
                  value={selectedCategoryId}
                  onChange={(_e, nextValue: string) =>
                    setSelectedCategoryId(nextValue)
                  }
                  variant="scrollable"
                  scrollButtons="auto"
                >
                  <Tab value="ALL" label="Todos" sx={{ fontWeight: 700 }} />
                  {categories.map((cat) => (
                    <Tab
                      key={cat.id}
                      value={cat.id}
                      label={cat.name}
                      sx={{ fontWeight: 700 }}
                    />
                  ))}
                </Tabs>
              </Paper>

              <TextField
                placeholder="Buscar produto..."
                size="small"
                fullWidth
                sx={{ mb: 2 }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />

              {filteredProducts.length === 0 ? (
                <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
                  <Typography color="textSecondary">
                    Nenhum produto disponível neste filtro.
                  </Typography>
                </Paper>
              ) : (
                <Grid
                  container
                  spacing={1.5}
                  sx={{ maxHeight: 460, overflowY: 'auto', pr: 0.5 }}
                >
                  {filteredProducts.map((product) => {
                    const inCartQty = cart
                      .filter((item) => item.product.id === product.id)
                      .reduce((sum, item) => sum + item.quantity, 0);
                    const goesToKitchen = productGoesToKitchen(product);
                    const activeAddons = (product.addons ?? []).filter(
                      (addon) => addon.active,
                    );
                    const selectedAddonIds = cardAddonIds[product.id] || [];
                    const selectedAddons = activeAddons.filter((addon) =>
                      selectedAddonIds.includes(addon.id),
                    );
                    const cardUnitPrice = computeUnitPrice(
                      product,
                      selectedAddons,
                    );

                    return (
                      <Grid item xs={12} sm={6} key={product.id}>
                        <Card
                          variant="outlined"
                          sx={{
                            borderRadius: 2,
                            borderColor:
                              inCartQty > 0 ? 'primary.main' : 'divider',
                            borderWidth: inCartQty > 0 ? 2 : 1,
                          }}
                        >
                          <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="flex-start"
                              spacing={1}
                              mb={activeAddons.length > 0 ? 1 : 0}
                            >
                              <Box>
                                <Typography variant="subtitle2" fontWeight={800}>
                                  {product.name}
                                </Typography>
                                <Stack
                                  direction="row"
                                  spacing={0.5}
                                  mt={0.25}
                                  alignItems="center"
                                >
                                  <Typography
                                    variant="caption"
                                    fontWeight={700}
                                    color="primary.main"
                                  >
                                    {formatBRL(cardUnitPrice)}
                                  </Typography>
                                  {!goesToKitchen ? (
                                    <Chip
                                      size="small"
                                      variant="outlined"
                                      label="Direto"
                                      sx={{ height: 18, fontSize: '0.65rem' }}
                                    />
                                  ) : null}
                                </Stack>
                              </Box>

                              <Button
                                size="small"
                                variant={inCartQty > 0 ? 'contained' : 'outlined'}
                                startIcon={<IconPlus size={15} />}
                                onClick={() => handleAddProduct(product)}
                                sx={{ fontWeight: 700, flexShrink: 0 }}
                              >
                                {inCartQty > 0 ? `${inCartQty}x` : 'Incluir'}
                              </Button>
                            </Stack>

                            {activeAddons.length > 0 ? (
                              <Stack
                                direction="row"
                                flexWrap="wrap"
                                gap={0.5}
                                mt={0.5}
                              >
                                {activeAddons.map((addon) => {
                                  const isSelected =
                                    selectedAddonIds.includes(addon.id);
                                  return (
                                    <Chip
                                      key={addon.id}
                                      size="small"
                                      clickable
                                      color={isSelected ? 'primary' : 'default'}
                                      variant={
                                        isSelected ? 'filled' : 'outlined'
                                      }
                                      onClick={() =>
                                        handleToggleCardAddon(
                                          product.id,
                                          addon.id,
                                        )
                                      }
                                      label={`${isSelected ? '✓ ' : '+ '}${addon.name}${addon.price > 0 ? ` (${formatBRL(addon.price)})` : ''}`}
                                      sx={{
                                        height: 22,
                                        fontSize: '0.7rem',
                                        fontWeight: isSelected ? 700 : 500,
                                      }}
                                    />
                                  );
                                })}
                              </Stack>
                            ) : null}
                          </CardContent>
                        </Card>
                      </Grid>
                    );
                  })}
                </Grid>
              )}
            </Grid>

            {/* Coluna Direita: Carrinho e Pagamento */}
            <Grid item xs={12} md={5}>
              <Stack spacing={2}>
                <TextField
                  label="Cliente / Identificação (opcional — ex: João, Retirada #1)"
                  size="small"
                  fullWidth
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />

                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                  <Typography variant="subtitle2" fontWeight={800} mb={1}>
                    Itens Selecionados ({cart.reduce((s, i) => s + i.quantity, 0)})
                  </Typography>

                  {cart.length === 0 ? (
                    <Typography
                      variant="body2"
                      color="textSecondary"
                      py={2}
                      textAlign="center"
                    >
                      Clique em <strong>Incluir</strong> nos produtos ao lado para
                      montar o pedido.
                    </Typography>
                  ) : (
                    <Stack
                      spacing={1}
                      sx={{ maxHeight: 220, overflowY: 'auto', pr: 0.5 }}
                    >
                      {cart.map((item) => {
                        const itemActiveAddons = (
                          item.product.addons ?? []
                        ).filter((addon) => addon.active);

                        return (
                          <Paper
                            key={item.cartKey}
                            variant="outlined"
                            sx={{ p: 1, borderRadius: 1.5 }}
                          >
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              spacing={1}
                            >
                              <Box sx={{ minWidth: 0 }}>
                                <Typography
                                  variant="subtitle2"
                                  fontWeight={700}
                                  noWrap
                                >
                                  {item.product.name}
                                </Typography>
                                <Typography
                                  variant="caption"
                                  color="textSecondary"
                                >
                                  {formatBRL(item.unitPrice * item.quantity)}
                                </Typography>
                              </Box>

                              <Stack direction="row" alignItems="center" spacing={0.25}>
                                <IconButton
                                  size="small"
                                  onClick={() =>
                                    handleUpdateQty(item.cartKey, -1)
                                  }
                                >
                                  <IconMinus size={15} />
                                </IconButton>
                                <Typography
                                  variant="body2"
                                  fontWeight={800}
                                  sx={{ minWidth: 20, textAlign: 'center' }}
                                >
                                  {item.quantity}
                                </Typography>
                                <IconButton
                                  size="small"
                                  onClick={() =>
                                    handleUpdateQty(item.cartKey, 1)
                                  }
                                >
                                  <IconPlus size={15} />
                                </IconButton>
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => handleRemoveItem(item.cartKey)}
                                >
                                  <IconTrash size={15} />
                                </IconButton>
                              </Stack>
                            </Stack>

                            {itemActiveAddons.length > 0 ? (
                              <Stack
                                direction="row"
                                flexWrap="wrap"
                                gap={0.5}
                                mt={0.5}
                              >
                                {itemActiveAddons.map((addon) => {
                                  const isAddonOn = item.addons.some(
                                    (a) => a.id === addon.id,
                                  );
                                  return (
                                    <Chip
                                      key={addon.id}
                                      size="small"
                                      clickable
                                      color={isAddonOn ? 'primary' : 'default'}
                                      variant={isAddonOn ? 'filled' : 'outlined'}
                                      onClick={() =>
                                        handleToggleCartItemAddon(
                                          item.cartKey,
                                          addon,
                                        )
                                      }
                                      label={`${isAddonOn ? '✓ ' : '+ '}${addon.name}`}
                                      sx={{
                                        height: 20,
                                        fontSize: '0.68rem',
                                        fontWeight: isAddonOn ? 700 : 500,
                                      }}
                                    />
                                  );
                                })}
                              </Stack>
                            ) : null}

                            <TextField
                              placeholder="Obs (ex: sem cebola)"
                              size="small"
                              variant="standard"
                              fullWidth
                              value={item.notes}
                              onChange={(e) =>
                                handleUpdateNote(item.cartKey, e.target.value)
                              }
                              sx={{ mt: 0.5 }}
                            />
                          </Paper>
                        );
                      })}
                    </Stack>
                  )}

                  <Divider sx={{ my: 1.5 }} />

                  <Stack spacing={0.75}>
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="body2" color="textSecondary">
                        Subtotal
                      </Typography>
                      <Typography variant="body2" fontWeight={700}>
                        {formatBRL(subtotal)}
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
                            size="small"
                            checked={applyServiceFee}
                            onChange={(e) =>
                              setApplyServiceFee(e.target.checked)
                            }
                          />
                        }
                        label={
                          <Typography variant="caption">
                            Taxa de serviço (10%)
                          </Typography>
                        }
                      />
                      <Typography variant="body2" fontWeight={600}>
                        {formatBRL(serviceFee)}
                      </Typography>
                    </Stack>
                    {mode === 'PAY_NOW' ? (
                      <TextField
                        size="small"
                        label="Desconto (% — opcional)"
                        placeholder="0"
                        fullWidth
                        value={discountInput}
                        error={discountInvalid}
                        helperText={
                          discountInvalid
                            ? 'Informe um valor entre 0% e 100%'
                            : undefined
                        }
                        disabled={submitting || cart.length === 0}
                        onChange={(e) => setDiscountInput(e.target.value)}
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">%</InputAdornment>
                          ),
                        }}
                        inputProps={{ inputMode: 'decimal' }}
                      />
                    ) : null}
                    {mode === 'PAY_NOW' && discount > 0 ? (
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" color="error.main">
                          Desconto ({formatDiscountPercent(discountPercent)})
                        </Typography>
                        <Typography
                          variant="body2"
                          fontWeight={700}
                          color="error.main"
                        >
                          - {formatBRL(discount)}
                        </Typography>
                      </Stack>
                    ) : null}
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="h6" fontWeight={800}>
                        Total
                      </Typography>
                      <Typography
                        variant="h6"
                        fontWeight={800}
                        color="success.main"
                      >
                        {formatBRL(total)}
                      </Typography>
                    </Stack>
                  </Stack>
                </Paper>

                {mode === 'PAY_NOW' ? (
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Stack spacing={1.5}>
                      <FormControlLabel
                        control={
                          <Switch
                            size="small"
                            checked={sendToKitchen}
                            onChange={(e) => setSendToKitchen(e.target.checked)}
                          />
                        }
                        label={
                          <Typography variant="body2" fontWeight={600}>
                            Enviar preparo p/ Cozinha (KDS)
                            {kitchenItemsCount > 0
                              ? ` (${kitchenItemsCount} item${kitchenItemsCount > 1 ? 's' : ''})`
                              : ' (nenhum item de cozinha)'}
                          </Typography>
                        }
                      />

                      <Divider />

                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                      >
                        <Typography variant="subtitle2" fontWeight={800}>
                          Pagamento
                        </Typography>
                        <FormControlLabel
                          control={
                            <Switch
                              size="small"
                              checked={splitMode}
                              disabled={submitting || totalCents === 0}
                              onChange={(e) =>
                                handleToggleSplit(e.target.checked)
                              }
                            />
                          }
                          label={
                            <Typography variant="caption">Dividir</Typography>
                          }
                        />
                      </Stack>

                      {totalCents === 0 &&
                      cart.length > 0 &&
                      !discountInvalid ? (
                        <Alert severity="success">
                          Desconto de 100% aplicado. Nenhum valor pendente para
                          cobrança.
                        </Alert>
                      ) : splitMode ? (
                        <Stack spacing={1}>
                          {splitRows.map((row) => (
                            <Stack
                              key={row.key}
                              direction="row"
                              spacing={1}
                              alignItems="center"
                            >
                              <FormControl size="small" sx={{ minWidth: 110 }}>
                                <InputLabel>Forma</InputLabel>
                                <Select
                                  label="Forma"
                                  value={row.method}
                                  onChange={(e) =>
                                    handleUpdateSplitRow(row.key, {
                                      method: e.target
                                        .value as PaymentMethodType,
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
                                onChange={(e) =>
                                  handleUpdateSplitRow(row.key, {
                                    amount: e.target.value,
                                  })
                                }
                                inputProps={{ inputMode: 'decimal' }}
                              />
                              <IconButton
                                size="small"
                                color="error"
                                disabled={splitRows.length <= 1}
                                onClick={() => handleRemoveSplitRow(row.key)}
                              >
                                <IconTrash size={16} />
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
                              startIcon={<IconPlus size={14} />}
                              onClick={handleAddSplitRow}
                            >
                              Forma
                            </Button>
                            <Typography
                              variant="caption"
                              fontWeight={700}
                              color={
                                remainingCents === 0
                                  ? 'success.main'
                                  : 'error.main'
                              }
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
                        <FormControl size="small" fullWidth>
                          <InputLabel>Forma de pagamento</InputLabel>
                          <Select
                            label="Forma de pagamento"
                            value={singleMethod}
                            onChange={(e) =>
                              setSingleMethod(
                                e.target.value as PaymentMethodType,
                              )
                            }
                          >
                            <MenuItem value="PIX">PIX</MenuItem>
                            <MenuItem value="CARD">Cartão</MenuItem>
                            <MenuItem value="CASH">Dinheiro</MenuItem>
                          </Select>
                        </FormControl>
                      )}

                      {cashCents > 0 ? (
                        <Stack spacing={0.75}>
                          <TextField
                            size="small"
                            label={`Recebido em dinheiro (devido ${formatBRL(cashCents / 100)})`}
                            value={cashReceived}
                            onChange={(e) => setCashReceived(e.target.value)}
                            inputProps={{ inputMode: 'decimal' }}
                            fullWidth
                          />
                          <Typography
                            variant="subtitle2"
                            fontWeight={800}
                            color={receivedIsLow ? 'error.main' : 'primary.main'}
                          >
                            {receivedIsLow
                              ? 'Valor recebido insuficiente'
                              : `Troco: ${formatBRL(changeCents / 100)}`}
                          </Typography>
                        </Stack>
                      ) : null}
                    </Stack>
                  </Paper>
                ) : (
                  <Alert severity="info">
                    A comanda de balcão ficará aberta no Caixa para lançar mais
                    itens e receber o pagamento depois.
                  </Alert>
                )}
              </Stack>
            </Grid>
          </Grid>
        )}
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} disabled={submitting} color="inherit">
          Cancelar
        </Button>
        {mode === 'PAY_NOW' ? (
          <Button
            variant="contained"
            color="success"
            size="large"
            startIcon={<IconCheck size={18} />}
            disabled={!canSubmitPayNow || submitting}
            onClick={handleSubmit}
            sx={{ fontWeight: 800 }}
          >
            {submitting
              ? 'Registrando...'
              : `Confirmar Venda (${formatBRL(total)})`}
          </Button>
        ) : (
          <Button
            variant="contained"
            color="primary"
            size="large"
            startIcon={<IconReceipt2 size={18} />}
            disabled={submitting}
            onClick={handleSubmit}
            sx={{ fontWeight: 800 }}
          >
            {submitting ? 'Abrindo...' : 'Abrir Comanda de Balcão'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default CounterSaleModal;
