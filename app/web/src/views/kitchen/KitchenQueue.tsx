import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import {
  IconAlertTriangle,
  IconBellRinging,
  IconCheck,
  IconChefHat,
  IconClock,
  IconFlame,
  IconRefresh,
  IconToolsKitchen2,
  IconUser,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';

export type KitchenItemStatus =
  | 'PENDING'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERED'
  | 'CANCELED';

export interface KitchenQueueItem {
  id: string;
  tabId: string;
  productId: string;
  waiterId: string | null;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  status: KitchenItemStatus;
  createdAt: string;
  updatedAt: string;
  product: {
    id: string;
    name: string;
    category: {
      id: string;
      name: string;
    };
  };
  waiter: {
    id: string;
    name: string;
  } | null;
  tab: {
    id: string;
    status: 'OPEN' | 'CLOSING' | 'CLOSED' | 'CANCELED';
    table: {
      id: string;
      number: number;
    };
  };
}

type StatusFilter = 'ALL' | 'PENDING' | 'PREPARING' | 'READY';

const STATUS_STYLE: Record<
  'PENDING' | 'PREPARING' | 'READY',
  {
    label: string;
    chipColor: 'warning' | 'info' | 'success';
    borderColor: string;
    bgColor: string;
  }
> = {
  PENDING: {
    label: 'Novo / Na Fila',
    chipColor: 'warning',
    borderColor: '#ed6c02',
    bgColor: 'rgba(237, 108, 2, 0.07)',
  },
  PREPARING: {
    label: 'Fazendo / Em Preparo',
    chipColor: 'info',
    borderColor: '#0288d1',
    bgColor: 'rgba(2, 136, 209, 0.08)',
  },
  READY: {
    label: 'Pronto (Aguardando Garçom)',
    chipColor: 'success',
    borderColor: '#2e7d32',
    bgColor: 'rgba(46, 125, 50, 0.09)',
  },
};

function formatElapsedMinutes(createdAtIso: string, nowMs: number): {
  text: string;
  isLate: boolean;
} {
  const diffMin = Math.max(
    0,
    Math.floor((nowMs - new Date(createdAtIso).getTime()) / 60000),
  );
  if (diffMin < 1) {
    return { text: 'agora mesmo', isLate: false };
  }
  if (diffMin < 60) {
    return { text: `há ${diffMin} min`, isLate: diffMin >= 15 };
  }
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return {
    text: m > 0 ? `há ${h}h ${m}min` : `há ${h}h`,
    isLate: true,
  };
}

const KitchenQueue = () => {
  const [items, setItems] = useState<KitchenQueueItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const fetchQueue = useCallback(async () => {
    try {
      const response =
        await axiosServices.get<KitchenQueueItem[]>('/orders/queue');
      setItems(response.data);
      setNowMs(Date.now());
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar a fila da cozinha.',
      );
    }
  }, []);

  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 5000);
    return () => clearInterval(interval);
  }, [fetchQueue]);

  const handleUpdateStatus = async (
    item: KitchenQueueItem,
    nextStatus: 'PREPARING' | 'READY' | 'DELIVERED',
  ) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setUpdatingItemId(item.id);

    try {
      await axiosServices.patch<KitchenQueueItem>(
        `/orders/items/${item.id}/status`,
        {
          status: nextStatus,
        },
      );

      const tableLabel = `Mesa ${String(item.tab.table.number).padStart(2, '0')}`;

      if (nextStatus === 'PREPARING') {
        setSuccessMessage(
          `Iniciado preparo: ${item.quantity}x ${item.product.name} (${tableLabel}).`,
        );
      } else if (nextStatus === 'READY') {
        setSuccessMessage(
          `Pedido PRONTO! Garçom avisado para buscar ${item.quantity}x ${item.product.name} (${tableLabel}).`,
        );
      } else if (nextStatus === 'DELIVERED') {
        setSuccessMessage(
          `Pedido retirado pelo garçom: ${item.quantity}x ${item.product.name} (${tableLabel}).`,
        );
      }

      await fetchQueue();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao atualizar status do pedido.',
      );
    } finally {
      setUpdatingItemId(null);
    }
  };

  const pendingItems = items.filter((i) => i.status === 'PENDING');
  const preparingItems = items.filter((i) => i.status === 'PREPARING');
  const readyItems = items.filter((i) => i.status === 'READY');

  const filteredItems =
    statusFilter === 'ALL'
      ? items
      : items.filter((i) => i.status === statusFilter);

  return (
    <PageContainer
      title="Fila da Cozinha (KDS) | Produção"
      description="Painel de Pedidos da Cozinha em Tempo Real"
    >
      <DashboardCard
        title="Fila da Cozinha (KDS)"
        subtitle="Veja os pedidos por ordem de chegada, inicie o preparo e avise o garçom quando estiver pronto"
        action={
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconRefresh size={16} />}
            onClick={fetchQueue}
            sx={{ minHeight: 38 }}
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

          {successMessage ? (
            <Alert
              severity="success"
              sx={{ mb: 2 }}
              onClose={() => setSuccessMessage(null)}
            >
              {successMessage}
            </Alert>
          ) : null}

          {/* Resumo Rápido da Cozinha */}
          <Grid container spacing={2} mb={2.5}>
            <Grid item xs={12} sm={4}>
              <Paper
                variant="outlined"
                onClick={() => setStatusFilter('PENDING')}
                sx={{
                  p: 2,
                  cursor: 'pointer',
                  borderLeft: '6px solid #ed6c02',
                  bgcolor:
                    statusFilter === 'PENDING'
                      ? 'rgba(237, 108, 2, 0.12)'
                      : 'rgba(237, 108, 2, 0.04)',
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Box>
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      fontWeight={700}
                    >
                      1. NA FILA (PARA FAZER)
                    </Typography>
                    <Typography
                      variant="h4"
                      fontWeight={800}
                      color="warning.main"
                    >
                      {pendingItems.length}
                    </Typography>
                  </Box>
                  <IconChefHat size={32} color="#ed6c02" />
                </Stack>
              </Paper>
            </Grid>

            <Grid item xs={12} sm={4}>
              <Paper
                variant="outlined"
                onClick={() => setStatusFilter('PREPARING')}
                sx={{
                  p: 2,
                  cursor: 'pointer',
                  borderLeft: '6px solid #0288d1',
                  bgcolor:
                    statusFilter === 'PREPARING'
                      ? 'rgba(2, 136, 209, 0.12)'
                      : 'rgba(2, 136, 209, 0.04)',
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Box>
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      fontWeight={700}
                    >
                      2. FAZENDO (EM PREPARO)
                    </Typography>
                    <Typography variant="h4" fontWeight={800} color="info.main">
                      {preparingItems.length}
                    </Typography>
                  </Box>
                  <IconFlame size={32} color="#0288d1" />
                </Stack>
              </Paper>
            </Grid>

            <Grid item xs={12} sm={4}>
              <Paper
                variant="outlined"
                onClick={() => setStatusFilter('READY')}
                sx={{
                  p: 2,
                  cursor: 'pointer',
                  borderLeft: '6px solid #2e7d32',
                  bgcolor:
                    statusFilter === 'READY'
                      ? 'rgba(46, 125, 50, 0.12)'
                      : 'rgba(46, 125, 50, 0.04)',
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Box>
                    <Typography
                      variant="caption"
                      color="textSecondary"
                      fontWeight={700}
                    >
                      3. PRONTOS (AGUARDANDO GARÇOM)
                    </Typography>
                    <Typography
                      variant="h4"
                      fontWeight={800}
                      color="success.main"
                    >
                      {readyItems.length}
                    </Typography>
                  </Box>
                  <IconBellRinging size={32} color="#2e7d32" />
                </Stack>
              </Paper>
            </Grid>
          </Grid>

          {/* Filtros em Chips */}
          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
            mb={2.5}
          >
            <Chip
              label={`Todos na Cozinha (${items.length})`}
              color={statusFilter === 'ALL' ? 'primary' : 'default'}
              onClick={() => setStatusFilter('ALL')}
              sx={{ fontWeight: 700, height: 36 }}
            />
            <Chip
              label={`Na Fila (${pendingItems.length})`}
              color={statusFilter === 'PENDING' ? 'warning' : 'default'}
              onClick={() => setStatusFilter('PENDING')}
              sx={{ fontWeight: 700, height: 36 }}
            />
            <Chip
              label={`Fazendo (${preparingItems.length})`}
              color={statusFilter === 'PREPARING' ? 'info' : 'default'}
              onClick={() => setStatusFilter('PREPARING')}
              sx={{ fontWeight: 700, height: 36 }}
            />
            <Chip
              label={`Prontos p/ Garçom (${readyItems.length})`}
              color={statusFilter === 'READY' ? 'success' : 'default'}
              onClick={() => setStatusFilter('READY')}
              sx={{ fontWeight: 700, height: 36 }}
            />
          </Stack>

          {/* Lista de Cards de Pedidos */}
          {filteredItems.length === 0 ? (
            <Paper
              variant="outlined"
              sx={{ p: 5, textAlign: 'center', borderRadius: 2 }}
            >
              <IconToolsKitchen2 size={44} color="#9e9e9e" />
              <Typography variant="h6" fontWeight={700} mt={1}>
                Nenhum pedido neste filtro no momento
              </Typography>
              <Typography variant="body2" color="textSecondary" mt={0.5}>
                Assim que o garçom lançar novos itens na mesa, eles aparecerão
                aqui automaticamente.
              </Typography>
            </Paper>
          ) : (
            <Grid container spacing={2}>
              {filteredItems.map((item) => {
                const statusKey =
                  item.status === 'PREPARING' || item.status === 'READY'
                    ? item.status
                    : 'PENDING';
                const style = STATUS_STYLE[statusKey];
                const elapsed = formatElapsedMinutes(item.createdAt, nowMs);
                const isUpdating = updatingItemId === item.id;
                const tableNumber = String(item.tab.table.number).padStart(
                  2,
                  '0',
                );

                return (
                  <Grid item xs={12} sm={6} md={4} key={item.id}>
                    <Card
                      variant="outlined"
                      sx={{
                        borderTop: `6px solid ${style.borderColor}`,
                        bgcolor: style.bgColor,
                        height: '100%',
                        borderRadius: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <CardContent sx={{ p: 2 }}>
                        {/* Cabeçalho: Mesa + Status */}
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          spacing={1}
                          mb={1}
                        >
                          <Chip
                            label={`MESA ${tableNumber}`}
                            color="primary"
                            sx={{
                              fontWeight: 900,
                              fontSize: '0.95rem',
                              height: 30,
                            }}
                          />
                          <Chip
                            size="small"
                            color={style.chipColor}
                            label={style.label}
                            sx={{ fontWeight: 700 }}
                          />
                        </Stack>

                        <Divider sx={{ my: 1.25 }} />

                        {/* Produto + Quantidade em destaque */}
                        <Box mb={1.5}>
                          <Typography
                            variant="h5"
                            fontWeight={900}
                            sx={{ lineHeight: 1.25 }}
                          >
                            {item.quantity}x {item.product.name}
                          </Typography>
                          <Chip
                            size="small"
                            variant="outlined"
                            label={item.product.category.name}
                            sx={{ mt: 0.75, fontWeight: 600 }}
                          />
                        </Box>

                        {/* Observação em destaque caso exista */}
                        {item.notes ? (
                          <Paper
                            variant="outlined"
                            sx={{
                              p: 1.25,
                              mb: 1.5,
                              bgcolor: 'rgba(211, 47, 47, 0.08)',
                              borderColor: 'error.main',
                              borderRadius: 1.5,
                            }}
                          >
                            <Stack
                              direction="row"
                              spacing={0.75}
                              alignItems="center"
                            >
                              <IconAlertTriangle size={18} color="#d32f2f" />
                              <Typography
                                variant="subtitle2"
                                fontWeight={800}
                                color="error.main"
                              >
                                Obs: {item.notes}
                              </Typography>
                            </Stack>
                          </Paper>
                        ) : null}

                        {/* Metadados: Garçom e Tempo */}
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mt={1}
                        >
                          <Stack
                            direction="row"
                            spacing={0.5}
                            alignItems="center"
                          >
                            <IconUser size={15} />
                            <Typography variant="caption" fontWeight={600}>
                              {item.waiter?.name
                                ? `Garçom: ${item.waiter.name}`
                                : 'Garçom'}
                            </Typography>
                          </Stack>

                          <Stack
                            direction="row"
                            spacing={0.5}
                            alignItems="center"
                          >
                            <IconClock size={15} />
                            <Typography
                              variant="caption"
                              fontWeight={800}
                              color={
                                elapsed.isLate ? 'error.main' : 'textSecondary'
                              }
                            >
                              {elapsed.text} (
                              {new Date(item.createdAt).toLocaleTimeString(
                                'pt-BR',
                                {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                },
                              )}
                              )
                            </Typography>
                          </Stack>
                        </Stack>

                        <Divider sx={{ my: 1.5 }} />

                        {/* Botões de Ação da Cozinha */}
                        {item.status === 'PENDING' ? (
                          <Stack spacing={1}>
                            <Button
                              variant="contained"
                              color="info"
                              fullWidth
                              size="large"
                              disabled={isUpdating}
                              startIcon={<IconFlame size={18} />}
                              sx={{ fontWeight: 800, minHeight: 44 }}
                              onClick={() =>
                                handleUpdateStatus(item, 'PREPARING')
                              }
                            >
                              {isUpdating
                                ? 'Atualizando...'
                                : 'Fazer Pedido (Iniciar Preparo)'}
                            </Button>
                            <Button
                              variant="contained"
                              color="success"
                              fullWidth
                              size="medium"
                              disabled={isUpdating}
                              startIcon={<IconCheck size={18} />}
                              sx={{ fontWeight: 800 }}
                              onClick={() => handleUpdateStatus(item, 'READY')}
                            >
                              Pedido Pronto
                            </Button>
                          </Stack>
                        ) : null}

                        {item.status === 'PREPARING' ? (
                          <Button
                            variant="contained"
                            color="success"
                            fullWidth
                            size="large"
                            disabled={isUpdating}
                            startIcon={<IconBellRinging size={20} />}
                            sx={{ fontWeight: 800, minHeight: 48 }}
                            onClick={() => handleUpdateStatus(item, 'READY')}
                          >
                            {isUpdating
                              ? 'Avisando Garçom...'
                              : 'Pedido Pronto (Chamar Garçom)'}
                          </Button>
                        ) : null}

                        {item.status === 'READY' ? (
                          <Stack spacing={1}>
                            <Alert
                              severity="success"
                              icon={<IconBellRinging size={18} />}
                              sx={{ py: 0.5, fontWeight: 700 }}
                            >
                              Garçom avisado para buscar!
                            </Alert>
                            <Button
                              variant="outlined"
                              color="success"
                              fullWidth
                              size="small"
                              disabled={isUpdating}
                              startIcon={<IconCheck size={16} />}
                              sx={{ fontWeight: 700 }}
                              onClick={() =>
                                handleUpdateStatus(item, 'DELIVERED')
                              }
                            >
                              {isUpdating
                                ? 'Confirmando...'
                                : 'Garçom já buscou'}
                            </Button>
                          </Stack>
                        ) : null}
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

export default KitchenQueue;
