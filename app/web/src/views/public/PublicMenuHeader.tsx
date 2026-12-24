import { useMemo, useState } from 'react';
import {
  Box,
  ButtonBase,
  Chip,
  Collapse,
  Container,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconBrandWhatsapp,
  IconCheck,
  IconChevronDown,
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

const glassButtonSx = {
  width: 36,
  height: 36,
  bgcolor: 'rgba(15, 23, 42, 0.45)',
  color: '#FFFFFF',
  backdropFilter: 'blur(10px)',
  transition: 'background-color 160ms ease, transform 140ms ease',
  '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.7)' },
  '&:active': { transform: 'scale(0.94)' },
} as const;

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
        width: 240,
        height: 240,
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
    company.menuDescription && company.menuDescription.trim().length > 110,
  );
  const hasHours = formattedHourLines.length > 0;
  const openColor = isDark ? '#4ADE80' : '#15803D';
  const metaLinkSx = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 0.5,
    minWidth: 0,
    color: 'text.secondary',
    textDecoration: 'none',
    fontSize: '0.8rem',
    fontWeight: 600,
    borderRadius: 1,
    transition: 'color 140ms ease',
    '&:hover': { color: accentColor },
  } as const;

  return (
    <>
      {/* Capa */}
      <Box
        sx={{
          position: 'relative',
          height: bannerSrc ? { xs: 150, sm: 210 } : { xs: 92, sm: 112 },
          bgcolor: primaryColor,
          backgroundImage: bannerSrc
            ? `linear-gradient(to bottom, rgba(15,23,42,0.28) 0%, rgba(15,23,42,0) 40%, rgba(15,23,42,0.35) 100%), url(${bannerSrc})`
            : `linear-gradient(135deg, ${primaryColor} 0%, ${alpha(primaryColor, 0.75)} 100%)`,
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
                height: 32,
                px: 0.5,
                fontWeight: 700,
                fontSize: '0.78rem',
                bgcolor: 'rgba(15, 23, 42, 0.45)',
                color: '#FFFFFF',
                backdropFilter: 'blur(10px)',
                '& .MuiChip-icon': { color: '#FFFFFF' },
                '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.7)' },
              }}
            />
          ) : (
            <Box />
          )}

          <Stack direction="row" spacing={0.75} alignItems="center">
            <Tooltip
              title={isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
            >
              <IconButton
                aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
                onClick={onToggleColorMode}
                sx={glassButtonSx}
              >
                {isDark ? <IconSun size={18} /> : <IconMoon size={18} />}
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
              <IconButton
                aria-label="Compartilhar cardápio"
                onClick={onShareMenu}
                sx={glassButtonSx}
              >
                {shareFeedback === 'copied' ? (
                  <IconCheck size={18} />
                ) : (
                  <IconShare size={18} />
                )}
              </IconButton>
            </Tooltip>
          </Stack>
        </Container>
      </Box>

      {/* Identidade do restaurante */}
      <Container maxWidth="md" sx={{ px: { xs: 1.75, sm: 3 } }}>
        <Box sx={{ position: 'relative', zIndex: 2 }}>
          {logoSrc ? (
            <Box
              component="img"
              src={logoSrc}
              alt={company.name}
              sx={{
                mt: { xs: -4.5, sm: -5.5 },
                width: { xs: 76, sm: 92 },
                height: { xs: 76, sm: 92 },
                borderRadius: 3.5,
                objectFit: 'cover',
                display: 'block',
                border: '4px solid',
                borderColor: 'background.paper',
                bgcolor: 'background.paper',
                boxShadow: isDark
                  ? '0 6px 18px rgba(0,0,0,0.45)'
                  : '0 6px 18px rgba(15,23,42,0.12)',
              }}
            />
          ) : (
            <Box
              sx={{
                mt: { xs: -4.5, sm: -5.5 },
                width: { xs: 76, sm: 92 },
                height: { xs: 76, sm: 92 },
                borderRadius: 3.5,
                border: '4px solid',
                borderColor: 'background.paper',
                bgcolor: 'background.paper',
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: isDark
                  ? '0 6px 18px rgba(0,0,0,0.45)'
                  : '0 6px 18px rgba(15,23,42,0.12)',
              }}
            >
              <IconToolsKitchen2 size={32} />
            </Box>
          )}

          <Typography
            component="h1"
            fontWeight={800}
            sx={{
              mt: 1.25,
              fontSize: { xs: '1.45rem', sm: '1.8rem' },
              lineHeight: 1.15,
              letterSpacing: '-0.025em',
            }}
          >
            {company.name}
          </Typography>

          {openingStatus ? (
            <Stack direction="row" spacing={0.75} alignItems="center" mt={0.5}>
              <Box
                component="span"
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: openingStatus.isOpen ? openColor : 'text.disabled',
                  flexShrink: 0,
                }}
              />
              <Typography
                variant="body2"
                fontWeight={700}
                sx={{
                  color: openingStatus.isOpen ? openColor : 'text.secondary',
                }}
              >
                {openingStatus.label}
              </Typography>
              {openingStatus.detail ? (
                <Typography variant="body2" color="text.secondary">
                  · {openingStatus.detail}
                </Typography>
              ) : null}
            </Stack>
          ) : null}

          {company.menuDescription ? (
            <Box mt={1}>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{
                  lineHeight: 1.5,
                  maxWidth: 640,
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
                <ButtonBase
                  onClick={() => setDescriptionExpanded((prev) => !prev)}
                  sx={{
                    mt: 0.25,
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: accentColor,
                    borderRadius: 1,
                  }}
                >
                  {descriptionExpanded ? 'Ver menos' : 'Ver mais'}
                </ButtonBase>
              ) : null}
            </Box>
          ) : null}

          {hasHours || (company.address && mapsHref) || whatsappHref ? (
            <Stack
              direction="row"
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
              columnGap={2}
              rowGap={0.75}
              mt={1.5}
            >
              {hasHours ? (
                <ButtonBase
                  onClick={() => setHoursExpanded((prev) => !prev)}
                  aria-expanded={hoursExpanded}
                  sx={{
                    ...metaLinkSx,
                    color: hoursExpanded ? accentColor : 'text.secondary',
                  }}
                >
                  <IconClock size={15} />
                  Horários
                  <IconChevronDown
                    size={14}
                    style={{
                      transition: 'transform 160ms ease',
                      transform: hoursExpanded ? 'rotate(180deg)' : 'none',
                    }}
                  />
                </ButtonBase>
              ) : null}

              {company.address && mapsHref ? (
                <Box
                  component="a"
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={company.address}
                  sx={{ ...metaLinkSx, maxWidth: { xs: '100%', sm: 340 } }}
                >
                  <IconMapPin size={15} style={{ flexShrink: 0 }} />
                  <Box
                    component="span"
                    sx={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {company.address}
                  </Box>
                </Box>
              ) : null}

              {whatsappHref ? (
                <Box
                  component="a"
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{
                    ...metaLinkSx,
                    color: isDark ? '#4ADE80' : '#15803D',
                    '&:hover': { opacity: 0.8 },
                  }}
                >
                  <IconBrandWhatsapp size={16} />
                  WhatsApp
                </Box>
              ) : null}
            </Stack>
          ) : null}

          {hasHours ? (
            <Collapse in={hoursExpanded}>
              <Box
                sx={{
                  mt: 1.25,
                  p: 1.5,
                  borderRadius: 2.5,
                  border: '1px solid',
                  borderColor: cardBorder,
                  bgcolor: 'background.paper',
                  maxWidth: 420,
                }}
              >
                <Stack spacing={0.5}>
                  {formattedHourLines.map((line, index) => (
                    <Typography
                      key={`hours-line-${index}`}
                      variant="body2"
                      color="text.primary"
                      fontWeight={500}
                    >
                      {line}
                    </Typography>
                  ))}
                </Stack>
              </Box>
            </Collapse>
          ) : null}
        </Box>
      </Container>
    </>
  );
};

export default PublicMenuHeader;
