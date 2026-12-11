import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  Divider,
  IconButton,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconCheck,
  IconMinus,
  IconPlus,
  IconStarFilled,
  IconToolsKitchen2,
  IconX,
} from '@tabler/icons-react';
import { getOptimizedCloudinaryUrl } from 'src/utils/imageUpload';
import { getReadableAccentColor } from './publicOrderUtils';

export interface PublicMenuAddonItem {
  id: string;
  name: string;
  price: number;
}

export interface PublicMenuProductDetail {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  available: boolean;
  featured: boolean;
  sortOrder: number;
  addons: PublicMenuAddonItem[];
}

interface PublicProductModalProps {
  product: PublicMenuProductDetail | null;
  primaryColor: string;
  hasActiveTableSession: boolean;
  onClose: () => void;
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

const PublicProductModal = ({
  product,
  primaryColor,
  hasActiveTableSession,
  onClose,
}: PublicProductModalProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    setSelectedAddonIds([]);
    setQuantity(1);
  }, [product?.id]);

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

  const addonsTotal = useMemo(() => {
    if (!product) return 0;
    return product.addons
      .filter((addon) => selectedAddonIds.includes(addon.id))
      .reduce((sum, addon) => sum + addon.price, 0);
  }, [product, selectedAddonIds]);

  const simulatedTotal = useMemo(() => {
    if (!product) return 0;
    return (product.price + addonsTotal) * quantity;
  }, [product, addonsTotal, quantity]);

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId],
    );
  };

  const heroPhotoUrl = product?.imageUrl
    ? (getOptimizedCloudinaryUrl(product.imageUrl, {
        width: 960,
        crop: 'limit',
      }) ?? product.imageUrl)
    : null;

  return (
    <Dialog
      open={Boolean(product)}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      sx={{
        '& .MuiDialog-container': {
          alignItems: { xs: 'flex-end', sm: 'center' },
        },
      }}
      PaperProps={{
        sx: {
          m: { xs: 0, sm: 2 },
          width: '100%',
          maxWidth: { xs: '100%', sm: 460 },
          maxHeight: { xs: '90vh', sm: '86vh' },
          borderRadius: { xs: '22px 22px 0 0', sm: '20px' },
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.paper',
          boxShadow: '0 20px 60px rgba(15, 23, 42, 0.24)',
        },
      }}
    >
      {product ? (
        <>
          {/* Hero da imagem ou cabeçalho estilizado */}
          <Box sx={{ position: 'relative', flexShrink: 0 }}>
            {/* Indicador visual de bottom-sheet no mobile */}
            <Box
              sx={{
                display: { xs: 'block', sm: 'none' },
                position: 'absolute',
                top: 8,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 40,
                height: 4,
                borderRadius: 99,
                bgcolor: heroPhotoUrl
                  ? 'rgba(255,255,255,0.72)'
                  : 'divider',
                zIndex: 3,
              }}
            />

            {heroPhotoUrl ? (
              <Box
                sx={{
                  position: 'relative',
                  height: { xs: 220, sm: 250 },
                  bgcolor: 'action.hover',
                  overflow: 'hidden',
                }}
              >
                <Box
                  component="img"
                  src={heroPhotoUrl}
                  alt={product.name}
                  sx={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
                <Box
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(to bottom, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0) 42%, rgba(0,0,0,0.18) 100%)',
                    pointerEvents: 'none',
                  }}
                />
              </Box>
            ) : (
              <Box
                sx={{
                  height: 112,
                  background: `linear-gradient(135deg, ${alpha(accentColor, 0.16)}, ${alpha(accentColor, 0.05)})`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: accentColor,
                }}
              >
                <IconToolsKitchen2 size={38} stroke={1.6} />
              </Box>
            )}

            {/* Badges sobre a imagem */}
            <Stack
              direction="row"
              spacing={0.75}
              sx={{
                position: 'absolute',
                bottom: 12,
                left: 16,
                zIndex: 2,
              }}
            >
              {product.featured && product.available ? (
                <Chip
                  size="small"
                  icon={<IconStarFilled size={13} color="#F59E0B" />}
                  label="Destaque da casa"
                  sx={{
                    height: 24,
                    fontWeight: 700,
                    fontSize: '0.7rem',
                    bgcolor: 'rgba(17, 24, 39, 0.82)',
                    color: '#FFFFFF',
                    backdropFilter: 'blur(8px)',
                  }}
                />
              ) : null}
              {!product.available ? (
                <Chip
                  size="small"
                  label="Indisponível no momento"
                  color="error"
                  sx={{ height: 24, fontWeight: 700, fontSize: '0.7rem' }}
                />
              ) : null}
            </Stack>

            <IconButton
              size="small"
              aria-label="Fechar detalhes"
              onClick={onClose}
              sx={{
                position: 'absolute',
                top: 12,
                right: 12,
                zIndex: 3,
                width: 34,
                height: 34,
                bgcolor: 'rgba(17, 24, 39, 0.56)',
                color: '#FFFFFF',
                backdropFilter: 'blur(8px)',
                '&:hover': { bgcolor: 'rgba(17, 24, 39, 0.78)' },
              }}
            >
              <IconX size={18} />
            </IconButton>
          </Box>

          {/* Conteúdo rolável */}
          <DialogContent sx={{ p: 2.5, overflowY: 'auto', flex: 1 }}>
            <Stack spacing={2}>
              <Box>
                <Typography
                  variant="h6"
                  fontWeight={800}
                  sx={{
                    fontSize: '1.22rem',
                    lineHeight: 1.25,
                    letterSpacing: '-0.015em',
                  }}
                >
                  {product.name}
                </Typography>

                <Typography
                  variant="h6"
                  fontWeight={800}
                  sx={{ color: accentColor, mt: 0.65, fontSize: '1.15rem' }}
                >
                  {formatBRL(product.price)}
                </Typography>

                {product.description ? (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 1, lineHeight: 1.55 }}
                  >
                    {product.description}
                  </Typography>
                ) : null}
              </Box>

              {product.addons.length > 0 ? (
                <>
                  <Divider />
                  <Box>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="baseline"
                      mb={1.25}
                    >
                      <Typography variant="subtitle2" fontWeight={800}>
                        Adicionais / Variações
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Toque para simular o valor
                      </Typography>
                    </Stack>

                    <Stack spacing={0.85}>
                      {product.addons.map((addon) => {
                        const checked = selectedAddonIds.includes(addon.id);
                        return (
                          <Box
                            key={addon.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => toggleAddon(addon.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                toggleAddon(addon.id);
                              }
                            }}
                            sx={{
                              px: 1.5,
                              py: 1.15,
                              borderRadius: 2.25,
                              border: '1.5px solid',
                              borderColor: checked ? accentColor : 'divider',
                              bgcolor: checked
                                ? alpha(accentColor, isDark ? 0.14 : 0.06)
                                : 'background.default',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 1.5,
                              transition:
                                'border-color 150ms ease, background-color 150ms ease',
                            }}
                          >
                            <Stack
                              direction="row"
                              spacing={1.15}
                              alignItems="center"
                              sx={{ minWidth: 0 }}
                            >
                              <Box
                                sx={{
                                  width: 20,
                                  height: 20,
                                  borderRadius: 1,
                                  border: '1.5px solid',
                                  borderColor: checked
                                    ? primaryColor
                                    : 'text.disabled',
                                  bgcolor: checked
                                    ? primaryColor
                                    : 'background.paper',
                                  color: primaryContrast,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                  transition: 'all 140ms ease',
                                }}
                              >
                                {checked ? (
                                  <IconCheck size={13} stroke={3} />
                                ) : null}
                              </Box>
                              <Typography
                                variant="body2"
                                fontWeight={checked ? 700 : 500}
                              >
                                {addon.name}
                              </Typography>
                            </Stack>

                            <Typography
                              variant="body2"
                              fontWeight={700}
                              sx={{
                                flexShrink: 0,
                                color: checked
                                  ? accentColor
                                  : 'text.secondary',
                              }}
                            >
                              {addon.price > 0
                                ? `+ ${formatBRL(addon.price)}`
                                : 'Grátis'}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Stack>
                  </Box>
                </>
              ) : null}
            </Stack>
          </DialogContent>

          {/* Rodapé fixo com simulador de quantidade/total e orientação */}
          <Box
            sx={{
              px: 2.5,
              py: 1.75,
              borderTop: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              flexShrink: 0,
            }}
          >
            {product.available ? (
              <Stack spacing={1.1}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={1.5}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={0.75}
                    sx={{
                      p: 0.4,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'background.default',
                    }}
                  >
                    <IconButton
                      size="small"
                      aria-label="Diminuir quantidade"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    >
                      <IconMinus size={15} />
                    </IconButton>
                    <Typography
                      variant="subtitle2"
                      fontWeight={800}
                      sx={{ minWidth: 22, textAlign: 'center' }}
                    >
                      {quantity}
                    </Typography>
                    <IconButton
                      size="small"
                      aria-label="Aumentar quantidade"
                      onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    >
                      <IconPlus size={15} />
                    </IconButton>
                  </Stack>

                  <Button
                    variant="contained"
                    disableElevation
                    onClick={onClose}
                    sx={{
                      flex: 1,
                      minHeight: 42,
                      borderRadius: 2.25,
                      bgcolor: primaryColor,
                      color: primaryContrast,
                      fontWeight: 800,
                      textTransform: 'none',
                      justifyContent: 'space-between',
                      px: 2,
                      '&:hover': {
                        bgcolor: primaryColor,
                        filter: 'brightness(0.93)',
                      },
                    }}
                  >
                    <span>Total estimado</span>
                    <span>{formatBRL(simulatedTotal)}</span>
                  </Button>
                </Stack>

                <Typography
                  variant="caption"
                  color="text.secondary"
                  textAlign="center"
                  display="block"
                >
                  {hasActiveTableSession
                    ? 'Gostou? Chame um garçom para lançar este item na sua mesa.'
                    : 'Para pedir este item, chame um garçom na sua mesa.'}
                </Typography>
              </Stack>
            ) : (
              <Button
                variant="outlined"
                fullWidth
                onClick={onClose}
                sx={{ borderRadius: 2.25, minHeight: 42, fontWeight: 700 }}
              >
                Voltar ao Cardápio
              </Button>
            )}
          </Box>
        </>
      ) : null}
    </Dialog>
  );
};

export default PublicProductModal;
