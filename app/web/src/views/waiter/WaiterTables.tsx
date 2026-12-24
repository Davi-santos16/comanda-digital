import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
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
  IconPlus,
  IconRefresh,
  IconSearch,
  IconVolume,
  IconVolumeOff,
  IconX,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import { useRealtimeSync } from 'src/hooks/useRealtimeSync';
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

type TableStatusFilter = 'ALL' | RestaurantTableItem['status'];

const TABLE_STATUS_CONFIG: Record<
  RestaurantTableItem['status'],
  {
    label: string;
    tokenKey: 'tableFree' | 'tableOccupied' | 'tableClosing';
  }
> = {
  FREE: { label: 'Livre', tokenKey: 'tableFree' },
  OCCUPIED: { label: 'Ocupada', tokenKey: 'tableOccupied' },
  CLOSING: { label: 'Fechando', tokenKey: 'tableClosing' },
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
  return m > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

function padTableNumber(value: number): string {
  return String(value).padStart(2, '0');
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
  const navigate = useNavigate();
  const readyColor = theme.palette.operational.orderReady;

  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [readyItems, setReadyItems] = useState<KitchenQueueItem[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    isWaiterSoundEnabled(),
  );
  const [deliveringItemId, setDeliveringItemId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<TableStatusFilter>('ALL');
  const [quickTableQuery, setQuickTableQuery] = useState('');
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [openingTableId, setOpeningTableId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const navigationState = embedded
    ? { state: { returnTo: '/empresa/operacao?tab=waiter' } }
    : undefined;

  const cardBorder = isDark
    ? 'rgba(255, 255, 255, 0.08)'
    : 'rgba(15, 23, 42, 0.08)';
  const subtleBg = isDark
    ? 'rgba(255, 255, 255, 0.04)'
    : 'rgba(15, 23, 42, 0.035)';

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
      // Garçom atende somente mesas: retiradas e balcão ficam com o Caixa
      const tableReadyItems = readyRes.data.filter(
        (item) => item.tab.type === 'TABLE',
      );
      setTables(tablesRes.data);
      setReadyItems(tableReadyItems);
      setNowMs(Date.now());
      notifyReadyOrderItems(tableReadyItems.map((item) => item.id));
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

  const hasActiveTabs = tables.some((table) => Boolean(table.activeTab));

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
        apiError?.message || 'Erro ao confirmar entrega do pedido.',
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

  const freeCount = tables.filter((t) => t.status === 'FREE').length;
  const occupiedCount = tables.filter((t) => t.status === 'OCCUPIED').length;
  const closingCount = tables.filter((t) => t.status === 'CLOSING').length;
  const activeCount = occupiedCount + closingCount;

  const readyCountByTable = useMemo(() => {
    const counts: Record<string, number> = {};
    readyItems.forEach((item) => {
      const tableId = item.tab.table?.id;
      if (tableId) counts[tableId] = (counts[tableId] ?? 0) + 1;
    });
    return counts;
  }, [readyItems]);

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
    return (
      String(table.number).includes(normalizedTableQuery) ||
      padTableNumber(table.number).includes(normalizedTableQuery)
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
    key: TableStatusFilter;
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

  const headerIconButtonSx = {
    width: 40,
    height: 40,
    borderRadius: 2.5,
    border: '1px solid',
    borderColor: cardBorder,
    bgcolor: 'background.paper',
    color: 'text.secondary',
    '&:hover': { bgcolor: subtleBg, color: 'text.primary' },
  } as const;

  const content = (
    <Box>
      {/* Cabeçalho */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={1.5}
        mb={2.5}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="h4"
            fontWeight={800}
            sx={{ letterSpacing: '-0.02em', lineHeight: 1.1 }}
          >
            Mesas
          </Typography>
          <Typography variant="body2" color="text.secondary" mt={0.35}>
            {tables.length > 0
              ? `${activeCount} de ${tables.length} em atendimento`
              : 'Mapa de atendimento'}
          </Typography>
        </Box>

        <Stack direction="row" spacing={0.75} alignItems="center">
          {installPrompt ? (
            <Tooltip title="Instalar app no celular">
              <IconButton
                aria-label="Instalar app"
                onClick={handleInstallPwa}
                sx={headerIconButtonSx}
              >
                <IconDeviceMobile size={19} />
              </IconButton>
            </Tooltip>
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
                ...headerIconButtonSx,
                ...(soundEnabled
                  ? {
                      color: readyColor,
                      borderColor: alpha(readyColor, 0.35),
                      bgcolor: alpha(readyColor, isDark ? 0.14 : 0.08),
                      '&:hover': {
                        bgcolor: alpha(readyColor, isDark ? 0.2 : 0.12),
                      },
                    }
                  : {}),
              }}
            >
              {soundEnabled ? (
                <IconVolume size={19} />
              ) : (
                <IconVolumeOff size={19} />
              )}
            </IconButton>
          </Tooltip>

          <Tooltip title="Atualizar">
            <IconButton
              aria-label="Atualizar mesas"
              onClick={fetchTables}
              sx={headerIconButtonSx}
            >
              <IconRefresh size={19} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>

      {errorMessage ? (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: 2.5 }}
          onClose={() => setErrorMessage(null)}
        >
          {errorMessage}
        </Alert>
      ) : null}

      {/* Prontos para entregar (somente mesas) */}
      {readyItems.length > 0 ? (
        <Paper
          elevation={0}
          sx={{
            mb: 2.5,
            borderRadius: 3.5,
            overflow: 'hidden',
            border: '1px solid',
            borderColor: alpha(readyColor, 0.3),
            bgcolor: alpha(readyColor, isDark ? 0.1 : 0.05),
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ px: 2, pt: 1.5, pb: 1 }}
          >
            <Box
              sx={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                bgcolor: readyColor,
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconBellRinging size={16} />
            </Box>
            <Typography fontWeight={800} sx={{ color: readyColor }}>
              Prontos para entregar
            </Typography>
            <Box
              component="span"
              sx={{
                px: 0.9,
                borderRadius: 999,
                fontSize: '0.75rem',
                fontWeight: 800,
                bgcolor: alpha(readyColor, 0.16),
                color: readyColor,
              }}
            >
              {readyItems.length}
            </Box>
          </Stack>

          <Stack sx={{ px: 1, pb: 1 }} spacing={0.75}>
            {readyItems.map((item) => {
              const isDelivering = deliveringItemId === item.id;
              const parsedNotes = parseOrderNotes(item.notes);
              const detailsLine = [
                ...parsedNotes.addons.map((a) => `+ ${a}`),
                parsedNotes.observation ? `Obs: ${parsedNotes.observation}` : '',
              ]
                .filter(Boolean)
                .join(' · ');
              const tableNumber = item.tab.table?.number;
              const canOpenTab = item.tab.status !== 'CLOSED';

              return (
                <Stack
                  key={item.id}
                  direction="row"
                  alignItems="center"
                  spacing={1.25}
                  sx={{
                    px: 1,
                    py: 0.9,
                    borderRadius: 2.5,
                    bgcolor: 'background.paper',
                  }}
                >
                  <ButtonBase
                    aria-label={
                      tableNumber !== undefined
                        ? `Abrir comanda da mesa ${tableNumber}`
                        : 'Abrir comanda'
                    }
                    disabled={!canOpenTab}
                    onClick={() =>
                      navigate(`/garcom/comanda/${item.tabId}`, navigationState)
                    }
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: 2,
                      flexShrink: 0,
                      flexDirection: 'column',
                      bgcolor: alpha(readyColor, isDark ? 0.18 : 0.1),
                      color: readyColor,
                    }}
                  >
                    <Typography
                      component="span"
                      sx={{
                        fontSize: '0.58rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        lineHeight: 1,
                        opacity: 0.85,
                      }}
                    >
                      Mesa
                    </Typography>
                    <Typography
                      component="span"
                      fontWeight={800}
                      sx={{ fontSize: '1rem', lineHeight: 1.1 }}
                    >
                      {tableNumber !== undefined
                        ? padTableNumber(tableNumber)
                        : '--'}
                    </Typography>
                  </ButtonBase>

                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography fontWeight={700} noWrap>
                      {item.quantity}x {item.product.name}
                    </Typography>
                    {detailsLine ? (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        noWrap
                        sx={{ display: 'block' }}
                      >
                        {detailsLine}
                      </Typography>
                    ) : null}
                  </Box>

                  <Button
                    variant="contained"
                    color="success"
                    disableElevation
                    disabled={isDelivering}
                    startIcon={<IconCheck size={16} />}
                    onClick={() => handleMarkDelivered(item.id)}
                    sx={{
                      flexShrink: 0,
                      minHeight: 38,
                      px: 1.75,
                      borderRadius: 2,
                      fontWeight: 700,
                      textTransform: 'none',
                    }}
                  >
                    {isDelivering ? '...' : 'Entregue'}
                  </Button>
                </Stack>
              );
            })}
          </Stack>
        </Paper>
      ) : null}

      {/* Filtros segmentados + busca rápida */}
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
            gap: 0.5,
            p: 0.5,
            borderRadius: 3,
            bgcolor: subtleBg,
            overflowX: 'auto',
            '&::-webkit-scrollbar': { display: 'none' },
            scrollbarWidth: 'none',
          }}
        >
          {filterOptions.map((option) => {
            const selected = statusFilter === option.key && !normalizedTableQuery;

            return (
              <ButtonBase
                key={option.key}
                onClick={() => {
                  setStatusFilter(option.key);
                  setQuickTableQuery('');
                }}
                aria-pressed={selected}
                sx={{
                  flex: { xs: 1, sm: '0 0 auto' },
                  flexShrink: 0,
                  gap: 0.75,
                  px: 1.5,
                  minHeight: 36,
                  borderRadius: 2.25,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  color: selected ? 'text.primary' : 'text.secondary',
                  bgcolor: selected ? 'background.paper' : 'transparent',
                  boxShadow: selected
                    ? isDark
                      ? '0 1px 3px rgba(0,0,0,0.5)'
                      : '0 1px 3px rgba(15,23,42,0.12)'
                    : 'none',
                  transition: 'background-color 150ms ease, color 150ms ease',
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
                      flexShrink: 0,
                    }}
                  />
                ) : null}
                {option.label}
                <Box
                  component="span"
                  sx={{ fontWeight: 800, opacity: selected ? 0.9 : 0.6 }}
                >
                  {option.count}
                </Box>
              </ButtonBase>
            );
          })}
        </Box>

        <TextField
          size="small"
          placeholder="Ir para mesa nº"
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
            width: { xs: '100%', sm: 200 },
            '& .MuiOutlinedInput-root': {
              bgcolor: 'background.paper',
              borderRadius: 2.5,
              minHeight: 44,
              '& .MuiOutlinedInput-notchedOutline': { borderColor: cardBorder },
            },
          }}
        />
      </Stack>

      {/* Grade de Mesas */}
      {initialLoading ? (
        <Grid container spacing={1.5}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <Grid item xs={6} sm={4} md={3} key={n}>
              <Skeleton variant="rounded" height={128} sx={{ borderRadius: 3.5 }} />
            </Grid>
          ))}
        </Grid>
      ) : filteredTables.length === 0 ? (
        <Box
          sx={{
            py: 6,
            textAlign: 'center',
            borderRadius: 3.5,
            border: '1px dashed',
            borderColor: cardBorder,
          }}
        >
          <Typography color="text.secondary" fontWeight={600}>
            Nenhuma mesa encontrada.
          </Typography>
        </Box>
      ) : (
        <Grid container spacing={1.5}>
          {filteredTables.map((table) => {
            const cfg = TABLE_STATUS_CONFIG[table.status];
            const statusColor = theme.palette.operational[cfg.tokenKey];
            const tab = table.activeTab;
            const isOpening = openingTableId === table.id;
            const tableReadyCount = readyCountByTable[table.id] ?? 0;
            const isFree = !tab;

            return (
              <Grid item xs={6} sm={4} md={3} key={table.id}>
                <Paper
                  elevation={0}
                  sx={{
                    height: '100%',
                    borderRadius: 3.5,
                    border: '1px solid',
                    borderColor: tableReadyCount > 0
                      ? alpha(readyColor, 0.55)
                      : cardBorder,
                    bgcolor: 'background.paper',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    transition:
                      'transform 120ms ease, box-shadow 160ms ease, border-color 160ms ease',
                    '&:hover': {
                      boxShadow: isDark
                        ? '0 6px 18px rgba(0,0,0,0.4)'
                        : '0 6px 18px rgba(15,23,42,0.08)',
                    },
                    '&:active': { transform: 'scale(0.98)' },
                  }}
                >
                  <ButtonBase
                    onClick={() => handleSelectTable(table)}
                    disabled={isOpening}
                    sx={{
                      flexGrow: 1,
                      display: 'block',
                      textAlign: 'left',
                      p: 1.75,
                      pb: tab && table.status === 'OCCUPIED' ? 1.25 : 1.75,
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="flex-start"
                      spacing={0.5}
                    >
                      <Box>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          fontWeight={600}
                          sx={{ display: 'block', lineHeight: 1.2 }}
                        >
                          Mesa
                        </Typography>
                        <Typography
                          fontWeight={800}
                          sx={{
                            fontSize: { xs: '1.6rem', sm: '1.75rem' },
                            lineHeight: 1.1,
                            letterSpacing: '-0.03em',
                            color: isFree ? 'text.secondary' : 'text.primary',
                          }}
                        >
                          {padTableNumber(table.number)}
                        </Typography>
                      </Box>

                      {tableReadyCount > 0 ? (
                        <Stack
                          direction="row"
                          spacing={0.4}
                          alignItems="center"
                          sx={{
                            px: 0.9,
                            py: 0.3,
                            borderRadius: 999,
                            bgcolor: readyColor,
                            color: '#fff',
                            flexShrink: 0,
                          }}
                        >
                          <IconBellRinging size={12} />
                          <Typography
                            component="span"
                            sx={{ fontSize: '0.7rem', fontWeight: 800 }}
                          >
                            {tableReadyCount}
                          </Typography>
                        </Stack>
                      ) : (
                        <Stack
                          direction="row"
                          spacing={0.5}
                          alignItems="center"
                          sx={{
                            px: 0.9,
                            py: 0.3,
                            borderRadius: 999,
                            bgcolor: alpha(statusColor, isDark ? 0.18 : 0.1),
                            flexShrink: 0,
                          }}
                        >
                          <Box
                            component="span"
                            sx={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              bgcolor: statusColor,
                            }}
                          />
                          <Typography
                            component="span"
                            sx={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: statusColor,
                            }}
                          >
                            {cfg.label}
                          </Typography>
                        </Stack>
                      )}
                    </Stack>

                    {tab ? (
                      <Box mt={1.5}>
                        <Typography
                          fontWeight={800}
                          sx={{ fontSize: '1.05rem', lineHeight: 1.2 }}
                        >
                          {formatBRL(tab.subtotal)}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: 'block', mt: 0.25 }}
                        >
                          {tab.itemsCount}{' '}
                          {tab.itemsCount === 1 ? 'item' : 'itens'} ·{' '}
                          {formatDuration(tab.openedAt, nowMs)}
                        </Typography>
                      </Box>
                    ) : (
                      <Typography
                        variant="caption"
                        fontWeight={600}
                        sx={{
                          display: 'block',
                          mt: 2.25,
                          color: isOpening ? statusColor : 'text.disabled',
                        }}
                      >
                        {isOpening ? 'Abrindo mesa...' : 'Toque para abrir'}
                      </Typography>
                    )}
                  </ButtonBase>

                  {tab && table.status === 'OCCUPIED' ? (
                    <Box sx={{ px: 1.25, pb: 1.25 }}>
                      <Button
                        fullWidth
                        disableElevation
                        startIcon={<IconPlus size={15} />}
                        onClick={() =>
                          navigate(
                            `/garcom/comanda/${tab.id}/adicionar`,
                            navigationState,
                          )
                        }
                        sx={{
                          minHeight: 36,
                          borderRadius: 2,
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          textTransform: 'none',
                          color: 'primary.main',
                          bgcolor: alpha(
                            theme.palette.primary.main,
                            isDark ? 0.16 : 0.08,
                          ),
                          '&:hover': {
                            bgcolor: alpha(
                              theme.palette.primary.main,
                              isDark ? 0.24 : 0.14,
                            ),
                          },
                        }}
                      >
                        Pedido
                      </Button>
                    </Box>
                  ) : null}
                </Paper>
              </Grid>
            );
          })}
        </Grid>
      )}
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
