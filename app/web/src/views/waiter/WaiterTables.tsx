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
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import {
  IconBellRinging,
  IconCheck,
  IconClock,
  IconDeviceMobile,
  IconPlus,
  IconReceipt2,
  IconRefresh,
  IconSearch,
  IconToolsKitchen2,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import { getStatusSurfaceStyle } from 'src/theme/tokens';
import axiosServices from 'src/utils/axios';
import {
  isWaiterSoundEnabled,
  notifyReadyOrderItems,
  playWaiterBellSound,
  setWaiterSoundEnabled,
  unlockAudioOnInteraction,
} from 'src/utils/notificationSound';
import { parseOrderNotes } from 'src/utils/thermalPrinter';
import { RestaurantTableItem } from '../admin/Tables';
import { KitchenQueueItem } from '../kitchen/KitchenQueue';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const TABLE_STATUS_CONFIG: Record<
  RestaurantTableItem['status'],
  {
    label: string;
    actionHint: string;
    chipColor: 'success' | 'warning' | 'error';
    tokenKey: 'tableFree' | 'tableOccupied' | 'tableClosing';
  }
> = {
  FREE: {
    label: 'Livre',
    actionHint: 'Toque para abrir comanda',
    chipColor: 'success',
    tokenKey: 'tableFree',
  },
  OCCUPIED: {
    label: 'Ocupada',
    actionHint: 'Toque para ver / lançar itens',
    chipColor: 'warning',
    tokenKey: 'tableOccupied',
  },
  CLOSING: {
    label: 'Fechando',
    actionHint: 'Pediu a conta (ver comanda)',
    chipColor: 'error',
    tokenKey: 'tableClosing',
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

interface WaiterTablesProps {
  embedded?: boolean;
  onDataChanged?: () => void;
}

const WaiterTables = ({
  embedded = false,
  onDataChanged,
}: WaiterTablesProps = {}) => {
  const theme = useTheme();
  const readySurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.orderReady,
  );
  const navigate = useNavigate();
  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [readyItems, setReadyItems] = useState<KitchenQueueItem[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    isWaiterSoundEnabled(),
  );
  const [deliveringItemId, setDeliveringItemId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | RestaurantTableItem['status']
  >('ALL');
  const [quickTableQuery, setQuickTableQuery] = useState('');
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [openingTableId, setOpeningTableId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const navigationState = embedded
    ? { state: { returnTo: '/empresa/operacao?tab=waiter' } }
    : undefined;

  useEffect(() => {
    unlockAudioOnInteraction();
  }, []);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt,
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const fetchTables = useCallback(async () => {
    try {
      const [tablesRes, readyRes] = await Promise.all([
        axiosServices.get<RestaurantTableItem[]>('/tables?onlyActive=true'),
        axiosServices.get<KitchenQueueItem[]>('/orders/queue?status=READY'),
      ]);
      setTables(tablesRes.data);
      setReadyItems(readyRes.data);
      setNowMs(Date.now());
      notifyReadyOrderItems(readyRes.data.map((item) => item.id));
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar as mesas.',
      );
    }
  }, []);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  useRealtimeSync(
    ['tables:updated', 'tabs:updated', 'orders:updated'],
    fetchTables,
  );

  const hasActiveTabs = tables.some((table) => table.activeTab !== null);

  useEffect(() => {
    if (!hasActiveTabs) return undefined;
    const clockInterval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(clockInterval);
  }, [hasActiveTabs]);

  useEffect(() => {
    if (readyItems.length === 0) return undefined;
    const readyIds = readyItems.map((item) => item.id);
    const reminderInterval = window.setInterval(() => {
      notifyReadyOrderItems(readyIds);
    }, 10000);
    return () => window.clearInterval(reminderInterval);
  }, [readyItems]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setWaiterSoundEnabled(next);
    if (next) {
      playWaiterBellSound(true);
    }
  };

  const handleMarkDelivered = async (itemId: string) => {
    setErrorMessage(null);
    setDeliveringItemId(itemId);
    try {
      await axiosServices.patch(`/orders/items/${itemId}/status`, {
        status: 'DELIVERED',
      });
      await fetchTables();
      onDataChanged?.();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao confirmar retirada do pedido.',
      );
    } finally {
      setDeliveringItemId(null);
    }
  };

  const handleSelectTable = async (table: RestaurantTableItem) => {
    setErrorMessage(null);

    if (table.activeTab?.id) {
      navigate(`/garcom/comanda/${table.activeTab.id}`, navigationState);
      return;
    }

    setOpeningTableId(table.id);
    try {
      const response = await axiosServices.post<{ id: string }>('/tabs', {
        tableId: table.id,
      });
      onDataChanged?.();
      navigate(`/garcom/comanda/${response.data.id}`, navigationState);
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

  const normalizedTableQuery = quickTableQuery.trim().replace(/\D/g, '');
  const filteredTables = tables.filter((table) => {
    if (statusFilter !== 'ALL' && table.status !== statusFilter) {
      return false;
    }
    if (!normalizedTableQuery) return true;
    const padded = String(table.number).padStart(2, '0');
    return (
      String(table.number).includes(normalizedTableQuery) ||
      padded.includes(normalizedTableQuery)
    );
  });

  const handleQuickJumpEnter = () => {
    if (!normalizedTableQuery) return;
    const exactMatch = tables.find(
      (t) => String(t.number) === String(Number(normalizedTableQuery)),
    );
    const target =
      exactMatch ?? (filteredTables.length === 1 ? filteredTables[0] : null);
    if (target) {
      void handleSelectTable(target);
    }
  };

  const content = (
    <DashboardCard
      title="Mapa de Mesas"
      subtitle="Toque em uma mesa para abrir ou gerenciar a comanda"
      action={
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {installPrompt ? (
            <Button
              variant="contained"
              color="primary"
              size="small"
              startIcon={<IconDeviceMobile size={16} />}
              onClick={handleInstallPwa}
              sx={{ minHeight: 38, fontWeight: 700 }}
            >
              Instalar App
            </Button>
          ) : null}
          <Button
            variant={soundEnabled ? 'contained' : 'outlined'}
            color={soundEnabled ? 'success' : 'inherit'}
            size="small"
            startIcon={
              soundEnabled ? (
                <IconVolume size={16} />
              ) : (
                <IconVolumeOff size={16} />
              )
            }
            onClick={handleToggleSound}
            sx={{ minHeight: 38 }}
          >
            {soundEnabled ? 'Som Ativo' : 'Sem Som'}
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<IconRefresh size={16} />}
            onClick={fetchTables}
            sx={{ minHeight: 38 }}
          >
            Atualizar
          </Button>
        </Stack>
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

          {/* Painel de Pedidos Prontos na Cozinha para o Garçom ir buscar */}
          {readyItems.length > 0 ? (
            <Paper
              variant="outlined"
              sx={{
                p: 2,
                mb: 2.5,
                borderRadius: 2,
                borderColor: readySurface.borderColor,
                borderLeft: `6px solid ${readySurface.accentColor}`,
                bgcolor: readySurface.backgroundColor,
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                mb={1.5}
              >
                <IconBellRinging size={22} color={readySurface.accentColor} />
                <Typography
                  variant="subtitle1"
                  fontWeight={800}
                  color="success.main"
                >
                  Pedidos Prontos na Cozinha para Buscar ({readyItems.length})
                </Typography>
              </Stack>

              <Stack spacing={1}>
                {readyItems.map((item) => {
                  const originLabel = item.tab.table
                    ? `MESA ${String(item.tab.table.number).padStart(2, '0')}`
                    : item.tab.customerName
                      ? `BALCÃO — ${item.tab.customerName}`
                      : 'BALCÃO';
                  const isCounter = item.tab.type === 'COUNTER';
                  const isDelivering = deliveringItemId === item.id;
                  const parsedNotes = parseOrderNotes(item.notes);

                  return (
                    <Paper
                      key={item.id}
                      variant="outlined"
                      sx={{
                        p: 1.5,
                        borderRadius: 1.5,
                        bgcolor: 'background.paper',
                      }}
                    >
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        justifyContent="space-between"
                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                        spacing={1.5}
                      >
                        <Box>
                          <Stack
                            direction="row"
                            spacing={0.75}
                            alignItems="center"
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Chip
                              size="small"
                              color={isCounter ? 'secondary' : 'success'}
                              label={originLabel}
                              sx={{ fontWeight: 800 }}
                            />
                            <Typography variant="subtitle1" fontWeight={800}>
                              {item.quantity}x {item.product.name}
                            </Typography>
                            {parsedNotes.addons.map((addon, idx) => (
                              <Chip
                                key={`${item.id}-addon-${idx}`}
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={addon}
                              />
                            ))}
                            {parsedNotes.observation ? (
                              <Chip
                                size="small"
                                color="secondary"
                                variant="outlined"
                                label={`Obs: ${parsedNotes.observation}`}
                              />
                            ) : null}
                          </Stack>
                        </Box>

                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ width: { xs: '100%', sm: 'auto' } }}
                        >
                          {item.tab.status !== 'CLOSED' ? (
                            <Button
                              variant="outlined"
                              size="small"
                              onClick={() =>
                                navigate(
                                  `/garcom/comanda/${item.tabId}`,
                                  navigationState,
                                )
                              }
                            >
                              {isCounter ? 'Ver Comanda' : 'Ver Mesa'}
                            </Button>
                          ) : null}
                          <Button
                            variant="contained"
                            color="success"
                            size="small"
                            disabled={isDelivering}
                            startIcon={<IconCheck size={16} />}
                            sx={{ fontWeight: 700, flex: { xs: 1, sm: 'initial' } }}
                            onClick={() => handleMarkDelivered(item.id)}
                          >
                            {isDelivering
                              ? 'Confirmando...'
                              : 'Já Busquei / Entregue'}
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  );
                })}
              </Stack>
            </Paper>
          ) : null}

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'stretch', sm: 'center' }}
            spacing={1.5}
            mb={2.5}
          >
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1,
              }}
            >
              <Chip
                label={`Todas (${tables.length})`}
                color={statusFilter === 'ALL' ? 'primary' : 'default'}
                onClick={() => setStatusFilter('ALL')}
                sx={{ fontWeight: 700, height: 36, px: 0.5 }}
              />
              <Chip
                label={`Livres (${freeCount})`}
                color={statusFilter === 'FREE' ? 'success' : 'default'}
                onClick={() => setStatusFilter('FREE')}
                sx={{ fontWeight: 700, height: 36, px: 0.5 }}
              />
              <Chip
                label={`Ocupadas (${occupiedCount})`}
                color={statusFilter === 'OCCUPIED' ? 'warning' : 'default'}
                onClick={() => setStatusFilter('OCCUPIED')}
                sx={{ fontWeight: 700, height: 36, px: 0.5 }}
              />
              <Chip
                label={`Fechando (${closingCount})`}
                color={statusFilter === 'CLOSING' ? 'error' : 'default'}
                onClick={() => setStatusFilter('CLOSING')}
                sx={{ fontWeight: 700, height: 36, px: 0.5 }}
              />
            </Box>

            <TextField
              size="small"
              placeholder="Ir p/ Mesa nº..."
              value={quickTableQuery}
              onChange={(e) => setQuickTableQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleQuickJumpEnter();
                }
              }}
              inputProps={{ inputMode: 'numeric' }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <IconSearch size={16} />
                  </InputAdornment>
                ),
              }}
              sx={{ width: { xs: '100%', sm: 190 } }}
            />
          </Stack>

          {filteredTables.length === 0 ? (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
              <Typography color="textSecondary">
                Nenhuma mesa ativa disponível neste filtro.
              </Typography>
            </Paper>
          ) : (
            <Grid container spacing={{ xs: 1.5, sm: 2 }}>
              {filteredTables.map((table) => {
                const cfg = TABLE_STATUS_CONFIG[table.status];
                const tableSurface = getStatusSurfaceStyle(
                  theme,
                  theme.palette.operational[cfg.tokenKey],
                );
                const tab = table.activeTab;
                const isOpening = openingTableId === table.id;
                const tableReadyCount = readyItems.filter(
                  (ri) => ri.tab.table?.id === table.id,
                ).length;

                return (
                  <Grid item xs={6} sm={4} md={3} key={table.id}>
                    <Card
                      variant="outlined"
                      sx={{
                        borderColor: tableSurface.borderColor,
                        borderTop: `6px solid ${tableSurface.accentColor}`,
                        bgcolor: tableSurface.backgroundColor,
                        height: '100%',
                        borderRadius: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                        '&:active': {
                          transform: 'scale(0.98)',
                        },
                        '&:hover': {
                          transform: { sm: 'translateY(-2px)' },
                        },
                      }}
                    >
                      <CardActionArea
                        onClick={() => handleSelectTable(table)}
                        disabled={isOpening}
                        sx={{
                          flexGrow: 1,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          justifyContent: 'space-between',
                        }}
                      >
                        <CardContent sx={{ p: { xs: 1.5, sm: 2 }, width: '100%' }}>
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            justifyContent="space-between"
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                            spacing={0.5}
                            mb={1}
                          >
                            <Typography
                              fontWeight={800}
                              sx={{
                                fontSize: { xs: '1.15rem', sm: '1.35rem' },
                                lineHeight: 1.2,
                              }}
                            >
                              Mesa {String(table.number).padStart(2, '0')}
                            </Typography>
                            <Chip
                              size="small"
                              color={cfg.chipColor}
                              label={cfg.label}
                              sx={{
                                fontWeight: 700,
                                height: 22,
                                fontSize: '0.72rem',
                              }}
                            />
                          </Stack>

                          {tableReadyCount > 0 ? (
                            <Chip
                              size="small"
                              color="success"
                              icon={<IconBellRinging size={14} />}
                              label={`${tableReadyCount} pronto(s) na cozinha!`}
                              sx={{
                                fontWeight: 800,
                                width: '100%',
                                mb: 0.75,
                              }}
                            />
                          ) : null}

                          <Divider sx={{ my: 1 }} />

                          {tab ? (
                            <Stack spacing={0.75}>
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
                                  <Typography
                                    variant="caption"
                                    color="textSecondary"
                                  >
                                    Total:
                                  </Typography>
                                </Stack>
                                <Typography
                                  variant="subtitle2"
                                  fontWeight={800}
                                  sx={{
                                    fontSize: { xs: '0.85rem', sm: '0.95rem' },
                                  }}
                                >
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
                                  <Typography
                                    variant="caption"
                                    color="textSecondary"
                                  >
                                    Itens:
                                  </Typography>
                                </Stack>
                                <Typography variant="caption" fontWeight={700}>
                                  {tab.itemsCount}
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
                                  <Typography
                                    variant="caption"
                                    color="textSecondary"
                                  >
                                    Tempo:
                                  </Typography>
                                </Stack>
                                <Typography variant="caption" fontWeight={700}>
                                  {formatDuration(tab.openedAt, nowMs)}
                                </Typography>
                              </Stack>
                            </Stack>
                          ) : (
                            <Box py={{ xs: 1.5, sm: 2 }} textAlign="center">
                              <Typography
                                variant="caption"
                                color="textSecondary"
                                fontWeight={600}
                                sx={{ display: 'block', lineHeight: 1.3 }}
                              >
                                {isOpening
                                  ? 'Abrindo comanda...'
                                  : cfg.actionHint}
                              </Typography>
                            </Box>
                          )}
                        </CardContent>
                      </CardActionArea>

                      {tab && table.status === 'OCCUPIED' ? (
                        <Box sx={{ px: { xs: 1.25, sm: 1.75 }, pb: 1.25 }}>
                          <Button
                            variant="contained"
                            color="primary"
                            size="small"
                            fullWidth
                            startIcon={<IconPlus size={15} />}
                            onClick={() =>
                              navigate(
                                `/garcom/comanda/${tab.id}/adicionar`,
                                navigationState,
                              )
                            }
                            sx={{
                              minHeight: 36,
                              fontWeight: 700,
                              fontSize: '0.78rem',
                            }}
                          >
                            Lançar Pedido
                          </Button>
                        </Box>
                      ) : null}
                    </Card>
                  </Grid>
                );
              })}
            </Grid>
          )}
        </Box>
      </DashboardCard>
  );

  if (embedded) {
    return content;
  }

  return (
    <PageContainer
      title="Mesas | Garçom"
      description="Grade de Mesas para Atendimento do Garçom"
    >
      {content}
    </PageContainer>
  );
};

export default WaiterTables;
