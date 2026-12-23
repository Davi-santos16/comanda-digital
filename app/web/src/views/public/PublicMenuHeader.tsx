import { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Collapse,
  Container,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconBrandWhatsapp,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconClock,
  IconMapPin,
  IconMoon,
  IconReceipt2,
  IconShare,
  IconSun,
  IconToolsKitchen2,
} from '@tabler/icons-react';
import { getOptimizedCloudinaryUrl } from 'src/utils/imageUpload';
import {
  OpeningStatusInfo,
  formatOpeningHoursRule,
  parseOpeningHours,
} from 'src/utils/menuFormatting';

export interface PublicMenuCompanyInfo {
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  menuDescription: string | null;
  menuPrimaryColor: string | null;
  whatsapp: string | null;
  address: string | null;
  openingHours: string | null;
  menuShowTableTab: boolean;
  requiresLocationForTab: boolean;
}

interface PublicMenuHeaderProps {
  company: PublicMenuCompanyInfo;
  openingStatus: OpeningStatusInfo | null;
  tableNumber: number | null;
  hasValidTableBadge: boolean;
  isDark: boolean;
  primaryColor: string;
  accentColor: string;
  cardBorder: string;
  shareFeedback: 'idle' | 'copied' | 'error';
  onToggleColorMode: () => void;
  onShareMenu: () => void;
  onOpenOrderTab: () => void;
}

function buildWhatsappHref(rawWhatsapp: string | null): string | null {
  if (!rawWhatsapp) return null;
  const digits = rawWhatsapp.replace(/\D/g, '');
  if (digits.length < 10) return null;
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${withCountry}`;
}

function buildMapsHref(address: string | null): string | null {
  if (!address?.trim()) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

const PublicMenuHeader = ({
  company,
  openingStatus,
  tableNumber,
  hasValidTableBadge,
  isDark,
  primaryColor,
  accentColor,
  cardBorder,
  shareFeedback,
  onToggleColorMode,
  onShareMenu,
  onOpenOrderTab,
}: PublicMenuHeaderProps) => {
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [hoursExpanded, setHoursExpanded] = useState(false);

  const whatsappHref = useMemo(
    () => buildWhatsappHref(company.whatsapp),
    [company.whatsapp],
  );
  const mapsHref = useMemo(
    () => buildMapsHref(company.address),
    [company.address],
  );
  const logoSrc = useMemo(
    () =>
      getOptimizedCloudinaryUrl(company.logoUrl, {
        width: 260,
        height: 260,
        crop: 'fill',
      }),
    [company.logoUrl],
  );
  const bannerSrc = useMemo(
    () =>
      getOptimizedCloudinaryUrl(company.bannerUrl, {
        width: 1400,
        crop: 'limit',
      }),
    [company.bannerUrl],
  );

  const parsedHours = useMemo(
    () => parseOpeningHours(company.openingHours),
    [company.openingHours],
  );

  const formattedHourLines = useMemo(() => {
    if (parsedHours.rules.length > 0) {
      return parsedHours.rules
        .map((rule) => formatOpeningHoursRule(rule))
        .filter((line) => line.length > 0);
    }
    if (parsedHours.legacyText) {
      return [parsedHours.legacyText];
    }
    return [];
  }, [parsedHours]);

  const hasLongDescription = Boolean(
    company.menuDescription && company.menuDescription.trim().length > 105,
  );
  const hasMultipleHourRules = formattedHourLines.length > 1;
  const infoPillBg = isDark
    ? 'rgba(255,255,255,0.06)'
    : 'rgba(15,23,42,0.045)';

  return (
    <>
      {/* Hero / Capa do Restaurante */}
      <Box
        sx={{
          position: 'relative',
          height: bannerSrc ? { xs: 148, sm: 224 } : { xs: 96, sm: 118 },
          bgcolor: primaryColor,
          backgroundImage: bannerSrc
            ? `linear-gradient(to bottom, rgba(15,23,42,0.34) 0%, rgba(15,23,42,0.12) 45%, rgba(15,23,42,0.62) 100%), url(${bannerSrc})`
            : `linear-gradient(135deg, ${primaryColor} 0%, ${alpha(primaryColor, 0.72)} 100%)`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <Container
          maxWidth="md"
          sx={{
            px: { xs: 1.75, sm: 3 },
            pt: 1.5,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 1,
          }}
        >
          {hasValidTableBadge && tableNumber !== null ? (
            <Chip
              size="small"
              icon={<IconReceipt2 size={15} />}
              label={`Mesa ${String(tableNumber).padStart(2, '0')}`}
              onClick={onOpenOrderTab}
              sx={{
                height: 30,
                px: 0.6,
                fontWeight: 800,
                fontSize: '0.78rem',
                bgcolor: 'rgba(15, 23, 42, 0.62)',
                color: '#FFFFFF',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                '& .MuiChip-icon': { color: '#FFFFFF' },
                '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.78)' },
              }}
            />
          ) : (
            <Box />
          )}

          <Stack direction="row" spacing={0.85} alignItems="center">
            <Tooltip
              title={isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
            >
              <IconButton
                size="small"
                aria-label={
                  isDark ? 'Ativar modo claro' : 'Ativar modo escuro'
                }
                onClick={onToggleColorMode}
                sx={{
                  width: 34,
                  height: 34,
                  bgcolor: 'rgba(15, 23, 42, 0.54)',
                  color: isDark ? '#FDE047' : '#FFFFFF',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  transition: 'background-color 160ms ease, transform 140ms ease',
                  '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.78)' },
                  '&:active': { transform: 'scale(0.94)' },
                }}
              >
                {isDark ? <IconSun size={17} /> : <IconMoon size={17} />}
              </IconButton>
            </Tooltip>

            <Tooltip
              title={
                shareFeedback === 'copied'
                  ? 'Link copiado!'
                  : shareFeedback === 'error'
                    ? 'Não foi possível copiar o link'
                    : 'Compartilhar cardápio'
              }
            >
              <Button
                size="small"
                onClick={onShareMenu}
                startIcon={
                  shareFeedback === 'copied' ? (
                    <IconCheck size={15} />
                  ) : (
                    <IconShare size={15} />
                  )
                }
                sx={{
                  minHeight: 34,
                  px: { xs: 1.25, sm: 1.5 },
                  borderRadius: 999,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textTransform: 'none',
                  bgcolor: 'rgba(15, 23, 42, 0.54)',
                  color: '#FFFFFF',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.76)' },
                }}
              >
                {shareFeedback === 'copied'
                  ? 'Copiado!'
                  : shareFeedback === 'error'
                    ? 'Copie a URL'
                    : 'Compartilhar'}
              </Button>
            </Tooltip>
          </Stack>
        </Container>
      </Box>

      {/* Cartão de Identidade do Restaurante */}
      <Container maxWidth="md" sx={{ px: { xs: 1.75, sm: 3 } }}>
        <Paper
          elevation={0}
          sx={{
            mt: { xs: -4.25, sm: -5.25 },
            p: { xs: 1.75, sm: 2.5 },
            borderRadius: 3.5,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: cardBorder,
            boxShadow: isDark
              ? '0 10px 30px rgba(0, 0, 0, 0.42)'
              : '0 10px 30px rgba(15, 23, 42, 0.08)',
            position: 'relative',
            zIndex: 2,
          }}
        >
          <Stack
            direction="row"
            spacing={{ xs: 1.5, sm: 2.25 }}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
          >
            {logoSrc ? (
              <Box
                component="img"
                src={logoSrc}
                alt={company.name}
                sx={{
                  width: { xs: 62, sm: 82 },
                  height: { xs: 62, sm: 82 },
                  borderRadius: 2.75,
                  objectFit: 'cover',
                  border: '3px solid',
                  borderColor: 'background.paper',
                  boxShadow: '0 6px 18px rgba(15, 23, 42, 0.14)',
                  flexShrink: 0,
                  bgcolor: 'background.paper',
                }}
              />
            ) : (
              <Box
                sx={{
                  width: { xs: 60, sm: 78 },
                  height: { xs: 60, sm: 78 },
                  borderRadius: 2.75,
                  background: `linear-gradient(135deg, ${alpha(accentColor, 0.2)}, ${alpha(accentColor, 0.08)})`,
                  color: accentColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <IconToolsKitchen2 size={30} />
              </Box>
            )}

            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack
                direction="row"
                spacing={0.85}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                <Typography
                  variant="h5"
                  fontWeight={800}
                  sx={{
                    fontSize: { xs: '1.22rem', sm: '1.55rem' },
                    lineHeight: 1.18,
                    letterSpacing: '-0.02em',
                  }}
                >
                  {company.name}
                </Typography>

                {openingStatus ? (
                  <Chip
                    size="small"
                    label={
                      openingStatus.detail
                        ? `${openingStatus.label} · ${openingStatus.detail}`
                        : openingStatus.label
                    }
                    icon={
                      <Box
                        component="span"
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          bgcolor: openingStatus.isOpen
                            ? isDark
                              ? '#4ADE80'
                              : '#198754'
                            : 'text.disabled',
                          ml: '8px !important',
                        }}
                      />
                    }
                    sx={{
                      height: 23,
                      fontWeight: 700,
                      fontSize: '0.71rem',
                      bgcolor: openingStatus.isOpen
                        ? alpha('#198754', isDark ? 0.22 : 0.12)
                        : 'action.hover',
                      color: openingStatus.isOpen
                        ? isDark
                          ? '#4ADE80'
                          : '#157347'
                        : 'text.secondary',
                    }}
                  />
                ) : null}
              </Stack>

              {company.menuDescription ? (
                <Box mt={0.55}>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      lineHeight: 1.45,
                      fontSize: { xs: '0.82rem', sm: '0.875rem' },
                      ...(!descriptionExpanded && hasLongDescription
                        ? {
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }
                        : {}),
                    }}
                  >
                    {company.menuDescription}
                  </Typography>
                  {hasLongDescription ? (
                    <Button
                      size="small"
                      onClick={() => setDescriptionExpanded((prev) => !prev)}
                      sx={{
                        p: 0,
                        mt: 0.25,
                        minWidth: 0,
                        minHeight: 22,
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        textTransform: 'none',
                        color: accentColor,
                        '&:hover': { bgcolor: 'transparent', opacity: 0.8 },
                      }}
                    >
                      {descriptionExpanded ? 'Ver menos' : 'Ver mais'}
                    </Button>
                  ) : null}
                </Box>
              ) : null}

              {formattedHourLines.length > 0 ||
              company.address ||
              whatsappHref ? (
                <Stack
                  direction="row"
                  spacing={0.85}
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                  mt={1.1}
                >
                  {formattedHourLines.length > 0 ? (
                    hasMultipleHourRules ? (
                      <Button
                        size="small"
                        onClick={() => setHoursExpanded((prev) => !prev)}
                        startIcon={<IconClock size={14} />}
                        endIcon={
                          hoursExpanded ? (
                            <IconChevronUp size={14} />
                          ) : (
                            <IconChevronDown size={14} />
                          )
                        }
                        aria-expanded={hoursExpanded}
                        sx={{
                          height: 27,
                          minHeight: 27,
                          px: 1.15,
                          borderRadius: 999,
                          fontSize: '0.73rem',
                          fontWeight: 600,
                          textTransform: 'none',
                          bgcolor: hoursExpanded
                            ? alpha(accentColor, isDark ? 0.18 : 0.1)
                            : infoPillBg,
                          color: hoursExpanded ? accentColor : 'text.secondary',
                          '&:hover': {
                            bgcolor: alpha(accentColor, isDark ? 0.22 : 0.12),
                            color: accentColor,
                          },
                        }}
                      >
                        Horários ({formattedHourLines.length})
                      </Button>
                    ) : (
                      <Stack
                        direction="row"
                        spacing={0.55}
                        alignItems="center"
                        sx={{
                          px: 1.1,
                          py: 0.4,
                          borderRadius: 999,
                          bgcolor: infoPillBg,
                          color: 'text.secondary',
                          maxWidth: '100%',
                        }}
                      >
                        <IconClock size={14} style={{ flexShrink: 0 }} />
                        <Typography
                          variant="caption"
                          fontWeight={600}
                          noWrap
                          sx={{ maxWidth: { xs: 215, sm: 340 } }}
                        >
                          {formattedHourLines[0]}
                        </Typography>
                      </Stack>
                    )
                  ) : null}

                  {company.address && mapsHref ? (
                    <Box
                      component="a"
                      href={mapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={company.address}
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.5,
                        px: 1.1,
                        py: 0.4,
                        borderRadius: 999,
                        bgcolor: infoPillBg,
                        color: 'text.secondary',
                        textDecoration: 'none',
                        maxWidth: { xs: '100%', sm: 320 },
                        transition:
                          'background-color 140ms ease, color 140ms ease',
                        '&:hover': {
                          bgcolor: alpha(accentColor, 0.14),
                          color: accentColor,
                        },
                      }}
                    >
                      <IconMapPin size={14} style={{ flexShrink: 0 }} />
                      <Typography variant="caption" fontWeight={600} noWrap>
                        {company.address}
                      </Typography>
                    </Box>
                  ) : null}

                  {whatsappHref ? (
                    <Button
                      component="a"
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="small"
                      variant="outlined"
                      startIcon={<IconBrandWhatsapp size={15} />}
                      sx={{
                        height: 27,
                        minHeight: 27,
                        px: 1.3,
                        borderRadius: 999,
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        textTransform: 'none',
                        color: isDark ? '#4ADE80' : '#198754',
                        borderColor: alpha(
                          isDark ? '#4ADE80' : '#198754',
                          0.42,
                        ),
                        bgcolor: alpha('#198754', isDark ? 0.16 : 0.06),
                        '&:hover': {
                          borderColor: isDark ? '#4ADE80' : '#198754',
                          bgcolor: alpha('#198754', isDark ? 0.24 : 0.12),
                        },
                      }}
                    >
                      WhatsApp
                    </Button>
                  ) : null}
                </Stack>
              ) : null}

              {hasMultipleHourRules ? (
                <Collapse in={hoursExpanded}>
                  <Box
                    sx={{
                      mt: 1.1,
                      p: 1.25,
                      borderRadius: 2,
                      bgcolor: infoPillBg,
                      border: '1px solid',
                      borderColor: cardBorder,
                    }}
                  >
                    <Typography
                      variant="caption"
                      fontWeight={800}
                      color="text.secondary"
                      display="block"
                      mb={0.5}
                      sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}
                    >
                      Horário de funcionamento
                    </Typography>
                    <Stack spacing={0.35}>
                      {formattedHourLines.map((line, index) => (
                        <Typography
                          key={`hours-line-${index}`}
                          variant="caption"
                          color="text.primary"
                          fontWeight={600}
                        >
                          {line}
                        </Typography>
                      ))}
                    </Stack>
                  </Box>
                </Collapse>
              ) : null}
            </Box>
          </Stack>
        </Paper>
      </Container>
    </>
  );
};

export default PublicMenuHeader;
