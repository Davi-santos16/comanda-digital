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
import { useNavigate, useParams } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';
import { CategoryItem } from '../admin/Categories';
import { ProductItem } from '../admin/Products';
import { TabDetails } from './WaiterTabDetail';

interface DraftOrderItem {
  key: string;
  product: ProductItem;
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

  const [tab, setTab] = useState<TabDetails | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Estado local de quantidade e observação por card de produto antes de incluir
  const [cardQuantities, setCardQuantities] = useState<Record<string, number>>(
    {},
  );
  const [cardNotes, setCardNotes] = useState<Record<string, string>>({});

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

      if (categoriesRes.data.length > 0) {
        setSelectedCategoryId(categoriesRes.data[0].id);
      }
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

  const handleAddToDraft = (product: ProductItem) => {
    const quantity = getCardQty(product.id);
    const notes = getCardNote(product.id).trim();
    const key = `${product.id}::${notes.toLowerCase()}`;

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
          quantity,
          notes,
        },
      ];
    });

    // Reseta quantidade e observação do card após incluir
    setCardQuantities((prev) => ({ ...prev, [product.id]: 1 }));
    setCardNotes((prev) => ({ ...prev, [product.id]: '' }));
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
        })),
      });

      navigate(`/garcom/comanda/${id}`);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível enviar os itens para a comanda.',
      );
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
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );

  const tableTitle = tab
    ? `Mesa ${String(tab.table.number).padStart(2, '0')} — Adicionar Itens`
    : 'Adicionar Itens à Comanda';

  return (
    <PageContainer
      title={`${tableTitle} | Garçom`}
      description="Lançamento de Produtos por Aba com Quantidade e Observação"
    >
      <DashboardCard
        title={tableTitle}
        subtitle="Escolha os produtos por aba, informe a quantidade e observações (ex: sem cebola) e envie"
        action={
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconArrowLeft size={16} />}
            onClick={() => navigate(`/garcom/comanda/${id}`)}
          >
            Voltar à Comanda
          </Button>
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

          <Grid container spacing={3}>
            {/* Coluna Esquerda: Abas de Categorias e Produtos */}
            <Grid item xs={12} md={8}>
              <Paper variant="outlined" sx={{ mb: 2 }}>
                <Tabs
                  value={selectedCategoryId}
                  onChange={(_e, newValue: string) =>
                    setSelectedCategoryId(newValue)
                  }
                  variant="scrollable"
                  scrollButtons="auto"
                >
                  {categories.map((cat) => (
                    <Tab key={cat.id} value={cat.id} label={cat.name} />
                  ))}
                  <Tab value="ALL" label="Todos" />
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
                <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
                  <Typography color="textSecondary">
                    Nenhum produto disponível nesta aba.
                  </Typography>
                </Paper>
              ) : (
                <Grid container spacing={2}>
                  {filteredProducts.map((product) => {
                    const qty = getCardQty(product.id);
                    const note = getCardNote(product.id);

                    return (
                      <Grid item xs={12} sm={6} key={product.id}>
                        <Card variant="outlined" sx={{ height: '100%' }}>
                          <CardContent sx={{ p: 2 }}>
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="flex-start"
                              mb={1}
                            >
                              <Box>
                                <Typography
                                  variant="subtitle1"
                                  fontWeight={700}
                                >
                                  {product.name}
                                </Typography>
                                {product.description ? (
                                  <Typography
                                    variant="caption"
                                    color="textSecondary"
                                  >
                                    {product.description}
                                  </Typography>
                                ) : null}
                              </Box>
                              <Chip
                                size="small"
                                color="primary"
                                label={formatBRL(product.price)}
                                sx={{ fontWeight: 700 }}
                              />
                            </Stack>

                            <TextField
                              label="Observação (ex: sem cebola)"
                              size="small"
                              fullWidth
                              sx={{ my: 1.5 }}
                              value={note}
                              onChange={(e) =>
                                setCardNote(product.id, e.target.value)
                              }
                            />

                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              spacing={1}
                            >
                              <Stack
                                direction="row"
                                alignItems="center"
                                spacing={0.5}
                                sx={{
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  borderRadius: 1,
                                  px: 0.5,
                                }}
                              >
                                <IconButton
                                  size="small"
                                  onClick={() => setCardQty(product.id, qty - 1)}
                                >
                                  <IconMinus size={16} />
                                </IconButton>
                                <Typography
                                  variant="subtitle2"
                                  fontWeight={700}
                                  sx={{ minWidth: 24, textAlign: 'center' }}
                                >
                                  {qty}
                                </Typography>
                                <IconButton
                                  size="small"
                                  onClick={() => setCardQty(product.id, qty + 1)}
                                >
                                  <IconPlus size={16} />
                                </IconButton>
                              </Stack>

                              <Button
                                variant="contained"
                                color="primary"
                                size="small"
                                startIcon={<IconCheck size={16} />}
                                onClick={() => handleAddToDraft(product)}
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
            <Grid item xs={12} md={4}>
              <Paper
                variant="outlined"
                sx={{
                  p: 2.5,
                  position: 'sticky',
                  top: 24,
                }}
              >
                <Typography variant="h6" fontWeight={800} mb={1}>
                  Novo Pedido ({draftItems.length})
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
                  <Box py={4} textAlign="center">
                    <Typography variant="body2" color="textSecondary">
                      Nenhum item selecionado ainda. Escolha os produtos ao lado
                      e clique em <strong>Incluir</strong>.
                    </Typography>
                  </Box>
                ) : (
                  <Stack spacing={1.5} mb={2.5}>
                    {draftItems.map((item) => (
                      <Paper
                        key={item.key}
                        variant="outlined"
                        sx={{ p: 1.5 }}
                      >
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                        >
                          <Typography variant="subtitle2" fontWeight={700}>
                            {item.product.name}
                          </Typography>
                          <Typography variant="subtitle2" fontWeight={700}>
                            {formatBRL(item.product.price * item.quantity)}
                          </Typography>
                        </Stack>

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
                              onClick={() =>
                                handleUpdateDraftQty(item.key, -1)
                              }
                            >
                              <IconMinus size={14} />
                            </IconButton>
                            <Typography variant="body2" fontWeight={700}>
                              {item.quantity}x
                            </Typography>
                            <IconButton
                              size="small"
                              onClick={() => handleUpdateDraftQty(item.key, 1)}
                            >
                              <IconPlus size={14} />
                            </IconButton>
                          </Stack>

                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleRemoveDraftItem(item.key)}
                          >
                            <IconTrash size={16} />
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
                >
                  {submitting ? 'Enviando Pedido...' : 'Enviar Pedido'}
                </Button>
              </Paper>
            </Grid>
          </Grid>
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default WaiterAddItems;
