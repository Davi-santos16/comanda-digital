import { Fragment, useCallback, useEffect, useState } from 'react';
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
  Drawer,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconArrowLeft,
  IconBolt,
  IconChefHat,
  IconChevronUp,
  IconMinus,
  IconNote,
  IconPackage,
  IconPlus,
  IconSearch,
  IconSend,
  IconShoppingBag,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import axiosServices, { getStoredAuthUser } from 'src/utils/axios';
import { formatTabOriginLabel } from 'src/utils/tabOrigin';
import { CategoryItem } from '../admin/Categories';
import { ProductAddonItem, ProductItem } from '../admin/Products';
import type { TabDetails } from './WaiterTabDetail';

interface AddItemsLocationState {
  returnTo?: string;
  backTo?: string;
}

interface DraftOrderItem {
  key: string;
  product: ProductItem;
  addons: ProductAddonItem[];
  unitPrice: number;
  quantity: number;
  notes: string;
  sendToKitchen: boolean;
}

function getDefaultProductKitchenFlag(product: ProductItem): boolean {
  return product.sendToKitchen ?? product.category?.sendToKitchen ?? true;
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function buildDraftKey(
  productId: string,
  addonIds: string[],
  notes: string,
  sendToKitchen: boolean,
): string {
  const sortedAddons = [...addonIds].sort().join(',');
  return `${productId}::${sortedAddons}::${notes.trim().toLowerCase()}::${sendToKitchen ? 'K' : 'D'}`;
}

const WaiterAddItems = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isWaiter = getStoredAuthUser()?.role === 'WAITER';
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as AddItemsLocationState | null) ?? null;

  const navigateBack = (orderSent = false) => {
    if (locationState?.backTo) {
      navigate(locationState.backTo);
      return;
    }
    const nextState: { returnTo?: string; orderSent?: boolean } = {};
    if (locationState?.returnTo) {
      nextState.returnTo = locationState.returnTo;
    }
    if (orderSent) {
      nextState.orderSent = true;
    }
    navigate(
      `/garcom/comanda/${id}`,
      Object.keys(nextState).length > 0 ? { state: nextState } : undefined,
    );
  };

  const [tab, setTab] = useState<TabDetails | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Carrinho de itens a serem enviados
  const [draftItems, setDraftItems] = useState<DraftOrderItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  useEffect(() => {
    if (draftItems.length === 0 && cartDrawerOpen) {
      setCartDrawerOpen(false);
    }
  }, [draftItems.length, cartDrawerOpen]);

  // Modal de personalização (adicionais e/ou observação)
  const [customizingProduct, setCustomizingProduct] =
    useState<ProductItem | null>(null);
  const [modalQty, setModalQty] = useState(1);
  const [modalAddonIds, setModalAddonIds] = useState<string[]>([]);
  const [modalNotes, setModalNotes] = useState('');
  const [modalSendToKitchen, setModalSendToKitchen] = useState(true);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    if (!id) return;
    try {
      const [tabRes, categoriesRes, productsRes] = await Promise.all([
        axiosServices.get<TabDetails>(`/tabs/${id}`),
        axiosServices.get<CategoryItem[]>('/categories?onlyActive=true'),
        axiosServices.get<ProductItem[]>('/products?onlyAvailable=true'),
      ]);

      setTab(tabRes.data);
      setCategories(categoriesRes.data);
      setProducts(productsRes.data);

      setSelectedCategoryId((prev) => {
        if (
          prev === 'ALL' ||
          categoriesRes.data.some((category) => category.id === prev)
        ) {
          return prev;
        }
        return 'ALL';
      });
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          'Erro ao carregar cardápio para lançamento de itens.',
      );
    } finally {
      setInitialLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useRealtimeSync(['products:updated', 'tabs:updated'], fetchData, {
    enabled: Boolean(id),
    shouldSync: (message) => {
      if (message.event === 'products:updated') {
        return true;
      }
      return message.payload.tabId === id;
    },
  });

  const addDraftEntry = (
    product: ProductItem,
    quantity: number,
    selectedAddons: ProductAddonItem[],
    rawNotes: string,
    sendToKitchenOverride?: boolean,
  ) => {
    const notes = rawNotes.trim();
    const sendToKitchen =
      sendToKitchenOverride ?? getDefaultProductKitchenFlag(product);
    const addonsSum = selectedAddons.reduce((sum, a) => sum + a.price, 0);
    const unitPrice = Number((product.price + addonsSum).toFixed(2));
    const key = buildDraftKey(
      product.id,
      selectedAddons.map((a) => a.id),
      notes,
      sendToKitchen,
    );

    setDraftItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.key === key);
      if (existingIndex >= 0) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }
      return [
        ...prev,
        {
          key,
          product,
          addons: selectedAddons,
          unitPrice,
          quantity,
          notes,
          sendToKitchen,
        },
      ];
    });
  };

  const handleToggleDraftItemKitchen = (targetKey: string) => {
    setDraftItems((prev) => {
      const target = prev.find((item) => item.key === targetKey);
      if (!target) return prev;
      const nextSendToKitchen = !target.sendToKitchen;
      const nextKey = buildDraftKey(
        target.product.id,
        target.addons.map((addon) => addon.id),
        target.notes,
        nextSendToKitchen,
      );
      const withoutTarget = prev.filter((item) => item.key !== targetKey);
      const mergeIndex = withoutTarget.findIndex((item) => item.key === nextKey);
      if (mergeIndex >= 0) {
        return withoutTarget.map((item, idx) =>
          idx === mergeIndex
            ? { ...item, quantity: item.quantity + target.quantity }
            : item,
        );
      }
      return [
        ...withoutTarget,
        { ...target, key: nextKey, sendToKitchen: nextSendToKitchen },
      ];
    });
  };

  const handleQuickIncrement = (product: ProductItem) => {
    addDraftEntry(product, 1, [], '');
  };

  const handleUpdateDraftQty = (key: string, delta: number) => {
    setDraftItems((prev) =>
      prev
        .map((item) =>
          item.key === key
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveDraftItem = (key: string) => {
    setDraftItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleOpenCustomize = (product: ProductItem) => {
    setCustomizingProduct(product);
    setModalQty(1);
    setModalAddonIds([]);
    setModalNotes('');
    setModalSendToKitchen(getDefaultProductKitchenFlag(product));
  };

  const handleToggleModalAddon = (addonId: string) => {
    setModalAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((itemId) => itemId !== addonId)
        : [...prev, addonId],
    );
  };

  const handleConfirmCustomize = () => {
    if (!customizingProduct) return;
    const activeAddons = (customizingProduct.addons ?? []).filter(
      (addon) => addon.active,
    );
    const selectedAddons = activeAddons.filter((addon) =>
      modalAddonIds.includes(addon.id),
    );
    addDraftEntry(
      customizingProduct,
      modalQty,
      selectedAddons,
      modalNotes,
      modalSendToKitchen,
    );
    setCustomizingProduct(null);
  };

  const handleSubmitOrder = async () => {
    if (!id || draftItems.length === 0) return;
    setErrorMessage(null);
    setSubmitting(true);

    try {
      await axiosServices.post(`/tabs/${id}/items`, {
        items: draftItems.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          notes: item.notes || null,
          sendToKitchen: item.sendToKitchen,
          ...(item.addons.length > 0
            ? { addonIds: item.addons.map((a) => a.id) }
            : {}),
        })),
      });

      setCartDrawerOpen(false);
      navigateBack(true);
    } catch (err) {
      const apiError = err as { message?: string; statusCode?: number };
      if (apiError?.statusCode === 409) {
        setErrorMessage(
          'Esta comanda já foi encerrada ou cancelada. Retornando para as mesas...',
        );
        window.setTimeout(() => {
          navigate(locationState?.returnTo || '/garcom/mesas', {
            replace: true,
          });
        }, 1500);
      } else {
        setErrorMessage(
          apiError?.message ||
            'Não foi possível enviar os itens para a comanda.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const trimmedSearch = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter((product) => {
    if (trimmedSearch) {
      return product.name.toLowerCase().includes(trimmedSearch);
    }
    return (
      selectedCategoryId === 'ALL' || product.categoryId === selectedCategoryId
    );
  });

  const draftSubtotal = draftItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  const totalDraftUnits = draftItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const kitchenDraftItems = draftItems.filter((item) => item.sendToKitchen);
  const directDraftItems = draftItems.filter((item) => !item.sendToKitchen);
  const kitchenDraftUnits = kitchenDraftItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const directDraftUnits = directDraftItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  const getProductDraftCount = (productId: string): number =>
    draftItems
      .filter((item) => item.product.id === productId)
      .reduce((sum, item) => sum + item.quantity, 0);

  const tableLabel = tab
    ? formatTabOriginLabel({
        type: tab.type,
        tableNumber: tab.table ? tab.table.number : null,
        customerName: tab.customerName,
        separator: ' · ',
      })
    : 'Comanda';

  const modalActiveAddons = (customizingProduct?.addons ?? []).filter(
    (addon) => addon.active,
  );
  const modalAddonsSum = modalActiveAddons
    .filter((addon) => modalAddonIds.includes(addon.id))
    .reduce((sum, addon) => sum + addon.price, 0);
  const modalUnitPrice = customizingProduct
    ? Number((customizingProduct.price + modalAddonsSum).toFixed(2))
    : 0;
  const modalLineTotal = Number((modalUnitPrice * modalQty).toFixed(2));

  const renderDraftRow = (item: DraftOrderItem) => {
    const detailsText = [
      ...item.addons.map((addon) => `+ ${addon.name}`),
      item.notes ? `Obs: ${item.notes}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    return (
      <Paper
        key={item.key}
        variant="outlined"
        sx={{
          p: 1.25,
          borderRadius: 1.5,
          borderLeft: `3px solid ${
            item.sendToKitchen
              ? theme.palette.warning.main
              : theme.palette.info.main
          }`,
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="flex-start"
          spacing={1}
        >
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="subtitle2" fontWeight={700} noWrap>
              {item.product.name}
            </Typography>
            {detailsText ? (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mt: 0.2 }}
              >
                {detailsText}
              </Typography>
            ) : null}
          </Box>
          <Typography
            variant="subtitle2"
            fontWeight={800}
            sx={{ flexShrink: 0 }}
          >
            {formatBRL(item.unitPrice * item.quantity)}
          </Typography>
        </Stack>

        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
          mt={1}
        >
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <IconButton
              size="small"
              aria-label="Diminuir quantidade"
              sx={{
                width: 28,
                height: 28,
                border: '1px solid',
                borderColor: 'divider',
              }}
              onClick={() => handleUpdateDraftQty(item.key, -1)}
            >
              <IconMinus size={14} />
            </IconButton>
            <Typography
              variant="body2"
              fontWeight={800}
              sx={{ minWidth: 24, textAlign: 'center' }}
            >
              {item.quantity}x
            </Typography>
            <IconButton
              size="small"
              aria-label="Aumentar quantidade"
              sx={{
                width: 28,
                height: 28,
                border: '1px solid',
                borderColor: 'divider',
              }}
              onClick={() => handleUpdateDraftQty(item.key, 1)}
            >
              <IconPlus size={14} />
            </IconButton>
          </Stack>

          <Stack direction="row" alignItems="center" spacing={0.5}>
            <Tooltip
              title={
                item.sendToKitchen
                  ? 'Clique para mudar para Entrega Direta (sem cozinha)'
                  : 'Clique para enviar este item para a Cozinha'
              }
            >
              <Chip
                size="small"
                clickable
                icon={
                  item.sendToKitchen ? (
                    <IconChefHat size={12} />
                  ) : (
                    <IconBolt size={12} />
                  )
                }
                color={item.sendToKitchen ? 'warning' : 'info'}
                variant={item.sendToKitchen ? 'filled' : 'outlined'}
                label={item.sendToKitchen ? 'Cozinha' : 'Direto'}
                onClick={() => handleToggleDraftItemKitchen(item.key)}
                sx={{ height: 22, fontSize: '0.68rem', fontWeight: 700 }}
              />
            </Tooltip>

            <IconButton
              size="small"
              color="error"
              aria-label="Remover item"
              sx={{ width: 28, height: 28 }}
              onClick={() => handleRemoveDraftItem(item.key)}
            >
              <IconTrash size={15} />
            </IconButton>
          </Stack>
        </Stack>
      </Paper>
    );
  };

  const renderDraftItemsList = () => (
    <Stack spacing={1.5}>
      {kitchenDraftItems.length > 0 ? (
        <Box>
          <Stack direction="row" spacing={0.6} alignItems="center" mb={0.75}>
            <IconChefHat size={15} color={theme.palette.warning.main} />
            <Typography
              variant="caption"
              fontWeight={800}
              color="warning.main"
              sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}
            >
              Vai para a Cozinha ({kitchenDraftUnits})
            </Typography>
          </Stack>
          <Stack spacing={0.85}>{kitchenDraftItems.map(renderDraftRow)}</Stack>
        </Box>
      ) : null}

      {directDraftItems.length > 0 ? (
        <Box>
          <Stack direction="row" spacing={0.6} alignItems="center" mb={0.75}>
            <IconBolt size={15} color={theme.palette.info.main} />
            <Typography
              variant="caption"
              fontWeight={800}
              color="info.main"
              sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}
            >
              Entrega Direta · Sem Cozinha ({directDraftUnits})
            </Typography>
          </Stack>
          <Stack spacing={0.85}>{directDraftItems.map(renderDraftRow)}</Stack>
        </Box>
      ) : null}
    </Stack>
  );

  return (
    <PageContainer
      title={`${tableLabel} — Lançar Pedido`}
      description="Lançamento rápido de produtos na comanda"
    >
      <Box
        sx={{
          maxWidth: 1120,
          mx: 'auto',
          pb: { xs: draftItems.length > 0 ? 11 : 2, md: 2 },
        }}
      >
        {/* Barra Superior Compacta */}
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1.25}
          mb={1.75}
        >
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Tooltip title="Voltar para a comanda">
              <IconButton
                aria-label="Voltar para a comanda"
                onClick={() => navigateBack(false)}
                sx={{
                  width: 38,
                  height: 38,
                  borderRadius: `${DESIGN_TOKENS.radius.button}px`,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              >
                <IconArrowLeft size={19} />
              </IconButton>
            </Tooltip>

            <Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="h5" fontWeight={800} sx={{ lineHeight: 1.2 }}>
                  {tableLabel}
                </Typography>
                {tab?.type === 'TAKEOUT' ? (
                  <Chip
                    size="small"
                    icon={<IconPackage size={13} color="#fff" />}
                    label="Para Viagem"
                    sx={{
                      height: 22,
                      fontWeight: 800,
                      bgcolor: theme.palette.operational.takeoutTab,
                      color: '#fff',
                    }}
                  />
                ) : null}
              </Stack>
              <Typography variant="caption" color="text.secondary">
                Toque no item para adicionar
              </Typography>
            </Box>
          </Stack>

          {totalDraftUnits > 0 ? (
            <Chip
              size="small"
              color="primary"
              label={`${totalDraftUnits} ${totalDraftUnits === 1 ? 'item' : 'itens'}`}
              sx={{
                fontWeight: 800,
                display: { xs: 'inline-flex', md: 'none' },
              }}
              onClick={() => setCartDrawerOpen(true)}
            />
          ) : null}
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

        <Grid container spacing={{ xs: 2, md: 2.5 }}>
          {/* Coluna Esquerda: Busca, Categorias e Lista Rápida de Produtos */}
          <Grid item xs={12} md={8}>
            {/* Busca + Categorias */}
            <Box
              sx={{
                position: 'sticky',
                top: isWaiter ? 56 : { xs: 56, sm: 64, lg: 70 },
                zIndex: 10,
                bgcolor: 'background.default',
                pt: 0.25,
                pb: 1.5,
              }}
            >
              <TextField
                placeholder="Buscar produto..."
                size="small"
                fullWidth
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <IconSearch size={17} />
                    </InputAdornment>
                  ),
                  endAdornment: searchQuery ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label="Limpar busca"
                        onClick={() => setSearchQuery('')}
                      >
                        <IconX size={16} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                }}
                sx={{
                  mb: 1.25,
                  '& .MuiOutlinedInput-root': {
                    bgcolor: 'background.paper',
                  },
                }}
              />

              {trimmedSearch ? (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', px: 0.25 }}
                >
                  Buscando em todo o cardápio ({filteredProducts.length})
                </Typography>
              ) : (
                <Box
                  sx={{
                    display: 'flex',
                    gap: 0.75,
                    overflowX: 'auto',
                    pb: 0.25,
                    '&::-webkit-scrollbar': { display: 'none' },
                    scrollbarWidth: 'none',
                  }}
                >
                  <Button
                    size="small"
                    variant={
                      selectedCategoryId === 'ALL' ? 'contained' : 'outlined'
                    }
                    onClick={() => setSelectedCategoryId('ALL')}
                    sx={{
                      flexShrink: 0,
                      minHeight: 34,
                      px: 1.75,
                      borderRadius: 999,
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      textTransform: 'none',
                      ...(selectedCategoryId !== 'ALL' && {
                        bgcolor: 'background.paper',
                        borderColor: 'divider',
                        color: 'text.secondary',
                      }),
                    }}
                  >
                    Todos
                  </Button>
                  {categories.map((cat) => {
                    const selected = selectedCategoryId === cat.id;
                    return (
                      <Button
                        key={cat.id}
                        size="small"
                        variant={selected ? 'contained' : 'outlined'}
                        onClick={() => setSelectedCategoryId(cat.id)}
                        sx={{
                          flexShrink: 0,
                          minHeight: 34,
                          px: 1.75,
                          borderRadius: 999,
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          textTransform: 'none',
                          ...(!selected && {
                            bgcolor: 'background.paper',
                            borderColor: 'divider',
                            color: 'text.secondary',
                          }),
                        }}
                      >
                        {cat.name}
                      </Button>
                    );
                  })}
                </Box>
              )}
            </Box>

            {/* Lista / Grade Compacta de Produtos */}
            {initialLoading ? (
              <Grid container spacing={1.25}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <Grid item xs={12} sm={6} key={n}>
                    <Skeleton
                      variant="rounded"
                      height={74}
                      sx={{ borderRadius: 2 }}
                    />
                  </Grid>
                ))}
              </Grid>
            ) : filteredProducts.length === 0 ? (
              <Paper
                variant="outlined"
                sx={{ p: 4, textAlign: 'center', borderRadius: 2 }}
              >
                <Typography color="text.secondary">
                  Nenhum produto encontrado.
                </Typography>
              </Paper>
            ) : (
              <Grid container spacing={1.25}>
                {filteredProducts.map((product) => {
                  const activeAddons = (product.addons ?? []).filter(
                    (addon) => addon.active,
                  );
                  const hasAddons = activeAddons.length > 0;
                  const goesToKitchen = getDefaultProductKitchenFlag(product);
                  const plainKey = buildDraftKey(
                    product.id,
                    [],
                    '',
                    goesToKitchen,
                  );
                  const plainQty =
                    draftItems.find((item) => item.key === plainKey)
                      ?.quantity ?? 0;
                  const totalProductQty = getProductDraftCount(product.id);
                  const customQty = totalProductQty - plainQty;

                  const handleCardPrimaryTap = () => {
                    if (hasAddons) {
                      handleOpenCustomize(product);
                    } else {
                      handleQuickIncrement(product);
                    }
                  };

                  return (
                    <Grid item xs={12} sm={6} key={product.id}>
                      <Paper
                        variant="outlined"
                        onClick={handleCardPrimaryTap}
                        sx={{
                          p: 1.5,
                          height: '100%',
                          borderRadius: 2,
                          cursor: 'pointer',
                          userSelect: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 1.25,
                          borderColor:
                            totalProductQty > 0 ? 'primary.main' : 'divider',
                          bgcolor:
                            totalProductQty > 0
                              ? alpha(
                                  theme.palette.primary.main,
                                  isDark ? 0.1 : 0.04,
                                )
                              : 'background.paper',
                          transition:
                            'transform 0.1s ease, border-color 0.15s ease',
                          '&:active': {
                            transform: 'scale(0.99)',
                          },
                          '&:hover': {
                            borderColor: 'primary.main',
                          },
                        }}
                      >
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Stack
                            direction="row"
                            spacing={0.75}
                            alignItems="center"
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Typography
                              variant="subtitle2"
                              fontWeight={800}
                              sx={{ lineHeight: 1.25 }}
                            >
                              {product.name}
                            </Typography>

                            {hasAddons && totalProductQty > 0 ? (
                              <Chip
                                size="small"
                                color="success"
                                label={`${totalProductQty}x`}
                                sx={{
                                  height: 20,
                                  fontWeight: 800,
                                  fontSize: '0.7rem',
                                }}
                              />
                            ) : null}

                            {!hasAddons && customQty > 0 ? (
                              <Chip
                                size="small"
                                color="secondary"
                                label={`+${customQty} obs`}
                                sx={{
                                  height: 20,
                                  fontWeight: 700,
                                  fontSize: '0.68rem',
                                }}
                              />
                            ) : null}
                          </Stack>

                          {product.description ? (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              noWrap
                              sx={{ display: 'block', mt: 0.2 }}
                            >
                              {product.description}
                            </Typography>
                          ) : null}

                          <Stack
                            direction="row"
                            spacing={0.75}
                            alignItems="center"
                            mt={0.5}
                          >
                            <Typography
                              variant="subtitle2"
                              fontWeight={800}
                              color="primary.main"
                            >
                              {formatBRL(product.price)}
                            </Typography>
                            <Chip
                              size="small"
                              icon={
                                goesToKitchen ? (
                                  <IconChefHat size={11} />
                                ) : (
                                  <IconBolt size={11} />
                                )
                              }
                              label={goesToKitchen ? 'Cozinha' : 'Direto'}
                              color={goesToKitchen ? 'warning' : 'info'}
                              variant="outlined"
                              sx={{
                                height: 19,
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                '& .MuiChip-label': { px: 0.65 },
                              }}
                            />
                            {hasAddons ? (
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{ fontSize: '0.7rem' }}
                              >
                                + opcionais
                              </Typography>
                            ) : null}
                          </Stack>
                        </Box>

                        {/* Controles rápidos à direita */}
                        <Stack
                          direction="row"
                          spacing={0.5}
                          alignItems="center"
                          sx={{ flexShrink: 0 }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {!hasAddons ? (
                            <>
                              <Tooltip title="Adicionar com observação">
                                <IconButton
                                  size="small"
                                  aria-label={`Observação para ${product.name}`}
                                  onClick={() => handleOpenCustomize(product)}
                                  sx={{
                                    width: 34,
                                    height: 34,
                                    color: 'text.secondary',
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    borderRadius: 1.5,
                                  }}
                                >
                                  <IconNote size={16} />
                                </IconButton>
                              </Tooltip>

                              {plainQty > 0 ? (
                                <Stack
                                  direction="row"
                                  alignItems="center"
                                  spacing={0.25}
                                  sx={{
                                    border: '1px solid',
                                    borderColor: 'primary.main',
                                    borderRadius: 1.5,
                                    bgcolor: 'background.paper',
                                    p: 0.25,
                                  }}
                                >
                                  <IconButton
                                    size="small"
                                    aria-label={`Remover 1 ${product.name}`}
                                    onClick={() =>
                                      handleUpdateDraftQty(plainKey, -1)
                                    }
                                    sx={{ width: 30, height: 30 }}
                                  >
                                    <IconMinus size={15} />
                                  </IconButton>
                                  <Typography
                                    variant="subtitle2"
                                    fontWeight={800}
                                    sx={{ minWidth: 22, textAlign: 'center' }}
                                  >
                                    {plainQty}
                                  </Typography>
                                  <IconButton
                                    size="small"
                                    color="primary"
                                    aria-label={`Adicionar 1 ${product.name}`}
                                    onClick={() =>
                                      handleQuickIncrement(product)
                                    }
                                    sx={{ width: 30, height: 30 }}
                                  >
                                    <IconPlus size={15} />
                                  </IconButton>
                                </Stack>
                              ) : (
                                <IconButton
                                  color="primary"
                                  aria-label={`Adicionar ${product.name}`}
                                  onClick={() => handleQuickIncrement(product)}
                                  sx={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 1.5,
                                    bgcolor: 'primary.main',
                                    color: 'primary.contrastText',
                                    '&:hover': {
                                      bgcolor: 'primary.dark',
                                    },
                                  }}
                                >
                                  <IconPlus size={19} />
                                </IconButton>
                              )}
                            </>
                          ) : (
                            <IconButton
                              color="primary"
                              aria-label={`Personalizar ${product.name}`}
                              onClick={() => handleOpenCustomize(product)}
                              sx={{
                                width: 38,
                                height: 38,
                                borderRadius: 1.5,
                                bgcolor: 'primary.main',
                                color: 'primary.contrastText',
                                '&:hover': {
                                  bgcolor: 'primary.dark',
                                },
                              }}
                            >
                              <IconPlus size={19} />
                            </IconButton>
                          )}
                        </Stack>
                      </Paper>
                    </Grid>
                  );
                })}
              </Grid>
            )}
          </Grid>

          {/* Coluna Direita (Desktop): Resumo Fixo do Pedido */}
          <Grid
            item
            md={4}
            sx={{ display: { xs: 'none', md: 'block' } }}
          >
            <Paper
              variant="outlined"
              sx={{
                p: 2,
                borderRadius: 2,
                position: 'sticky',
                top: isWaiter ? 72 : { md: 80, lg: 86 },
              }}
            >
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                mb={1.5}
              >
                <Typography variant="subtitle1" fontWeight={800}>
                  Pedido ({totalDraftUnits})
                </Typography>
                {draftItems.length > 0 ? (
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => setDraftItems([])}
                    sx={{ fontSize: '0.75rem', minWidth: 'auto', px: 1 }}
                  >
                    Limpar
                  </Button>
                ) : null}
              </Stack>

              <Divider sx={{ mb: 1.5 }} />

              {draftItems.length === 0 ? (
                <Box py={4} textAlign="center">
                  <Typography variant="body2" color="text.secondary">
                    Toque nos produtos ao lado para montar o pedido.
                  </Typography>
                </Box>
              ) : (
                <Box
                  sx={{
                    maxHeight: 'calc(100vh - 300px)',
                    overflowY: 'auto',
                    mb: 2,
                    pr: 0.5,
                  }}
                >
                  {renderDraftItemsList()}
                </Box>
              )}

              <Divider sx={{ mb: 1.5 }} />

              {draftItems.length > 0 ? (
                <Stack
                  direction="row"
                  spacing={0.75}
                  flexWrap="wrap"
                  useFlexGap
                  mb={1.25}
                >
                  {kitchenDraftUnits > 0 ? (
                    <Chip
                      size="small"
                      icon={<IconChefHat size={13} />}
                      color="warning"
                      label={`${kitchenDraftUnits} p/ Cozinha`}
                      sx={{ fontWeight: 700, height: 23 }}
                    />
                  ) : null}
                  {directDraftUnits > 0 ? (
                    <Chip
                      size="small"
                      icon={<IconBolt size={13} />}
                      color="info"
                      variant="outlined"
                      label={`${directDraftUnits} direto`}
                      sx={{ fontWeight: 700, height: 23 }}
                    />
                  ) : null}
                </Stack>
              ) : null}

              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                mb={1.5}
              >
                <Typography variant="subtitle2" color="text.secondary">
                  Total do lançamento
                </Typography>
                <Typography variant="h6" fontWeight={800} color="primary.main">
                  {formatBRL(draftSubtotal)}
                </Typography>
              </Stack>

              <Button
                variant="contained"
                color="success"
                size="large"
                fullWidth
                startIcon={<IconSend size={18} />}
                disabled={draftItems.length === 0 || submitting}
                onClick={handleSubmitOrder}
                sx={{ minHeight: 46, fontWeight: 800 }}
              >
                {submitting ? 'Enviando...' : 'Enviar Pedido'}
              </Button>
            </Paper>
          </Grid>
        </Grid>

        {/* Barra Fixa Inferior no Mobile */}
        {draftItems.length > 0 ? (
          <Paper
            elevation={8}
            sx={{
              display: { xs: 'block', md: 'none' },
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
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              spacing={1.5}
            >
              <Stack
                direction="row"
                spacing={1.25}
                alignItems="center"
                onClick={() => setCartDrawerOpen(true)}
                sx={{ cursor: 'pointer', flex: 1, minWidth: 0 }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 1.5,
                    bgcolor: alpha(
                      theme.palette.primary.main,
                      isDark ? 0.2 : 0.1,
                    ),
                    color: 'primary.main',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <IconShoppingBag size={20} />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      fontWeight={700}
                    >
                      {totalDraftUnits}{' '}
                      {totalDraftUnits === 1 ? 'item' : 'itens'} · Revisar
                    </Typography>
                    <IconChevronUp size={14} />
                  </Stack>
                  <Typography
                    variant="subtitle1"
                    fontWeight={800}
                    color="primary.main"
                    sx={{ lineHeight: 1.2 }}
                  >
                    {formatBRL(draftSubtotal)}
                  </Typography>
                </Box>
              </Stack>

              <Button
                variant="contained"
                color="success"
                size="large"
                startIcon={<IconSend size={18} />}
                disabled={submitting}
                onClick={handleSubmitOrder}
                sx={{
                  minHeight: 46,
                  fontWeight: 800,
                  px: 2.5,
                  flexShrink: 0,
                }}
              >
                {submitting ? 'Enviando...' : 'Enviar'}
              </Button>
            </Stack>
          </Paper>
        ) : null}
      </Box>

      {/* Modal de Personalização (Adicionais + Observação + Quantidade) */}
      <Dialog
        open={Boolean(customizingProduct)}
        onClose={() => setCustomizingProduct(null)}
        fullWidth
        maxWidth="xs"
      >
        {customizingProduct ? (
          <Fragment>
            <DialogTitle sx={{ pb: 1 }}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="flex-start"
                spacing={1}
              >
                <Box>
                  <Typography variant="h6" fontWeight={800}>
                    {customizingProduct.name}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="primary.main"
                    fontWeight={700}
                  >
                    {formatBRL(modalUnitPrice)} un.
                  </Typography>
                </Box>
                <IconButton
                  size="small"
                  aria-label="Fechar"
                  onClick={() => setCustomizingProduct(null)}
                >
                  <IconX size={18} />
                </IconButton>
              </Stack>
            </DialogTitle>

            <DialogContent dividers>
              <Stack spacing={2}>
                {modalActiveAddons.length > 0 ? (
                  <Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      fontWeight={700}
                      sx={{ display: 'block', mb: 1 }}
                    >
                      Adicionais / Variações
                    </Typography>
                    <Stack direction="row" flexWrap="wrap" gap={0.75}>
                      {modalActiveAddons.map((addon) => {
                        const selected = modalAddonIds.includes(addon.id);
                        return (
                          <Chip
                            key={addon.id}
                            clickable
                            color={selected ? 'primary' : 'default'}
                            variant={selected ? 'filled' : 'outlined'}
                            onClick={() => handleToggleModalAddon(addon.id)}
                            label={`${selected ? '✓ ' : '+ '}${addon.name}${addon.price > 0 ? ` (${formatBRL(addon.price)})` : ''}`}
                            sx={{
                              height: 36,
                              fontWeight: selected ? 700 : 500,
                            }}
                          />
                        );
                      })}
                    </Stack>
                  </Box>
                ) : null}

                <TextField
                  label="Observação (opcional)"
                  placeholder="Ex: sem cebola, ponto médio, sem gelo..."
                  size="small"
                  fullWidth
                  autoFocus={modalActiveAddons.length === 0}
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleConfirmCustomize();
                    }
                  }}
                />

                <Paper
                  variant="outlined"
                  sx={{ px: 1.5, py: 0.75, borderRadius: 1.5 }}
                >
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        color="warning"
                        checked={modalSendToKitchen}
                        onChange={(e) =>
                          setModalSendToKitchen(e.target.checked)
                        }
                      />
                    }
                    label={
                      <Stack direction="row" spacing={0.6} alignItems="center">
                        {modalSendToKitchen ? (
                          <IconChefHat size={15} />
                        ) : (
                          <IconBolt size={15} />
                        )}
                        <Typography variant="body2" fontWeight={700}>
                          {modalSendToKitchen
                            ? 'Enviar para a Cozinha (KDS)'
                            : 'Entrega direta (sem cozinha)'}
                        </Typography>
                      </Stack>
                    }
                    sx={{ m: 0, width: '100%' }}
                  />
                </Paper>
              </Stack>
            </DialogContent>

            <DialogActions
              sx={{
                p: 2,
                justifyContent: 'space-between',
                gap: 1.5,
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                spacing={0.5}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  p: 0.25,
                }}
              >
                <IconButton
                  size="small"
                  aria-label="Diminuir"
                  onClick={() => setModalQty((prev) => Math.max(1, prev - 1))}
                  sx={{ width: 34, height: 34 }}
                >
                  <IconMinus size={16} />
                </IconButton>
                <Typography
                  variant="subtitle1"
                  fontWeight={800}
                  sx={{ minWidth: 26, textAlign: 'center' }}
                >
                  {modalQty}
                </Typography>
                <IconButton
                  size="small"
                  aria-label="Aumentar"
                  onClick={() => setModalQty((prev) => prev + 1)}
                  sx={{ width: 34, height: 34 }}
                >
                  <IconPlus size={16} />
                </IconButton>
              </Stack>

              <Button
                variant="contained"
                color="primary"
                size="large"
                onClick={handleConfirmCustomize}
                sx={{ flex: 1, minHeight: 44, fontWeight: 800 }}
              >
                Adicionar · {formatBRL(modalLineTotal)}
              </Button>
            </DialogActions>
          </Fragment>
        ) : null}
      </Dialog>

      {/* Gaveta Inferior de Revisão do Pedido (Mobile) */}
      <Drawer
        anchor="bottom"
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        PaperProps={{
          sx: {
            borderTopLeftRadius: 14,
            borderTopRightRadius: 14,
            maxHeight: '80vh',
          },
        }}
      >
        <Box sx={{ p: 2 }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            mb={1.5}
          >
            <Typography variant="h6" fontWeight={800}>
              Revisar Pedido ({totalDraftUnits})
            </Typography>
            <Stack direction="row" spacing={0.5} alignItems="center">
              {draftItems.length > 0 ? (
                <Button
                  size="small"
                  color="error"
                  onClick={() => {
                    setDraftItems([]);
                    setCartDrawerOpen(false);
                  }}
                >
                  Limpar
                </Button>
              ) : null}
              <IconButton
                size="small"
                aria-label="Fechar revisão"
                onClick={() => setCartDrawerOpen(false)}
              >
                <IconX size={18} />
              </IconButton>
            </Stack>
          </Stack>

          <Box sx={{ maxHeight: '50vh', overflowY: 'auto', mb: 2 }}>
            {draftItems.length === 0 ? (
              <Typography
                variant="body2"
                color="text.secondary"
                textAlign="center"
                py={3}
              >
                Nenhum item selecionado.
              </Typography>
            ) : (
              renderDraftItemsList()
            )}
          </Box>

          <Divider sx={{ mb: 1.5 }} />

          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            mb={1.5}
          >
            <Typography variant="subtitle1" fontWeight={700}>
              Total
            </Typography>
            <Typography variant="h6" fontWeight={800} color="primary.main">
              {formatBRL(draftSubtotal)}
            </Typography>
          </Stack>

          <Button
            variant="contained"
            color="success"
            size="large"
            fullWidth
            startIcon={<IconSend size={18} />}
            disabled={draftItems.length === 0 || submitting}
            onClick={handleSubmitOrder}
            sx={{ minHeight: 48, fontWeight: 800 }}
          >
            {submitting ? 'Enviando Pedido...' : 'Enviar Pedido'}
          </Button>
        </Box>
      </Drawer>
    </PageContainer>
  );
};

export default WaiterAddItems;
