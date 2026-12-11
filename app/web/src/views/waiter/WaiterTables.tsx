import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconBellRinging,
  IconCheck,
  IconDeviceMobile,
  IconPackage,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShoppingBag,
  IconVolume,
  IconVolumeOff,
  IconX,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
import { DESIGN_TOKENS, getStatusSurfaceStyle } from 'src/theme/tokens';
import axiosServices from 'src/utils/axios';
import {
  isWaiterSoundEnabled,
  notifyReadyOrderItems,
  playWaiterBellSound,
  setWaiterSoundEnabled,
  unlockAudioOnInteraction,
} from 'src/utils/notificationSound';
import { formatTabOriginLabel } from 'src/utils/tabOrigin';
import { parseOrderNotes } from 'src/utils/thermalPrinter';
import { RestaurantTableItem } from '../admin/Tables';
import type { ActiveCounterTab } from '../cashier/CashierDashboard';
import { KitchenQueueItem } from '../kitchen/KitchenQueue';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const TABLE_STATUS_CONFIG: Record<
  RestaurantTableItem['status'],
  {
    label: string;
    tokenKey: 'tableFree' | 'tableOccupied' | 'tableClosing';
  }
> = {
  FREE: {
    label: 'Livre',
    tokenKey: 'tableFree',
  },
  OCCUPIED: {
    label: 'Ocupada',
    tokenKey: 'tableOccupied',
  },
  CLOSING: {
    label: 'Fechando',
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
  if (diffMin < 60) return `${diffMin}m`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m > 0 ? `${h}h${m}m` : `${h}h`;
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
  const isDark = theme.palette.mode === 'dark';
  const readySurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.orderReady,
  );
  const takeoutSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.takeoutTab,
  );
  const counterSurface = getStatusSurfaceStyle(
    theme,
    theme.palette.operational.counterTab,
  );
  const navigate = useNavigate();
  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [counterTabs, setCounterTabs] = useState<ActiveCounterTab[]>([]);
  const [readyItems, setReadyItems] = useState<KitchenQueueItem[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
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
  const [takeoutModalOpen, setTakeoutModalOpen] = useState(false);
  const [takeoutCustomerName, setTakeoutCustomerName] = useState('');
  const [takeoutCustomerPhone, setTakeoutCustomerPhone] = useState('');
  const [creatingTakeout, setCreatingTakeout] = useState(false);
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
      const [tablesRes, counterRes, readyRes] = await Promise.all([
        axiosServices.get<RestaurantTableItem[]>('/tables?onlyActive=true'),
        axiosServices.get<ActiveCounterTab[]>('/tabs/counter'),
        axiosServices.get<KitchenQueueItem[]>('/orders/queue?status=READY'),
      ]);
      setTables(tablesRes.data);
      setCounterTabs(counterRes.data);
      setReadyItems(readyRes.data);
      setNowMs(Date.now());
      notifyReadyOrderItems(readyRes.data.map((item) => item.id));
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível carregar as mesas.',
      );
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  useRealtimeSync(
    ['tables:updated', 'tabs:updated', 'orders:updated'],
    fetchTables,
  );

  const hasActiveTabs =
    tables.some((table) => table.activeTab !== null) || counterTabs.length > 0;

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
      // Ao abrir mesa livre, vai direto para o lançamento de itens para economizar toques
      navigate(
        `/garcom/comanda/${response.data.id}/adicionar`,
        navigationState,
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao abrir comanda para esta mesa.',
      );
    } finally {
      setOpeningTableId(null);
    }
  };

  const handleCreateTakeout = async () => {
    const trimmedName = takeoutCustomerName.trim();
    if (trimmedName.length < 2) {
      setErrorMessage(
        'Informe o nome do cliente (mínimo 2 caracteres) para abrir a retirada.',
      );
      return;
    }

    setErrorMessage(null);
    setCreatingTakeout(true);
    try {
      const response = await axiosServices.post<{ id: string }>('/tabs/counter', {
        type: 'TAKEOUT',
        customerName: trimmedName,
        customerPhone: takeoutCustomerPhone.trim() || null,
        serviceFeeApplied: false,
      });
      setTakeoutModalOpen(false);
      setTakeoutCustomerName('');
      setTakeoutCustomerPhone('');
      onDataChanged?.();
      navigate(
        `/garcom/comanda/${response.data.id}/adicionar`,
        navigationState,
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao abrir pedido para retirada.',
      );
    } finally {
      setCreatingTakeout(false);
    }
  };

  const freeCount = tables.filter((t) => t.status === 'FREE').length;
  const occupiedCount = tables.filter((t) => t.status === 'OCCUPIED').length;
  const closingCount = tables.filter((t) => t.status === 'CLOSING').length;
  const activeCount = occupiedCount + closingCount;

  const normalizedTableQuery = quickTableQuery.trim().replace(/\D/g, '');
  const filteredTables = tables.filter((table) => {
    if (
      !normalizedTableQuery &&
      statusFilter !== 'ALL' &&
      table.status !== statusFilter
    ) {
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

  const filterOptions: Array<{
    key: 'ALL' | RestaurantTableItem['status'];
    label: string;
    count: number;
    accent?: string;
  }> = [
    { key: 'ALL', label: 'Todas', count: tables.length },
    {
      key: 'FREE',
      label: 'Livres',
      count: freeCount,
      accent: theme.palette.operational.tableFree,
    },
    {
      key: 'OCCUPIED',
      label: 'Ocupadas',
      count: occupiedCount,
      accent: theme.palette.operational.tableOccupied,
    },
    {
      key: 'CLOSING',
      label: 'Fechando',
      count: closingCount,
      accent: theme.palette.operational.tableClosing,
    },
  ];

  const content = (
    <Box>
      {/* Cabeçalho enxuto */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={1.5}
        mb={2}
      >
        <Stack direction="row" spacing={1.25} alignItems="baseline">
          <Typography variant="h5" fontWeight={800}>
            Mesas
          </Typography>
          {tables.length > 0 ? (
            <Typography variant="caption" color="text.secondary" fontWeight={600}>
              {activeCount}/{tables.length} em uso
            </Typography>
          ) : null}
        </Stack>

        <Stack direction="row" spacing={0.75} alignItems="center">
          <Button
            variant="contained"
            size="small"
            startIcon={<IconPackage size={16} />}
            onClick={() => {
              setTakeoutCustomerName('');
              setTakeoutCustomerPhone('');
              setTakeoutModalOpen(true);
            }}
            sx={{
              minHeight: 38,
              fontWeight: 800,
              px: 1.5,
              bgcolor: theme.palette.operational.takeoutTab,
              '&:hover': {
                bgcolor: theme.palette.operational.takeoutTab,
                filter: 'brightness(0.92)',
              },
            }}
          >
            + Retirada
          </Button>

          {installPrompt ? (
            <Button
              variant="contained"
              color="primary"
              size="small"
              startIcon={<IconDeviceMobile size={16} />}
              onClick={handleInstallPwa}
              sx={{ minHeight: 36, fontWeight: 700, px: 1.5 }}
            >
              Instalar
            </Button>
          ) : null}

          <Tooltip
            title={
              soundEnabled
                ? 'Alerta sonoro ativo (toque para silenciar)'
                : 'Alerta sonoro desligado (toque para ativar)'
            }
          >
            <IconButton
              aria-label={soundEnabled ? 'Silenciar alertas' : 'Ativar alertas'}
              onClick={handleToggleSound}
              sx={{
                width: 38,
                height: 38,
                borderRadius: `${DESIGN_TOKENS.radius.button}px`,
                border: '1px solid',
                borderColor: soundEnabled
                  ? readySurface.borderColor
                  : 'divider',
                bgcolor: soundEnabled
                  ? readySurface.backgroundColor
                  : 'background.paper',
                color: soundEnabled
                  ? readySurface.accentColor
                  : 'text.secondary',
              }}
            >
              {soundEnabled ? (
                <IconVolume size={19} />
              ) : (
                <IconVolumeOff size={19} />
              )}
            </IconButton>
          </Tooltip>

          <Tooltip title="Atualizar mesas">
            <IconButton
              aria-label="Atualizar mesas"
              onClick={fetchTables}
              sx={{
                width: 38,
                height: 38,
                borderRadius: `${DESIGN_TOKENS.radius.button}px`,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
              }}
            >
              <IconRefresh size={19} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      {errorMessage ? (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          onClose={() => setErrorMessage(null)}
        >
          {errorMessage}
        </Alert>
      ) : null}

      {/* Faixa de pedidos prontos na cozinha */}
      {readyItems.length > 0 ? (
        <Paper
          variant="outlined"
          sx={{
            p: 1.5,
            mb: 2,
            borderRadius: 2,
            borderColor: readySurface.borderColor,
            borderLeft: `4px solid ${readySurface.accentColor}`,
            bgcolor: readySurface.backgroundColor,
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" mb={1}>
            <IconBellRinging size={18} color={readySurface.accentColor} />
            <Typography
              variant="subtitle2"
              fontWeight={800}
              sx={{ color: readySurface.accentColor }}
            >
              Prontos para retirar ({readyItems.length})
            </Typography>
          </Stack>

          <Stack spacing={0.75}>
            {readyItems.map((item) => {
              const originLabel = formatTabOriginLabel({
                type: item.tab.type,
                tableNumber: item.tab.table ? item.tab.table.number : null,
                customerName: item.tab.customerName,
                separator: ' · ',
              });
              const isTakeout = item.tab.type === 'TAKEOUT';
              const isCounter = item.tab.type === 'COUNTER';
              const isDelivering = deliveringItemId === item.id;
              const parsedNotes = parseOrderNotes(item.notes);
              const detailsLine = [
                ...parsedNotes.addons.map((a) => `+ ${a}`),
                parsedNotes.observation ? `Obs: ${parsedNotes.observation}` : '',
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <Paper
                  key={item.id}
                  variant="outlined"
                  sx={{
                    px: 1.5,
                    py: 1,
                    borderRadius: 1.5,
                    bgcolor: 'background.paper',
                  }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    spacing={1.25}
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Stack
                        direction="row"
                        spacing={0.75}
                        alignItems="center"
                        flexWrap="wrap"
                        useFlexGap
                      >
                        <Chip
                          size="small"
                          color={
                            isTakeout
                              ? 'default'
                              : isCounter
                                ? 'secondary'
                                : 'success'
                          }
                          label={originLabel}
                          clickable={item.tab.status !== 'CLOSED'}
                          onClick={
                            item.tab.status !== 'CLOSED'
                              ? () =>
                                  navigate(
                                    `/garcom/comanda/${item.tabId}`,
                                    navigationState,
                                  )
                              : undefined
                          }
                          sx={{
                            fontWeight: 800,
                            height: 22,
                            ...(isTakeout
                              ? {
                                  bgcolor: theme.palette.operational.takeoutTab,
                                  color: '#fff',
                                }
                              : {}),
                          }}
                        />
                        <Typography variant="subtitle2" fontWeight={800}>
                          {item.quantity}x {item.product.name}
                        </Typography>
                      </Stack>
                      {detailsLine ? (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: 'block', mt: 0.25 }}
                        >
                          {detailsLine}
                        </Typography>
                      ) : null}
                    </Box>

                    <Button
                      variant="contained"
                      color="success"
                      size="small"
                      disabled={isDelivering}
                      startIcon={<IconCheck size={16} />}
                      sx={{
                        fontWeight: 700,
                        minHeight: 36,
                        px: 1.5,
                        flexShrink: 0,
                      }}
                      onClick={() => handleMarkDelivered(item.id)}
                    >
                      {isDelivering ? '...' : 'Entregue'}
                    </Button>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </Paper>
      ) : null}

      {/* Pedidos para Retirada / Balcão em aberto */}
      {counterTabs.length > 0 ? (
        <Paper
          variant="outlined"
          sx={{
            p: 1.5,
            mb: 2,
            borderRadius: 2,
            borderColor: takeoutSurface.borderColor,
            borderLeft: `4px solid ${takeoutSurface.accentColor}`,
            bgcolor: takeoutSurface.backgroundColor,
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" mb={1.25}>
            <IconShoppingBag size={18} color={takeoutSurface.accentColor} />
            <Typography
              variant="subtitle2"
              fontWeight={800}
              sx={{ color: takeoutSurface.accentColor }}
            >
              Pedidos para Retirada e Balcão ({counterTabs.length})
            </Typography>
          </Stack>

          <Grid container spacing={1.25}>
            {counterTabs.map((ctab) => {
              const isTakeout = ctab.type === 'TAKEOUT';
              const cardSurface = isTakeout ? takeoutSurface : counterSurface;
              const readyCount = ctab.readyItemsCount ?? 0;

              return (
                <Grid item xs={12} sm={6} md={4} key={ctab.id}>
                  <Card
                    variant="outlined"
                    sx={{
                      borderColor: cardSurface.borderColor,
                      borderTop: `4px solid ${cardSurface.accentColor}`,
                      bgcolor: 'background.paper',
                      borderRadius: 2,
                      height: '100%',
                    }}
                  >
                    <CardActionArea
                      onClick={() =>
                        navigate(`/garcom/comanda/${ctab.id}`, navigationState)
                      }
                      sx={{ height: '100%' }}
                    >
                      <CardContent sx={{ p: 1.5 }}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          spacing={0.75}
                          mb={0.5}
                        >
                          <Typography fontWeight={800} noWrap>
                            {ctab.customerName ||
                              (isTakeout ? 'Retirada' : 'Balcão')}
                          </Typography>
                          <Chip
                            size="small"
                            color={isTakeout ? 'default' : 'secondary'}
                            label={isTakeout ? 'Retirada' : 'Balcão'}
                            sx={{
                              height: 22,
                              fontWeight: 800,
                              ...(isTakeout
                                ? {
                                    bgcolor:
                                      theme.palette.operational.takeoutTab,
                                    color: '#fff',
                                  }
                                : {}),
                            }}
                          />
                        </Stack>

                        {readyCount > 0 ? (
                          <Chip
                            size="small"
                            color="success"
                            icon={<IconBellRinging size={13} />}
                            label={`${readyCount} pronto${readyCount > 1 ? 's' : ''}`}
                            sx={{
                              mb: 0.75,
                              height: 22,
                              fontWeight: 800,
                              fontSize: '0.72rem',
                            }}
                          />
                        ) : null}

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="baseline"
                          mt={0.5}
                        >
                          <Typography fontWeight={800} color="primary.main">
                            {formatBRL(ctab.total)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {ctab.itemsCount}{' '}
                            {ctab.itemsCount === 1 ? 'item' : 'itens'} ·{' '}
                            {formatDuration(ctab.openedAt, nowMs)}
                          </Typography>
                        </Stack>
                      </CardContent>
                    </CardActionArea>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </Paper>
      ) : null}

      {/* Filtros + Busca rápida */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', sm: 'center' }}
        spacing={1.25}
        mb={2}
      >
        <Box
          sx={{
            display: 'flex',
            gap: 0.75,
            overflowX: 'auto',
            pb: 0.25,
            '&::-webkit-scrollbar': { display: 'none' },
            scrollbarWidth: 'none',
          }}
        >
          {filterOptions.map((option) => {
            const selected = statusFilter === option.key && !normalizedTableQuery;
            const activeBg = option.accent
              ? alpha(option.accent, isDark ? 0.22 : 0.12)
              : alpha(theme.palette.primary.main, isDark ? 0.22 : 0.1);
            const activeColor = option.accent ?? theme.palette.primary.main;

            return (
              <Button
                key={option.key}
                size="small"
                variant="outlined"
                onClick={() => {
                  setStatusFilter(option.key);
                  setQuickTableQuery('');
                }}
                sx={{
                  flexShrink: 0,
                  minHeight: 36,
                  px: 1.5,
                  borderRadius: 999,
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  textTransform: 'none',
                  borderColor: selected ? activeColor : 'divider',
                  bgcolor: selected ? activeBg : 'background.paper',
                  color: selected ? activeColor : 'text.secondary',
                  '&:hover': {
                    borderColor: activeColor,
                    bgcolor: activeBg,
                  },
                }}
              >
                {option.accent ? (
                  <Box
                    component="span"
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      bgcolor: option.accent,
                      mr: 0.75,
                      flexShrink: 0,
                    }}
                  />
                ) : null}
                {option.label}
                <Box
                  component="span"
                  sx={{
                    ml: 0.65,
                    opacity: selected ? 1 : 0.7,
                    fontWeight: 800,
                  }}
                >
                  {option.count}
                </Box>
              </Button>
            );
          })}
        </Box>

        <TextField
          size="small"
          placeholder="Ir p/ mesa nº..."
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
            endAdornment: quickTableQuery ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  aria-label="Limpar busca"
                  onClick={() => setQuickTableQuery('')}
                >
                  <IconX size={15} />
                </IconButton>
              </InputAdornment>
            ) : null,
          }}
          sx={{
            width: { xs: '100%', sm: 185 },
            '& .MuiOutlinedInput-root': {
              bgcolor: 'background.paper',
            },
          }}
        />
      </Stack>

      {/* Grade de Mesas */}
      {initialLoading ? (
        <Grid container spacing={{ xs: 1.25, sm: 1.5 }}>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Grid item xs={6} sm={4} md={3} key={n}>
              <Skeleton variant="rounded" height={124} sx={{ borderRadius: 2 }} />
            </Grid>
          ))}
        </Grid>
      ) : filteredTables.length === 0 ? (
        <Paper
          variant="outlined"
          sx={{ p: 4, textAlign: 'center', borderRadius: 2 }}
        >
          <Typography color="text.secondary" fontWeight={500}>
            Nenhuma mesa encontrada neste filtro.
          </Typography>
        </Paper>
      ) : (
        <Grid container spacing={{ xs: 1.25, sm: 1.5 }}>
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
                    borderTop: `4px solid ${tableSurface.accentColor}`,
                    bgcolor: tab
                      ? tableSurface.backgroundColor
                      : 'background.paper',
                    height: '100%',
                    borderRadius: 2,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    transition: 'transform 0.12s ease, box-shadow 0.12s ease',
                    '&:active': {
                      transform: 'scale(0.98)',
                    },
                    '&:hover': {
                      boxShadow: theme.shadows[2],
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
                    <CardContent
                      sx={{
                        p: { xs: 1.5, sm: 1.75 },
                        pb: tab && table.status === 'OCCUPIED' ? 1 : { xs: 1.5, sm: 1.75 },
                        width: '100%',
                      }}
                    >
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        spacing={0.5}
                      >
                        <Typography
                          fontWeight={800}
                          sx={{
                            fontSize: { xs: '1.1rem', sm: '1.2rem' },
                            lineHeight: 1.2,
                          }}
                        >
                          Mesa {String(table.number).padStart(2, '0')}
                        </Typography>

                        <Stack
                          direction="row"
                          spacing={0.5}
                          alignItems="center"
                          sx={{ flexShrink: 0 }}
                        >
                          <Box
                            component="span"
                            sx={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              bgcolor: tableSurface.accentColor,
                            }}
                          />
                          <Typography
                            variant="caption"
                            fontWeight={700}
                            sx={{
                              color: tableSurface.accentColor,
                              fontSize: '0.7rem',
                            }}
                          >
                            {cfg.label}
                          </Typography>
                        </Stack>
                      </Stack>

                      {tableReadyCount > 0 ? (
                        <Chip
                          size="small"
                          color="success"
                          icon={<IconBellRinging size={13} />}
                          label={`${tableReadyCount} pronto${tableReadyCount > 1 ? 's' : ''}`}
                          sx={{
                            mt: 1,
                            height: 22,
                            fontWeight: 800,
                            fontSize: '0.72rem',
                            width: '100%',
                          }}
                        />
                      ) : null}

                      {tab ? (
                        <Box mt={1.25}>
                          <Typography
                            fontWeight={800}
                            sx={{
                              fontSize: { xs: '1.05rem', sm: '1.15rem' },
                              lineHeight: 1.2,
                            }}
                          >
                            {formatBRL(tab.subtotal)}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            fontWeight={600}
                            sx={{ display: 'block', mt: 0.35 }}
                          >
                            {tab.itemsCount}{' '}
                            {tab.itemsCount === 1 ? 'item' : 'itens'} ·{' '}
                            {formatDuration(tab.openedAt, nowMs)}
                          </Typography>
                        </Box>
                      ) : (
                        <Box pt={2} pb={0.5}>
                          <Typography
                            variant="caption"
                            fontWeight={600}
                            sx={{
                              color: isOpening
                                ? tableSurface.accentColor
                                : 'text.secondary',
                              display: 'block',
                            }}
                          >
                            {isOpening ? 'Abrindo mesa...' : 'Toque para abrir'}
                          </Typography>
                        </Box>
                      )}
                    </CardContent>
                  </CardActionArea>

                  {tab && table.status === 'OCCUPIED' ? (
                    <Box sx={{ px: { xs: 1.25, sm: 1.5 }, pb: 1.25 }}>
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
                        Pedido
                      </Button>
                    </Box>
                  ) : null}
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Modal Rápido: Novo Pedido para Retirada */}
      <Dialog
        open={takeoutModalOpen}
        onClose={() => !creatingTakeout && setTakeoutModalOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          <Stack direction="row" spacing={1} alignItems="center">
            <IconPackage size={20} color={theme.palette.operational.takeoutTab} />
            <span>Novo Pedido para Retirada</span>
          </Stack>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} mt={0.5}>
            <TextField
              label="Nome do Cliente"
              placeholder="Ex: João Silva"
              required
              autoFocus
              fullWidth
              size="small"
              value={takeoutCustomerName}
              onChange={(e) => setTakeoutCustomerName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && takeoutCustomerName.trim().length >= 2) {
                  e.preventDefault();
                  void handleCreateTakeout();
                }
              }}
              helperText="Nome obrigatório para identificar o pedido na Cozinha e no comprovante."
              inputProps={{ maxLength: 120 }}
            />
            <TextField
              label="Telefone / WhatsApp (opcional)"
              placeholder="Ex: (11) 99999-9999"
              fullWidth
              size="small"
              value={takeoutCustomerPhone}
              onChange={(e) => setTakeoutCustomerPhone(e.target.value)}
              inputProps={{ maxLength: 30 }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            color="inherit"
            disabled={creatingTakeout}
            onClick={() => setTakeoutModalOpen(false)}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            disabled={creatingTakeout || takeoutCustomerName.trim().length < 2}
            startIcon={<IconPlus size={17} />}
            onClick={handleCreateTakeout}
            sx={{
              fontWeight: 800,
              bgcolor: theme.palette.operational.takeoutTab,
              '&:hover': {
                bgcolor: theme.palette.operational.takeoutTab,
                filter: 'brightness(0.92)',
              },
            }}
          >
            {creatingTakeout ? 'Abrindo...' : 'Abrir e Lançar Itens'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );

  if (embedded) {
    return content;
  }

  return (
    <PageContainer
      title="Mesas | Garçom"
      description="Mapa de Mesas para Atendimento do Garçom"
    >
      {content}
    </PageContainer>
  );
};

export default WaiterTables;
