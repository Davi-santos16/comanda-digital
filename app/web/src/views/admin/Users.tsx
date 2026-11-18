import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { IconUserPlus } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';

export type UserRole = 'ADMIN' | 'WAITER' | 'KITCHEN' | 'CASHIER';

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
  const [users, setUsers] = useState<StoreUserItem[]>([]);
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('WAITER');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');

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
    if (!name.trim()) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      await axiosServices.post('/users', {
        name: name.trim(),
        role,
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(password ? { password } : {}),
        ...(pin.trim() ? { pin: pin.trim() } : {}),
      });

      setName('');
      setEmail('');
      setPassword('');
      setPin('');
      setSuccessMessage('Usuário cadastrado com sucesso!');
      await fetchUsers();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao cadastrar usuário.');
    } finally {
      setLoading(false);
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

  return (
    <PageContainer
      title="Usuários da Loja | Admin"
      description="Cadastro e Gerenciamento de Usuários da Loja"
    >
      <DashboardCard
        title="Usuários da Loja"
        subtitle="Cadastre Administradores (e-mail/senha) e equipe operacional (Garçom, Cozinha, Caixa com PIN de 4 dígitos)"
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
                  label="PIN (4 dígitos)"
                  fullWidth
                  size="small"
                  inputProps={{ maxLength: 4 }}
                  placeholder="Ex: 1234"
                  value={pin}
                  onChange={(e) =>
                    setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                />
              </Grid>
              <Grid item xs={12} sm={2}>
                <TextField
                  label="E-mail (Admin)"
                  type="email"
                  fullWidth
                  size="small"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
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

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Nome</TableCell>
                  <TableCell>Perfil</TableCell>
                  <TableCell>E-mail</TableCell>
                  <TableCell>PIN</TableCell>
                  <TableCell align="center">Ativo</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhum usuário encontrado.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => {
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
                        <TableCell>{user.email || '-'}</TableCell>
                        <TableCell>
                          {user.pin ? (
                            <Chip
                              size="small"
                              variant="outlined"
                              label={user.pin}
                            />
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell align="center">
                          <Switch
                            checked={user.active}
                            color="success"
                            onChange={() => handleToggleUserStatus(user)}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default Users;
