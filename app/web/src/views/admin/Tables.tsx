import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  Paper,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconClock,
  IconLayersSubtract,
  IconPlus,
  IconReceipt2,
  IconRefresh,
  IconTrash,
  IconUser,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import { getStatusSurfaceStyle } from 'src/theme/tokens';
import axiosServices from 'src/utils/axios';

export interface ActiveTabSummary {
  id: string;
  status: 'OPEN' | 'CLOSING';
  subtotal: number;
  total: number;
  openedAt: string;
  openedByName: string | null;
  itemsCount: number;
}

export interface RestaurantTableItem {
  id: string;
  number: number;
  qrToken?: string;
  status: 'FREE' | 'OCCUPIED' | 'CLOSING';
  active: boolean;
  activeTab?: ActiveTabSummary | null;
}

interface BatchCreateResponse {
  createdCount: number;
  skippedCount: number;
  tables: RestaurantTableItem[];
}

const STATUS_STYLE: Record<
  RestaurantTableItem['status'],
  {
    label: string;
    chipColor: 'success' | 'warning' | 'error';
    tokenKey: 'tableFree' | 'tableOccupied' | 'tableClosing';
  }
> = {
  FREE: {
    label: 'Livre',
    chipColor: 'success',
    tokenKey: 'tableFree',
  },
  OCCUPIED: {
    label: 'Ocupada',
    chipColor: 'warning',
    tokenKey: 'tableOccupied',
  },
  CLOSING: {
    label: 'Pediu a Conta',
    chipColor: 'error',
    tokenKey: 'tableClosing',
  },
};

function formatDurationSince(openedAtIso: string, nowMs: number): string {
  const openedMs = new Date(openedAtIso).getTime();
  const diffMinutes = Math.max(0, Math.floor((nowMs - openedMs) / 60000));

  if (diffMinutes < 1) {
    return 'agora mesmo';
  }

  if (diffMinutes < 60) {
    return `${diffMinutes} min`;
  }

  const hours = Math.floor(diffMinutes / 60);
  const minutes = diffMinutes % 60;

  return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

const Tables = () => {
  const theme = useTheme();
  const freeSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.tableFree,
  );
  const occupiedSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.tableOccupied,
  );
  const closingSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.tableClosing,
  );
  const mutedSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.neutralMuted,
  );
  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [tableNumber, setTableNumber] = useState('');
  const [batchEndNumber, setBatchEndNumber] = useState('20');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | RestaurantTableItem['status']
  >('ALL');
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loadingSingle, setLoadingSingle] = useState(false);
  const [loadingBatch, setLoadingBatch] = useState(false);

  const fetchTables = useCallback(async () => {
    try {
      const response =
        await axiosServices.get<RestaurantTableItem[]>('/tables');
      setTables(response.data);
      setNowMs(Date.now());
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao carregar mapa de mesas.');
    }
  }, []);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  useRealtimeSync(['tables:updated', 'tabs:updated'], fetchTables);

  const hasActiveTabs = tables.some((table) => Boolean(table.activeTab));

  useEffect(() => {
    if (!hasActiveTabs) return undefined;
    const clockInterval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(clockInterval);
  }, [hasActiveTabs]);

  const handleCreateTable = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const num = Number(tableNumber);
    if (!num || num <= 0) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setLoadingSingle(true);

    try {
      await axiosServices.post('/tables', {
        number: num,
        active: true,
      });
      setTableNumber('');
      setSuccessMessage(`Mesa ${String(num).padStart(2, '0')} cadastrada!`);
      await fetchTables();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao cadastrar mesa.');
    } finally {
      setLoadingSingle(false);
    }
  };

  const handleBatchCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const endNum = Number(batchEndNumber);
    if (!endNum || endNum < 1) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setLoadingBatch(true);

    try {
      const response = await axiosServices.post<BatchCreateResponse>(
        '/tables/batch',
        {
          startNumber: 1,
          endNumber: endNum,
        },
      );
      setTables(response.data.tables);
      setSuccessMessage(
        `Lote concluído: ${response.data.createdCount} mesa(s) criada(s) (de 01 até ${String(endNum).padStart(2, '0')}).`,
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao gerar mesas em lote.');
    } finally {
      setLoadingBatch(false);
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
      setSuccessMessage('Mesa removida com sucesso.');
      await fetchTables();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao excluir mesa.');
    }
  };

  const activeTables = tables.filter((t) => t.active);
  const freeCount = activeTables.filter((t) => t.status === 'FREE').length;
  const occupiedCount = activeTables.filter(
    (t) => t.status === 'OCCUPIED',
  ).length;
  const closingCount = activeTables.filter(
    (t) => t.status === 'CLOSING',
  ).length;
  const openSaloonTotal = activeTables.reduce(
    (acc, t) => acc + (t.activeTab?.total || t.activeTab?.subtotal || 0),
    0,
  );

  const filteredTables =
    statusFilter === 'ALL'
      ? tables
      : tables.filter((t) => t.status === statusFilter);

  return (
    <PageContainer
      title="Mapa de Salão & Mesas | Admin"
      description="Mapa de Salão ao Vivo e Criação de Mesas em Lote"
    >
      <DashboardCard
        title="Mapa de Salão ao Vivo & Gestão de Mesas"
        subtitle="Acompanhe ocupação, valor parcial, tempo de permanência e cadastre mesas individualmente ou em lote"
        action={
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconRefresh size={16} />}
            onClick={fetchTables}
          >
            Atualizar Ao Vivo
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

          {successMessage ? (
            <Alert
              severity="success"
              sx={{ mb: 2 }}
              onClose={() => setSuccessMessage(null)}
            >
              {successMessage}
            </Alert>
          ) : null}

          {/* Resumo ao Vivo do Salão */}
          <Grid container spacing={2} mb={3}>
            <Grid item xs={6} sm={3}>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderColor: freeSurface.borderColor,
                  borderLeft: `5px solid ${freeSurface.accentColor}`,
                  bgcolor: freeSurface.backgroundColor,
                }}
              >
                <Typography variant="caption" color="textSecondary">
                  Mesas Livres (Verde)
                </Typography>
                <Typography variant="h4" fontWeight={700} color="success.main">
                  {freeCount}
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderColor: occupiedSurface.borderColor,
                  borderLeft: `5px solid ${occupiedSurface.accentColor}`,
                  bgcolor: occupiedSurface.backgroundColor,
                }}
              >
                <Typography variant="caption" color="textSecondary">
                  Mesas Ocupadas (Amarelo)
                </Typography>
                <Typography variant="h4" fontWeight={700} color="warning.main">
                  {occupiedCount}
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderColor: closingSurface.borderColor,
                  borderLeft: `5px solid ${closingSurface.accentColor}`,
                  bgcolor: closingSurface.backgroundColor,
                }}
              >
                <Typography variant="caption" color="textSecondary">
                  Pediu a Conta (Vermelho)
                </Typography>
                <Typography variant="h4" fontWeight={700} color="error.main">
                  {closingCount}
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderLeft: `5px solid ${theme.palette.primary.main}`,
                }}
              >
                <Typography variant="caption" color="textSecondary">
                  Total Parcial em Aberto
                </Typography>
                <Typography variant="h4" fontWeight={700} color="primary.main">
                  {formatBRL(openSaloonTotal)}
                </Typography>
              </Paper>
            </Grid>
          </Grid>

          {/* Cadastro Individual e Criação em Lote */}
          <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
            <Grid container spacing={3} alignItems="center">
              <Grid item xs={12} md={5}>
                <Box component="form" onSubmit={handleCreateTable}>
                  <Typography variant="subtitle2" fontWeight={700} mb={1}>
                    Cadastro Individual
                  </Typography>
                  <Stack direction="row" spacing={1.5}>
                    <TextField
                      label="Nº da Mesa (ex: 25)"
                      type="number"
                      inputProps={{ min: 1 }}
                      size="small"
                      fullWidth
                      required
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                    />
                    <Button
                      type="submit"
                      variant="contained"
                      color="primary"
                       sx={{ whiteSpace: 'nowrap', px: 2.5 }}
                      startIcon={<IconPlus size={18} />}
                      disabled={loadingSingle}
                    >
                      Adicionar
                    </Button>
                  </Stack>
                </Box>
              </Grid>

              <Grid item xs={12} md={7}>
                <Box component="form" onSubmit={handleBatchCreate}>
                  <Typography variant="subtitle2" fontWeight={700} mb={1}>
                    Criação em Lote (Gerar mesas de 01 até N)
                  </Typography>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    alignItems="center"
                  >
                    <TextField
                      label="Gerar da Mesa 01 até"
                      type="number"
                      inputProps={{ min: 1, max: 200 }}
                      size="small"
                      fullWidth
                      required
                      value={batchEndNumber}
                      onChange={(e) => setBatchEndNumber(e.target.value)}
                    />
                    <Button
                      type="submit"
                      variant="contained"
                      color="secondary"
                      sx={{ whiteSpace: 'nowrap', px: 3 }}
                      startIcon={<IconLayersSubtract size={18} />}
                      disabled={loadingBatch}
                    >
                      {loadingBatch
                        ? 'Gerando...'
                        : `Gerar 01 até ${String(Number(batchEndNumber) || 1).padStart(2, '0')}`}
                    </Button>
                  </Stack>
                </Box>
              </Grid>
            </Grid>
          </Paper>

          {/* Filtros de Status */}
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            mb={3}
          >
            <Chip
              label={`Todas (${tables.length})`}
              color={statusFilter === 'ALL' ? 'primary' : 'default'}
              onClick={() => setStatusFilter('ALL')}
            />
            <Chip
              label={`Livres (${freeCount})`}
              color={statusFilter === 'FREE' ? 'success' : 'default'}
              onClick={() => setStatusFilter('FREE')}
            />
            <Chip
              label={`Ocupadas (${occupiedCount})`}
              color={statusFilter === 'OCCUPIED' ? 'warning' : 'default'}
              onClick={() => setStatusFilter('OCCUPIED')}
            />
            <Chip
              label={`Pediu a Conta (${closingCount})`}
              color={statusFilter === 'CLOSING' ? 'error' : 'default'}
              onClick={() => setStatusFilter('CLOSING')}
            />
          </Stack>

          {/* Grid de Cards Coloridos do Salão */}
          {filteredTables.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
              <Typography color="textSecondary">
                Nenhuma mesa encontrada para o filtro selecionado. Use o botão
                de Criação em Lote acima para gerar suas mesas!
              </Typography>
            </Paper>
          ) : (
            <Grid container spacing={2.5}>
              {filteredTables.map((table) => {
                const style = STATUS_STYLE[table.status];
                const surface = table.active
                  ? getStatusSurfaceStyle(
                      theme,
                      theme.palette.operational[style.tokenKey],
                    )
                  : mutedSurface;
                const tab = table.activeTab;
                const partialValue = tab ? tab.total || tab.subtotal : 0;

                return (
                  <Grid item xs={12} sm={6} md={4} lg={3} key={table.id}>
                    <Card
                      variant="outlined"
                      sx={{
                        borderColor: surface.borderColor,
                        borderTop: `6px solid ${surface.accentColor}`,
                        bgcolor: surface.backgroundColor,
                        opacity: table.active ? 1 : 0.65,
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <CardContent sx={{ p: 2.5 }}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mb={1.5}
                        >
                          <Typography variant="h4" fontWeight={800}>
                            Mesa {String(table.number).padStart(2, '0')}
                          </Typography>
                          {table.active ? (
                            <Chip
                              size="small"
                              color={style.chipColor}
                              label={style.label}
                              sx={{ fontWeight: 700 }}
                            />
                          ) : (
                            <Chip size="small" label="Inativa" />
                          )}
                        </Stack>

                        <Divider sx={{ my: 1.5 }} />

                        {tab ? (
                          <Stack spacing={1}>
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                            >
                              <Stack
                                direction="row"
                                spacing={0.5}
                                alignItems="center"
                              >
                                <IconReceipt2 size={16} />
                                <Typography
                                  variant="caption"
                                  color="textSecondary"
                                >
                                  Parcial ({tab.itemsCount} itens):
                                </Typography>
                              </Stack>
                              <Typography
                                variant="subtitle1"
                                fontWeight={800}
                                color={
                                  table.status === 'CLOSING'
                                    ? 'error.main'
                                    : 'textPrimary'
                                }
                              >
                                {formatBRL(partialValue)}
                              </Typography>
                            </Stack>

                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                            >
                              <Stack
                                direction="row"
                                spacing={0.5}
                                alignItems="center"
                              >
                                <IconClock size={16} />
                                <Typography
                                  variant="caption"
                                  color="textSecondary"
                                >
                                  Permanência:
                                </Typography>
                              </Stack>
                              <Typography variant="caption" fontWeight={700}>
                                {formatDurationSince(tab.openedAt, nowMs)}
                              </Typography>
                            </Stack>

                            {tab.openedByName ? (
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                              >
                                <Stack
                                  direction="row"
                                  spacing={0.5}
                                  alignItems="center"
                                >
                                  <IconUser size={16} />
                                  <Typography
                                    variant="caption"
                                    color="textSecondary"
                                  >
                                    Garçom:
                                  </Typography>
                                </Stack>
                                <Typography variant="caption" fontWeight={600}>
                                  {tab.openedByName}
                                </Typography>
                              </Stack>
                            ) : null}
                          </Stack>
                        ) : (
                          <Box py={1.5}>
                            <Typography
                              variant="body2"
                              color="textSecondary"
                              align="center"
                            >
                              {table.active
                                ? 'Sem comanda aberta no momento'
                                : 'Mesa desativada pelo Admin'}
                            </Typography>
                          </Box>
                        )}

                        <Divider sx={{ mt: 2, mb: 1 }} />

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                        >
                          <FormControlLabel
                            control={
                              <Switch
                                size="small"
                                checked={table.active}
                                color="success"
                                onChange={() => handleToggleActive(table)}
                              />
                            }
                            label={
                              <Typography variant="caption">
                                {table.active ? 'Ativa' : 'Inativa'}
                              </Typography>
                            }
                          />
                          <Tooltip title="Excluir mesa">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleDeleteTable(table.id)}
                            >
                              <IconTrash size={17} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </CardContent>
                    </Card>
                  </Grid>
                );
              })}
            </Grid>
          )}
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default Tables;
