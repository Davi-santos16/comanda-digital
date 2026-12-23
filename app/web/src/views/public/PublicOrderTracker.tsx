import { Fragment, KeyboardEvent, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  IconButton,
  Paper,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconAlertCircle,
  IconArrowLeft,
  IconBellRinging,
  IconCheck,
  IconChefHat,
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconCircleCheck,
  IconClock,
  IconLock,
  IconMapPin,
  IconMinus,
  IconPlus,
  IconQrcode,
  IconReceipt2,
  IconRefresh,
  IconToolsKitchen2,
  IconUsers,
} from '@tabler/icons-react';
import { getOptimizedCloudinaryUrl } from 'src/utils/imageUpload';
import { parseOrderNotes } from 'src/utils/thermalPrinter';
import {
  ACTIVE_SORT_PRIORITY,
  ORDER_STATUS_META as STATUS_META,
  ORDER_STEP_ORDER as STEP_ORDER,
  PublicOrderItemStatus,
  PublicTabOrderItem,
  PublicTableTabData,
  formatBRL,
  formatElapsedMinutes,
  formatTimeHHMM,
  getOrderStatusSummary,
  getReadableAccentColor,
} from './publicOrderUtils';

function handleClickableKeyDown(
  event: KeyboardEvent<HTMLElement>,
  onTrigger: () => void,
): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onTrigger();
  }
}

interface OrderProgressStepperProps {
  status: PublicOrderItemStatus;
  accentColor: string;
}

const OrderProgressStepper = ({
  status,
  accentColor,
}: OrderProgressStepperProps) => {
  const currentStep = STATUS_META[status].stepIndex;
  const isCompletedAll = status === 'DELIVERED';
  const stepColor = isCompletedAll ? '#198754' : accentColor;

  return (
    <Box sx={{ mt: 1.5, pt: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          position: 'relative',
          alignItems: 'start',
        }}
      >
        {/* Linha de fundo entre o centro do 1º e do 4º passo */}
        <Box
          sx={{
            position: 'absolute',
            top: 10,
            left: '12.5%',
            right: '12.5%',
            height: 3,
            borderRadius: 99,
            bgcolor: 'divider',
            zIndex: 0,
          }}
        />
        {/* Linha de progresso preenchida */}
        <Box
          sx={{
            position: 'absolute',
            top: 10,
            left: '12.5%',
            width: `${(currentStep / 3) * 75}%`,
            height: 3,
            borderRadius: 99,
            bgcolor: stepColor,
            transition: 'width 280ms ease',
            zIndex: 1,
          }}
        />

        {STEP_ORDER.map((step, idx) => {
          const reached = idx <= currentStep;
          const isCurrent = idx === currentStep;
          const isPast = idx < currentStep || isCompletedAll;

          return (
            <Stack
              key={step.status}
              alignItems="center"
              spacing={0.5}
              sx={{ position: 'relative', zIndex: 2 }}
            >
              <Box
                sx={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: reached ? stepColor : 'background.paper',
                  border: '2px solid',
                  borderColor: reached ? stepColor : 'divider',
                  color: reached ? '#FFFFFF' : 'text.disabled',
                  boxShadow:
                    isCurrent && !isCompletedAll
                      ? `0 0 0 4px ${alpha(stepColor, 0.2)}`
                      : 'none',
                  transition: 'all 220ms ease',
                }}
              >
                {isPast ? (
                  <IconCheck size={12} stroke={3} />
                ) : isCurrent && step.status === 'PREPARING' ? (
                  <IconChefHat size={12} />
                ) : isCurrent && step.status === 'READY' ? (
                  <IconBellRinging size={12} />
                ) : (
                  <Box
                    sx={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      bgcolor: reached ? '#FFFFFF' : 'text.disabled',
                    }}
                  />
                )}
              </Box>
              <Typography
                variant="caption"
                align="center"
                sx={{
                  fontSize: '0.67rem',
                  lineHeight: 1.15,
                  fontWeight: isCurrent ? 800 : reached ? 600 : 500,
                  color: isCurrent
                    ? stepColor
                    : reached
                      ? 'text.primary'
                      : 'text.disabled',
                }}
              >
                {step.shortLabel}
              </Typography>
            </Stack>
          );
        })}
      </Box>
    </Box>
  );
};

interface OrderItemCardProps {
  item: PublicTabOrderItem;
  primaryColor: string;
  nowMs: number;
}

const OrderItemCard = ({ item, primaryColor, nowMs }: OrderItemCardProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const accentColor = getReadableAccentColor(primaryColor, isDark);
  const statusMeta = STATUS_META[item.status];
  const parsedNotes = parseOrderNotes(item.notes);
  const photoUrl = getOptimizedCloudinaryUrl(item.productImageUrl ?? null, {
    width: 220,
    height: 220,
    crop: 'fill',
  });
  const isReady = item.status === 'READY';
  const isDelivered = item.status === 'DELIVERED';
  const stepAccent =
    item.status === 'PREPARING' ? accentColor : statusMeta.color;
  const elapsedLabel = !isDelivered
    ? formatElapsedMinutes(item.createdAt, nowMs)
    : '';

  if (isDelivered) {
    return (
      <Paper
        elevation={0}
        sx={{
          px: 1.65,
          py: 1.35,
          borderRadius: 2.75,
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: isDark
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(15,23,42,0.07)',
          boxShadow: isDark
            ? '0 2px 8px rgba(0, 0, 0, 0.28)'
            : '0 2px 10px rgba(15, 23, 42, 0.04)',
          opacity: 0.9,
        }}
      >
        <Stack direction="row" spacing={1.35} alignItems="center">
          {photoUrl ? (
            <Box
              component="img"
              src={photoUrl}
              alt={item.productName}
              loading="lazy"
              sx={{
                width: 46,
                height: 46,
                borderRadius: 2,
                objectFit: 'cover',
                flexShrink: 0,
              }}
            />
          ) : (
            <Box
              sx={{
                width: 46,
                height: 46,
                borderRadius: 2,
                flexShrink: 0,
                bgcolor: alpha('#198754', isDark ? 0.18 : 0.1),
                color: isDark ? '#4ADE80' : '#198754',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconCheck size={20} stroke={2.5} />
            </Box>
          )}

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="flex-start"
              spacing={1}
            >
              <Typography
                variant="subtitle2"
                fontWeight={700}
                sx={{ lineHeight: 1.25 }}
              >
                <Box
                  component="span"
                  sx={{ color: accentColor, fontWeight: 800, mr: 0.55 }}
                >
                  {item.quantity}x
                </Box>
                {item.productName}
              </Typography>

              <Typography
                variant="subtitle2"
                fontWeight={800}
                sx={{ flexShrink: 0 }}
              >
                {formatBRL(item.quantity * item.unitPrice)}
              </Typography>
            </Stack>

            <Stack
              direction="row"
              spacing={0.85}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
              mt={0.4}
            >
              <Chip
                size="small"
                icon={<IconCheck size={12} stroke={2.8} />}
                label="Entregue"
                sx={{
                  height: 20,
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  bgcolor: alpha('#198754', isDark ? 0.2 : 0.1),
                  color: isDark ? '#4ADE80' : '#157347',
                  '& .MuiChip-icon': { color: 'inherit', ml: 0.5 },
                }}
              />
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: '0.7rem' }}
              >
                Pedido às {formatTimeHHMM(item.createdAt)}
              </Typography>
            </Stack>

            {parsedNotes.addons.length > 0 || parsedNotes.observation ? (
              <Stack spacing={0.35} mt={0.65}>
                {parsedNotes.addons.length > 0 ? (
                  <Stack
                    direction="row"
                    spacing={0.5}
                    flexWrap="wrap"
                    useFlexGap
                  >
                    {parsedNotes.addons.map((addon, idx) => (
                      <Chip
                        key={`${item.id}-addon-${idx}`}
                        size="small"
                        variant="outlined"
                        label={`+ ${addon}`}
                        sx={{
                          height: 19,
                          fontSize: '0.66rem',
                          fontWeight: 600,
                          bgcolor: 'background.default',
                        }}
                      />
                    ))}
                  </Stack>
                ) : null}

                {parsedNotes.observation ? (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontStyle: 'italic' }}
                  >
                    Obs: {parsedNotes.observation}
                  </Typography>
                ) : null}
              </Stack>
            ) : null}
          </Box>
        </Stack>
      </Paper>
    );
  }

  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.85,
        borderRadius: 3,
        bgcolor: isReady
          ? alpha('#198754', isDark ? 0.1 : 0.04)
          : 'background.paper',
        border: '1px solid',
        borderColor: isReady
          ? alpha('#198754', 0.45)
          : isDark
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(15,23,42,0.07)',
        boxShadow: isDark
          ? '0 2px 10px rgba(0, 0, 0, 0.32)'
          : '0 2px 12px rgba(15, 23, 42, 0.05)',
      }}
    >
      <Stack direction="row" spacing={1.6} alignItems="flex-start">
        {/* Foto ou ícone do item */}
        {photoUrl ? (
          <Box
            component="img"
            src={photoUrl}
            alt={item.productName}
            loading="lazy"
            sx={{
              width: 66,
              height: 66,
              borderRadius: 2.25,
              objectFit: 'cover',
              flexShrink: 0,
            }}
          />
        ) : (
          <Box
            sx={{
              width: 66,
              height: 66,
              borderRadius: 2.25,
              flexShrink: 0,
              background: `linear-gradient(135deg, ${alpha(accentColor, 0.18)}, ${alpha(accentColor, 0.06)})`,
              color: accentColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconToolsKitchen2 size={26} />
          </Box>
        )}

        {/* Informações principais */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="flex-start"
            spacing={1}
          >
            <Typography
              variant="subtitle2"
              fontWeight={800}
              sx={{ lineHeight: 1.25 }}
            >
              <Box
                component="span"
                sx={{
                  color: accentColor,
                  mr: 0.6,
                }}
              >
                {item.quantity}x
              </Box>
              {item.productName}
            </Typography>

            <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
              <Typography variant="subtitle2" fontWeight={800}>
                {formatBRL(item.quantity * item.unitPrice)}
              </Typography>
              {item.quantity > 1 ? (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  sx={{ fontSize: '0.68rem', lineHeight: 1.1 }}
                >
                  {formatBRL(item.unitPrice)} un.
                </Typography>
              ) : null}
            </Box>
          </Stack>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            mt={0.6}
          >
            <Chip
              size="small"
              color={statusMeta.chipColor}
              label={statusMeta.label}
              sx={{
                height: 21,
                fontWeight: 800,
                fontSize: '0.68rem',
              }}
            />
            <Stack
              direction="row"
              spacing={0.4}
              alignItems="center"
              sx={{ color: 'text.secondary' }}
            >
              <IconClock size={13} />
              <Typography variant="caption" sx={{ fontSize: '0.72rem' }}>
                {formatTimeHHMM(item.createdAt)}
                {elapsedLabel ? ` · ${elapsedLabel}` : ''}
              </Typography>
            </Stack>
          </Stack>

          {parsedNotes.addons.length > 0 || parsedNotes.observation ? (
            <Stack spacing={0.4} mt={0.85}>
              {parsedNotes.addons.length > 0 ? (
                <Stack
                  direction="row"
                  spacing={0.5}
                  flexWrap="wrap"
                  useFlexGap
                >
                  {parsedNotes.addons.map((addon, idx) => (
                    <Chip
                      key={`${item.id}-addon-${idx}`}
                      size="small"
                      variant="outlined"
                      label={`+ ${addon}`}
                      sx={{
                        height: 20,
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        bgcolor: 'background.default',
                      }}
                    />
                  ))}
                </Stack>
              ) : null}

              {parsedNotes.observation ? (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontStyle: 'italic' }}
                >
                  Obs: {parsedNotes.observation}
                </Typography>
              ) : null}
            </Stack>
          ) : null}
        </Box>
      </Stack>

      <OrderProgressStepper status={item.status} accentColor={stepAccent} />
    </Paper>
  );
};

/* =========================================================================
 * LiveOrderBanner — Cartão compacto exibido no topo da aba "Cardápio"
 * ========================================================================= */
export interface LiveOrderBannerProps {
  tableTab: PublicTableTabData | null;
  loading: boolean;
  error: string | null;
  primaryColor: string;
  locating: boolean;
  onOpenOrderTab: () => void;
  onRequestLocation: () => void;
}

export const LiveOrderBanner = ({
  tableTab,
  loading,
  error,
  primaryColor,
  locating,
  onOpenOrderTab,
  onRequestLocation,
}: LiveOrderBannerProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const accentColor = useMemo(
    () => getReadableAccentColor(primaryColor, isDark),
    [primaryColor, isDark],
  );
  const primaryContrast = useMemo(() => {
    try {
      return theme.palette.getContrastText(primaryColor);
    } catch {
      return '#FFFFFF';
    }
  }, [theme, primaryColor]);

  if (loading && !tableTab) {
    return (
      <Skeleton
        variant="rounded"
        height={68}
        sx={{ mt: 1.5, borderRadius: 2.5 }}
      />
    );
  }

  if (error) {
    return (
      <Alert
        severity="warning"
        icon={<IconAlertCircle size={18} />}
        sx={{ mt: 1.5, borderRadius: 2.5 }}
      >
        {error}
      </Alert>
    );
  }

  if (
    !tableTab ||
    tableTab.tabAccess === 'DISABLED' ||
    tableTab.tabAccess === 'NO_SESSION'
  ) {
    return null;
  }

  if (tableTab.tabAccess === 'SESSION_EXPIRED') {
    return (
      <Alert
        severity="info"
        icon={<IconCircleCheck size={18} />}
        sx={{ mt: 1.5, borderRadius: 2.5 }}
      >
        Sua comanda anterior foi encerrada. Se iniciar um novo atendimento,
        escaneie novamente o QR Code da mesa.
      </Alert>
    );
  }

  if (!tableTab.table) {
    return null;
  }

  const tableLabel = `Mesa ${String(tableTab.table.number).padStart(2, '0')}`;

  if (tableTab.tabAccess === 'LOCATION_REQUIRED') {
    return (
      <Paper
        variant="outlined"
        sx={{
          mt: 1.5,
          p: 1.5,
          borderRadius: 2.5,
          borderColor: alpha(accentColor, 0.35),
          bgcolor: alpha(accentColor, isDark ? 0.12 : 0.05),
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.25}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
        >
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: alpha(accentColor, isDark ? 0.2 : 0.14),
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <IconMapPin size={20} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" fontWeight={800}>
                {tableLabel} · Acompanhe seu pedido ao vivo
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Confirme sua localização no restaurante para ver os pedidos da
                mesa.
              </Typography>
            </Box>
          </Stack>

          <Button
            size="small"
            variant="contained"
            disabled={locating}
            onClick={onRequestLocation}
            sx={{
              bgcolor: primaryColor,
              color: primaryContrast,
              fontWeight: 700,
              borderRadius: 2,
              flexShrink: 0,
              '&:hover': { bgcolor: primaryColor, filter: 'brightness(0.92)' },
            }}
          >
            {locating ? 'Verificando...' : 'Ver meu pedido'}
          </Button>
        </Stack>
      </Paper>
    );
  }

  if (tableTab.tabAccess === 'OUT_OF_RANGE') {
    return (
      <Paper
        variant="outlined"
        role="button"
        tabIndex={0}
        onClick={onOpenOrderTab}
        onKeyDown={(e) => handleClickableKeyDown(e, onOpenOrderTab)}
        sx={{
          mt: 1.5,
          px: 1.75,
          py: 1.25,
          borderRadius: 2.5,
          bgcolor: 'background.paper',
          cursor: 'pointer',
          outline: 'none',
          '&:focus-visible': {
            borderColor: accentColor,
            boxShadow: `0 0 0 3px ${alpha(accentColor, 0.24)}`,
          },
        }}
      >
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          justifyContent="space-between"
        >
          <Stack direction="row" spacing={1.25} alignItems="center">
            <IconLock size={18} color={theme.palette.text.secondary} />
            <Box>
              <Typography variant="subtitle2" fontWeight={700}>
                {tableLabel} · Comanda protegida
              </Typography>
              <Typography variant="caption" color="text.secondary">
                A comanda fica visível apenas dentro do restaurante.
              </Typography>
            </Box>
          </Stack>
          <IconChevronRight size={18} color={theme.palette.text.secondary} />
        </Stack>
      </Paper>
    );
  }

  const tab = tableTab.activeTab;

  if (tableTab.tabAccess === 'NO_ACTIVE_TAB' || !tab || tab.items.length === 0) {
    return (
      <Paper
        variant="outlined"
        role="button"
        tabIndex={0}
        onClick={onOpenOrderTab}
        onKeyDown={(e) => handleClickableKeyDown(e, onOpenOrderTab)}
        sx={{
          mt: 1.5,
          px: 1.75,
          py: 1.35,
          borderRadius: 2.5,
          borderColor: alpha(accentColor, 0.28),
          bgcolor: alpha(accentColor, isDark ? 0.1 : 0.04),
          cursor: 'pointer',
          outline: 'none',
          transition: 'border-color 0.15s ease',
          '&:hover': { borderColor: accentColor },
          '&:focus-visible': {
            borderColor: accentColor,
            boxShadow: `0 0 0 3px ${alpha(accentColor, 0.24)}`,
          },
        }}
      >
        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          justifyContent="space-between"
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                bgcolor: alpha(accentColor, isDark ? 0.2 : 0.12),
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <IconReceipt2 size={19} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" fontWeight={800}>
                {tab ? `${tableLabel} aberta` : `Você está na ${tableLabel}`}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block">
                Faça seu pedido com o garçom e acompanhe preparo e conta aqui.
              </Typography>
            </Box>
          </Stack>

          <Stack
            direction="row"
            spacing={0.25}
            alignItems="center"
            sx={{ color: accentColor, flexShrink: 0 }}
          >
            <Typography variant="caption" fontWeight={800}>
              Meu Pedido
            </Typography>
            <IconChevronRight size={16} />
          </Stack>
        </Stack>
      </Paper>
    );
  }

  const summary = getOrderStatusSummary(tab.items, primaryColor);
  const bannerFill = summary.ready > 0 ? '#198754' : primaryColor;
  const bannerBorderAccent =
    summary.ready > 0 ? (isDark ? '#4ADE80' : '#198754') : accentColor;

  return (
    <Paper
      variant="outlined"
      role="button"
      tabIndex={0}
      onClick={onOpenOrderTab}
      onKeyDown={(e) => handleClickableKeyDown(e, onOpenOrderTab)}
      sx={{
        mt: 1.5,
        p: 1.6,
        borderRadius: 2.5,
        borderColor: alpha(bannerBorderAccent, 0.45),
        bgcolor: alpha(bannerBorderAccent, isDark ? 0.12 : 0.06),
        cursor: 'pointer',
        outline: 'none',
        transition: 'transform 0.12s ease, border-color 0.15s ease',
        '&:hover': { borderColor: bannerBorderAccent },
        '&:focus-visible': {
          borderColor: bannerBorderAccent,
          boxShadow: `0 0 0 3px ${alpha(bannerBorderAccent, 0.24)}`,
        },
        '&:active': { transform: 'scale(0.99)' },
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={1.25}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              bgcolor: bannerFill,
              color:
                bannerFill === primaryColor ? primaryContrast : '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {summary.ready > 0 ? (
              <IconBellRinging size={20} />
            ) : summary.preparing > 0 ? (
              <IconChefHat size={20} />
            ) : (
              <IconReceipt2 size={20} />
            )}
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Stack
              direction="row"
              spacing={0.75}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <Typography variant="subtitle2" fontWeight={800}>
                {tableLabel} · {summary.headline}
              </Typography>
              {tab.status === 'CLOSING' ? (
                <Chip
                  size="small"
                  color="error"
                  label="Fechando conta"
                  sx={{ height: 19, fontSize: '0.66rem', fontWeight: 700 }}
                />
              ) : null}
            </Stack>
            <Typography variant="caption" color="text.secondary" display="block">
              {summary.totalQuantity}{' '}
              {summary.totalQuantity === 1 ? 'item pedido' : 'itens pedidos'} ·
              Total estimado <strong>{formatBRL(tab.total)}</strong>
            </Typography>
          </Box>
        </Stack>

        <Chip
          size="small"
          label="Acompanhar"
          icon={<IconChevronRight size={14} />}
          sx={{
            flexDirection: 'row-reverse',
            bgcolor: bannerFill,
            color:
              bannerFill === primaryColor ? primaryContrast : '#FFFFFF',
            fontWeight: 800,
            px: 0.5,
            flexShrink: 0,
            '& .MuiChip-icon': {
              color: 'inherit',
              mr: 0.5,
              ml: -0.5,
            },
          }}
        />
      </Stack>

      {/* Barra de progresso geral */}
      <Box
        sx={{
          mt: 1.25,
          height: 5,
          borderRadius: 99,
          bgcolor: alpha(bannerBorderAccent, 0.18),
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            height: '100%',
            width: `${summary.progressPercent}%`,
            borderRadius: 99,
            bgcolor: bannerBorderAccent,
            transition: 'width 300ms ease',
          }}
        />
      </Box>
    </Paper>
  );
};

/* =========================================================================
 * PublicOrderTracker — Conteúdo completo da aba "Meu Pedido"
 * ========================================================================= */
export interface PublicOrderTrackerProps {
  tableTab: PublicTableTabData | null;
  loading: boolean;
  error: string | null;
  primaryColor: string;
  refreshing: boolean;
  lastUpdatedAt: Date | null;
  locating: boolean;
  locationError: string | null;
  onRefresh: () => void;
  onRequestLocation: () => void;
  onBackToMenu: () => void;
}

type StatusFilter = 'ALL' | PublicOrderItemStatus;

const PublicOrderTracker = ({
  tableTab,
  loading,
  error,
  primaryColor,
  refreshing,
  lastUpdatedAt,
  locating,
  locationError,
  onRefresh,
  onRequestLocation,
  onBackToMenu,
}: PublicOrderTrackerProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const accentColor = useMemo(
    () => getReadableAccentColor(primaryColor, isDark),
    [primaryColor, isDark],
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [splitOpen, setSplitOpen] = useState(false);
  const [peopleCount, setPeopleCount] = useState(2);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const primaryContrast = useMemo(() => {
    try {
      return theme.palette.getContrastText(primaryColor);
    } catch {
      return '#FFFFFF';
    }
  }, [theme, primaryColor]);

  const tab = tableTab?.activeTab ?? null;

  const summary = useMemo(
    () => getOrderStatusSummary(tab?.items ?? [], primaryColor),
    [tab?.items, primaryColor],
  );

  const effectiveStatusFilter: StatusFilter = useMemo(() => {
    if (statusFilter === 'ALL') return 'ALL';
    const hasMatches = (tab?.items ?? []).some(
      (item) => item.status === statusFilter,
    );
    return hasMatches ? statusFilter : 'ALL';
  }, [statusFilter, tab?.items]);

  const sortedItems = useMemo(() => {
    if (!tab) return [];
    const filtered =
      effectiveStatusFilter === 'ALL'
        ? tab.items
        : tab.items.filter((item) => item.status === effectiveStatusFilter);

    return [...filtered].sort((a, b) => {
      const priorityDiff =
        ACTIVE_SORT_PRIORITY[a.status] - ACTIVE_SORT_PRIORITY[b.status];
      if (priorityDiff !== 0) return priorityDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [tab, effectiveStatusFilter]);

  const inProgressItems = useMemo(
    () => sortedItems.filter((item) => item.status !== 'DELIVERED'),
    [sortedItems],
  );
  const deliveredItems = useMemo(
    () => sortedItems.filter((item) => item.status === 'DELIVERED'),
    [sortedItems],
  );

  // Atualiza o contador de tempo decorrido ("há X min") a cada 30s enquanto houver itens em andamento
  useEffect(() => {
    if (inProgressItems.length === 0) return undefined;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [inProgressItems.length]);

  if (loading && !tableTab) {
    return (
      <Stack spacing={2} mt={1}>
        <Skeleton variant="rounded" height={96} sx={{ borderRadius: 2.5 }} />
        <Skeleton variant="rounded" height={156} sx={{ borderRadius: 2.5 }} />
        <Skeleton variant="rounded" height={156} sx={{ borderRadius: 2.5 }} />
      </Stack>
    );
  }

  if (error || !tableTab) {
    return (
      <Paper
        variant="outlined"
        sx={{
          mt: 1,
          p: 3.5,
          textAlign: 'center',
          borderRadius: 2.5,
          bgcolor: 'background.paper',
        }}
      >
        <Box
          sx={{
            width: 52,
            height: 52,
            borderRadius: '50%',
            bgcolor: alpha('#D97706', 0.12),
            color: '#D97706',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 1.5,
          }}
        >
          <IconAlertCircle size={26} />
        </Box>
        <Typography variant="subtitle1" fontWeight={800} mb={0.75}>
          Não foi possível identificar esta mesa
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 380, mx: 'auto', mb: 2.5 }}
        >
          {error ||
            'O QR Code desta mesa pode ter sido renovado. Peça o código atualizado ao garçom ou continue navegando pelo cardápio.'}
        </Typography>
        <Button
          variant="contained"
          startIcon={<IconArrowLeft size={17} />}
          onClick={onBackToMenu}
          sx={{
            bgcolor: primaryColor,
            color: primaryContrast,
            fontWeight: 700,
            '&:hover': { bgcolor: primaryColor, filter: 'brightness(0.92)' },
          }}
        >
          Voltar ao Cardápio
        </Button>
      </Paper>
    );
  }

  if (tableTab.tabAccess === 'NO_SESSION') {
    return (
      <Paper
        variant="outlined"
        sx={{
          mt: 1,
          p: 3.5,
          textAlign: 'center',
          borderRadius: 2.5,
          bgcolor: 'background.paper',
        }}
      >
        <Box
          sx={{
            width: 58,
            height: 58,
            borderRadius: '50%',
            bgcolor: alpha(accentColor, isDark ? 0.2 : 0.12),
            color: accentColor,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 1.5,
          }}
        >
          <IconQrcode size={28} />
        </Box>
        <Typography variant="h6" fontWeight={800} mb={0.75}>
          Escaneie o QR Code da sua mesa
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 400, mx: 'auto', mb: 2.5 }}
        >
          Para proteger a privacidade dos clientes, o acompanhamento de pedidos
          e conta só é liberado ao escanear o QR Code na mesa dentro do
          restaurante.
        </Typography>
        <Button
          variant="contained"
          startIcon={<IconToolsKitchen2 size={17} />}
          onClick={onBackToMenu}
          sx={{
            bgcolor: primaryColor,
            color: primaryContrast,
            fontWeight: 700,
            minHeight: 44,
            px: 3,
            '&:hover': { bgcolor: primaryColor, filter: 'brightness(0.92)' },
          }}
        >
          Ver Cardápio
        </Button>
      </Paper>
    );
  }

  if (tableTab.tabAccess === 'SESSION_EXPIRED') {
    return (
      <Paper
        variant="outlined"
        sx={{
          mt: 1,
          p: 3.5,
          textAlign: 'center',
          borderRadius: 2.5,
          bgcolor: 'background.paper',
        }}
      >
        <Box
          sx={{
            width: 58,
            height: 58,
            borderRadius: '50%',
            bgcolor: alpha('#198754', 0.12),
            color: '#198754',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 1.5,
          }}
        >
          <IconCircleCheck size={30} />
        </Box>
        <Typography variant="h6" fontWeight={800} mb={0.75}>
          Comanda encerrada — Obrigado pela visita!
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 410, mx: 'auto', mb: 2.5 }}
        >
          Por segurança, o acesso aos pedidos desta visita foi encerrado
          automaticamente. Caso esteja no restaurante em um novo atendimento,
          basta escanear novamente o QR Code da sua mesa.
        </Typography>
        <Button
          variant="contained"
          startIcon={<IconToolsKitchen2 size={17} />}
          onClick={onBackToMenu}
          sx={{
            bgcolor: primaryColor,
            color: primaryContrast,
            fontWeight: 700,
            minHeight: 44,
            px: 3,
            '&:hover': { bgcolor: primaryColor, filter: 'brightness(0.92)' },
          }}
        >
          Explorar Cardápio
        </Button>
      </Paper>
    );
  }

  const tableLabel = tableTab.table
    ? `Mesa ${String(tableTab.table.number).padStart(2, '0')}`
    : 'Sua Mesa';

  if (tableTab.tabAccess === 'LOCATION_REQUIRED') {
    return (
      <Paper
        variant="outlined"
        sx={{
          mt: 1,
          p: 3.5,
          textAlign: 'center',
          borderRadius: 2.5,
          bgcolor: 'background.paper',
        }}
      >
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            bgcolor: alpha(accentColor, isDark ? 0.2 : 0.12),
            color: accentColor,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 1.5,
          }}
        >
          <IconMapPin size={28} />
        </Box>
        <Typography variant="h6" fontWeight={800} mb={0.75}>
          Confirme que você está no restaurante
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 400, mx: 'auto', mb: 2.5 }}
        >
          Para proteger a privacidade da <strong>{tableLabel}</strong>, o
          acompanhamento do pedido só é exibido enquanto você estiver no local.
        </Typography>

        {locationError ? (
          <Alert severity="warning" sx={{ mb: 2, textAlign: 'left' }}>
            {locationError}
          </Alert>
        ) : null}

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.25}
          justifyContent="center"
        >
          <Button
            variant="contained"
            disabled={locating}
            startIcon={<IconMapPin size={18} />}
            onClick={onRequestLocation}
            sx={{
              bgcolor: primaryColor,
              color: primaryContrast,
              fontWeight: 700,
              minHeight: 44,
              px: 3,
              '&:hover': { bgcolor: primaryColor, filter: 'brightness(0.92)' },
            }}
          >
            {locating ? 'Verificando localização...' : 'Permitir Localização'}
          </Button>
          <Button
            variant="outlined"
            startIcon={<IconArrowLeft size={17} />}
            onClick={onBackToMenu}
            sx={{ minHeight: 44 }}
          >
            Ver Cardápio
          </Button>
        </Stack>
      </Paper>
    );
  }

  if (tableTab.tabAccess === 'OUT_OF_RANGE') {
    return (
      <Paper
        variant="outlined"
        sx={{
          mt: 1,
          p: 3.5,
          textAlign: 'center',
          borderRadius: 2.5,
          bgcolor: 'background.paper',
        }}
      >
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            bgcolor: 'action.hover',
            color: 'text.secondary',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 1.5,
          }}
        >
          <IconLock size={26} />
        </Box>
        <Typography variant="h6" fontWeight={800} mb={0.75}>
          Pedido disponível apenas no restaurante
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 400, mx: 'auto', mb: 2.5 }}
        >
          Você parece estar fora da área do restaurante. Por privacidade, os
          pedidos da <strong>{tableLabel}</strong> ficam ocultos fora do local —
          mas o cardápio segue liberado!
        </Typography>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.25}
          justifyContent="center"
        >
          <Button
            variant="outlined"
            disabled={locating}
            startIcon={<IconMapPin size={17} />}
            onClick={onRequestLocation}
          >
            {locating ? 'Verificando...' : 'Tentar localização novamente'}
          </Button>
          <Button
            variant="contained"
            startIcon={<IconArrowLeft size={17} />}
            onClick={onBackToMenu}
            sx={{
              bgcolor: primaryColor,
              color: primaryContrast,
              fontWeight: 700,
              '&:hover': { bgcolor: primaryColor, filter: 'brightness(0.92)' },
            }}
          >
            Ver Cardápio
          </Button>
        </Stack>
      </Paper>
    );
  }

  if (tableTab.tabAccess === 'DISABLED') {
    return (
      <Paper
        variant="outlined"
        sx={{
          mt: 1,
          p: 3.5,
          textAlign: 'center',
          borderRadius: 2.5,
          bgcolor: 'background.paper',
        }}
      >
        <Typography variant="body2" color="text.secondary" mb={2}>
          A visualização da comanda pelo QR Code está desativada neste
          estabelecimento.
        </Typography>
        <Button
          variant="outlined"
          startIcon={<IconArrowLeft size={17} />}
          onClick={onBackToMenu}
        >
          Voltar ao Cardápio
        </Button>
      </Paper>
    );
  }

  if (tableTab.tabAccess === 'NO_ACTIVE_TAB' || !tab) {
    return (
      <Paper
        variant="outlined"
        sx={{
          mt: 1,
          p: 3.5,
          textAlign: 'center',
          borderRadius: 2.5,
          bgcolor: 'background.paper',
        }}
      >
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            bgcolor: alpha(accentColor, isDark ? 0.2 : 0.12),
            color: accentColor,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 1.5,
          }}
        >
          <IconReceipt2 size={28} />
        </Box>
        <Typography variant="h6" fontWeight={800} mb={0.75}>
          Nenhum pedido aberto na {tableLabel}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 400, mx: 'auto', mb: 2.5 }}
        >
          Assim que você fizer seu pedido com o garçom, os itens, o andamento do
          preparo na cozinha e o total da conta aparecerão aqui automaticamente.
        </Typography>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.25}
          justifyContent="center"
        >
          <Button
            variant="contained"
            startIcon={<IconToolsKitchen2 size={17} />}
            onClick={onBackToMenu}
            sx={{
              bgcolor: primaryColor,
              color: primaryContrast,
              fontWeight: 700,
              minHeight: 42,
              '&:hover': { bgcolor: primaryColor, filter: 'brightness(0.92)' },
            }}
          >
            Explorar Cardápio
          </Button>
          <Button
            variant="outlined"
            disabled={refreshing}
            startIcon={<IconRefresh size={17} />}
            onClick={onRefresh}
            sx={{ minHeight: 42 }}
          >
            {refreshing ? 'Verificando...' : 'Verificar agora'}
          </Button>
        </Stack>
      </Paper>
    );
  }

  const perPerson = Number((tab.total / Math.max(1, peopleCount)).toFixed(2));
  const distinctStatusesCount = [
    summary.pending > 0,
    summary.preparing > 0,
    summary.ready > 0,
    summary.delivered > 0,
  ].filter(Boolean).length;

  const cardSurfaceSx = {
    borderRadius: 3,
    bgcolor: 'background.paper',
    border: '1px solid',
    borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
    boxShadow: isDark
      ? '0 2px 10px rgba(0, 0, 0, 0.32)'
      : '0 2px 12px rgba(15, 23, 42, 0.05)',
  };

  return (
    <Stack spacing={2} mt={1}>
      {/* Cartão de Cabeçalho da Mesa e Status */}
      <Paper elevation={0} sx={{ p: 2.25, ...cardSurfaceSx }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="flex-start"
          spacing={1.25}
        >
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: 2,
                bgcolor: alpha(accentColor, isDark ? 0.2 : 0.12),
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <IconReceipt2 size={22} />
            </Box>
            <Box>
              <Stack
                direction="row"
                spacing={0.75}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                <Typography variant="h6" fontWeight={800} sx={{ lineHeight: 1.2 }}>
                  {tableLabel}
                </Typography>
                <Chip
                  size="small"
                  color={tab.status === 'CLOSING' ? 'error' : 'success'}
                  label={
                    tab.status === 'CLOSING'
                      ? 'Fechando a conta'
                      : 'Comanda aberta'
                  }
                  sx={{ height: 21, fontWeight: 700, fontSize: '0.68rem' }}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary" display="block">
                Aberta às {formatTimeHHMM(tab.openedAt)}
                {lastUpdatedAt
                  ? ` · Atualizado às ${formatTimeHHMM(lastUpdatedAt)}`
                  : ''}
              </Typography>
            </Box>
          </Stack>

          <Tooltip title="Atualizar status do pedido">
            <span>
              <IconButton
                size="small"
                aria-label="Atualizar pedido"
                disabled={refreshing}
                onClick={onRefresh}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  '& svg': refreshing
                    ? {
                        animation: 'order-refresh-spin 0.9s linear infinite',
                        '@keyframes order-refresh-spin': {
                          from: { transform: 'rotate(0deg)' },
                          to: { transform: 'rotate(360deg)' },
                        },
                      }
                    : undefined,
                }}
              >
                <IconRefresh size={18} />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        {/* Banner verde quando há item pronto */}
        {summary.ready > 0 ? (
          <Alert
            severity="success"
            icon={<IconBellRinging size={20} />}
            sx={{ mt: 1.75, borderRadius: 2, fontWeight: 600 }}
          >
            <strong>
              {summary.ready === 1
                ? '1 item ficou pronto!'
                : `${summary.ready} itens ficaram prontos!`}
            </strong>{' '}
            O garçom já está levando até a {tableLabel}.
          </Alert>
        ) : null}

        {/* Filtros por etapa quando há itens em mais de um status */}
        {distinctStatusesCount > 1 ? (
          <Box
            sx={{
              display: 'flex',
              gap: 0.75,
              overflowX: 'auto',
              mt: 1.75,
              pb: 0.25,
              '&::-webkit-scrollbar': { display: 'none' },
              scrollbarWidth: 'none',
            }}
          >
            {(
              [
                {
                  key: 'ALL' as StatusFilter,
                  label: `Todos (${summary.totalQuantity})`,
                  show: true,
                },
                {
                  key: 'READY' as StatusFilter,
                  label: `Prontos (${summary.ready})`,
                  show: summary.ready > 0,
                },
                {
                  key: 'PREPARING' as StatusFilter,
                  label: `Preparando (${summary.preparing})`,
                  show: summary.preparing > 0,
                },
                {
                  key: 'PENDING' as StatusFilter,
                  label: `Na fila (${summary.pending})`,
                  show: summary.pending > 0,
                },
                {
                  key: 'DELIVERED' as StatusFilter,
                  label: `Entregues (${summary.delivered})`,
                  show: summary.delivered > 0,
                },
              ] as const
            )
              .filter((opt) => opt.show)
              .map((opt) => {
                const selected = effectiveStatusFilter === opt.key;
                return (
                  <Chip
                    key={opt.key}
                    size="small"
                    clickable
                    label={opt.label}
                    onClick={() => setStatusFilter(opt.key)}
                    sx={{
                      flexShrink: 0,
                      fontWeight: 700,
                      fontSize: '0.74rem',
                      ...(selected
                        ? {
                            bgcolor: primaryColor,
                            color: primaryContrast,
                            '&:hover': { bgcolor: primaryColor },
                          }
                        : {
                            bgcolor: 'background.default',
                            color: 'text.secondary',
                          }),
                    }}
                  />
                );
              })}
          </Box>
        ) : null}
      </Paper>

      {/* Lista de Itens Pedidos */}
      {tab.items.length === 0 ? (
        <Paper
          variant="outlined"
          sx={{
            p: 3,
            textAlign: 'center',
            borderRadius: 2.5,
            bgcolor: 'background.paper',
          }}
        >
          <Typography variant="subtitle2" fontWeight={800} mb={0.5}>
            Mesa aberta! Nenhum item lançado ainda.
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Assim que o garçom registrar seu pedido, você acompanha cada etapa
            por aqui.
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<IconToolsKitchen2 size={16} />}
            onClick={onBackToMenu}
          >
            Ver Cardápio
          </Button>
        </Paper>
      ) : (
        <Stack spacing={1.5}>
          {inProgressItems.length > 0 ? (
            <Fragment>
              {deliveredItems.length > 0 ? (
                <Typography
                  variant="caption"
                  fontWeight={800}
                  color="text.secondary"
                  sx={{ textTransform: 'uppercase', letterSpacing: 0.5, px: 0.5 }}
                >
                  Em andamento ({inProgressItems.reduce((s, i) => s + i.quantity, 0)})
                </Typography>
              ) : null}
              {inProgressItems.map((item) => (
                <OrderItemCard
                  key={item.id}
                  item={item}
                  primaryColor={primaryColor}
                  nowMs={nowMs}
                />
              ))}
            </Fragment>
          ) : null}

          {deliveredItems.length > 0 ? (
            <Fragment>
              {inProgressItems.length > 0 ? (
                <Typography
                  variant="caption"
                  fontWeight={800}
                  color="text.secondary"
                  sx={{
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                    px: 0.5,
                    pt: 0.5,
                  }}
                >
                  Já entregues na mesa (
                  {deliveredItems.reduce((s, i) => s + i.quantity, 0)})
                </Typography>
              ) : null}
              {deliveredItems.map((item) => (
                <OrderItemCard
                  key={item.id}
                  item={item}
                  primaryColor={primaryColor}
                  nowMs={nowMs}
                />
              ))}
            </Fragment>
          ) : null}
        </Stack>
      )}

      {/* Resumo Financeiro da Conta */}
      <Paper elevation={0} sx={{ p: 2.25, ...cardSurfaceSx }}>
        <Typography variant="subtitle2" fontWeight={800} mb={1.25}>
          Resumo da Conta
        </Typography>

        <Stack spacing={0.75}>
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">
              Subtotal ({summary.totalQuantity}{' '}
              {summary.totalQuantity === 1 ? 'item' : 'itens'})
            </Typography>
            <Typography variant="body2" fontWeight={700}>
              {formatBRL(tab.subtotal)}
            </Typography>
          </Stack>

          {tab.serviceFeeApplied && tab.serviceFee > 0 ? (
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="body2" color="text.secondary">
                Taxa de serviço (10% opcional)
              </Typography>
              <Typography variant="body2" fontWeight={700}>
                {formatBRL(tab.serviceFee)}
              </Typography>
            </Stack>
          ) : null}

          {tab.discount > 0 ? (
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="body2" color="error.main">
                Desconto
              </Typography>
              <Typography variant="body2" fontWeight={700} color="error.main">
                - {formatBRL(tab.discount)}
              </Typography>
            </Stack>
          ) : null}

          <Divider sx={{ my: 0.5 }} />

          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
          >
            <Typography variant="subtitle1" fontWeight={800}>
              Total estimado
            </Typography>
            <Typography
              variant="h6"
              fontWeight={800}
              sx={{ color: accentColor }}
            >
              {formatBRL(tab.total)}
            </Typography>
          </Stack>
        </Stack>
      </Paper>

      {/* Calculadora de Divisão por Pessoa */}
      {tab.total > 0 ? (
        <Paper elevation={0} sx={{ p: 2, ...cardSurfaceSx }}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            role="button"
            tabIndex={0}
            aria-expanded={splitOpen}
            onClick={() => setSplitOpen((prev) => !prev)}
            onKeyDown={(e) =>
              handleClickableKeyDown(e, () => setSplitOpen((prev) => !prev))
            }
            sx={{
              cursor: 'pointer',
              userSelect: 'none',
              borderRadius: 1.5,
              outline: 'none',
              '&:focus-visible': {
                boxShadow: `0 0 0 3px ${alpha(accentColor, 0.24)}`,
              },
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <IconUsers size={18} />
              <Typography variant="subtitle2" fontWeight={700}>
                Dividir conta
              </Typography>
            </Stack>
            <Stack direction="row" spacing={0.75} alignItems="center">
              {splitOpen ? (
                <Typography
                  variant="subtitle2"
                  fontWeight={800}
                  sx={{ color: accentColor }}
                >
                  {formatBRL(perPerson)} / pessoa ({peopleCount}x)
                </Typography>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  Calcular por pessoa
                </Typography>
              )}
              {splitOpen ? (
                <IconChevronUp size={16} color={theme.palette.text.secondary} />
              ) : (
                <IconChevronDown
                  size={16}
                  color={theme.palette.text.secondary}
                />
              )}
            </Stack>
          </Stack>

          <Collapse in={splitOpen}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
              gap={1}
              mt={1.5}
            >
              <Stack direction="row" spacing={0.75}>
                {[2, 3, 4, 5].map((n) => (
                  <Button
                    key={n}
                    size="small"
                    variant={peopleCount === n ? 'contained' : 'outlined'}
                    onClick={() => setPeopleCount(n)}
                    sx={{
                      minWidth: 40,
                      fontWeight: 700,
                      ...(peopleCount === n && {
                        bgcolor: primaryColor,
                        color: primaryContrast,
                        '&:hover': { bgcolor: primaryColor },
                      }),
                    }}
                  >
                    {n}x
                  </Button>
                ))}
              </Stack>

              <Stack direction="row" spacing={0.75} alignItems="center">
                <IconButton
                  size="small"
                  aria-label="Menos pessoas"
                  disabled={peopleCount <= 2}
                  onClick={() =>
                    setPeopleCount((prev) => Math.max(2, prev - 1))
                  }
                  sx={{ border: '1px solid', borderColor: 'divider' }}
                >
                  <IconMinus size={14} />
                </IconButton>
                <Typography
                  variant="subtitle2"
                  fontWeight={800}
                  sx={{ minWidth: 26, textAlign: 'center' }}
                >
                  {peopleCount}
                </Typography>
                <IconButton
                  size="small"
                  aria-label="Mais pessoas"
                  disabled={peopleCount >= 30}
                  onClick={() =>
                    setPeopleCount((prev) => Math.min(30, prev + 1))
                  }
                  sx={{ border: '1px solid', borderColor: 'divider' }}
                >
                  <IconPlus size={14} />
                </IconButton>
              </Stack>
            </Stack>
          </Collapse>
        </Paper>
      ) : null}

      {/* Rodapé de orientação + retorno rápido ao cardápio */}
      <Stack spacing={1.25} alignItems="center" pt={0.5}>
        <Button
          variant="outlined"
          fullWidth
          startIcon={<IconToolsKitchen2 size={17} />}
          onClick={onBackToMenu}
          sx={{ borderRadius: 2.5, minHeight: 44, fontWeight: 700 }}
        >
          Voltar para o Cardápio
        </Button>
        <Typography variant="caption" color="text.secondary" textAlign="center">
          O status atualiza automaticamente a cada poucos segundos. Para novos
          pedidos ou fechar a conta, chame o garçom.
        </Typography>
      </Stack>
    </Stack>
  );
};

export default PublicOrderTracker;
