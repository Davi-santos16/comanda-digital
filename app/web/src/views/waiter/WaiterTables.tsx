import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Divider,
  Grid,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import {
  IconClock,
  IconReceipt2,
  IconRefresh,
  IconToolsKitchen2,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';
import { RestaurantTableItem } from '../admin/Tables';

const TABLE_STATUS_CONFIG: Record<
  RestaurantTableItem['status'],
  {
    label: string;
    actionHint: string;
    chipColor: 'success' | 'warning' | 'error';
    borderColor: string;
    bgColor: string;
  }
> = {
  FREE: {
    label: 'Livre',
    actionHint: 'Toque para abrir comanda',
    chipColor: 'success',
    borderColor: '#2e7d32',
    bgColor: 'rgba(46, 125, 50, 0.08)',
  },
  OCCUPIED: {
    label: 'Ocupada',
    actionHint: 'Toque para ver / lançar itens',
    chipColor: 'warning',
    borderColor: '#ed6c02',
    bgColor: 'rgba(237, 108, 2, 0.10)',
  },
  CLOSING: {
    label: 'Fechando',
    actionHint: 'Pediu a conta (ver comanda)',
    chipColor: 'error',
    borderColor: '#d32f2f',
    bgColor: 'rgba(211, 47, 47, 0.10)',
  },
};

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatDuration(openedAtIso: string, nowMs: number): string {
  const diffMin = Math.max(
    0,
    Math.floor((nowMs - new Date(openedAtIso).getTime()) / 60000),
  );
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const WaiterTables = () => {
  const navigate = useNavigate();
  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | RestaurantTableItem['status']
  >('ALL');
  const [openingTableId, setOpeningTableId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const fetchTables = useCallback(async () => {
    try {
      const response = await axiosServices.get<RestaurantTableItem[]>(
        '/tables?onlyActive=true',
      );
      setTables(response.data);
      setNowMs(Date.now());
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar as mesas.',
      );
    }
  }, []);

  useEffect(() => {
    fetchTables();
    const interval = setInterval(fetchTables, 10000);
    return () => clearInterval(interval);
  }, [fetchTables]);

  const handleSelectTable = async (table: RestaurantTableItem) => {
    setErrorMessage(null);

    if (table.activeTab?.id) {
      navigate(`/garcom/comanda/${table.activeTab.id}`);
      return;
    }

    setOpeningTableId(table.id);
    try {
      const response = await axiosServices.post<{ id: string }>('/tabs', {
        tableId: table.id,
      });
      navigate(`/garcom/comanda/${response.data.id}`);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao abrir comanda para esta mesa.',
      );
    } finally {
      setOpeningTableId(null);
    }
  };

  const freeCount = tables.filter((t) => t.status === 'FREE').length;
  const occupiedCount = tables.filter((t) => t.status === 'OCCUPIED').length;
  const closingCount = tables.filter((t) => t.status === 'CLOSING').length;

  const filteredTables =
    statusFilter === 'ALL'
      ? tables
      : tables.filter((t) => t.status === statusFilter);

  return (
    <PageContainer
      title="Mesas | Garçom"
      description="Grade de Mesas para Atendimento do Garçom"
    >
      <DashboardCard
        title="Mapa de Mesas"
        subtitle="Verde = Livre | Amarelo = Ocupada | Vermelho = Fechando"
        action={
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconRefresh size={16} />}
            onClick={fetchTables}
          >
            Atualizar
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
              label={`Fechando (${closingCount})`}
              color={statusFilter === 'CLOSING' ? 'error' : 'default'}
              onClick={() => setStatusFilter('CLOSING')}
            />
          </Stack>

          {filteredTables.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
              <Typography color="textSecondary">
                Nenhuma mesa ativa disponível no momento.
              </Typography>
            </Paper>
          ) : (
            <Grid container spacing={2}>
              {filteredTables.map((table) => {
                const cfg = TABLE_STATUS_CONFIG[table.status];
                const tab = table.activeTab;
                const isOpening = openingTableId === table.id;

                return (
                  <Grid item xs={6} sm={4} md={3} key={table.id}>
                    <Card
                      variant="outlined"
                      sx={{
                        borderTop: `6px solid ${cfg.borderColor}`,
                        bgcolor: cfg.bgColor,
                        height: '100%',
                        transition: 'transform 0.15s ease',
                        '&:hover': {
                          transform: 'translateY(-2px)',
                        },
                      }}
                    >
                      <CardActionArea
                        onClick={() => handleSelectTable(table)}
                        disabled={isOpening}
                        sx={{ height: '100%' }}
                      >
                        <CardContent sx={{ p: 2 }}>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            mb={1}
                          >
                            <Typography variant="h4" fontWeight={800}>
                              Mesa {String(table.number).padStart(2, '0')}
                            </Typography>
                            <Chip
                              size="small"
                              color={cfg.chipColor}
                              label={cfg.label}
                              sx={{ fontWeight: 700 }}
                            />
                          </Stack>

                          <Divider sx={{ my: 1 }} />

                          {tab ? (
                            <Stack spacing={0.5}>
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
                                  <IconReceipt2 size={15} />
                                  <Typography variant="caption">
                                    Subtotal:
                                  </Typography>
                                </Stack>
                                <Typography variant="subtitle2" fontWeight={800}>
                                  {formatBRL(tab.subtotal)}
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
                                  <IconToolsKitchen2 size={15} />
                                  <Typography variant="caption">
                                    Pedidos:
                                  </Typography>
                                </Stack>
                                <Typography variant="caption" fontWeight={700}>
                                  {tab.itemsCount} item(ns)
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
                                  <IconClock size={15} />
                                  <Typography variant="caption">
                                    Tempo:
                                  </Typography>
                                </Stack>
                                <Typography variant="caption" fontWeight={700}>
                                  {formatDuration(tab.openedAt, nowMs)}
                                </Typography>
                              </Stack>
                            </Stack>
                          ) : (
                            <Box py={1.5} textAlign="center">
                              <Typography
                                variant="caption"
                                color="textSecondary"
                                fontWeight={600}
                              >
                                {isOpening
                                  ? 'Abrindo comanda...'
                                  : cfg.actionHint}
                              </Typography>
                            </Box>
                          )}
                        </CardContent>
                      </CardActionArea>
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

export default WaiterTables;
