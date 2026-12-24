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
  FormControlLabel,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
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
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import TableFilterBar from 'src/components/shared/TableFilterBar';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import axiosServices from 'src/utils/axios';

export interface CategoryItem {
  id: string;
  name: string;
  sortOrder: number;
  sendToKitchen: boolean;
  showInMenu?: boolean;
  active: boolean;
}

type CategoryKitchenFilter = 'ALL' | 'KITCHEN' | 'DIRECT';
type CategoryStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

const SUGGESTED_CATEGORIES: { name: string; sendToKitchen: boolean }[] = [
  { name: 'Bebidas', sendToKitchen: false },
  { name: 'Porções', sendToKitchen: true },
  { name: 'Pratos', sendToKitchen: true },
];

const Categories = () => {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [kitchenFilter, setKitchenFilter] =
    useState<CategoryKitchenFilter>('ALL');
  const [statusFilter, setStatusFilter] =
    useState<CategoryStatusFilter>('ALL');

  const [name, setName] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [sendToKitchen, setSendToKitchen] = useState(true);
  const [showInMenu, setShowInMenu] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(
    null,
  );
  const [editName, setEditName] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('0');
  const [editSendToKitchen, setEditSendToKitchen] = useState(true);
  const [editShowInMenu, setEditShowInMenu] = useState(true);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await axiosServices.get<CategoryItem[]>('/categories');
      setCategories(response.data);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao carregar categorias.');
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      await axiosServices.post('/categories', {
        name: name.trim(),
        sortOrder: Number(sortOrder) || 0,
        sendToKitchen,
        showInMenu,
        active: true,
      });
      setName('');
      setSortOrder('0');
      setSendToKitchen(true);
      setShowInMenu(true);
      setSuccessMessage('Categoria criada com sucesso!');
      await fetchCategories();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao criar categoria.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickCreate = async (preset: {
    name: string;
    sendToKitchen: boolean;
  }) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await axiosServices.post('/categories', {
        name: preset.name,
        sortOrder: categories.length + 1,
        sendToKitchen: preset.sendToKitchen,
        showInMenu: true,
        active: true,
      });
      setSuccessMessage(`Categoria "${preset.name}" adicionada!`);
      await fetchCategories();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao criar categoria rápida.');
    }
  };

  const handleToggleActive = async (category: CategoryItem) => {
    setErrorMessage(null);
    try {
      await axiosServices.put(`/categories/${category.id}`, {
        active: !category.active,
      });
      await fetchCategories();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao alterar status.');
    }
  };

  const handleToggleSendToKitchen = async (category: CategoryItem) => {
    setErrorMessage(null);
    try {
      await axiosServices.put(`/categories/${category.id}`, {
        sendToKitchen: !category.sendToKitchen,
      });
      await fetchCategories();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao alterar envio para cozinha.',
      );
    }
  };

  const handleToggleShowInMenu = async (category: CategoryItem) => {
    setErrorMessage(null);
    const currentVisible = category.showInMenu ?? true;
    try {
      await axiosServices.put(`/categories/${category.id}`, {
        showInMenu: !currentVisible,
      });
      await fetchCategories();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao alterar exibição no cardápio digital.',
      );
    }
  };

  const handleOpenEdit = (category: CategoryItem) => {
    setEditingCategory(category);
    setEditName(category.name);
    setEditSortOrder(String(category.sortOrder));
    setEditSendToKitchen(category.sendToKitchen);
    setEditShowInMenu(category.showInMenu ?? true);
  };

  const handleSaveEdit = async () => {
    if (!editingCategory || !editName.trim()) return;

    setErrorMessage(null);
    try {
      await axiosServices.put(`/categories/${editingCategory.id}`, {
        name: editName.trim(),
        sortOrder: Number(editSortOrder) || 0,
        sendToKitchen: editSendToKitchen,
        showInMenu: editShowInMenu,
      });
      setEditingCategory(null);
      setSuccessMessage('Categoria atualizada com sucesso!');
      await fetchCategories();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao atualizar categoria.');
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMessage(null);
    try {
      await axiosServices.delete(`/categories/${id}`);
      setSuccessMessage('Categoria removida.');
      await fetchCategories();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível excluir a categoria.',
      );
    }
  };

  const kitchenCategoriesCount = useMemo(
    () => categories.filter((category) => category.sendToKitchen).length,
    [categories],
  );
  const directCategoriesCount = categories.length - kitchenCategoriesCount;

  const filteredCategories = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return categories.filter((category) => {
      if (kitchenFilter === 'KITCHEN' && !category.sendToKitchen) {
        return false;
      }
      if (kitchenFilter === 'DIRECT' && category.sendToKitchen) {
        return false;
      }
      if (statusFilter === 'ACTIVE' && !category.active) {
        return false;
      }
      if (statusFilter === 'INACTIVE' && category.active) {
        return false;
      }
      if (!normalizedQuery) return true;
      return category.name.toLowerCase().includes(normalizedQuery);
    });
  }, [categories, searchQuery, kitchenFilter, statusFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    kitchenFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const handleClearFilters = () => {
    setSearchQuery('');
    setKitchenFilter('ALL');
    setStatusFilter('ALL');
  };

  const {
    page,
    rowsPerPage,
    paginatedItems,
    handleChangePage,
    handleChangeRowsPerPage,
  } = useClientTablePagination(filteredCategories, {
    initialRowsPerPage: 10,
    resetDeps: [searchQuery, kitchenFilter, statusFilter],
  });

  return (
    <PageContainer
      title="Categorias | Admin"
      description="Gerenciamento de Categorias do Cardápio"
    >
      <DashboardCard
        title="Categorias do Cardápio"
        subtitle="Cadastre categorias e defina quais vão para a fila da Cozinha (KDS)"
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

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            mb={3}
          >
            <Typography variant="subtitle2" color="textSecondary">
              Cadastro rápido:
            </Typography>
            {SUGGESTED_CATEGORIES.map((preset) => {
              const alreadyExists = categories.some(
                (c) => c.name.toLowerCase() === preset.name.toLowerCase(),
              );
              return (
                <Chip
                  key={preset.name}
                  label={`+ ${preset.name}${preset.sendToKitchen ? '' : ' (Direto)'}`}
                  color="primary"
                  variant={alreadyExists ? 'filled' : 'outlined'}
                  disabled={alreadyExists}
                  onClick={() => handleQuickCreate(preset)}
                />
              );
            })}
          </Stack>

          <Box component="form" onSubmit={handleCreate} mb={4}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={3.5}>
                <TextField
                  label="Nome da Categoria (ex: Bebidas, Porções, Pratos)"
                  fullWidth
                  required
                  size="small"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={1.5}>
                <TextField
                  label="Ordem"
                  type="number"
                  fullWidth
                  size="small"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </Grid>
              <Grid item xs={6} sm={2.25}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={sendToKitchen}
                      color="warning"
                      onChange={(e) => setSendToKitchen(e.target.checked)}
                    />
                  }
                  label={
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      {sendToKitchen ? (
                        <IconChefHat size={15} />
                      ) : (
                        <IconBolt size={15} />
                      )}
                      <Typography variant="body2" fontWeight={700}>
                        {sendToKitchen ? 'Vai p/ Cozinha' : 'Sem Cozinha (Direto)'}
                      </Typography>
                    </Stack>
                  }
                />
              </Grid>
              <Grid item xs={6} sm={2.25}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={showInMenu}
                      color="success"
                      onChange={(e) => setShowInMenu(e.target.checked)}
                    />
                  }
                  label={
                    <Typography variant="body2" fontWeight={600}>
                      No cardápio
                    </Typography>
                  }
                />
              </Grid>
              <Grid item xs={12} sm={2.5}>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  fullWidth
                  startIcon={<IconPlus size={18} />}
                  disabled={loading}
                >
                  Criar Categoria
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
            mb={2}
          >
            <Chip
              size="small"
              icon={<IconChefHat size={15} />}
              color={kitchenFilter === 'KITCHEN' ? 'warning' : 'default'}
              variant={kitchenFilter === 'KITCHEN' ? 'filled' : 'outlined'}
              label={`Vão p/ Cozinha (${kitchenCategoriesCount})`}
              onClick={() =>
                setKitchenFilter((prev) =>
                  prev === 'KITCHEN' ? 'ALL' : 'KITCHEN',
                )
              }
              sx={{ fontWeight: 700 }}
            />
            <Chip
              size="small"
              icon={<IconBolt size={15} />}
              color={kitchenFilter === 'DIRECT' ? 'info' : 'default'}
              variant={kitchenFilter === 'DIRECT' ? 'filled' : 'outlined'}
              label={`Entrega Direta / Sem Cozinha (${directCategoriesCount})`}
              onClick={() =>
                setKitchenFilter((prev) =>
                  prev === 'DIRECT' ? 'ALL' : 'DIRECT',
                )
              }
              sx={{ fontWeight: 700 }}
            />
            <Typography variant="caption" color="textSecondary">
              Produtos herdam o destino da categoria (podendo sobrescrever
              individualmente em Produtos).
            </Typography>
          </Stack>

          <TableFilterBar
            searchPlaceholder="Buscar categoria por nome..."
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
            totalCount={categories.length}
            filteredCount={filteredCategories.length}
            itemLabelSingular="categoria"
            itemLabelPlural="categorias"
          >
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 170 } }}>
              <InputLabel id="categories-kitchen-filter-label">
                Destino (KDS)
              </InputLabel>
              <Select
                labelId="categories-kitchen-filter-label"
                label="Destino (KDS)"
                value={kitchenFilter}
                onChange={(e) =>
                  setKitchenFilter(e.target.value as CategoryKitchenFilter)
                }
              >
                <MenuItem value="ALL">Todos os destinos</MenuItem>
                <MenuItem value="KITCHEN">Cozinha (KDS)</MenuItem>
                <MenuItem value="DIRECT">Entrega Direta</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 150 } }}>
              <InputLabel id="categories-status-filter-label">
                Status
              </InputLabel>
              <Select
                labelId="categories-status-filter-label"
                label="Status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as CategoryStatusFilter)
                }
              >
                <MenuItem value="ALL">Todas</MenuItem>
                <MenuItem value="ACTIVE">Ativas</MenuItem>
                <MenuItem value="INACTIVE">Inativas</MenuItem>
              </Select>
            </FormControl>
          </TableFilterBar>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Ordem</TableCell>
                  <TableCell>Nome</TableCell>
                  <TableCell align="center">Vai p/ Cozinha (KDS)</TableCell>
                  <TableCell align="center">Cardápio Digital</TableCell>
                  <TableCell align="center">Ativa</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhuma categoria encontrada.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedItems.map((category) => (
                    <TableRow key={category.id}>
                      <TableCell>{category.sortOrder}</TableCell>
                      <TableCell>
                        <Typography fontWeight={600}>{category.name}</Typography>
                      </TableCell>
                      <TableCell align="center">
                        <Stack
                          direction="row"
                          spacing={0.75}
                          justifyContent="center"
                          alignItems="center"
                        >
                          <Switch
                            checked={category.sendToKitchen}
                            color="warning"
                            onChange={() => handleToggleSendToKitchen(category)}
                          />
                          <Chip
                            size="small"
                            icon={
                              category.sendToKitchen ? (
                                <IconChefHat size={14} />
                              ) : (
                                <IconBolt size={14} />
                              )
                            }
                            color={category.sendToKitchen ? 'warning' : 'info'}
                            variant={category.sendToKitchen ? 'filled' : 'outlined'}
                            label={
                              category.sendToKitchen
                                ? 'Vai p/ Cozinha'
                                : 'Sem Cozinha'
                            }
                            sx={{ fontWeight: 700 }}
                          />
                        </Stack>
                      </TableCell>
                      <TableCell align="center">
                        <Switch
                          checked={category.showInMenu ?? true}
                          color="primary"
                          onChange={() => handleToggleShowInMenu(category)}
                        />
                      </TableCell>
                      <TableCell align="center">
                        <Switch
                          checked={category.active}
                          color="success"
                          onChange={() => handleToggleActive(category)}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Editar">
                          <IconButton
                            color="primary"
                            onClick={() => handleOpenEdit(category)}
                          >
                            <IconEdit size={18} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Excluir">
                          <IconButton
                            color="error"
                            onClick={() => handleDelete(category.id)}
                          >
                            <IconTrash size={18} />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={filteredCategories.length}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[10, 25, 50]}
            labelRowsPerPage="Categorias por página:"
          />

          <Dialog
            open={Boolean(editingCategory)}
            onClose={() => setEditingCategory(null)}
            fullWidth
            maxWidth="xs"
          >
            <DialogTitle>Editar Categoria</DialogTitle>
            <DialogContent>
              <Stack spacing={2} mt={1}>
                <TextField
                  label="Nome da Categoria"
                  fullWidth
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
                <TextField
                  label="Ordem de Exibição"
                  type="number"
                  fullWidth
                  value={editSortOrder}
                  onChange={(e) => setEditSortOrder(e.target.value)}
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={editSendToKitchen}
                      color="primary"
                      onChange={(e) => setEditSendToKitchen(e.target.checked)}
                    />
                  }
                  label={
                    editSendToKitchen
                      ? 'Enviar pedidos desta categoria para a Cozinha (KDS)'
                      : 'Entrega direta (não entra na fila da Cozinha)'
                  }
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={editShowInMenu}
                      color="success"
                      onChange={(e) => setEditShowInMenu(e.target.checked)}
                    />
                  }
                  label="Exibir esta categoria no Cardápio Digital"
                />
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setEditingCategory(null)}>Cancelar</Button>
              <Button variant="contained" onClick={handleSaveEdit}>
                Salvar
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default Categories;
