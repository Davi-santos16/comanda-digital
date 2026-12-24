import {
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconBellRinging,
  IconCheck,
  IconChevronRight,
  IconClock,
  IconFlame,
  IconPackage,
  IconPrinter,
} from '@tabler/icons-react';
import { parseOrderNotes, ThermalPaperWidth } from 'src/utils/thermalPrinter';
import type { KitchenQueueItem } from './KitchenQueue';
import {
  formatKitchenOrigin,
  getElapsedInfo,
  KitchenOrderGroup,
} from './kitchenOrderUtils';

interface KitchenOrderCardProps {
  group: KitchenOrderGroup;
  nowMs: number;
  paperWidth: ThermalPaperWidth;
  isUpdating: boolean;
  updatingItemId: string | null;
  canStepBack: boolean;
  onUpdateGroupStatus: (
    group: KitchenOrderGroup,
    nextStatus: 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED',
  ) => void;
  onUpdateSingleItemStatus: (
    item: KitchenQueueItem,
    originLabel: string,
    nextStatus: 'PREPARING' | 'READY' | 'DELIVERED',
  ) => void;
  onPrintGroup: (group: KitchenOrderGroup, originLabel: string) => void;
}

const KitchenOrderCard = ({
  group,
  nowMs,
  paperWidth,
  isUpdating,
  updatingItemId,
  canStepBack,
  onUpdateGroupStatus,
  onUpdateSingleItemStatus,
  onPrintGroup,
}: KitchenOrderCardProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const stageColor =
    group.status === 'PENDING'
      ? theme.palette.operational.orderPending
      : group.status === 'PREPARING'
        ? theme.palette.operational.orderPreparing
        : theme.palette.operational.orderReady;

  const elapsed = getElapsedInfo(group.oldestCreatedAt, nowMs);
  const isLateActive = group.status !== 'READY' && elapsed.severity === 'urgent';
  const isTakeoutOrder = group.tabType === 'TAKEOUT';
  const isCounterOrder = group.tabType === 'COUNTER';
  const originLabel = formatKitchenOrigin(group);

  const primaryTitle =
    isTakeoutOrder && group.customerName?.trim()
      ? group.customerName.trim()
      : originLabel;

  const totalUnits = group.items.reduce((sum, item) => sum + item.quantity, 0);
  const createdTimeLabel = new Date(group.oldestCreatedAt).toLocaleTimeString(
    'pt-BR',
    { hour: '2-digit', minute: '2-digit' },
  );

  const headerAccent = isLateActive ? theme.palette.error.main : stageColor;

  const nextSingleItemStatus: 'PREPARING' | 'READY' | 'DELIVERED' =
    group.status === 'PENDING'
      ? 'PREPARING'
      : group.status === 'PREPARING'
        ? 'READY'
        : 'DELIVERED';

  const nextSingleItemTooltip =
    group.status === 'PENDING'
      ? 'Iniciar só este item'
      : group.status === 'PREPARING'
        ? 'Marcar só este item como pronto'
        : 'Marcar só este item como entregue';

  return (
    <Paper
      elevation={0}
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 2.5,
        overflow: 'hidden',
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: isLateActive
          ? alpha(theme.palette.error.main, 0.7)
          : isTakeoutOrder
            ? alpha(theme.palette.operational.takeoutTab, 0.55)
            : 'divider',
        boxShadow: isDark
          ? '0 3px 12px rgba(0,0,0,0.34)'
          : '0 2px 10px rgba(15,23,42,0.06)',
        transition: 'border-color 160ms ease, box-shadow 160ms ease',
      }}
    >
      {/* Faixa colorida superior indicando etapa ou atraso */}
      <Box sx={{ height: 4, bgcolor: headerAccent, flexShrink: 0 }} />

      {/* Cabeçalho compacto estilo ticket KDS */}
      <Box
        sx={{
          px: 1.75,
          pt: 1.25,
          pb: 1.1,
          bgcolor: alpha(headerAccent, isDark ? 0.14 : 0.06),
          borderBottom: '1px solid',
          borderColor: alpha(headerAccent, isDark ? 0.25 : 0.18),
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="flex-start"
          spacing={1}
        >
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Stack
              direction="row"
              spacing={0.75}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <Typography
                variant="h6"
                fontWeight={900}
                sx={{
                  fontSize: '1.05rem',
                  lineHeight: 1.15,
                  letterSpacing: '-0.015em',
                }}
              >
                {primaryTitle}
              </Typography>

              {isTakeoutOrder ? (
                <Chip
                  size="small"
                  icon={<IconPackage size={12} color="#fff" />}
                  label="VIAGEM"
                  sx={{
                    height: 20,
                    fontSize: '0.65rem',
                    fontWeight: 900,
                    letterSpacing: 0.4,
                    bgcolor: theme.palette.operational.takeoutTab,
                    color: '#fff',
                    '& .MuiChip-label': { px: 0.65 },
                  }}
                />
              ) : isCounterOrder ? (
                <Chip
                  size="small"
                  label="BALCÃO"
                  color="secondary"
                  sx={{
                    height: 20,
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    '& .MuiChip-label': { px: 0.65 },
                  }}
                />
              ) : null}
            </Stack>

            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: 'block',
                mt: 0.35,
                fontSize: '0.73rem',
                fontWeight: 600,
              }}
              noWrap
            >
              {createdTimeLabel}
              {group.waiterNames.length > 0
                ? ` · ${group.waiterNames.join(', ')}`
                : ''}
              {` · ${totalUnits} un.`}
              {isTakeoutOrder && group.customerPhone
                ? ` · ${group.customerPhone}`
                : ''}
            </Typography>
          </Box>

          <Stack
            direction="row"
            spacing={0.5}
            alignItems="center"
            sx={{ flexShrink: 0 }}
          >
            <Chip
              size="small"
              icon={
                <IconClock
                  size={13}
                  color={
                    isLateActive
                      ? '#fff'
                      : elapsed.severity === 'warning' &&
                          group.status !== 'READY'
                        ? theme.palette.warning.dark
                        : undefined
                  }
                />
              }
              label={elapsed.compactText}
              sx={{
                height: 24,
                fontSize: '0.72rem',
                fontWeight: 800,
                ...(isLateActive
                  ? {
                      bgcolor: 'error.main',
                      color: '#fff',
                    }
                  : elapsed.severity === 'warning' && group.status !== 'READY'
                    ? {
                        bgcolor: alpha(theme.palette.warning.main, 0.2),
                        color: 'warning.dark',
                      }
                    : {
                        bgcolor: 'background.paper',
                        border: '1px solid',
                        borderColor: 'divider',
                        color: 'text.primary',
                      }),
              }}
            />

            <Tooltip title={`Imprimir / Reimprimir via (${paperWidth})`}>
              <IconButton
                size="small"
                aria-label="Imprimir via da cozinha"
                onClick={() => onPrintGroup(group, originLabel)}
                sx={{
                  width: 28,
                  height: 28,
                  bgcolor: 'background.paper',
                  border: '1px solid',
                  borderColor: 'divider',
                  '&:hover': {
                    borderColor: 'primary.main',
                    color: 'primary.main',
                  },
                }}
              >
                <IconPrinter size={15} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {/* Corpo do Ticket: Lista limpa e escaneável dos pratos */}
      <Box sx={{ px: 1.75, py: 1, flex: 1 }}>
        {group.items.map((item, idx) => {
          const parsedNotes = parseOrderNotes(item.notes);
          const isSingleUpdating = updatingItemId === item.id;
          const isMultiQty = item.quantity > 1;

          return (
            <Box
              key={item.id}
              sx={{
                py: 1,
                borderBottom:
                  idx < group.items.length - 1 ? '1px dashed' : 'none',
                borderColor: 'divider',
              }}
            >
              <Stack
                direction="row"
                spacing={1.15}
                alignItems="flex-start"
              >
                {/* Badge de quantidade (destaque invertido quando > 1) */}
                <Box
                  sx={{
                    minWidth: 32,
                    height: 28,
                    px: 0.75,
                    borderRadius: 1.25,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    fontSize: '0.84rem',
                    fontWeight: 900,
                    mt: 0.1,
                    ...(isMultiQty
                      ? {
                          bgcolor: stageColor,
                          color: '#fff',
                        }
                      : {
                          bgcolor: alpha(stageColor, isDark ? 0.2 : 0.11),
                          color: stageColor,
                          border: `1px solid ${alpha(stageColor, 0.3)}`,
                        }),
                  }}
                >
                  {item.quantity}x
                </Box>

                {/* Nome, categoria discreta, adicionais e observação */}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography
                    variant="subtitle1"
                    fontWeight={800}
                    sx={{
                      fontSize: '0.95rem',
                      lineHeight: 1.25,
                      wordBreak: 'break-word',
                    }}
                  >
                    {item.product.name}
                  </Typography>

                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      display: 'block',
                      mt: 0.15,
                    }}
                  >
                    {item.product.category.name}
                  </Typography>

                  {parsedNotes.addons.length > 0 ? (
                    <Stack
                      direction="row"
                      flexWrap="wrap"
                      gap={0.5}
                      mt={0.65}
                    >
                      {parsedNotes.addons.map((addonLabel, addonIdx) => (
                        <Box
                          key={`${item.id}-addon-${addonIdx}`}
                          sx={{
                            px: 0.85,
                            py: 0.2,
                            borderRadius: 1,
                            fontSize: '0.73rem',
                            fontWeight: 700,
                            bgcolor: alpha(
                              theme.palette.primary.main,
                              isDark ? 0.2 : 0.09,
                            ),
                            color: isDark ? 'primary.light' : 'primary.dark',
                          }}
                        >
                          {addonLabel.startsWith('+')
                            ? addonLabel
                            : `+ ${addonLabel}`}
                        </Box>
                      ))}
                    </Stack>
                  ) : null}

                  {parsedNotes.observation ? (
                    <Box
                      sx={{
                        mt: 0.75,
                        px: 1,
                        py: 0.55,
                        borderRadius: 1,
                        borderLeft: '3px solid',
                        borderColor: 'error.main',
                        bgcolor: alpha(
                          theme.palette.error.main,
                          isDark ? 0.16 : 0.07,
                        ),
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 0.65,
                      }}
                    >
                      <IconAlertTriangle
                        size={15}
                        color={theme.palette.error.main}
                        style={{ flexShrink: 0, marginTop: 2 }}
                      />
                      <Typography
                        variant="caption"
                        fontWeight={800}
                        color="error.main"
                        sx={{
                          fontSize: '0.78rem',
                          lineHeight: 1.3,
                          wordBreak: 'break-word',
                        }}
                      >
                        OBS: {parsedNotes.observation}
                      </Typography>
                    </Box>
                  ) : null}
                </Box>

                {/* Avanço rápido de item individual (útil quando um prato fica pronto antes do outro) */}
                {group.items.length > 1 ? (
                  <Tooltip title={nextSingleItemTooltip}>
                    <span>
                      <IconButton
                        size="small"
                        disabled={isUpdating || isSingleUpdating}
                        aria-label={nextSingleItemTooltip}
                        onClick={() =>
                          onUpdateSingleItemStatus(
                            item,
                            originLabel,
                            nextSingleItemStatus,
                          )
                        }
                        sx={{
                          width: 26,
                          height: 26,
                          flexShrink: 0,
                          border: '1px solid',
                          borderColor: 'divider',
                          color: 'text.secondary',
                          '&:hover': {
                            borderColor: stageColor,
                            color: stageColor,
                          },
                        }}
                      >
                        <IconChevronRight size={15} />
                      </IconButton>
                    </span>
                  </Tooltip>
                ) : null}
              </Stack>
            </Box>
          );
        })}
      </Box>

      {/* Lembrete discreto de embalagem para pedidos de retirada */}
      {isTakeoutOrder ? (
        <Box
          sx={{
            px: 1.75,
            py: 0.55,
            bgcolor: alpha(
              theme.palette.operational.takeoutTab,
              isDark ? 0.18 : 0.09,
            ),
            borderTop: '1px dashed',
            borderColor: alpha(theme.palette.operational.takeoutTab, 0.35),
            display: 'flex',
            alignItems: 'center',
            gap: 0.65,
          }}
        >
          <IconPackage
            size={14}
            color={theme.palette.operational.takeoutTab}
          />
          <Typography
            variant="caption"
            fontWeight={800}
            sx={{ color: theme.palette.operational.takeoutTab, fontSize: '0.72rem' }}
          >
            {group.status === 'READY'
              ? `Pronto p/ retirada${group.customerName ? ` — chamar ${group.customerName}` : ''}`
              : 'Embalar para viagem'}
          </Typography>
        </Box>
      ) : null}

      {/* Rodapé de ação em linha única */}
      <Box
        sx={{
          px: 1.5,
          py: 1.15,
          borderTop: '1px solid',
          borderColor: 'divider',
          bgcolor: isDark
            ? 'rgba(255,255,255,0.02)'
            : 'rgba(15,23,42,0.02)',
        }}
      >
        {group.status === 'PENDING' ? (
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              color="info"
              size="medium"
              fullWidth
              disabled={isUpdating}
              startIcon={<IconFlame size={17} />}
              onClick={() => onUpdateGroupStatus(group, 'PREPARING')}
              sx={{ fontWeight: 800, minHeight: 40, flex: 1 }}
            >
              {isUpdating ? 'Atualizando...' : 'Preparar'}
            </Button>
            <Tooltip title="Pular preparo e marcar direto como Pronto">
              <span>
                <Button
                  variant="outlined"
                  color="success"
                  size="medium"
                  disabled={isUpdating}
                  startIcon={<IconCheck size={16} />}
                  onClick={() => onUpdateGroupStatus(group, 'READY')}
                  sx={{ fontWeight: 800, minHeight: 40, px: 1.5 }}
                >
                  Pronto
                </Button>
              </span>
            </Tooltip>
          </Stack>
        ) : null}

        {group.status === 'PREPARING' ? (
          <Stack direction="row" spacing={1} alignItems="center">
            {canStepBack ? (
              <Tooltip title="Voltar para Na Fila">
                <span>
                  <IconButton
                    size="small"
                    disabled={isUpdating}
                    aria-label="Voltar para Na Fila"
                    onClick={() => onUpdateGroupStatus(group, 'PENDING')}
                    sx={{
                      width: 40,
                      height: 40,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1.5,
                    }}
                  >
                    <IconArrowBackUp size={18} />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
            <Button
              variant="contained"
              color="success"
              size="medium"
              fullWidth
              disabled={isUpdating}
              startIcon={<IconBellRinging size={18} />}
              onClick={() => onUpdateGroupStatus(group, 'READY')}
              sx={{ fontWeight: 800, minHeight: 42, flex: 1 }}
            >
              {isUpdating
                ? 'Atualizando...'
                : isTakeoutOrder
                  ? 'Pronto p/ Retirada'
                  : 'Marcar Pronto'}
            </Button>
          </Stack>
        ) : null}

        {group.status === 'READY' ? (
          <Stack direction="row" spacing={1} alignItems="center">
            {canStepBack ? (
              <Tooltip title="Voltar para Em Preparo">
                <span>
                  <IconButton
                    size="small"
                    disabled={isUpdating}
                    aria-label="Voltar para Em Preparo"
                    onClick={() => onUpdateGroupStatus(group, 'PREPARING')}
                    sx={{
                      width: 40,
                      height: 40,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1.5,
                    }}
                  >
                    <IconArrowBackUp size={18} />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
            <Button
              variant="outlined"
              color="success"
              size="medium"
              fullWidth
              disabled={isUpdating}
              startIcon={<IconCheck size={17} />}
              onClick={() => onUpdateGroupStatus(group, 'DELIVERED')}
              sx={{ fontWeight: 800, minHeight: 40, flex: 1 }}
            >
              {isUpdating
                ? 'Confirmando...'
                : isTakeoutOrder
                  ? 'Cliente já retirou'
                  : 'Garçom já buscou'}
            </Button>
          </Stack>
        ) : null}
      </Box>
    </Paper>
  );
};

export default KitchenOrderCard;
