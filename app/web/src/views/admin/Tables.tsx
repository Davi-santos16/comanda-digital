import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  IconButton,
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
import { IconPlus, IconTrash } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';

export interface RestaurantTableItem {
  id: string;
  number: number;
  status: 'FREE' | 'OCCUPIED' | 'CLOSING';
  active: boolean;
}

const STATUS_MAP: Record<
  RestaurantTableItem['status'],
  { label: string; color: 'success' | 'warning' | 'error' }
> = {
  FREE: { label: 'Livre', color: 'success' },
  OCCUPIED: { label: 'Ocupada', color: 'warning' },
  CLOSING: { label: 'Fechando Conta', color: 'error' },
};

const Tables = () => {
  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [tableNumber, setTableNumber] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchTables = useCallback(async () => {
    try {
      const response =
        await axiosServices.get<RestaurantTableItem[]>('/tables');
      setTables(response.data);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao carregar mesas.');
    }
  }, []);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  const handleCreateTable = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const num = Number(tableNumber);
    if (!num || num <= 0) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      await axiosServices.post('/tables', {
        number: num,
        active: true,
      });
      setTableNumber('');
      setSuccessMessage(`Mesa ${num} cadastrada com sucesso!`);
      await fetchTables();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao cadastrar mesa.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async (table: RestaurantTableItem) => {
    setErrorMessage(null);
    try {
      const response = await axiosServices.patch<RestaurantTableItem>(
        `/tables/${table.id}/active`,
        {
          active: !table.active,
        },
      );
      setTables((prev) =>
        prev.map((item) => (item.id === table.id ? response.data : item)),
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível alterar o status da mesa.',
      );
    }
  };

  const handleDeleteTable = async (id: string) => {
    setErrorMessage(null);
    try {
      await axiosServices.delete(`/tables/${id}`);
      setSuccessMessage('Mesa removida.');
      await fetchTables();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao excluir mesa.');
    }
  };

  return (
    <PageContainer
      title="Mesas | Admin"
      description="Gerenciamento de Mesas Ativas da Loja"
    >
      <DashboardCard
        title="Mesas da Loja"
        subtitle="Cadastre a numeração das mesas e controle quais estão ativas no salão"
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

          <Box component="form" onSubmit={handleCreateTable} mb={4}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={4}>
                <TextField
                  label="Número da Mesa (ex: 1, 2, 10)"
                  type="number"
                  inputProps={{ min: 1 }}
                  fullWidth
                  required
                  size="small"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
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
                  Cadastrar Mesa
                </Button>
              </Grid>
            </Grid>
          </Box>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Número da Mesa</TableCell>
                  <TableCell>Status Atual</TableCell>
                  <TableCell align="center">Mesa Ativa</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {tables.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhuma mesa cadastrada.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  tables.map((table) => {
                    const statusInfo = STATUS_MAP[table.status];
                    return (
                      <TableRow key={table.id}>
                        <TableCell>
                          <Typography fontWeight={700} variant="h6">
                            Mesa {String(table.number).padStart(2, '0')}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            color={statusInfo.color}
                            label={statusInfo.label}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Switch
                            checked={table.active}
                            color="success"
                            onChange={() => handleToggleActive(table)}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="Excluir mesa">
                            <IconButton
                              color="error"
                              onClick={() => handleDeleteTable(table.id)}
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
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default Tables;
