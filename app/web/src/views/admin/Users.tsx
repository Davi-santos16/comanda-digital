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
import { IconEdit, IconKey, IconUserPlus } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import TableFilterBar from 'src/components/shared/TableFilterBar';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import axiosServices, { getStoredAuthUser } from 'src/utils/axios';

export type UserRole = 'ADMIN' | 'WAITER' | 'KITCHEN' | 'CASHIER';
type UserRoleFilter = 'ALL' | UserRole;
type UserStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

export interface StoreUserItem {
  id: string;
  name: string;
  email: string | null;
  pin: string | null;
  role: UserRole;
  active: boolean;
}

const ROLE_LABELS: Record<
  UserRole,
  { label: string; color: 'primary' | 'info' | 'warning' | 'secondary' }
> = {
  ADMIN: { label: 'Admin', color: 'primary' },
  WAITER: { label: 'Garçom', color: 'info' },
  KITCHEN: { label: 'Cozinha', color: 'warning' },
  CASHIER: { label: 'Caixa', color: 'secondary' },
};

const Users = () => {
  const currentUserId = getStoredAuthUser()?.id;
  const [users, setUsers] = useState<StoreUserItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>('ALL');

  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('WAITER');
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [editingUser, setEditingUser] = useState<StoreUserItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('WAITER');
  const [editPin, setEditPin] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      const response = await axiosServices.get<StoreUserItem[]>('/users');
      setUsers(response.data);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao carregar usuários.');
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleCreateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPin = pin.trim();

    if (!trimmedName) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (trimmedPin && trimmedPin.length !== 4) {
      setErrorMessage('O PIN deve conter exatamente 4 dígitos numéricos.');
      return;
    }

    if ((trimmedEmail && !password) || (!trimmedEmail && password)) {
      setErrorMessage(
        'Para acesso via e-mail, preencha o e-mail e a senha juntos.',
      );
      return;
    }

    if (!trimmedPin && !(trimmedEmail && password)) {
      setErrorMessage(
        'Informe um PIN de 4 dígitos e/ou e-mail com senha para o funcionário.',
      );
      return;
    }

    setLoading(true);

    try {
      await axiosServices.post('/users', {
        name: trimmedName,
        role,
        email: trimmedEmail || null,
        password: password || null,
        pin: trimmedPin || null,
      });

      setName('');
      setPin('');
      setEmail('');
      setPassword('');
      setSuccessMessage('Usuário cadastrado com sucesso!');
      await fetchUsers();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao cadastrar usuário.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEdit = (user: StoreUserItem) => {
    setErrorMessage(null);
    setEditingUser(user);
    setEditName(user.name);
    setEditRole(user.role);
    setEditPin(user.pin || '');
    setEditEmail(user.email || '');
    setEditPassword('');
  };

  const handleSaveEdit = async () => {
    if (!editingUser || !editName.trim()) return;

    const trimmedEmail = editEmail.trim();
    const trimmedPin = editPin.trim();

    setErrorMessage(null);

    if (trimmedPin && trimmedPin.length !== 4) {
      setErrorMessage('O PIN deve conter exatamente 4 dígitos numéricos.');
      return;
    }

    if (!trimmedPin && !trimmedEmail) {
      setErrorMessage(
        'O usuário precisa manter pelo menos um acesso ativo (PIN ou E-mail).',
      );
      return;
    }

    setSavingEdit(true);

    try {
      await axiosServices.put(`/users/${editingUser.id}`, {
        name: editName.trim(),
        role: editRole,
        email: trimmedEmail || null,
        pin: trimmedPin || null,
        ...(editPassword ? { password: editPassword } : {}),
      });

      setEditingUser(null);
      setSuccessMessage('Dados e credenciais do usuário atualizados!');
      await fetchUsers();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao atualizar usuário.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleUserStatus = async (user: StoreUserItem) => {
    setErrorMessage(null);
    try {
      const response = await axiosServices.patch<StoreUserItem>(
        `/users/${user.id}/status`,
        {
          active: !user.active,
        },
      );
      setUsers((prev) =>
        prev.map((item) => (item.id === user.id ? response.data : item)),
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao alterar status do usuário.',
      );
    }
  };

  const filteredUsers = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return users.filter((user) => {
      if (roleFilter !== 'ALL' && user.role !== roleFilter) {
        return false;
      }
      if (statusFilter === 'ACTIVE' && !user.active) {
        return false;
      }
      if (statusFilter === 'INACTIVE' && user.active) {
        return false;
      }
      if (!normalizedQuery) return true;

      return (
        user.name.toLowerCase().includes(normalizedQuery) ||
        (user.email ?? '').toLowerCase().includes(normalizedQuery) ||
        (user.pin ?? '').includes(normalizedQuery)
      );
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    roleFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const handleClearFilters = () => {
    setSearchQuery('');
    setRoleFilter('ALL');
    setStatusFilter('ALL');
  };

  const {
    page,
    rowsPerPage,
    paginatedItems,
    handleChangePage,
    handleChangeRowsPerPage,
  } = useClientTablePagination(filteredUsers, {
    initialRowsPerPage: 10,
    resetDeps: [searchQuery, roleFilter, statusFilter],
  });

  return (
    <PageContainer
      title="Usuários da Loja | Admin"
      description="Cadastro e Gerenciamento de Usuários da Loja"
    >
      <DashboardCard
        title="Usuários da Loja"
        subtitle="Cadastre equipe operacional (Garçom, Cozinha, Caixa) com PIN rápido de 4 dígitos e/ou e-mail e senha"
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

          <Box component="form" onSubmit={handleCreateUser} mb={4}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={3}>
                <TextField
                  label="Nome do Funcionário"
                  fullWidth
                  required
                  size="small"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={2}>
                <FormControl fullWidth size="small">
                  <InputLabel id="role-select-label">Perfil</InputLabel>
                  <Select
                    labelId="role-select-label"
                    label="Perfil"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                  >
                    <MenuItem value="WAITER">Garçom</MenuItem>
                    <MenuItem value="KITCHEN">Cozinha</MenuItem>
                    <MenuItem value="CASHIER">Caixa</MenuItem>
                    <MenuItem value="ADMIN">Admin</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={2}>
                <TextField
                  label="PIN Rápido (4 dígitos)"
                  placeholder="Ex: 1020"
                  fullWidth
                  size="small"
                  value={pin}
                  inputProps={{
                    maxLength: 4,
                    inputMode: 'numeric',
                  }}
                  onChange={(e) =>
                    setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                />
              </Grid>
              <Grid item xs={12} sm={2.5}>
                <TextField
                  label="E-mail (Opcional c/ PIN)"
                  type="email"
                  fullWidth
                  size="small"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={2.5}>
                <TextField
                  label="Senha (mín. 6 caracteres)"
                  type="password"
                  fullWidth
                  size="small"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Grid>
              <Grid item xs={12}>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  startIcon={<IconUserPlus size={18} />}
                  disabled={loading}
                >
                  Cadastrar Usuário
                </Button>
              </Grid>
            </Grid>
          </Box>

          <TableFilterBar
            searchPlaceholder="Buscar funcionário por nome, e-mail ou PIN..."
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
            totalCount={users.length}
            filteredCount={filteredUsers.length}
            itemLabelSingular="usuário"
            itemLabelPlural="usuários"
          >
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 155 } }}>
              <InputLabel id="users-role-filter-label">Perfil</InputLabel>
              <Select
                labelId="users-role-filter-label"
                label="Perfil"
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value as UserRoleFilter)
                }
              >
                <MenuItem value="ALL">Todos os perfis</MenuItem>
                <MenuItem value="ADMIN">Admin</MenuItem>
                <MenuItem value="WAITER">Garçom</MenuItem>
                <MenuItem value="KITCHEN">Cozinha</MenuItem>
                <MenuItem value="CASHIER">Caixa</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 150 } }}>
              <InputLabel id="users-status-filter-label">Status</InputLabel>
              <Select
                labelId="users-status-filter-label"
                label="Status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as UserStatusFilter)
                }
              >
                <MenuItem value="ALL">Todos</MenuItem>
                <MenuItem value="ACTIVE">Ativos</MenuItem>
                <MenuItem value="INACTIVE">Inativos</MenuItem>
              </Select>
            </FormControl>
          </TableFilterBar>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Nome</TableCell>
                  <TableCell>Perfil</TableCell>
                  <TableCell align="center">PIN Rápido</TableCell>
                  <TableCell>E-mail</TableCell>
                  <TableCell align="center">Ativo</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhum usuário encontrado.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedItems.map((user) => {
                    const roleInfo = ROLE_LABELS[user.role];
                    return (
                      <TableRow key={user.id}>
                        <TableCell>
                          <Typography fontWeight={600}>{user.name}</Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            color={roleInfo.color}
                            label={roleInfo.label}
                          />
                        </TableCell>
                        <TableCell align="center">
                          {user.pin ? (
                            <Chip
                              size="small"
                              variant="outlined"
                              color="primary"
                              icon={<IconKey size={14} />}
                              label={user.pin}
                              sx={{ fontWeight: 700, letterSpacing: '0.08em' }}
                            />
                          ) : (
                            <Typography variant="caption" color="textSecondary">
                              —
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{user.email || '—'}</TableCell>
                        <TableCell align="center">
                          <Switch
                            checked={user.active}
                            color="success"
                            onChange={() => handleToggleUserStatus(user)}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="Editar perfil / Redefinir senha ou PIN">
                            <IconButton
                              color="primary"
                              onClick={() => handleOpenEdit(user)}
                            >
                              <IconEdit size={18} />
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
            count={filteredUsers.length}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[10, 25, 50]}
            labelRowsPerPage="Usuários por página:"
          />

          <Dialog
            open={Boolean(editingUser)}
            onClose={savingEdit ? undefined : () => setEditingUser(null)}
            fullWidth
            maxWidth="xs"
          >
            <DialogTitle>Editar Usuário / Redefinir Acesso</DialogTitle>
            <DialogContent>
              <Stack spacing={2} mt={1}>
                <TextField
                  label="Nome do Funcionário"
                  fullWidth
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
                <FormControl
                  fullWidth
                  disabled={editingUser?.id === currentUserId}
                >
                  <InputLabel id="edit-user-role-label">Perfil</InputLabel>
                  <Select
                    labelId="edit-user-role-label"
                    label="Perfil"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                  >
                    <MenuItem value="WAITER">Garçom</MenuItem>
                    <MenuItem value="KITCHEN">Cozinha</MenuItem>
                    <MenuItem value="CASHIER">Caixa</MenuItem>
                    <MenuItem value="ADMIN">Admin</MenuItem>
                  </Select>
                </FormControl>
                <TextField
                  label="PIN Rápido (4 dígitos)"
                  placeholder="Deixe vazio se não usar PIN"
                  fullWidth
                  value={editPin}
                  inputProps={{
                    maxLength: 4,
                    inputMode: 'numeric',
                  }}
                  onChange={(e) =>
                    setEditPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                />
                <TextField
                  label="E-mail"
                  type="email"
                  placeholder="Deixe vazio se usar apenas PIN"
                  fullWidth
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
                <TextField
                  label="Nova Senha (opcional)"
                  type="password"
                  placeholder="Preencha apenas para trocar a senha"
                  fullWidth
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                />
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button
                disabled={savingEdit}
                onClick={() => setEditingUser(null)}
              >
                Cancelar
              </Button>
              <Button
                variant="contained"
                disabled={savingEdit || !editName.trim()}
                onClick={handleSaveEdit}
              >
                {savingEdit ? 'Salvando...' : 'Salvar Alterações'}
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default Users;
