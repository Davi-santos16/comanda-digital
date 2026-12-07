import { Fragment, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Drawer,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconLock,
  IconMapPin,
  IconMinus,
  IconPlus,
  IconReceipt2,
  IconRefresh,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import { parseOrderNotes } from 'src/utils/thermalPrinter';

export type PublicTabAccess =
  | 'VISIBLE'
  | 'NO_ACTIVE_TAB'
  | 'DISABLED'
  | 'LOCATION_REQUIRED'
  | 'OUT_OF_RANGE';

export interface PublicTabOrderItem {
  id: string;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  status: 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED';
  createdAt: string;
  productName: string;
}

export interface PublicActiveTab {
  status: 'OPEN' | 'CLOSING';
  openedAt: string;
  serviceFeeApplied: boolean;
  subtotal: number;
  serviceFee: number;
  discount: number;
  total: number;
  items: PublicTabOrderItem[];
}

export interface PublicTableTabData {
  table: {
    number: number;
  };
  tabAccess: PublicTabAccess;
  activeTab: PublicActiveTab | null;
}

interface PublicTableTabDrawerProps {
  open: boolean;
  onClose: () => void;
  tableTab: PublicTableTabData | null;
  primaryColor: string;
  refreshing: boolean;
  locating: boolean;
  locationError: string | null;
  onRefresh: () => void;
  onRequestLocation: () => void;
}

const ITEM_STATUS_MAP: Record<
  PublicTabOrderItem['status'],
  { label: string; color: 'warning' | 'info' | 'success' | 'default' }
> = {
  PENDING: { label: 'Na fila', color: 'warning' },
  PREPARING: { label: 'Preparando', color: 'info' },
  READY: { label: 'Pronto!', color: 'success' },
  DELIVERED: { label: 'Entregue', color: 'default' },
};

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

const PublicTableTabDrawer = ({
  open,
  onClose,
  tableTab,
  primaryColor,
  refreshing,
  locating,
  locationError,
  onRefresh,
  onRequestLocation,
}: PublicTableTabDrawerProps) => {
  const [splitOpen, setSplitOpen] = useState(false);
  const [peopleCount, setPeopleCount] = useState(1);

  if (!tableTab) return null;

  const tableLabel = `Mesa ${String(tableTab.table.number).padStart(2, '0')}`;
  const tab = tableTab.activeTab;
  const perPerson = tab
    ? Number((tab.total / Math.max(1, peopleCount)).toFixed(2))
    : 0;

  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          maxWidth: 620,
          mx: 'auto',
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
          maxHeight: '86vh',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      {/* Cabeçalho da gaveta */}
      <Box
        sx={{
          px: 2.25,
          py: 1.75,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 1.5,
                bgcolor: alpha(primaryColor, 0.12),
                color: primaryColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconReceipt2 size={19} />
            </Box>
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Typography variant="subtitle1" fontWeight={800}>
                  Minha Comanda · {tableLabel}
                </Typography>
                {tab ? (
                  <Chip
                    size="small"
                    color={tab.status === 'CLOSING' ? 'error' : 'warning'}
                    label={tab.status === 'CLOSING' ? 'Fechando' : 'Aberta'}
                    sx={{ height: 20, fontWeight: 700, fontSize: '0.68rem' }}
                  />
                ) : null}
              </Stack>
              {tab ? (
                <Typography variant="caption" color="text.secondary">
                  Aberta às{' '}
                  {new Date(tab.openedAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Typography>
              ) : null}
            </Box>
          </Stack>

          <Stack direction="row" spacing={0.5} alignItems="center">
            {tableTab.tabAccess === 'VISIBLE' ||
            tableTab.tabAccess === 'NO_ACTIVE_TAB' ? (
              <Tooltip title="Atualizar comanda">
                <span>
                  <IconButton
                    size="small"
                    aria-label="Atualizar comanda"
                    disabled={refreshing}
                    onClick={onRefresh}
                  >
                    <IconRefresh size={18} />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
            <IconButton
              size="small"
              aria-label="Fechar comanda"
              onClick={onClose}
            >
              <IconX size={19} />
            </IconButton>
          </Stack>
        </Stack>
      </Box>

      {/* Conteúdo */}
      <Box sx={{ p: 2.25, overflowY: 'auto', flex: 1 }}>
        {tableTab.tabAccess === 'LOCATION_REQUIRED' ? (
          <Box py={2} textAlign="center">
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                bgcolor: alpha(primaryColor, 0.12),
                color: primaryColor,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                mb: 1.5,
              }}
            >
              <IconMapPin size={26} />
            </Box>
            <Typography variant="subtitle1" fontWeight={800} mb={0.75}>
              Confirme que você está no restaurante
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ maxWidth: 380, mx: 'auto', mb: 2.5 }}
            >
              Para proteger a privacidade da {tableLabel}, a comanda só é
              exibida enquanto você estiver no estabelecimento.
            </Typography>

            {locationError ? (
              <Alert severity="warning" sx={{ mb: 2, textAlign: 'left' }}>
                {locationError}
              </Alert>
            ) : null}

            <Button
              variant="contained"
              disabled={locating}
              startIcon={<IconMapPin size={18} />}
              onClick={onRequestLocation}
              sx={{
                bgcolor: primaryColor,
                fontWeight: 700,
                minHeight: 44,
                px: 3,
                '&:hover': { bgcolor: primaryColor, filter: 'brightness(0.92)' },
              }}
            >
              {locating ? 'Verificando localização...' : 'Permitir Localização'}
            </Button>
          </Box>
        ) : tableTab.tabAccess === 'OUT_OF_RANGE' ? (
          <Box py={2.5} textAlign="center">
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                bgcolor: 'action.hover',
                color: 'text.secondary',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                mb: 1.5,
              }}
            >
              <IconLock size={24} />
            </Box>
            <Typography variant="subtitle1" fontWeight={800} mb={0.75}>
              Comanda disponível apenas no local
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ maxWidth: 380, mx: 'auto' }}
            >
              Você parece estar fora do restaurante. Por privacidade, a comanda
              da {tableLabel} fica oculta fora do estabelecimento — mas o
              cardápio segue liberado para consulta!
            </Typography>
          </Box>
        ) : tableTab.tabAccess === 'DISABLED' ? (
          <Box py={3} textAlign="center">
            <Typography variant="body2" color="text.secondary">
              A visualização de comanda pelo QR Code está desativada neste
              estabelecimento.
            </Typography>
          </Box>
        ) : tableTab.tabAccess === 'NO_ACTIVE_TAB' || !tab ? (
          <Box py={3} textAlign="center">
            <Typography variant="subtitle1" fontWeight={700} mb={0.75}>
              Nenhuma comanda aberta na {tableLabel}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ maxWidth: 360, mx: 'auto', mb: 2 }}
            >
              Assim que você fizer seu pedido com o garçom, os itens e o valor
              aparecerão aqui automaticamente.
            </Typography>
            <Button
              size="small"
              variant="outlined"
              disabled={refreshing}
              startIcon={<IconRefresh size={16} />}
              onClick={onRefresh}
            >
              {refreshing ? 'Atualizando...' : 'Verificar novamente'}
            </Button>
          </Box>
        ) : (
          <Stack spacing={2}>
            {tab.items.length === 0 ? (
              <Paper
                variant="outlined"
                sx={{ p: 3, textAlign: 'center', borderRadius: 2 }}
              >
                <Typography variant="body2" color="text.secondary">
                  Mesa aberta! Nenhum item lançado ainda.
                </Typography>
              </Paper>
            ) : (
              <Paper
                variant="outlined"
                sx={{ borderRadius: 2, overflow: 'hidden' }}
              >
                {tab.items.map((item, idx) => {
                  const statusCfg = ITEM_STATUS_MAP[item.status];
                  const parsedNotes = parseOrderNotes(item.notes);
                  const details = [
                    ...parsedNotes.addons.map((a) => `+ ${a}`),
                    parsedNotes.observation
                      ? `Obs: ${parsedNotes.observation}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <Fragment key={item.id}>
                      {idx > 0 ? <Divider /> : null}
                      <Box sx={{ px: 1.75, py: 1.4 }}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="flex-start"
                          spacing={1}
                        >
                          <Typography variant="subtitle2" fontWeight={800}>
                            {item.quantity}x {item.productName}
                          </Typography>
                          <Typography
                            variant="subtitle2"
                            fontWeight={800}
                            sx={{ flexShrink: 0 }}
                          >
                            {formatBRL(item.quantity * item.unitPrice)}
                          </Typography>
                        </Stack>

                        {details ? (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            display="block"
                            mt={0.25}
                          >
                            {details}
                          </Typography>
                        ) : null}

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mt={0.75}
                        >
                          <Chip
                            size="small"
                            color={statusCfg.color}
                            label={statusCfg.label}
                            sx={{
                              height: 20,
                              fontWeight: 700,
                              fontSize: '0.68rem',
                            }}
                          />
                          {item.quantity > 1 ? (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              {formatBRL(item.unitPrice)} un.
                            </Typography>
                          ) : null}
                        </Stack>
                      </Box>
                    </Fragment>
                  );
                })}
              </Paper>
            )}

            {/* Resumo de Valores */}
            <Paper
              variant="outlined"
              sx={{ p: 1.75, borderRadius: 2, bgcolor: 'background.default' }}
            >
              <Stack spacing={0.6}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    Subtotal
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
                    <Typography
                      variant="body2"
                      fontWeight={700}
                      color="error.main"
                    >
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
                    sx={{ color: primaryColor }}
                  >
                    {formatBRL(tab.total)}
                  </Typography>
                </Stack>
              </Stack>
            </Paper>

            {/* Calculadora de Divisão por Pessoa */}
            {tab.total > 0 ? (
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  onClick={() => {
                    if (!splitOpen) {
                      setSplitOpen(true);
                      if (peopleCount === 1) setPeopleCount(2);
                    } else {
                      setSplitOpen(false);
                      setPeopleCount(1);
                    }
                  }}
                  sx={{ cursor: 'pointer', userSelect: 'none' }}
                >
                  <Stack direction="row" spacing={1} alignItems="center">
                    <IconUsers size={17} />
                    <Typography variant="subtitle2" fontWeight={700}>
                      Dividir conta
                    </Typography>
                  </Stack>
                  {peopleCount > 1 ? (
                    <Typography
                      variant="subtitle2"
                      fontWeight={800}
                      sx={{ color: primaryColor }}
                    >
                      {formatBRL(perPerson)} / pessoa ({peopleCount}x)
                    </Typography>
                  ) : (
                    <Typography variant="caption" color="text.secondary">
                      Calcular por pessoa
                    </Typography>
                  )}
                </Stack>

                <Collapse in={splitOpen}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    flexWrap="wrap"
                    gap={1}
                    mt={1.25}
                  >
                    <Stack direction="row" spacing={0.75}>
                      {[2, 3, 4, 5].map((n) => (
                        <Button
                          key={n}
                          size="small"
                          variant={peopleCount === n ? 'contained' : 'outlined'}
                          onClick={() => setPeopleCount(n)}
                          sx={{
                            minWidth: 38,
                            fontWeight: 700,
                            ...(peopleCount === n && {
                              bgcolor: primaryColor,
                              '&:hover': { bgcolor: primaryColor },
                            }),
                          }}
                        >
                          {n}x
                        </Button>
                      ))}
                    </Stack>

                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <IconButton
                        size="small"
                        aria-label="Menos pessoas"
                        onClick={() =>
                          setPeopleCount((prev) => Math.max(1, prev - 1))
                        }
                        sx={{ border: '1px solid', borderColor: 'divider' }}
                      >
                        <IconMinus size={14} />
                      </IconButton>
                      <Typography
                        variant="subtitle2"
                        fontWeight={800}
                        sx={{ minWidth: 24, textAlign: 'center' }}
                      >
                        {peopleCount}
                      </Typography>
                      <IconButton
                        size="small"
                        aria-label="Mais pessoas"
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

            <Typography
              variant="caption"
              color="text.secondary"
              textAlign="center"
              display="block"
            >
              Acompanhe em tempo real. Para novos pedidos ou fechar a conta,
              chame o garçom.
            </Typography>
          </Stack>
        )}
      </Box>
    </Drawer>
  );
};

export default PublicTableTabDrawer;
