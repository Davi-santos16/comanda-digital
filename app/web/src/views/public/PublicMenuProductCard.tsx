import { KeyboardEvent } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { IconToolsKitchen2 } from '@tabler/icons-react';
import { getOptimizedCloudinaryUrl } from 'src/utils/imageUpload';
import { PublicMenuProductDetail } from './PublicProductModal';
import { formatBRL } from './publicOrderUtils';

interface SharedProductCardProps {
  product: PublicMenuProductDetail;
  accentColor: string;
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

/* -------------------------------------------------------------------------
 * Cartão da vitrine "Destaques": foto grande + nome + preço, sem ruído visual
 * ------------------------------------------------------------------------- */
export const FeaturedProductCard = ({
  product,
  accentColor,
  isDark,
  onSelect,
}: SharedProductCardProps) => {
  const photoUrl = getOptimizedCloudinaryUrl(product.imageUrl, {
    width: 460,
    height: 340,
    crop: 'fill',
  });

  return (
    <Box
      role="button"
      tabIndex={0}
      aria-label={`${product.name}, ${formatBRL(product.price)}`}
      onClick={() => onSelect(product)}
      onKeyDown={(e) => handleCardKeyDown(e, () => onSelect(product))}
      sx={{
        width: { xs: 168, sm: 200 },
        flexShrink: 0,
        scrollSnapAlign: 'start',
        cursor: 'pointer',
        outline: 'none',
        borderRadius: 3,
        transition: 'transform 160ms ease',
        '&:hover .featured-photo img': { transform: 'scale(1.04)' },
        '&:focus-visible .featured-photo': {
          boxShadow: `0 0 0 3px ${alpha(accentColor, 0.35)}`,
        },
        '&:active': { transform: 'scale(0.98)' },
      }}
    >
      <Box
        className="featured-photo"
        sx={{
          position: 'relative',
          aspectRatio: '4 / 3',
          borderRadius: 3,
          overflow: 'hidden',
          bgcolor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.04)',
        }}
      >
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
              transition: 'transform 240ms ease',
            }}
          />
        ) : (
          <Box
            sx={{
              width: '100%',
              height: '100%',
              color: alpha(accentColor, 0.7),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconToolsKitchen2 size={30} stroke={1.5} />
          </Box>
        )}
      </Box>

      <Box sx={{ pt: 1, px: 0.25 }}>
        <Typography
          fontWeight={700}
          sx={{
            fontSize: '0.9rem',
            lineHeight: 1.3,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {product.name}
        </Typography>
        <Typography
          fontWeight={700}
          sx={{ mt: 0.25, fontSize: '0.88rem', color: accentColor }}
        >
          {formatBRL(product.price)}
        </Typography>
      </Box>
    </Box>
  );
};

/* -------------------------------------------------------------------------
 * Linha de produto da listagem: texto à esquerda, foto à direita
 * ------------------------------------------------------------------------- */
export const MenuProductCard = ({
  product,
  accentColor,
  isDark,
  onSelect,
}: SharedProductCardProps) => {
  const photoUrl = getOptimizedCloudinaryUrl(product.imageUrl, {
    width: 240,
    height: 240,
    crop: 'fill',
  });
  const isUnavailable = !product.available;

  return (
    <Box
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
        px: { xs: 1.75, sm: 2 },
        py: 1.75,
        cursor: 'pointer',
        outline: 'none',
        display: 'flex',
        alignItems: 'center',
        gap: 1.75,
        transition: 'background-color 150ms ease',
        '&:hover': {
          bgcolor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.02)',
        },
        '&:focus-visible': {
          boxShadow: `inset 0 0 0 2px ${alpha(accentColor, 0.45)}`,
        },
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0, opacity: isUnavailable ? 0.55 : 1 }}>
        <Typography
          fontWeight={700}
          sx={{ fontSize: '0.95rem', lineHeight: 1.3 }}
        >
          {product.name}
        </Typography>

        {product.description ? (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              mt: 0.4,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              lineHeight: 1.45,
              fontSize: '0.8rem',
            }}
          >
            {product.description}
          </Typography>
        ) : null}

        <Stack direction="row" spacing={1} alignItems="center" mt={0.9}>
          <Typography
            fontWeight={700}
            sx={{
              fontSize: '0.92rem',
              color: isUnavailable ? 'text.secondary' : 'text.primary',
              textDecoration: isUnavailable ? 'line-through' : 'none',
            }}
          >
            {formatBRL(product.price)}
          </Typography>
          {isUnavailable ? (
            <Typography
              component="span"
              sx={{
                fontSize: '0.72rem',
                fontWeight: 700,
                color: isDark ? '#FCA5A5' : '#B91C1C',
              }}
            >
              Esgotado
            </Typography>
          ) : null}
        </Stack>
      </Box>

      {photoUrl ? (
        <Box
          sx={{
            width: { xs: 88, sm: 96 },
            height: { xs: 88, sm: 96 },
            borderRadius: 2.5,
            overflow: 'hidden',
            flexShrink: 0,
            bgcolor: 'action.hover',
          }}
        >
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
              filter: isUnavailable ? 'grayscale(0.8)' : 'none',
              opacity: isUnavailable ? 0.6 : 1,
            }}
          />
        </Box>
      ) : null}
    </Box>
  );
};
