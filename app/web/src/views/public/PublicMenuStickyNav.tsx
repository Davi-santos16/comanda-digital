import { Fragment, RefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconBellRinging,
  IconReceipt2,
  IconSearch,
  IconToolsKitchen2,
  IconX,
} from '@tabler/icons-react';
import { OrderStatusSummary } from './publicOrderUtils';

export interface StickyCategoryChipItem {
  id: string;
  name: string;
}

interface PublicMenuStickyNavProps {
  stickyRef: RefObject<HTMLDivElement>;
  showTableExperience: boolean;
  activeView: 'menu' | 'order';
  onSelectView: (view: 'menu' | 'order') => void;
  orderSummary: OrderStatusSummary;
  showOrderCountBadge: boolean;
  categories: readonly StickyCategoryChipItem[];
  activeCategoryId: string;
  onJumpToCategory: (categoryId: string) => void;
  searchQuery: string;
  normalizedSearch: string;
  onSearchChange: (value: string) => void;
  compactMobileSearch: boolean;
  primaryColor: string;
  accentColor: string;
  primaryContrast: string;
  pageBg: string;
  cardBorder: string;
  cardShadow: string;
  isDark: boolean;
}

const PublicMenuStickyNav = ({
  stickyRef,
  showTableExperience,
  activeView,
  onSelectView,
  orderSummary,
  showOrderCountBadge,
  categories,
  activeCategoryId,
  onJumpToCategory,
  searchQuery,
  normalizedSearch,
  onSearchChange,
  compactMobileSearch,
  primaryColor,
  accentColor,
  primaryContrast,
  pageBg,
  cardBorder,
  cardShadow,
  isDark,
}: PublicMenuStickyNavProps) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const chipsContainerRef = useRef<HTMLDivElement | null>(null);
  const chipButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // No celular, quando o usuário rola pelo cardápio com a busca vazia, recolhe o input em um botão compacto
  const showCollapsedSearchButton = Boolean(
    isMobile &&
      activeView === 'menu' &&
      compactMobileSearch &&
      categories.length > 1 &&
      !searchQuery &&
      !mobileSearchOpen,
  );

  // Fecha o estado "forçado aberto" da busca móvel ao voltar ao topo
  useEffect(() => {
    if (!compactMobileSearch && mobileSearchOpen && !searchQuery) {
      setMobileSearchOpen(false);
    }
  }, [compactMobileSearch, mobileSearchOpen, searchQuery]);

  const updateChipsOverflowState = useCallback(() => {
    const container = chipsContainerRef.current;
    if (!container) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScrollLeft = container.scrollWidth - container.clientWidth;
    setCanScrollLeft(container.scrollLeft > 6);
    setCanScrollRight(maxScrollLeft - container.scrollLeft > 6);
  }, []);

  useEffect(() => {
    updateChipsOverflowState();
    const container = chipsContainerRef.current;
    if (!container) return undefined;

    const handleResize = () => updateChipsOverflowState();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [categories, showCollapsedSearchButton, updateChipsOverflowState]);

  // Centraliza o chip ativo usando apenas scroll horizontal no container (evita salto vertical da página)
  useEffect(() => {
    if (!activeCategoryId || activeView !== 'menu' || normalizedSearch) return;
    const container = chipsContainerRef.current;
    const chipEl = chipButtonRefs.current[activeCategoryId];
    if (!container || !chipEl) return;

    const targetLeft =
      chipEl.offsetLeft - container.clientWidth / 2 + chipEl.clientWidth / 2;
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    const clampedLeft = Math.min(maxScroll, Math.max(0, targetLeft));

    container.scrollTo({
      left: clampedLeft,
      behavior: 'smooth',
    });
  }, [activeCategoryId, activeView, normalizedSearch]);

  const handleOpenMobileSearch = () => {
    setMobileSearchOpen(true);
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  const handleClearOrCloseSearch = () => {
    if (searchQuery) {
      onSearchChange('');
      searchInputRef.current?.focus();
    } else if (mobileSearchOpen) {
      setMobileSearchOpen(false);
    }
  };

  const showCategoriesBar = !normalizedSearch && categories.length > 1;

  return (
    <Box
      ref={stickyRef}
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 15,
        mx: { xs: -1.75, sm: -3 },
        px: { xs: 1.75, sm: 3 },
        pt: compactMobileSearch ? 1 : 1.5,
        pb: 1.1,
        bgcolor: alpha(pageBg, 0.94),
        backdropFilter: 'blur(12px)',
        borderBottom: compactMobileSearch
          ? `1px solid ${cardBorder}`
          : '1px solid transparent',
        transition: 'padding-top 160ms ease, border-color 160ms ease',
      }}
    >
      {showTableExperience ? (
        <Paper
          elevation={0}
          sx={{
            p: 0.45,
            mb: activeView === 'menu' ? 1 : 0,
            borderRadius: 3,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: cardBorder,
            boxShadow: cardShadow,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 0.45,
          }}
        >
          <Button
            size="small"
            disableElevation
            variant={activeView === 'menu' ? 'contained' : 'text'}
            startIcon={<IconToolsKitchen2 size={16} />}
            onClick={() => onSelectView('menu')}
            sx={{
              borderRadius: 2.25,
              minHeight: 38,
              fontWeight: 800,
              fontSize: '0.84rem',
              textTransform: 'none',
              ...(activeView === 'menu'
                ? {
                    bgcolor: primaryColor,
                    color: primaryContrast,
                    '&:hover': { bgcolor: primaryColor },
                  }
                : {
                    color: 'text.secondary',
                  }),
            }}
          >
            Cardápio
          </Button>

          <Button
            size="small"
            disableElevation
            variant={activeView === 'order' ? 'contained' : 'text'}
            startIcon={
              orderSummary.ready > 0 ? (
                <IconBellRinging size={16} />
              ) : (
                <IconReceipt2 size={16} />
              )
            }
            onClick={() => onSelectView('order')}
            sx={{
              borderRadius: 2.25,
              minHeight: 38,
              fontWeight: 800,
              fontSize: '0.84rem',
              textTransform: 'none',
              ...(activeView === 'order'
                ? {
                    bgcolor: primaryColor,
                    color: primaryContrast,
                    '&:hover': { bgcolor: primaryColor },
                  }
                : {
                    color:
                      orderSummary.ready > 0
                        ? isDark
                          ? '#4ADE80'
                          : '#198754'
                        : 'text.secondary',
                  }),
            }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center">
              <span>Meu Pedido</span>
              {showOrderCountBadge && orderSummary.totalQuantity > 0 ? (
                <Box
                  component="span"
                  sx={{
                    px: 0.8,
                    py: 0.1,
                    minWidth: 21,
                    borderRadius: 999,
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    lineHeight: 1.4,
                    textAlign: 'center',
                    bgcolor:
                      orderSummary.ready > 0
                        ? '#198754'
                        : activeView === 'order'
                          ? alpha(primaryContrast, 0.22)
                          : alpha(accentColor, isDark ? 0.2 : 0.14),
                    color:
                      orderSummary.ready > 0
                        ? '#FFFFFF'
                        : activeView === 'order'
                          ? primaryContrast
                          : accentColor,
                  }}
                >
                  {orderSummary.totalQuantity}
                </Box>
              ) : null}
            </Stack>
          </Button>
        </Paper>
      ) : null}

      {activeView === 'menu' ? (
        <Fragment>
          {!showCollapsedSearchButton ? (
            <TextField
              inputRef={searchInputRef}
              size="small"
              fullWidth
              placeholder="Buscar prato, bebida, categoria ou adicional..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <IconSearch size={17} />
                  </InputAdornment>
                ),
                endAdornment:
                  searchQuery || (isMobile && mobileSearchOpen) ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label={
                          searchQuery ? 'Limpar busca' : 'Recolher busca'
                        }
                        onClick={handleClearOrCloseSearch}
                      >
                        <IconX size={16} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
              }}
              sx={{
                mb: showCategoriesBar ? 1 : 0,
                '& .MuiOutlinedInput-root': {
                  bgcolor: 'background.paper',
                  borderRadius: 999,
                  boxShadow: cardShadow,
                  '& .MuiOutlinedInput-notchedOutline': {
                    borderColor: cardBorder,
                  },
                },
              }}
            />
          ) : null}

          {showCategoriesBar ? (
            <Stack direction="row" spacing={0.75} alignItems="center">
              {showCollapsedSearchButton ? (
                <Tooltip title="Buscar no cardápio">
                  <IconButton
                    size="small"
                    aria-label="Buscar no cardápio"
                    onClick={handleOpenMobileSearch}
                    sx={{
                      width: 34,
                      height: 34,
                      flexShrink: 0,
                      bgcolor: 'background.paper',
                      color: 'text.primary',
                      border: '1px solid',
                      borderColor: cardBorder,
                      boxShadow: cardShadow,
                      '&:hover': {
                        borderColor: alpha(accentColor, 0.5),
                        color: accentColor,
                      },
                    }}
                  >
                    <IconSearch size={17} />
                  </IconButton>
                </Tooltip>
              ) : null}

              <Box sx={{ position: 'relative', flex: 1, minWidth: 0 }}>
                {/* Fade lateral esquerdo indicando mais categorias */}
                {canScrollLeft ? (
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: 0,
                      width: 24,
                      pointerEvents: 'none',
                      zIndex: 2,
                      background: `linear-gradient(to right, ${alpha(pageBg, 0.96)} 20%, transparent 100%)`,
                    }}
                  />
                ) : null}

                <Box
                  ref={chipsContainerRef}
                  onScroll={updateChipsOverflowState}
                  sx={{
                    display: 'flex',
                    gap: 0.75,
                    overflowX: 'auto',
                    pb: 0.25,
                    '&::-webkit-scrollbar': { display: 'none' },
                    scrollbarWidth: 'none',
                  }}
                >
                  {categories.map((cat) => {
                    const selected = activeCategoryId === cat.id;
                    return (
                      <Button
                        key={cat.id}
                        ref={(el) => {
                          chipButtonRefs.current[cat.id] = el;
                        }}
                        size="small"
                        disableElevation
                        variant={selected ? 'contained' : 'outlined'}
                        aria-current={selected ? 'true' : undefined}
                        onClick={() => onJumpToCategory(cat.id)}
                        sx={{
                          flexShrink: 0,
                          borderRadius: 999,
                          px: 1.75,
                          minHeight: 34,
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          textTransform: 'none',
                          transition: 'all 150ms ease',
                          ...(selected
                            ? {
                                bgcolor: primaryColor,
                                color: primaryContrast,
                                boxShadow: `0 4px 12px ${alpha(primaryColor, 0.28)}`,
                                '&:hover': { bgcolor: primaryColor },
                              }
                            : {
                                bgcolor: 'background.paper',
                                borderColor: cardBorder,
                                color: 'text.secondary',
                                '&:hover': {
                                  borderColor: alpha(accentColor, 0.45),
                                  color: accentColor,
                                  bgcolor: alpha(
                                    accentColor,
                                    isDark ? 0.12 : 0.04,
                                  ),
                                },
                              }),
                        }}
                      >
                        {cat.name}
                      </Button>
                    );
                  })}
                </Box>

                {/* Fade lateral direito indicando mais categorias */}
                {canScrollRight ? (
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      right: 0,
                      width: 28,
                      pointerEvents: 'none',
                      zIndex: 2,
                      background: `linear-gradient(to left, ${alpha(pageBg, 0.96)} 20%, transparent 100%)`,
                    }}
                  />
                ) : null}
              </Box>
            </Stack>
          ) : null}
        </Fragment>
      ) : null}
    </Box>
  );
};

export default PublicMenuStickyNav;
