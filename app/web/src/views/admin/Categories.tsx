import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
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
} from '@mui/material';
import { IconEdit, IconPlus, IconTrash } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';

export interface CategoryItem {
  id: string;
  name: string;
  sortOrder: number;
  active: boolean;
}

const SUGGESTED_CATEGORIES = ['Bebidas', 'Porções', 'Pratos'];

const Categories = () => {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [name, setName] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(
    null,
  );
  const [editName, setEditName] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('0');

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
        active: true,
      });
      setName('');
      setSortOrder('0');
      setSuccessMessage('Categoria criada com sucesso!');
      await fetchCategories();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao criar categoria.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickCreate = async (presetName: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await axiosServices.post('/categories', {
        name: presetName,
        sortOrder: categories.length + 1,
        active: true,
      });
      setSuccessMessage(`Categoria "${presetName}" adicionada!`);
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

  const handleOpenEdit = (category: CategoryItem) => {
    setEditingCategory(category);
    setEditName(category.name);
    setEditSortOrder(String(category.sortOrder));
  };

  const handleSaveEdit = async () => {
    if (!editingCategory || !editName.trim()) return;

    setErrorMessage(null);
    try {
      await axiosServices.put(`/categories/${editingCategory.id}`, {
        name: editName.trim(),
        sortOrder: Number(editSortOrder) || 0,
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

  return (
    <PageContainer
      title="Categorias | Admin"
      description="Gerenciamento de Categorias do Cardápio"
    >
      <DashboardCard
        title="Categorias do Cardápio"
        subtitle="Cadastre e organize categorias como Bebidas, Porções e Pratos"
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
                (c) => c.name.toLowerCase() === preset.toLowerCase(),
              );
              return (
                <Chip
                  key={preset}
                  label={`+ ${preset}`}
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
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Nome da Categoria (ex: Bebidas, Porções, Pratos)"
                  fullWidth
                  required
                  size="small"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
                <TextField
                  label="Ordem de Exibição"
                  type="number"
                  fullWidth
                  size="small"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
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

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Ordem</TableCell>
                  <TableCell>Nome</TableCell>
                  <TableCell align="center">Ativa</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {categories.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhuma categoria cadastrada.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  categories.map((category) => (
                    <TableRow key={category.id}>
                      <TableCell>{category.sortOrder}</TableCell>
                      <TableCell>
                        <Typography fontWeight={600}>{category.name}</Typography>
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
