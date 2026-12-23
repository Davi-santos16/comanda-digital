import { KeyboardEvent } from 'react';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconPlus,
  IconStarFilled,
  IconToolsKitchen2,
} from '@tabler/icons-react';
import { getOptimizedCloudinaryUrl } from 'src/utils/imageUpload';
import { PublicMenuProductDetail } from './PublicProductModal';
import { formatBRL } from './publicOrderUtils';

interface SharedProductCardProps {
  product: PublicMenuProductDetail;
  accentColor: string;
  cardBorder: string;
  cardShadow: string;
  isDark: boolean;
  onSelect: (product: PublicMenuProductDetail) => void;
}

function handleCardKeyDown(
  event: KeyboardEvent<HTMLDivElement>,
  onTrigger: () => void,
): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onTrigger();
  }
}

export const FeaturedProductCard = ({
  product,
  accentColor,
  cardBorder,
  cardShadow,
  isDark,
  onSelect,
}: SharedProductCardProps) => {
  const photoUrl = getOptimizedCloudinaryUrl(product.imageUrl, {
    width: 460,
    height: 300,
    crop: 'fill',
  });

  return (
    <Paper
      elevation={0}
      role="button"
      tabIndex={0}
      aria-label={`${product.name}, ${formatBRL(product.price)}`}
      onClick={() => onSelect(product)}
      onKeyDown={(e) => handleCardKeyDown(e, () => onSelect(product))}
      sx={{
        width: { xs: 204, sm: 228 },
        flexShrink: 0,
        scrollSnapAlign: 'start',
        borderRadius: 3,
        overflow: 'hidden',
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: cardBorder,
        boxShadow: cardShadow,
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        outline: 'none',
        transition:
          'transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          borderColor: alpha(accentColor, 0.4),
          boxShadow: isDark
            ? '0 8px 24px rgba(0,0,0,0.45)'
            : '0 8px 24px rgba(15,23,42,0.09)',
        },
        '&:focus-visible': {
          borderColor: accentColor,
          boxShadow: `0 0 0 3px ${alpha(accentColor, 0.25)}`,
        },
        '&:active': { transform: 'scale(0.985)' },
      }}
    >
      <Box sx={{ position: 'relative', height: 126 }}>
        {photoUrl ? (
          <Box
            component="img"
            src={photoUrl}
            alt={product.name}
            loading="lazy"
            sx={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        ) : (
          <Box
            sx={{
              width: '100%',
              height: '100%',
              background: `linear-gradient(135deg, ${alpha(accentColor, 0.18)}, ${alpha(accentColor, 0.05)})`,
              color: accentColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconToolsKitchen2 size={32} stroke={1.6} />
          </Box>
        )}

        <Chip
          size="small"
          icon={<IconStarFilled size={11} color="#F59E0B" />}
          label="Destaque"
          sx={{
            position: 'absolute',
            top: 8,
            left: 8,
            height: 22,
            fontSize: '0.67rem',
            fontWeight: 700,
            bgcolor: 'rgba(15, 23, 42, 0.72)',
            color: '#FFFFFF',
            backdropFilter: 'blur(6px)',
          }}
        />

        {product.addons.length > 0 ? (
          <Chip
            size="small"
            label={`+${product.addons.length} ${product.addons.length === 1 ? 'opcional' : 'opcionais'}`}
            sx={{
              position: 'absolute',
              bottom: 8,
              left: 8,
              height: 20,
              fontSize: '0.64rem',
              fontWeight: 700,
              bgcolor: 'rgba(15, 23, 42, 0.72)',
              color: '#FFFFFF',
              backdropFilter: 'blur(6px)',
            }}
          />
        ) : null}
      </Box>

      <Stack justifyContent="space-between" sx={{ p: 1.4, flex: 1 }}>
        <Box>
          <Typography
            variant="subtitle2"
            fontWeight={800}
            sx={{
              lineHeight: 1.25,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {product.name}
          </Typography>
          {product.description ? (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                mt: 0.4,
                display: '-webkit-box',
                WebkitLineClamp: 1,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {product.description}
            </Typography>
          ) : null}
        </Box>

        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          mt={1.1}
        >
          <Typography
            variant="subtitle2"
            fontWeight={800}
            sx={{ color: accentColor, fontSize: '0.94rem' }}
          >
            {formatBRL(product.price)}
          </Typography>
          <Box
            aria-hidden="true"
            sx={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              bgcolor: alpha(accentColor, isDark ? 0.2 : 0.12),
              color: accentColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconPlus size={14} stroke={2.6} />
          </Box>
        </Stack>
      </Stack>
    </Paper>
  );
};

export const MenuProductCard = ({
  product,
  accentColor,
  cardBorder,
  cardShadow,
  isDark,
  onSelect,
}: SharedProductCardProps) => {
  const photoUrl = getOptimizedCloudinaryUrl(product.imageUrl, {
    width: 320,
    height: 320,
    crop: 'fill',
  });
  const isUnavailable = !product.available;

  return (
    <Paper
      elevation={0}
      role="button"
      tabIndex={0}
      aria-label={
        isUnavailable
          ? `${product.name}, esgotado`
          : `${product.name}, ${formatBRL(product.price)}`
      }
      onClick={() => onSelect(product)}
      onKeyDown={(e) => handleCardKeyDown(e, () => onSelect(product))}
      sx={{
        p: 1.55,
        height: '100%',
        minHeight: { xs: 108, sm: 118 },
        borderRadius: 3,
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: cardBorder,
        boxShadow: cardShadow,
        cursor: 'pointer',
        opacity: isUnavailable ? 0.72 : 1,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'stretch',
        gap: 1.5,
        outline: 'none',
        transition:
          'transform 150ms ease, box-shadow 150ms ease, border-color 150ms ease',
        '&:hover': {
          borderColor: alpha(accentColor, 0.42),
          boxShadow: isDark
            ? '0 8px 22px rgba(0,0,0,0.42)'
            : '0 8px 22px rgba(15,23,42,0.08)',
          '& .product-thumb': {
            transform: 'scale(1.04)',
          },
        },
        '&:focus-visible': {
          borderColor: accentColor,
          boxShadow: `0 0 0 3px ${alpha(accentColor, 0.25)}`,
        },
        '&:active': { transform: 'scale(0.99)' },
      }}
    >
      <Stack justifyContent="space-between" sx={{ flex: 1, minWidth: 0 }}>
        <Box>
          <Stack
            direction="row"
            spacing={0.65}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <Typography
              variant="subtitle2"
              fontWeight={800}
              sx={{
                fontSize: '0.94rem',
                lineHeight: 1.28,
              }}
            >
              {product.name}
            </Typography>
            {product.featured && !isUnavailable ? (
              <IconStarFilled size={13} color="#F59E0B" />
            ) : null}
            {isUnavailable ? (
              <Chip
                size="small"
                label="Esgotado"
                sx={{
                  height: 19,
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  bgcolor: alpha('#DC2626', isDark ? 0.22 : 0.1),
                  color: isDark ? '#FCA5A5' : '#B91C1C',
                }}
              />
            ) : null}
          </Stack>

          {product.description ? (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                mt: 0.45,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                lineHeight: 1.42,
                fontSize: '0.78rem',
              }}
            >
              {product.description}
            </Typography>
          ) : null}
        </Box>

        <Stack
          direction="row"
          spacing={0.85}
          alignItems="center"
          justifyContent="space-between"
          mt={1.15}
        >
          <Stack
            direction="row"
            spacing={0.75}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <Typography
              variant="subtitle2"
              fontWeight={800}
              sx={{
                color: isUnavailable ? 'text.secondary' : accentColor,
                fontSize: '0.96rem',
                textDecoration: isUnavailable ? 'line-through' : 'none',
              }}
            >
              {formatBRL(product.price)}
            </Typography>
            {product.addons.length > 0 && !isUnavailable ? (
              <Chip
                size="small"
                label={`+${product.addons.length} ${product.addons.length === 1 ? 'opcional' : 'opcionais'}`}
                sx={{
                  height: 20,
                  fontSize: '0.67rem',
                  fontWeight: 700,
                  bgcolor: alpha(accentColor, isDark ? 0.16 : 0.08),
                  color: accentColor,
                }}
              />
            ) : null}
          </Stack>

          {!photoUrl && !isUnavailable ? (
            <Box
              aria-hidden="true"
              sx={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                bgcolor: alpha(accentColor, isDark ? 0.18 : 0.1),
                color: accentColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <IconPlus size={14} stroke={2.5} />
            </Box>
          ) : null}
        </Stack>
      </Stack>

      {photoUrl ? (
        <Box
          sx={{
            position: 'relative',
            width: { xs: 92, sm: 100 },
            height: { xs: 92, sm: 100 },
            borderRadius: 2.5,
            overflow: 'hidden',
            flexShrink: 0,
            alignSelf: 'center',
            bgcolor: 'action.hover',
          }}
        >
          <Box
            className="product-thumb"
            component="img"
            src={photoUrl}
            alt={product.name}
            loading="lazy"
            sx={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              filter: isUnavailable ? 'grayscale(0.65)' : 'none',
              transition: 'transform 220ms ease',
            }}
          />
          {!isUnavailable ? (
            <Box
              aria-hidden="true"
              sx={{
                position: 'absolute',
                right: 6,
                bottom: 6,
                width: 24,
                height: 24,
                borderRadius: '50%',
                bgcolor: 'rgba(15, 23, 42, 0.72)',
                color: '#FFFFFF',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
              }}
            >
              <IconPlus size={13} stroke={2.6} />
            </Box>
          ) : null}
        </Box>
      ) : null}
    </Paper>
  );
};
