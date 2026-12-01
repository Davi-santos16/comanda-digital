import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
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
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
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
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { IconEdit, IconListDetails, IconPlus, IconTrash } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import TableFilterBar from 'src/components/shared/TableFilterBar';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import axiosServices from 'src/utils/axios';
import { CategoryItem } from './Categories';

export interface ProductAddonItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  active: boolean;
}

export interface ProductItem {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  available: boolean;
  sendToKitchen: boolean | null;
  category?: {
    id: string;
    name: string;
    sendToKitchen: boolean;
  };
  addons?: ProductAddonItem[];
}

interface EditableAddonRow {
  key: number;
  id?: string;
  name: string;
  price: string;
  active: boolean;
}

type KitchenRoutingOption = 'INHERIT' | 'KITCHEN' | 'DIRECT';
type AvailabilityFilter = 'ALL' | 'AVAILABLE' | 'UNAVAILABLE';
type DestinationFilter = 'ALL' | 'KITCHEN' | 'DIRECT';

function toKitchenOption(value: boolean | null): KitchenRoutingOption {
  if (value === true) return 'KITCHEN';
  if (value === false) return 'DIRECT';
  return 'INHERIT';
}

function fromKitchenOption(option: KitchenRoutingOption): boolean | null {
  if (option === 'KITCHEN') return true;
  if (option === 'DIRECT') return false;
  return null;
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function parseAddonRowsPayload(rows: EditableAddonRow[]) {
  return rows
    .filter((row) => row.name.trim().length > 0)
    .map((row) => {
      const parsedPrice = Number(row.price.replace(',', '.'));
      return {
        ...(row.id ? { id: row.id } : {}),
        name: row.name.trim(),
        price: Number.isNaN(parsedPrice) || parsedPrice < 0 ? 0 : parsedPrice,
        active: row.active,
      };
    });
}

const Products = () => {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [filterCategoryId, setFilterCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>('ALL');
  const [destinationFilter, setDestinationFilter] =
    useState<DestinationFilter>('ALL');

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [kitchenRouting, setKitchenRouting] =
    useState<KitchenRoutingOption>('INHERIT');
  const [showCreateAddons, setShowCreateAddons] = useState(false);
  const [createAddons, setCreateAddons] = useState<EditableAddonRow[]>([]);

  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(
    null,
  );
  const [editName, setEditName] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editKitchenRouting, setEditKitchenRouting] =
    useState<KitchenRoutingOption>('INHERIT');
  const [editAddons, setEditAddons] = useState<EditableAddonRow[]>([]);
  const [nextAddonKey, setNextAddonKey] = useState(1);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [productsRes, categoriesRes] = await Promise.all([
        axiosServices.get<ProductItem[]>('/products'),
        axiosServices.get<CategoryItem[]>('/categories'),
      ]);
      setProducts(productsRes.data);
      setCategories(categoriesRes.data);
      if (!categoryId && categoriesRes.data.length > 0) {
        setCategoryId(categoriesRes.data[0].id);
      }
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao carregar produtos e categorias.',
      );
    }
  }, [categoryId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAddCreateAddonRow = () => {
    setCreateAddons((prev) => [
      ...prev,
      { key: nextAddonKey, name: '', price: '0', active: true },
    ]);
    setNextAddonKey((k) => k + 1);
  };

  const handleAddEditAddonRow = () => {
    setEditAddons((prev) => [
      ...prev,
      { key: nextAddonKey, name: '', price: '0', active: true },
    ]);
    setNextAddonKey((k) => k + 1);
  };

  const handleCreateProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !categoryId || !price) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      const addonsPayload = parseAddonRowsPayload(createAddons);
      await axiosServices.post('/products', {
        name: name.trim(),
        categoryId,
        price: Number(price.replace(',', '.')),
        description: description.trim() || null,
        available: true,
        sendToKitchen: fromKitchenOption(kitchenRouting),
        ...(addonsPayload.length > 0 ? { addons: addonsPayload } : {}),
      });

      setName('');
      setPrice('');
      setDescription('');
      setKitchenRouting('INHERIT');
      setCreateAddons([]);
      setShowCreateAddons(false);
      setSuccessMessage('Produto cadastrado com sucesso!');
      await fetchData();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao cadastrar produto.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAvailability = async (product: ProductItem) => {
    setErrorMessage(null);
    try {
      const response = await axiosServices.patch<ProductItem>(
        `/products/${product.id}/availability`,
        {
          available: !product.available,
        },
      );
      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? response.data : item)),
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao alterar disponibilidade do produto.',
      );
    }
  };

  const handleOpenEdit = (product: ProductItem) => {
    setEditingProduct(product);
    setEditName(product.name);
    setEditCategoryId(product.categoryId);
    setEditPrice(String(product.price));
    setEditDescription(product.description || '');
    setEditKitchenRouting(toKitchenOption(product.sendToKitchen));
    let keyCursor = nextAddonKey;
    setEditAddons(
      (product.addons ?? []).map((addon) => {
        const currentKey = keyCursor;
        keyCursor += 1;
        return {
          key: currentKey,
          id: addon.id,
          name: addon.name,
          price: String(addon.price),
          active: addon.active,
        };
      }),
    );
    setNextAddonKey(keyCursor);
  };

  const handleSaveEdit = async () => {
    if (!editingProduct || !editName.trim() || !editCategoryId || !editPrice) {
      return;
    }

    setErrorMessage(null);
    try {
      await axiosServices.put(`/products/${editingProduct.id}`, {
        name: editName.trim(),
        categoryId: editCategoryId,
        price: Number(editPrice.replace(',', '.')),
        description: editDescription.trim() || null,
        sendToKitchen: fromKitchenOption(editKitchenRouting),
        addons: parseAddonRowsPayload(editAddons),
      });
      setEditingProduct(null);
      setSuccessMessage('Produto atualizado com sucesso!');
      await fetchData();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao atualizar produto.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setErrorMessage(null);
    try {
      await axiosServices.delete(`/products/${id}`);
      setSuccessMessage('Produto removido.');
      await fetchData();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao excluir produto.');
    }
  };

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      if (
        filterCategoryId !== 'ALL' &&
        product.categoryId !== filterCategoryId
      ) {
        return false;
      }

      if (availabilityFilter === 'AVAILABLE' && !product.available) {
        return false;
      }
      if (availabilityFilter === 'UNAVAILABLE' && product.available) {
        return false;
      }

      const effectiveSendToKitchen =
        product.sendToKitchen ?? product.category?.sendToKitchen ?? true;

      if (destinationFilter === 'KITCHEN' && !effectiveSendToKitchen) {
        return false;
      }
      if (destinationFilter === 'DIRECT' && effectiveSendToKitchen) {
        return false;
      }

      if (!normalizedQuery) return true;

      return (
        product.name.toLowerCase().includes(normalizedQuery) ||
        (product.description ?? '').toLowerCase().includes(normalizedQuery) ||
        (product.category?.name ?? '').toLowerCase().includes(normalizedQuery)
      );
    });
  }, [
    products,
    filterCategoryId,
    searchQuery,
    availabilityFilter,
    destinationFilter,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    filterCategoryId !== 'ALL' ||
    availabilityFilter !== 'ALL' ||
    destinationFilter !== 'ALL';

  const handleClearFilters = () => {
    setSearchQuery('');
    setFilterCategoryId('ALL');
    setAvailabilityFilter('ALL');
    setDestinationFilter('ALL');
  };

  const {
    page,
    rowsPerPage,
    paginatedItems,
    handleChangePage,
    handleChangeRowsPerPage,
  } = useClientTablePagination(filteredProducts, {
    initialRowsPerPage: 10,
    resetDeps: [
      searchQuery,
      filterCategoryId,
      availabilityFilter,
      destinationFilter,
    ],
  });

  return (
    <PageContainer
      title="Produtos | Admin"
      description="Gerenciamento de Produtos, Preços e Disponibilidade"
    >
      <DashboardCard
        title="Produtos do Cardápio"
        subtitle="Crie produtos, altere preços, defina envio para cozinha e use o botão rápido Ativo / Esgotado"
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

          <Box component="form" onSubmit={handleCreateProduct} mb={4}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={3}>
                <TextField
                  label="Nome do Produto"
                  fullWidth
                  required
                  size="small"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={2.5}>
                <FormControl fullWidth size="small" required>
                  <InputLabel id="category-select-label">Categoria</InputLabel>
                  <Select
                    labelId="category-select-label"
                    label="Categoria"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                  >
                    {categories.map((cat) => (
                      <MenuItem key={cat.id} value={cat.id}>
                        {cat.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={1.5}>
                <TextField
                  label="Preço (R$)"
                  type="number"
                  inputProps={{ step: '0.01', min: '0.01' }}
                  fullWidth
                  required
                  size="small"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={2}>
                <FormControl fullWidth size="small">
                  <InputLabel id="kitchen-routing-label">Preparo</InputLabel>
                  <Select
                    labelId="kitchen-routing-label"
                    label="Preparo"
                    value={kitchenRouting}
                    onChange={(e) =>
                      setKitchenRouting(e.target.value as KitchenRoutingOption)
                    }
                  >
                    <MenuItem value="INHERIT">Seguir Categoria</MenuItem>
                    <MenuItem value="KITCHEN">Enviar p/ Cozinha</MenuItem>
                    <MenuItem value="DIRECT">Entrega Direta</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={1.5}>
                <TextField
                  label="Descrição"
                  fullWidth
                  size="small"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={1.5}>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  fullWidth
                  startIcon={<IconPlus size={18} />}
                  disabled={loading || categories.length === 0}
                >
                  Adicionar
                </Button>
              </Grid>
            </Grid>

            <Box mt={1.5}>
              <Button
                size="small"
                variant="text"
                startIcon={<IconListDetails size={16} />}
                onClick={() => {
                  const next = !showCreateAddons;
                  setShowCreateAddons(next);
                  if (next && createAddons.length === 0) {
                    handleAddCreateAddonRow();
                  }
                }}
              >
                {showCreateAddons
                  ? 'Ocultar adicionais do novo produto'
                  : `Configurar adicionais / complementos (${createAddons.filter((a) => a.name.trim()).length})`}
              </Button>

              <Collapse in={showCreateAddons}>
                <Paper
                  variant="outlined"
                  sx={{ p: 2, mt: 1, bgcolor: 'background.default' }}
                >
                  <Stack spacing={1.25}>
                    <Typography variant="caption" color="textSecondary">
                      Adicionais opcionais somados ao preço do item quando
                      selecionados (ex: Bacon R$ 5,00, Queijo Extra R$ 4,00 ou
                      Gelo e Limão R$ 0,00).
                    </Typography>
                    {createAddons.map((row) => (
                      <Stack
                        key={row.key}
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1}
                        alignItems={{ xs: 'stretch', sm: 'center' }}
                      >
                        <TextField
                          size="small"
                          label="Nome do adicional"
                          placeholder="Ex: Bacon Extra"
                          fullWidth
                          value={row.name}
                          onChange={(e) =>
                            setCreateAddons((prev) =>
                              prev.map((item) =>
                                item.key === row.key
                                  ? { ...item, name: e.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                        <TextField
                          size="small"
                          label="Valor (+ R$)"
                          type="number"
                          inputProps={{ step: '0.01', min: '0' }}
                          sx={{ width: { xs: '100%', sm: 150 } }}
                          value={row.price}
                          onChange={(e) =>
                            setCreateAddons((prev) =>
                              prev.map((item) =>
                                item.key === row.key
                                  ? { ...item, price: e.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() =>
                            setCreateAddons((prev) =>
                              prev.filter((item) => item.key !== row.key),
                            )
                          }
                        >
                          <IconTrash size={18} />
                        </IconButton>
                      </Stack>
                    ))}
                    <Box>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<IconPlus size={15} />}
                        onClick={handleAddCreateAddonRow}
                      >
                        Novo Adicional
                      </Button>
                    </Box>
                  </Stack>
                </Paper>
              </Collapse>
            </Box>
          </Box>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            mb={1.5}
          >
            <Chip
              label="Todas"
              color={filterCategoryId === 'ALL' ? 'primary' : 'default'}
              onClick={() => setFilterCategoryId('ALL')}
            />
            {categories.map((cat) => (
              <Chip
                key={cat.id}
                label={cat.name}
                color={filterCategoryId === cat.id ? 'primary' : 'default'}
                onClick={() => setFilterCategoryId(cat.id)}
              />
            ))}
          </Stack>

          <TableFilterBar
            searchPlaceholder="Buscar por nome, descrição ou categoria..."
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
            totalCount={products.length}
            filteredCount={filteredProducts.length}
            itemLabelSingular="produto"
            itemLabelPlural="produtos"
          >
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 165 } }}>
              <InputLabel id="products-availability-filter-label">
                Disponibilidade
              </InputLabel>
              <Select
                labelId="products-availability-filter-label"
                label="Disponibilidade"
                value={availabilityFilter}
                onChange={(e) =>
                  setAvailabilityFilter(e.target.value as AvailabilityFilter)
                }
              >
                <MenuItem value="ALL">Todos</MenuItem>
                <MenuItem value="AVAILABLE">Ativos</MenuItem>
                <MenuItem value="UNAVAILABLE">Esgotados</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 165 } }}>
              <InputLabel id="products-destination-filter-label">
                Destino
              </InputLabel>
              <Select
                labelId="products-destination-filter-label"
                label="Destino"
                value={destinationFilter}
                onChange={(e) =>
                  setDestinationFilter(e.target.value as DestinationFilter)
                }
              >
                <MenuItem value="ALL">Todos os destinos</MenuItem>
                <MenuItem value="KITCHEN">Cozinha (KDS)</MenuItem>
                <MenuItem value="DIRECT">Entrega Direta</MenuItem>
              </Select>
            </FormControl>
          </TableFilterBar>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Produto</TableCell>
                  <TableCell>Categoria</TableCell>
                  <TableCell align="center">Destino</TableCell>
                  <TableCell>Preço</TableCell>
                  <TableCell align="center">Disponibilidade (Rápido)</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhum produto encontrado.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedItems.map((product) => {
                    const effectiveSendToKitchen =
                      product.sendToKitchen ??
                      product.category?.sendToKitchen ??
                      true;
                    const isOverride = product.sendToKitchen !== null;
                    const productAddons = product.addons ?? [];

                    return (
                      <TableRow key={product.id}>
                        <TableCell>
                          <Typography fontWeight={600}>{product.name}</Typography>
                          {product.description ? (
                            <Typography
                              variant="caption"
                              color="textSecondary"
                              display="block"
                            >
                              {product.description}
                            </Typography>
                          ) : null}
                          {productAddons.length > 0 ? (
                            <Stack
                              direction="row"
                              spacing={0.5}
                              mt={0.5}
                              flexWrap="wrap"
                              useFlexGap
                            >
                              {productAddons.map((addon) => (
                                <Chip
                                  key={addon.id}
                                  size="small"
                                  color={addon.active ? 'info' : 'default'}
                                  variant="outlined"
                                  label={
                                    addon.price > 0
                                      ? `+ ${addon.name} (${formatBRL(addon.price)})`
                                      : `+ ${addon.name}`
                                  }
                                  sx={{
                                    height: 20,
                                    fontSize: '0.7rem',
                                    opacity: addon.active ? 1 : 0.55,
                                  }}
                                />
                              ))}
                            </Stack>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={product.category?.name || 'Sem categoria'}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Chip
                            size="small"
                            color={effectiveSendToKitchen ? 'warning' : 'default'}
                            variant={isOverride ? 'filled' : 'outlined'}
                            label={
                              effectiveSendToKitchen
                                ? isOverride
                                  ? 'Cozinha (Fixo)'
                                  : 'Cozinha'
                                : isOverride
                                  ? 'Direto (Fixo)'
                                  : 'Direto'
                            }
                            sx={{ fontWeight: 600 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Typography fontWeight={700}>
                            {formatBRL(product.price)}
                          </Typography>
                        </TableCell>
                        <TableCell align="center">
                          <Button
                            size="small"
                            variant="contained"
                            color={product.available ? 'success' : 'error'}
                            onClick={() => handleToggleAvailability(product)}
                          >
                            {product.available ? 'Ativo' : 'Esgotado'}
                          </Button>
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="Editar produto, preço e adicionais">
                            <IconButton
                              color="primary"
                              onClick={() => handleOpenEdit(product)}
                            >
                              <IconEdit size={18} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Excluir">
                            <IconButton
                              color="error"
                              onClick={() => handleDeleteProduct(product.id)}
                            >
                              <IconTrash size={18} />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={filteredProducts.length}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[10, 25, 50]}
            labelRowsPerPage="Produtos por página:"
          />

          <Dialog
            open={Boolean(editingProduct)}
            onClose={() => setEditingProduct(null)}
            fullWidth
            maxWidth="sm"
          >
            <DialogTitle fontWeight={800}>
              Editar Produto, Preço e Adicionais
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                <TextField
                  label="Nome do Produto"
                  fullWidth
                  size="small"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth size="small">
                      <InputLabel id="edit-category-label">Categoria</InputLabel>
                      <Select
                        labelId="edit-category-label"
                        label="Categoria"
                        value={editCategoryId}
                        onChange={(e) => setEditCategoryId(e.target.value)}
                      >
                        {categories.map((cat) => (
                          <MenuItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      label="Preço Base (R$)"
                      type="number"
                      size="small"
                      inputProps={{ step: '0.01', min: '0.01' }}
                      fullWidth
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                    />
                  </Grid>
                </Grid>

                <FormControl fullWidth size="small">
                  <InputLabel id="edit-kitchen-routing-label">
                    Destino do Preparo
                  </InputLabel>
                  <Select
                    labelId="edit-kitchen-routing-label"
                    label="Destino do Preparo"
                    value={editKitchenRouting}
                    onChange={(e) =>
                      setEditKitchenRouting(
                        e.target.value as KitchenRoutingOption,
                      )
                    }
                  >
                    <MenuItem value="INHERIT">
                      Seguir padrão da Categoria
                    </MenuItem>
                    <MenuItem value="KITCHEN">
                      Sempre enviar para Cozinha (KDS)
                    </MenuItem>
                    <MenuItem value="DIRECT">
                      Entrega Direta (não vai p/ Cozinha)
                    </MenuItem>
                  </Select>
                </FormControl>

                <TextField
                  label="Descrição"
                  fullWidth
                  size="small"
                  multiline
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />

                <Divider />

                <Box>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    mb={1}
                  >
                    <Typography variant="subtitle2" fontWeight={800}>
                      Adicionais / Complementos ({editAddons.length})
                    </Typography>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<IconPlus size={15} />}
                      onClick={handleAddEditAddonRow}
                    >
                      Adicionar Opção
                    </Button>
                  </Stack>

                  {editAddons.length === 0 ? (
                    <Typography variant="caption" color="textSecondary">
                      Nenhum adicional cadastrado para este produto.
                    </Typography>
                  ) : (
                    <Stack spacing={1.25}>
                      {editAddons.map((row) => (
                        <Paper
                          key={row.key}
                          variant="outlined"
                          sx={{ p: 1.25, bgcolor: 'background.default' }}
                        >
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1}
                            alignItems={{ xs: 'stretch', sm: 'center' }}
                          >
                            <TextField
                              size="small"
                              label="Nome do adicional"
                              placeholder="Ex: Bacon"
                              fullWidth
                              value={row.name}
                              onChange={(e) =>
                                setEditAddons((prev) =>
                                  prev.map((item) =>
                                    item.key === row.key
                                      ? { ...item, name: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                            <TextField
                              size="small"
                              label="Valor (+ R$)"
                              type="number"
                              inputProps={{ step: '0.01', min: '0' }}
                              sx={{ width: { xs: '100%', sm: 135 } }}
                              value={row.price}
                              onChange={(e) =>
                                setEditAddons((prev) =>
                                  prev.map((item) =>
                                    item.key === row.key
                                      ? { ...item, price: e.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                            <FormControlLabel
                              control={
                                <Switch
                                  size="small"
                                  checked={row.active}
                                  color="success"
                                  onChange={(e) =>
                                    setEditAddons((prev) =>
                                      prev.map((item) =>
                                        item.key === row.key
                                          ? { ...item, active: e.target.checked }
                                          : item,
                                      ),
                                    )
                                  }
                                />
                              }
                              label={
                                <Typography variant="caption">
                                  {row.active ? 'Ativo' : 'Pausado'}
                                </Typography>
                              }
                              sx={{ mr: 0 }}
                            />
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() =>
                                setEditAddons((prev) =>
                                  prev.filter((item) => item.key !== row.key),
                                )
                              }
                            >
                              <IconTrash size={17} />
                            </IconButton>
                          </Stack>
                        </Paper>
                      ))}
                    </Stack>
                  )}
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setEditingProduct(null)}>Cancelar</Button>
              <Button variant="contained" onClick={handleSaveEdit}>
                Salvar Alterações
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default Products;
