import { Fragment, RefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  ButtonBase,
  IconButton,
  InputAdornment,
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
  accentColor: string;
  pageBg: string;
  cardBorder: string;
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
  accentColor,
  pageBg,
  cardBorder,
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
  const segmentedBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
  const readyColor = isDark ? '#4ADE80' : '#15803D';

  const renderViewButton = (view: 'menu' | 'order') => {
    const selected = activeView === view;
    const isOrder = view === 'order';
    const hasReady = isOrder && orderSummary.ready > 0;

    return (
      <ButtonBase
        onClick={() => onSelectView(view)}
        aria-pressed={selected}
        sx={{
          gap: 0.75,
          minHeight: 38,
          borderRadius: 2.25,
          fontSize: '0.85rem',
          fontWeight: 700,
          color: selected
            ? 'text.primary'
            : hasReady
              ? readyColor
              : 'text.secondary',
          bgcolor: selected ? 'background.paper' : 'transparent',
          boxShadow: selected
            ? isDark
              ? '0 1px 3px rgba(0,0,0,0.5)'
              : '0 1px 3px rgba(15,23,42,0.12)'
            : 'none',
          transition: 'background-color 150ms ease, color 150ms ease',
        }}
      >
        {isOrder ? (
          hasReady ? (
            <IconBellRinging size={16} />
          ) : (
            <IconReceipt2 size={16} />
          )
        ) : (
          <IconToolsKitchen2 size={16} />
        )}
        {isOrder ? 'Meu Pedido' : 'Cardápio'}
        {isOrder && showOrderCountBadge && orderSummary.totalQuantity > 0 ? (
          <Box
            component="span"
            sx={{
              px: 0.75,
              minWidth: 20,
              borderRadius: 999,
              fontSize: '0.7rem',
              fontWeight: 800,
              lineHeight: 1.5,
              textAlign: 'center',
              bgcolor: hasReady ? readyColor : alpha(accentColor, 0.14),
              color: hasReady ? (isDark ? '#052e16' : '#FFFFFF') : accentColor,
            }}
          >
            {orderSummary.totalQuantity}
          </Box>
        ) : null}
      </ButtonBase>
    );
  };

  return (
    <Box
      ref={stickyRef}
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 15,
        mx: { xs: -1.75, sm: -3 },
        px: { xs: 1.75, sm: 3 },
        pt: compactMobileSearch ? 1 : 2,
        bgcolor: alpha(pageBg, 0.92),
        backdropFilter: 'saturate(180%) blur(14px)',
        borderBottom: `1px solid ${compactMobileSearch ? cardBorder : 'transparent'}`,
        transition: 'padding-top 160ms ease, border-color 160ms ease',
        mb: 1.5,
      }}
    >
      {showTableExperience ? (
        <Box
          sx={{
            p: 0.5,
            mb: 1.25,
            borderRadius: 3,
            bgcolor: segmentedBg,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 0.5,
          }}
        >
          {renderViewButton('menu')}
          {renderViewButton('order')}
        </Box>
      ) : null}

      {activeView === 'menu' ? (
        <Fragment>
          {!showCollapsedSearchButton ? (
            <TextField
              inputRef={searchInputRef}
              size="small"
              fullWidth
              placeholder="Buscar no cardápio"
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
                mb: showCategoriesBar ? 0.5 : 1.25,
                '& .MuiOutlinedInput-root': {
                  minHeight: 44,
                  bgcolor: segmentedBg,
                  borderRadius: 3,
                  '& .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'transparent',
                  },
                  '&:hover .MuiOutlinedInput-notchedOutline': {
                    borderColor: cardBorder,
                  },
                  '&.Mui-focused': { bgcolor: 'background.paper' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                    borderColor: accentColor,
                    borderWidth: 1.5,
                  },
                },
              }}
            />
          ) : null}

          {showCategoriesBar ? (
            <Stack direction="row" spacing={0.5} alignItems="center">
              {showCollapsedSearchButton ? (
                <Tooltip title="Buscar no cardápio">
                  <IconButton
                    size="small"
                    aria-label="Buscar no cardápio"
                    onClick={handleOpenMobileSearch}
                    sx={{
                      width: 36,
                      height: 36,
                      flexShrink: 0,
                      bgcolor: segmentedBg,
                      color: 'text.primary',
                      '&:hover': { color: accentColor },
                    }}
                  >
                    <IconSearch size={17} />
                  </IconButton>
                </Tooltip>
              ) : null}

              <Box sx={{ position: 'relative', flex: 1, minWidth: 0 }}>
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
                  role="tablist"
                  sx={{
                    display: 'flex',
                    gap: 0.25,
                    overflowX: 'auto',
                    '&::-webkit-scrollbar': { display: 'none' },
                    scrollbarWidth: 'none',
                  }}
                >
                  {categories.map((cat) => {
                    const selected = activeCategoryId === cat.id;
                    return (
                      <ButtonBase
                        key={cat.id}
                        ref={(el: HTMLButtonElement | null) => {
                          chipButtonRefs.current[cat.id] = el;
                        }}
                        role="tab"
                        aria-selected={selected}
                        onClick={() => onJumpToCategory(cat.id)}
                        sx={{
                          position: 'relative',
                          flexShrink: 0,
                          px: 1.25,
                          minHeight: 42,
                          fontSize: '0.85rem',
                          fontWeight: selected ? 700 : 600,
                          whiteSpace: 'nowrap',
                          color: selected ? 'text.primary' : 'text.secondary',
                          transition: 'color 150ms ease',
                          '&:hover': { color: 'text.primary' },
                          '&::after': {
                            content: '""',
                            position: 'absolute',
                            left: 10,
                            right: 10,
                            bottom: 0,
                            height: 2.5,
                            borderRadius: 99,
                            bgcolor: accentColor,
                            transform: selected ? 'scaleX(1)' : 'scaleX(0)',
                            transition: 'transform 180ms ease',
                          },
                        }}
                      >
                        {cat.name}
                      </ButtonBase>
                    );
                  })}
                </Box>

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
