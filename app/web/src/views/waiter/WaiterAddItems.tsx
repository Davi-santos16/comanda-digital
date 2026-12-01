import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  IconButton,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import {
  IconArrowLeft,
  IconCheck,
  IconMinus,
  IconPlus,
  IconSend,
  IconTrash,
} from '@tabler/icons-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import axiosServices from 'src/utils/axios';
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
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

const WaiterAddItems = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as AddItemsLocationState | null) ?? null;

  const navigateBack = () => {
    if (locationState?.backTo) {
      navigate(locationState.backTo);
      return;
    }
    navigate(
      `/garcom/comanda/${id}`,
      locationState?.returnTo
        ? { state: { returnTo: locationState.returnTo } }
        : undefined,
    );
  };

  const [tab, setTab] = useState<TabDetails | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Estado local de quantidade, adicionais e observação por card de produto antes de incluir
  const [cardQuantities, setCardQuantities] = useState<Record<string, number>>(
    {},
  );
  const [cardNotes, setCardNotes] = useState<Record<string, string>>({});
  const [cardAddonIds, setCardAddonIds] = useState<Record<string, string[]>>(
    {},
  );

  // Carrinho de itens a serem enviados para a comanda
  const [draftItems, setDraftItems] = useState<DraftOrderItem[]>([]);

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
          prev !== 'ALL' &&
          categoriesRes.data.some((category) => category.id === prev)
        ) {
          return prev;
        }
        return categoriesRes.data[0]?.id ?? 'ALL';
      });
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          'Erro ao carregar cardápio para lançamento de itens.',
      );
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

  const getCardQty = (productId: string): number =>
    cardQuantities[productId] || 1;

  const setCardQty = (productId: string, nextQty: number) => {
    setCardQuantities((prev) => ({
      ...prev,
      [productId]: Math.max(1, nextQty),
    }));
  };

  const getCardNote = (productId: string): string => cardNotes[productId] || '';

  const setCardNote = (productId: string, note: string) => {
    setCardNotes((prev) => ({
      ...prev,
      [productId]: note,
    }));
  };

  const getCardSelectedAddonIds = (productId: string): string[] =>
    cardAddonIds[productId] || [];

  const handleToggleCardAddon = (productId: string, addonId: string) => {
    setCardAddonIds((prev) => {
      const current = prev[productId] || [];
      const next = current.includes(addonId)
        ? current.filter((idItem) => idItem !== addonId)
        : [...current, addonId];
      return {
        ...prev,
        [productId]: next,
      };
    });
  };

  const handleAddToDraft = (product: ProductItem) => {
    const quantity = getCardQty(product.id);
    const notes = getCardNote(product.id).trim();
    const activeAddons = (product.addons ?? []).filter((a) => a.active);
    const selectedIds = getCardSelectedAddonIds(product.id);
    const selectedAddons = activeAddons.filter((a) =>
      selectedIds.includes(a.id),
    );
    const addonsSum = selectedAddons.reduce((sum, a) => sum + a.price, 0);
    const unitPrice = Number((product.price + addonsSum).toFixed(2));
    const sortedAddonKey = selectedAddons
      .map((a) => a.id)
      .sort()
      .join(',');
    const key = `${product.id}::${sortedAddonKey}::${notes.toLowerCase()}`;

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
        },
      ];
    });

    // Reseta quantidade, adicionais e observação do card após incluir
    setCardQuantities((prev) => ({ ...prev, [product.id]: 1 }));
    setCardNotes((prev) => ({ ...prev, [product.id]: '' }));
    setCardAddonIds((prev) => ({ ...prev, [product.id]: [] }));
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
          ...(item.addons.length > 0
            ? { addonIds: item.addons.map((a) => a.id) }
            : {}),
        })),
      });

      navigateBack();
    } catch (err) {
      const apiError = err as { message?: string; statusCode?: number };
      if (apiError?.statusCode === 409) {
        setErrorMessage(
          'Esta comanda já foi encerrada ou cancelada. Retornando para a lista de mesas...',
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

  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategoryId === 'ALL' || product.categoryId === selectedCategoryId;
    const matchesSearch =
      !searchQuery.trim() ||
      product.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const draftSubtotal = draftItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  const totalDraftUnits = draftItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  const getProductDraftCount = (productId: string): number =>
    draftItems
      .filter((item) => item.product.id === productId)
      .reduce((sum, item) => sum + item.quantity, 0);

  const tableTitle = tab
    ? tab.table
      ? `Mesa ${String(tab.table.number).padStart(2, '0')} — Adicionar Itens`
      : `${tab.customerName ? `Balcão (${tab.customerName})` : 'Balcão'} — Adicionar Itens`
    : 'Adicionar Itens à Comanda';

  return (
    <PageContainer
      title={`${tableTitle} | Garçom`}
      description="Lançamento de Produtos por Aba com Quantidade e Observação"
    >
      <DashboardCard
        title={tableTitle}
        subtitle="Escolha os produtos, ajuste quantidade/observação e envie o pedido"
        action={
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconArrowLeft size={16} />}
            sx={{ minHeight: 38 }}
            onClick={navigateBack}
          >
            Voltar
          </Button>
        }
      >
        <Box sx={{ pb: { xs: draftItems.length > 0 ? 11 : 1, md: 0 } }}>
          {errorMessage ? (
            <Alert
              severity="error"
              sx={{ mb: 2 }}
              onClose={() => setErrorMessage(null)}
            >
              {errorMessage}
            </Alert>
          ) : null}

          <Grid container spacing={{ xs: 2, md: 3 }}>
            {/* Coluna Esquerda: Abas de Categorias e Produtos */}
            <Grid item xs={12} md={8}>
              <Paper
                variant="outlined"
                sx={{ mb: 2, borderRadius: 2, overflow: 'hidden' }}
              >
                <Tabs
                  value={selectedCategoryId}
                  onChange={(_e, newValue: string) =>
                    setSelectedCategoryId(newValue)
                  }
                  variant="scrollable"
                  scrollButtons="auto"
                  allowScrollButtonsMobile
                >
                  {categories.map((cat) => (
                    <Tab
                      key={cat.id}
                      value={cat.id}
                      label={cat.name}
                      sx={{ fontWeight: 700, minHeight: 48 }}
                    />
                  ))}
                  <Tab
                    value="ALL"
                    label="Todos"
                    sx={{ fontWeight: 700, minHeight: 48 }}
                  />
                </Tabs>
              </Paper>

              <TextField
                placeholder="Buscar produto pelo nome..."
                size="small"
                fullWidth
                sx={{ mb: 2 }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />

              {filteredProducts.length === 0 ? (
                <Paper
                  variant="outlined"
                  sx={{ p: 4, textAlign: 'center', borderRadius: 2 }}
                >
                  <Typography color="textSecondary">
                    Nenhum produto disponível nesta aba.
                  </Typography>
                </Paper>
              ) : (
                <Grid container spacing={{ xs: 1.5, sm: 2 }}>
                  {filteredProducts.map((product) => {
                    const qty = getCardQty(product.id);
                    const note = getCardNote(product.id);
                    const inCartCount = getProductDraftCount(product.id);
                    const goesToKitchen =
                      product.sendToKitchen ??
                      product.category?.sendToKitchen ??
                      true;
                    const activeAddons = (product.addons ?? []).filter(
                      (addon) => addon.active,
                    );
                    const selectedAddonIds = getCardSelectedAddonIds(
                      product.id,
                    );
                    const selectedAddonsSum = activeAddons
                      .filter((addon) => selectedAddonIds.includes(addon.id))
                      .reduce((sum, addon) => sum + addon.price, 0);
                    const cardUnitPrice = Number(
                      (product.price + selectedAddonsSum).toFixed(2),
                    );

                    return (
                      <Grid item xs={12} sm={6} key={product.id}>
                        <Card
                          variant="outlined"
                          sx={{
                            height: '100%',
                            borderRadius: 2,
                            borderColor:
                              inCartCount > 0 ? 'primary.main' : 'divider',
                            borderWidth: inCartCount > 0 ? 2 : 1,
                          }}
                        >
                          <CardContent sx={{ p: { xs: 1.75, sm: 2 } }}>
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="flex-start"
                              spacing={1}
                              mb={1}
                            >
                              <Box>
                                <Stack
                                  direction="row"
                                  spacing={1}
                                  alignItems="center"
                                  flexWrap="wrap"
                                >
                                  <Typography
                                    variant="subtitle1"
                                    fontWeight={800}
                                  >
                                    {product.name}
                                  </Typography>
                                  {!goesToKitchen ? (
                                    <Chip
                                      size="small"
                                      variant="outlined"
                                      label="Direto"
                                      sx={{ height: 20, fontSize: '0.7rem' }}
                                    />
                                  ) : null}
                                  {inCartCount > 0 ? (
                                    <Chip
                                      size="small"
                                      color="success"
                                      label={`No pedido: ${inCartCount}x`}
                                      sx={{ height: 22, fontWeight: 700 }}
                                    />
                                  ) : null}
                                </Stack>
                                {product.description ? (
                                  <Typography
                                    variant="caption"
                                    color="textSecondary"
                                    display="block"
                                    mt={0.25}
                                  >
                                    {product.description}
                                  </Typography>
                                ) : null}
                              </Box>
                              <Chip
                                size="small"
                                color="primary"
                                label={formatBRL(cardUnitPrice)}
                                sx={{ fontWeight: 800 }}
                              />
                            </Stack>

                            {activeAddons.length > 0 ? (
                              <Box sx={{ mt: 1, mb: 0.5 }}>
                                <Typography
                                  variant="caption"
                                  color="textSecondary"
                                  fontWeight={700}
                                  display="block"
                                  mb={0.5}
                                >
                                  Adicionais / Variações:
                                </Typography>
                                <Stack
                                  direction="row"
                                  flexWrap="wrap"
                                  gap={0.75}
                                >
                                  {activeAddons.map((addon) => {
                                    const isSelected =
                                      selectedAddonIds.includes(addon.id);
                                    return (
                                      <Chip
                                        key={addon.id}
                                        size="small"
                                        clickable
                                        color={
                                          isSelected ? 'primary' : 'default'
                                        }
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
                                          fontWeight: isSelected ? 700 : 500,
                                        }}
                                      />
                                    );
                                  })}
                                </Stack>
                              </Box>
                            ) : null}

                            <TextField
                              label="Observação (ex: sem cebola)"
                              size="small"
                              fullWidth
                              sx={{ my: 1.25 }}
                              value={note}
                              onChange={(e) =>
                                setCardNote(product.id, e.target.value)
                              }
                            />

                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              spacing={1.5}
                            >
                              <Stack
                                direction="row"
                                alignItems="center"
                                spacing={0.5}
                                sx={{
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  borderRadius: 1.5,
                                  px: 0.5,
                                  py: 0.25,
                                }}
                              >
                                <IconButton
                                  size="medium"
                                  onClick={() => setCardQty(product.id, qty - 1)}
                                  sx={{ width: 36, height: 36 }}
                                >
                                  <IconMinus size={18} />
                                </IconButton>
                                <Typography
                                  variant="subtitle1"
                                  fontWeight={800}
                                  sx={{ minWidth: 28, textAlign: 'center' }}
                                >
                                  {qty}
                                </Typography>
                                <IconButton
                                  size="medium"
                                  onClick={() => setCardQty(product.id, qty + 1)}
                                  sx={{ width: 36, height: 36 }}
                                >
                                  <IconPlus size={18} />
                                </IconButton>
                              </Stack>

                              <Button
                                variant="contained"
                                color="primary"
                                size="medium"
                                startIcon={<IconCheck size={18} />}
                                onClick={() => handleAddToDraft(product)}
                                sx={{
                                  minHeight: 42,
                                  px: 2.5,
                                  fontWeight: 700,
                                  flexGrow: { xs: 1, sm: 0 },
                                }}
                              >
                                Incluir
                              </Button>
                            </Stack>
                          </CardContent>
                        </Card>
                      </Grid>
                    );
                  })}
                </Grid>
              )}
            </Grid>

            {/* Coluna Direita: Itens Selecionados para Envio */}
            <Grid item xs={12} md={4} id="order-draft-summary">
              <Paper
                variant="outlined"
                sx={{
                  p: { xs: 2, sm: 2.5 },
                  borderRadius: 2,
                  position: { md: 'sticky' },
                  top: { md: 24 },
                }}
              >
                <Typography variant="h6" fontWeight={800} mb={0.5}>
                  Novo Pedido ({totalDraftUnits} {totalDraftUnits === 1 ? 'item' : 'itens'})
                </Typography>
                <Typography
                  variant="caption"
                  color="textSecondary"
                  display="block"
                  mb={2}
                >
                  Confira os itens e observações antes de enviar para a cozinha
                </Typography>

                <Divider sx={{ mb: 2 }} />

                {draftItems.length === 0 ? (
                  <Box py={3} textAlign="center">
                    <Typography variant="body2" color="textSecondary">
                      Nenhum item selecionado ainda. Escolha os produtos e toque
                      em <strong>Incluir</strong>.
                    </Typography>
                  </Box>
                ) : (
                  <Stack spacing={1.5} mb={2.5}>
                    {draftItems.map((item) => (
                      <Paper
                        key={item.key}
                        variant="outlined"
                        sx={{ p: 1.5, borderRadius: 1.5 }}
                      >
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                        >
                          <Typography variant="subtitle2" fontWeight={700}>
                            {item.product.name}
                          </Typography>
                          <Typography variant="subtitle2" fontWeight={800}>
                            {formatBRL(item.unitPrice * item.quantity)}
                          </Typography>
                        </Stack>

                        {item.addons.length > 0 ? (
                          <Stack
                            direction="row"
                            flexWrap="wrap"
                            gap={0.5}
                            mt={0.5}
                          >
                            {item.addons.map((addon) => (
                              <Chip
                                key={addon.id}
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={`+ ${addon.name}`}
                              />
                            ))}
                          </Stack>
                        ) : null}

                        {item.notes ? (
                          <Chip
                            size="small"
                            color="secondary"
                            variant="outlined"
                            label={`Obs: ${item.notes}`}
                            sx={{ mt: 0.5 }}
                          />
                        ) : null}

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mt={1}
                        >
                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={0.5}
                          >
                            <IconButton
                              size="small"
                              sx={{ width: 32, height: 32 }}
                              onClick={() =>
                                handleUpdateDraftQty(item.key, -1)
                              }
                            >
                              <IconMinus size={16} />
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
                              sx={{ width: 32, height: 32 }}
                              onClick={() => handleUpdateDraftQty(item.key, 1)}
                            >
                              <IconPlus size={16} />
                            </IconButton>
                          </Stack>

                          <IconButton
                            size="small"
                            color="error"
                            sx={{ width: 32, height: 32 }}
                            onClick={() => handleRemoveDraftItem(item.key)}
                          >
                            <IconTrash size={18} />
                          </IconButton>
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                )}

                <Divider sx={{ mb: 2 }} />

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={2}
                >
                  <Typography variant="subtitle1" fontWeight={700}>
                    Total deste lançamento:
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
                  sx={{ minHeight: 48, fontWeight: 700 }}
                >
                  {submitting ? 'Enviando Pedido...' : 'Enviar Pedido'}
                </Button>
              </Paper>
            </Grid>
          </Grid>

          {/* Barra Fixa Inferior no Mobile quando há itens no rascunho */}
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
                p: 1.5,
                borderTop: '2px solid',
                borderColor: 'primary.main',
                bgcolor: 'background.paper',
              }}
            >
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                spacing={1.5}
              >
                <Box
                  onClick={() =>
                    document
                      .getElementById('order-draft-summary')
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }
                  sx={{ cursor: 'pointer' }}
                >
                  <Typography variant="caption" color="textSecondary" display="block">
                    {totalDraftUnits} {totalDraftUnits === 1 ? 'item selecionado' : 'itens selecionados'} (ver)
                  </Typography>
                  <Typography variant="subtitle1" fontWeight={800} color="primary.main">
                    {formatBRL(draftSubtotal)}
                  </Typography>
                </Box>

                <Button
                  variant="contained"
                  color="success"
                  size="large"
                  startIcon={<IconSend size={18} />}
                  disabled={submitting}
                  onClick={handleSubmitOrder}
                  sx={{ minHeight: 46, fontWeight: 700, px: 2.5 }}
                >
                  {submitting ? 'Enviando...' : 'Enviar Pedido'}
                </Button>
              </Stack>
            </Paper>
          ) : null}
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default WaiterAddItems;
