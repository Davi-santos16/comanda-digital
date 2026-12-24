import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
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
import {
  IconBolt,
  IconChefHat,
  IconEdit,
  IconEyeOff,
  IconListDetails,
  IconPhoto,
  IconPlus,
  IconStarFilled,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import TableFilterBar from 'src/components/shared/TableFilterBar';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import axiosServices from 'src/utils/axios';
import {
  getOptimizedCloudinaryUrl,
  prepareImageForUpload,
} from 'src/utils/imageUpload';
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
  imageUrl?: string | null;
  available: boolean;
  sendToKitchen: boolean | null;
  showInMenu?: boolean;
  featured?: boolean;
  sortOrder?: number;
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
  const [showInMenu, setShowInMenu] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [createImageFile, setCreateImageFile] = useState<File | null>(null);
  const [createImagePreview, setCreateImagePreview] = useState<string | null>(
    null,
  );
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
  const [editShowInMenu, setEditShowInMenu] = useState(true);
  const [editFeatured, setEditFeatured] = useState(false);
  const [editAddons, setEditAddons] = useState<EditableAddonRow[]>([]);
  const [uploadingEditImage, setUploadingEditImage] = useState(false);
  const [modalErrorMessage, setModalErrorMessage] = useState<string | null>(
    null,
  );
  const [nextAddonKey, setNextAddonKey] = useState(1);

  const createFileInputRef = useRef<HTMLInputElement | null>(null);
  const editFileInputRef = useRef<HTMLInputElement | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (createImagePreview) {
        URL.revokeObjectURL(createImagePreview);
      }
    };
  }, [createImagePreview]);

  const clearCreateImage = () => {
    if (createImagePreview) {
      URL.revokeObjectURL(createImagePreview);
    }
    setCreateImageFile(null);
    setCreateImagePreview(null);
    if (createFileInputRef.current) {
      createFileInputRef.current.value = '';
    }
  };

  const handleSelectCreateImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (createImagePreview) {
      URL.revokeObjectURL(createImagePreview);
    }
    setCreateImageFile(file);
    setCreateImagePreview(URL.createObjectURL(file));
  };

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
      const createRes = await axiosServices.post<ProductItem>('/products', {
        name: name.trim(),
        categoryId,
        price: Number(price.replace(',', '.')),
        description: description.trim() || null,
        available: true,
        sendToKitchen: fromKitchenOption(kitchenRouting),
        showInMenu,
        featured,
        ...(addonsPayload.length > 0 ? { addons: addonsPayload } : {}),
      });

      let imageWarning: string | null = null;
      if (createImageFile) {
        try {
          const prepared = await prepareImageForUpload(createImageFile, {
            maxDimension: 1000,
          });
          const formData = new FormData();
          formData.append('file', prepared);
          await axiosServices.post<ProductItem>(
            `/products/${createRes.data.id}/image`,
            formData,
          );
        } catch (imgErr) {
          const apiImgError = imgErr as { message?: string };
          imageWarning =
            apiImgError?.message ||
            'Produto salvo, mas não foi possível enviar a foto agora.';
        }
      }

      setName('');
      setPrice('');
      setDescription('');
      setKitchenRouting('INHERIT');
      setShowInMenu(true);
      setFeatured(false);
      clearCreateImage();
      setCreateAddons([]);
      setShowCreateAddons(false);

      if (imageWarning) {
        setSuccessMessage('Produto cadastrado!');
        setErrorMessage(`Foto não enviada: ${imageWarning}`);
      } else {
        setSuccessMessage('Produto cadastrado com sucesso!');
      }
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

  const handleQuickChangeDestination = async (
    product: ProductItem,
    nextOption: KitchenRoutingOption,
  ) => {
    setErrorMessage(null);
    try {
      const response = await axiosServices.put<ProductItem>(
        `/products/${product.id}`,
        {
          sendToKitchen: fromKitchenOption(nextOption),
        },
      );
      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? response.data : item)),
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          'Erro ao alterar o destino de preparo do produto.',
      );
    }
  };

  const handleOpenEdit = (product: ProductItem) => {
    setModalErrorMessage(null);
    setEditingProduct(product);
    setEditName(product.name);
    setEditCategoryId(product.categoryId);
    setEditPrice(String(product.price));
    setEditDescription(product.description || '');
    setEditKitchenRouting(toKitchenOption(product.sendToKitchen));
    setEditShowInMenu(product.showInMenu ?? true);
    setEditFeatured(product.featured ?? false);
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

  const handleUploadEditImage = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file || !editingProduct) return;

    setModalErrorMessage(null);
    setUploadingEditImage(true);
    try {
      const prepared = await prepareImageForUpload(file, {
        maxDimension: 1000,
      });
      const formData = new FormData();
      formData.append('file', prepared);

      const response = await axiosServices.post<ProductItem>(
        `/products/${editingProduct.id}/image`,
        formData,
      );
      setEditingProduct(response.data);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === response.data.id ? response.data : item,
        ),
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setModalErrorMessage(
        apiError?.message || 'Não foi possível enviar a foto do produto.',
      );
    } finally {
      setUploadingEditImage(false);
      if (editFileInputRef.current) {
        editFileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveEditImage = async () => {
    if (!editingProduct?.imageUrl) return;

    setModalErrorMessage(null);
    setUploadingEditImage(true);
    try {
      const response = await axiosServices.delete<ProductItem>(
        `/products/${editingProduct.id}/image`,
      );
      setEditingProduct(response.data);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === response.data.id ? response.data : item,
        ),
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setModalErrorMessage(
        apiError?.message || 'Não foi possível remover a foto do produto.',
      );
    } finally {
      setUploadingEditImage(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingProduct || !editName.trim() || !editCategoryId || !editPrice) {
      return;
    }

    setErrorMessage(null);
    setModalErrorMessage(null);
    try {
      await axiosServices.put(`/products/${editingProduct.id}`, {
        name: editName.trim(),
        categoryId: editCategoryId,
        price: Number(editPrice.replace(',', '.')),
        description: editDescription.trim() || null,
        sendToKitchen: fromKitchenOption(editKitchenRouting),
        showInMenu: editShowInMenu,
        featured: editFeatured,
        addons: parseAddonRowsPayload(editAddons),
      });
      setEditingProduct(null);
      setSuccessMessage('Produto atualizado com sucesso!');
      await fetchData();
    } catch (err) {
      const apiError = err as { message?: string };
      setModalErrorMessage(apiError?.message || 'Erro ao atualizar produto.');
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

  const selectedCreateCategory = useMemo(
    () => categories.find((cat) => cat.id === categoryId) ?? null,
    [categories, categoryId],
  );
  const selectedEditCategory = useMemo(
    () => categories.find((cat) => cat.id === editCategoryId) ?? null,
    [categories, editCategoryId],
  );

  const destinationSummary = useMemo(() => {
    let kitchenCount = 0;
    let directCount = 0;
    for (const product of products) {
      const goesToKitchen =
        product.sendToKitchen ?? product.category?.sendToKitchen ?? true;
      if (goesToKitchen) kitchenCount += 1;
      else directCount += 1;
    }
    return { kitchenCount, directCount };
  }, [products]);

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
                    <MenuItem value="INHERIT">
                      Seguir Categoria
                      {selectedCreateCategory
                        ? ` (${selectedCreateCategory.sendToKitchen ? 'Cozinha' : 'Direto'})`
                        : ''}
                    </MenuItem>
                    <MenuItem value="KITCHEN">Vai p/ Cozinha (KDS)</MenuItem>
                    <MenuItem value="DIRECT">Sem Cozinha (Direto)</MenuItem>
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
              <input
                ref={createFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={handleSelectCreateImage}
              />
              <Stack
                direction="row"
                spacing={1.5}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<IconUpload size={15} />}
                  onClick={() => createFileInputRef.current?.click()}
                >
                  {createImageFile ? 'Trocar foto' : 'Adicionar foto'}
                </Button>

                {createImagePreview ? (
                  <Stack
                    direction="row"
                    spacing={0.75}
                    alignItems="center"
                    sx={{
                      px: 1,
                      py: 0.4,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'background.default',
                    }}
                  >
                    <Box
                      component="img"
                      src={createImagePreview}
                      alt="Prévia da foto"
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: 1,
                        objectFit: 'cover',
                      }}
                    />
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      noWrap
                      sx={{ maxWidth: 140 }}
                    >
                      {createImageFile?.name}
                    </Typography>
                    <IconButton
                      size="small"
                      aria-label="Remover foto selecionada"
                      onClick={clearCreateImage}
                      sx={{ p: 0.25 }}
                    >
                      <IconX size={14} />
                    </IconButton>
                  </Stack>
                ) : null}

                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={showInMenu}
                      color="success"
                      onChange={(e) => setShowInMenu(e.target.checked)}
                    />
                  }
                  label={
                    <Typography variant="caption" fontWeight={600}>
                      No cardápio digital
                    </Typography>
                  }
                  sx={{ mr: 0 }}
                />

                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={featured}
                      color="warning"
                      onChange={(e) => setFeatured(e.target.checked)}
                    />
                  }
                  label={
                    <Typography variant="caption" fontWeight={600}>
                      Destaque
                    </Typography>
                  }
                  sx={{ mr: 0 }}
                />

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
                    ? 'Ocultar adicionais'
                    : `Adicionais (${createAddons.filter((a) => a.name.trim()).length})`}
                </Button>
              </Stack>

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
            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
            <Chip
              size="small"
              icon={<IconChefHat size={14} />}
              color={destinationFilter === 'KITCHEN' ? 'warning' : 'default'}
              variant={destinationFilter === 'KITCHEN' ? 'filled' : 'outlined'}
              label={`Vão p/ Cozinha (${destinationSummary.kitchenCount})`}
              onClick={() =>
                setDestinationFilter((prev) =>
                  prev === 'KITCHEN' ? 'ALL' : 'KITCHEN',
                )
              }
              sx={{ fontWeight: 700 }}
            />
            <Chip
              size="small"
              icon={<IconBolt size={14} />}
              color={destinationFilter === 'DIRECT' ? 'info' : 'default'}
              variant={destinationFilter === 'DIRECT' ? 'filled' : 'outlined'}
              label={`Sem Cozinha / Direto (${destinationSummary.directCount})`}
              onClick={() =>
                setDestinationFilter((prev) =>
                  prev === 'DIRECT' ? 'ALL' : 'DIRECT',
                )
              }
              sx={{ fontWeight: 700 }}
            />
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
                    const productAddons = product.addons ?? [];
                    const thumbUrl = getOptimizedCloudinaryUrl(
                      product.imageUrl,
                      { width: 120, height: 120, crop: 'fill' },
                    );

                    return (
                      <TableRow key={product.id}>
                        <TableCell>
                          <Stack
                            direction="row"
                            spacing={1.5}
                            alignItems="flex-start"
                          >
                            <Tooltip
                              title={
                                thumbUrl
                                  ? 'Clique para editar foto do produto'
                                  : 'Clique para adicionar foto'
                              }
                            >
                              <Box
                                onClick={() => handleOpenEdit(product)}
                                sx={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: 1.5,
                                  flexShrink: 0,
                                  overflow: 'hidden',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  border: '1px solid',
                                  borderColor: thumbUrl ? 'divider' : 'divider',
                                  borderStyle: thumbUrl ? 'solid' : 'dashed',
                                  bgcolor: 'background.default',
                                  color: 'text.disabled',
                                  '&:hover': {
                                    borderColor: 'primary.main',
                                    color: 'primary.main',
                                  },
                                }}
                              >
                                {thumbUrl ? (
                                  <Box
                                    component="img"
                                    src={thumbUrl}
                                    alt={product.name}
                                    loading="lazy"
                                    sx={{
                                      width: '100%',
                                      height: '100%',
                                      objectFit: 'cover',
                                      display: 'block',
                                    }}
                                  />
                                ) : (
                                  <IconPhoto size={20} />
                                )}
                              </Box>
                            </Tooltip>

                            <Box sx={{ minWidth: 0 }}>
                              <Stack
                                direction="row"
                                spacing={0.75}
                                alignItems="center"
                                flexWrap="wrap"
                                useFlexGap
                              >
                                <Typography fontWeight={600}>
                                  {product.name}
                                </Typography>
                                {product.featured ? (
                                  <Chip
                                    size="small"
                                    color="warning"
                                    icon={<IconStarFilled size={12} />}
                                    label="Destaque"
                                    sx={{
                                      height: 20,
                                      fontSize: '0.68rem',
                                      fontWeight: 700,
                                    }}
                                  />
                                ) : null}
                                {product.showInMenu === false ? (
                                  <Chip
                                    size="small"
                                    variant="outlined"
                                    icon={<IconEyeOff size={12} />}
                                    label="Oculto no cardápio"
                                    sx={{
                                      height: 20,
                                      fontSize: '0.68rem',
                                    }}
                                  />
                                ) : null}
                              </Stack>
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
                            </Box>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={product.category?.name || 'Sem categoria'}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Stack
                            spacing={0.5}
                            alignItems="center"
                            justifyContent="center"
                          >
                            <Select
                              size="small"
                              value={toKitchenOption(product.sendToKitchen)}
                              onChange={(e) =>
                                void handleQuickChangeDestination(
                                  product,
                                  e.target.value as KitchenRoutingOption,
                                )
                              }
                              sx={{
                                minWidth: 162,
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                '& .MuiSelect-select': {
                                  py: 0.5,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 0.5,
                                },
                                borderColor: effectiveSendToKitchen
                                  ? 'warning.main'
                                  : 'info.main',
                                color: effectiveSendToKitchen
                                  ? 'warning.dark'
                                  : 'info.dark',
                              }}
                              renderValue={(selectedValue) => (
                                <Stack
                                  direction="row"
                                  spacing={0.5}
                                  alignItems="center"
                                >
                                  {effectiveSendToKitchen ? (
                                    <IconChefHat size={14} />
                                  ) : (
                                    <IconBolt size={14} />
                                  )}
                                  <span>
                                    {effectiveSendToKitchen
                                      ? 'Cozinha'
                                      : 'Sem Cozinha'}
                                    {selectedValue === 'INHERIT'
                                      ? ' (Cat.)'
                                      : ' (Fixo)'}
                                  </span>
                                </Stack>
                              )}
                            >
                              <MenuItem value="INHERIT">
                                Seguir categoria (
                                {product.category?.sendToKitchen
                                  ? 'Vai p/ Cozinha'
                                  : 'Sem Cozinha'}
                                )
                              </MenuItem>
                              <MenuItem value="KITCHEN">
                                Sempre vai p/ Cozinha (KDS)
                              </MenuItem>
                              <MenuItem value="DIRECT">
                                Nunca vai (Entrega Direta)
                              </MenuItem>
                            </Select>
                          </Stack>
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
            onClose={() => !uploadingEditImage && setEditingProduct(null)}
            fullWidth
            maxWidth="sm"
          >
            <DialogTitle fontWeight={800}>
              Editar Produto, Foto e Adicionais
            </DialogTitle>
            <DialogContent dividers>
              <Stack spacing={2}>
                {modalErrorMessage ? (
                  <Alert
                    severity="error"
                    onClose={() => setModalErrorMessage(null)}
                  >
                    {modalErrorMessage}
                  </Alert>
                ) : null}

                {/* Foto do Produto */}
                <Paper
                  variant="outlined"
                  sx={{ p: 1.5, borderRadius: 2, bgcolor: 'background.default' }}
                >
                  <input
                    ref={editFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={handleUploadEditImage}
                  />
                  <Stack
                    direction="row"
                    spacing={2}
                    alignItems="center"
                  >
                    <Box
                      sx={{
                        width: 80,
                        height: 80,
                        borderRadius: 2,
                        flexShrink: 0,
                        overflow: 'hidden',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid',
                        borderColor: 'divider',
                        bgcolor: 'background.paper',
                        color: 'text.disabled',
                      }}
                    >
                      {uploadingEditImage ? (
                        <CircularProgress size={26} />
                      ) : editingProduct?.imageUrl ? (
                        <Box
                          component="img"
                          src={
                            getOptimizedCloudinaryUrl(editingProduct.imageUrl, {
                              width: 240,
                              height: 240,
                              crop: 'fill',
                            }) ?? editingProduct.imageUrl
                          }
                          alt={editingProduct.name}
                          sx={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block',
                          }}
                        />
                      ) : (
                        <IconPhoto size={30} />
                      )}
                    </Box>

                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="subtitle2" fontWeight={700}>
                        Foto no Cardápio Digital
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                        mb={1}
                      >
                        JPG, PNG ou WebP · otimizada automaticamente (máx. 3 MB)
                      </Typography>
                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        <Button
                          size="small"
                          variant="contained"
                          disabled={uploadingEditImage}
                          startIcon={<IconUpload size={15} />}
                          onClick={() => editFileInputRef.current?.click()}
                        >
                          {uploadingEditImage
                            ? 'Enviando...'
                            : editingProduct?.imageUrl
                              ? 'Trocar foto'
                              : 'Enviar foto'}
                        </Button>
                        {editingProduct?.imageUrl ? (
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            disabled={uploadingEditImage}
                            startIcon={<IconTrash size={15} />}
                            onClick={handleRemoveEditImage}
                          >
                            Remover
                          </Button>
                        ) : null}
                      </Stack>
                    </Box>
                  </Stack>
                </Paper>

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
                      {selectedEditCategory
                        ? ` (${selectedEditCategory.sendToKitchen ? 'Vai p/ Cozinha' : 'Sem Cozinha / Direto'})`
                        : ''}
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

                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1.5}
                >
                  <FormControlLabel
                    control={
                      <Switch
                        checked={editShowInMenu}
                        color="success"
                        onChange={(e) => setEditShowInMenu(e.target.checked)}
                      />
                    }
                    label="Exibir no Cardápio Digital"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={editFeatured}
                        color="warning"
                        onChange={(e) => setEditFeatured(e.target.checked)}
                      />
                    }
                    label="Destacar no topo"
                  />
                </Stack>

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
