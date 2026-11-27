import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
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
import { IconEdit, IconPlus, IconTrash } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import TableFilterBar from 'src/components/shared/TableFilterBar';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import axiosServices from 'src/utils/axios';
import { CategoryItem } from './Categories';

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

  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(
    null,
  );
  const [editName, setEditName] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editKitchenRouting, setEditKitchenRouting] =
    useState<KitchenRoutingOption>('INHERIT');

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

  const handleCreateProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !categoryId || !price) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      await axiosServices.post('/products', {
        name: name.trim(),
        categoryId,
        price: Number(price.replace(',', '.')),
        description: description.trim() || null,
        available: true,
        sendToKitchen: fromKitchenOption(kitchenRouting),
      });

      setName('');
      setPrice('');
      setDescription('');
      setKitchenRouting('INHERIT');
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

                    return (
                      <TableRow key={product.id}>
                        <TableCell>
                          <Typography fontWeight={600}>{product.name}</Typography>
                          {product.description ? (
                            <Typography variant="caption" color="textSecondary">
                              {product.description}
                            </Typography>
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
                            {product.price.toLocaleString('pt-BR', {
                              style: 'currency',
                              currency: 'BRL',
                            })}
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
                          <Tooltip title="Editar produto / preço">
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
            maxWidth="xs"
          >
            <DialogTitle>Editar Produto e Preço</DialogTitle>
            <DialogContent>
              <Stack spacing={2} mt={1}>
                <TextField
                  label="Nome do Produto"
                  fullWidth
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
                <FormControl fullWidth>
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
                <FormControl fullWidth>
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
                  label="Preço (R$)"
                  type="number"
                  inputProps={{ step: '0.01', min: '0.01' }}
                  fullWidth
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                />
                <TextField
                  label="Descrição"
                  fullWidth
                  multiline
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </Stack>
            </DialogContent>
            <DialogActions>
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
