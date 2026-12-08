import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogContent,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconBellRinging,
  IconBrandWhatsapp,
  IconClock,
  IconMapPin,
  IconReceipt2,
  IconSearch,
  IconStarFilled,
  IconToolsKitchen2,
  IconX,
} from '@tabler/icons-react';
import { useParams } from 'react-router-dom';
import { getOptimizedCloudinaryUrl } from 'src/utils/imageUpload';
import publicAxios, { PublicApiError } from 'src/utils/publicAxios';
import PublicOrderTracker, { LiveOrderBanner } from './PublicOrderTracker';
import {
  PublicTableTabData,
  getOrderStatusSummary,
} from './publicOrderUtils';

interface PublicMenuAddon {
  id: string;
  name: string;
  price: number;
}

interface PublicMenuProduct {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  available: boolean;
  featured: boolean;
  sortOrder: number;
  addons: PublicMenuAddon[];
}

interface PublicMenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  products: PublicMenuProduct[];
}

interface PublicMenuCompany {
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

interface PublicMenuData {
  company: PublicMenuCompany;
  categories: PublicMenuCategory[];
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function buildWhatsappHref(rawWhatsapp: string | null): string | null {
  if (!rawWhatsapp) return null;
  const digits = rawWhatsapp.replace(/\D/g, '');
  if (digits.length < 10) return null;
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${withCountry}`;
}

const PublicMenu = () => {
  const theme = useTheme();
  const { slug, qrToken } = useParams<{ slug: string; qrToken?: string }>();

  const [menu, setMenu] = useState<PublicMenuData | null>(null);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<'menu' | 'order'>('menu');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] =
    useState<PublicMenuProduct | null>(null);

  // Estado da comanda da mesa (quando acessado via /cardapio/:slug/m/:qrToken)
  const [tableTab, setTableTab] = useState<PublicTableTabData | null>(null);
  const [loadingTableTab, setLoadingTableTab] = useState(Boolean(qrToken));
  const [tableTabError, setTableTabError] = useState<string | null>(null);
  const [refreshingTab, setRefreshingTab] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const coordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const tabsAnchorRef = useRef<HTMLDivElement | null>(null);

  const primaryColor = useMemo(() => {
    const raw = menu?.company.menuPrimaryColor;
    if (raw && /^#[0-9A-Fa-f]{6}$/.test(raw)) {
      return raw;
    }
    return '#0D6EFD';
  }, [menu?.company.menuPrimaryColor]);

  const primaryContrast = useMemo(() => {
    try {
      return theme.palette.getContrastText(primaryColor);
    } catch {
      return '#FFFFFF';
    }
  }, [theme, primaryColor]);

  // Carrega o cardápio público
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;

    const loadMenu = async () => {
      setLoadingMenu(true);
      setMenuError(null);
      try {
        const response = await publicAxios.get<PublicMenuData>(
          `/public/menu/${encodeURIComponent(slug)}`,
        );
        if (!cancelled) {
          setMenu(response.data);
          document.title = `${response.data.company.name} — Cardápio Digital`;
        }
      } catch (err) {
        if (!cancelled) {
          const apiErr = err as PublicApiError;
          setMenuError(
            apiErr?.message ||
              'Cardápio não encontrado ou temporariamente indisponível.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingMenu(false);
        }
      }
    };

    void loadMenu();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const fetchTableTab = useCallback(
    async (overrideCoords?: { lat: number; lng: number } | null) => {
      if (!slug || !qrToken) return;
      const effectiveCoords =
        overrideCoords !== undefined ? overrideCoords : coordsRef.current;

      setRefreshingTab(true);
      try {
        const params =
          effectiveCoords !== null
            ? { lat: effectiveCoords.lat, lng: effectiveCoords.lng }
            : undefined;
        const response = await publicAxios.get<PublicTableTabData>(
          `/public/menu/${encodeURIComponent(slug)}/table/${encodeURIComponent(qrToken)}`,
          { params },
        );
        setTableTab(response.data);
        setTableTabError(null);
        setLastUpdatedAt(new Date());
      } catch (err) {
        const apiErr = err as PublicApiError;
        setTableTab(null);
        setTableTabError(
          apiErr?.statusCode === 404
            ? 'O QR Code desta mesa foi atualizado ou está inválido. Peça o novo código ao garçom.'
            : apiErr?.message ||
                'Não foi possível consultar o pedido desta mesa no momento.',
        );
      } finally {
        setRefreshingTab(false);
        setLoadingTableTab(false);
      }
    },
    [slug, qrToken],
  );

  const scrollToTabsIfNeeded = useCallback(() => {
    const anchor = tabsAnchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    if (rect.top < 0) {
      anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectView = useCallback(
    (nextView: 'menu' | 'order') => {
      setActiveView(nextView);
      scrollToTabsIfNeeded();
      if (nextView === 'order') {
        void fetchTableTab();
      }
    },
    [fetchTableTab, scrollToTabsIfNeeded],
  );

  const requestLocationAndLoadTab = useCallback(
    (openOrderAfter = false) => {
      if (!navigator.geolocation) {
        setLocationError(
          'Seu navegador não suporta verificação de localização.',
        );
        if (openOrderAfter) {
          setActiveView('order');
          scrollToTabsIfNeeded();
        }
        return;
      }

      setLocationError(null);
      setLocating(true);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const nextCoords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          coordsRef.current = nextCoords;
          setLocating(false);
          if (openOrderAfter) {
            setActiveView('order');
            scrollToTabsIfNeeded();
          }
          void fetchTableTab(nextCoords);
        },
        () => {
          setLocating(false);
          setLocationError(
            'Permissão de localização negada. Ative o GPS no navegador para visualizar o pedido da mesa.',
          );
          if (openOrderAfter) {
            setActiveView('order');
            scrollToTabsIfNeeded();
          }
        },
        { enableHighAccuracy: true, timeout: 10000 },
      );
    },
    [fetchTableTab, scrollToTabsIfNeeded],
  );

  // Carga inicial da comanda da mesa quando aberto via QR fixo da mesa
  useEffect(() => {
    if (!menu || !qrToken || !menu.company.menuShowTableTab) {
      setLoadingTableTab(false);
      return;
    }

    setLoadingTableTab(true);

    if (menu.company.requiresLocationForTab) {
      // Verifica silenciosamente se o GPS já está autorizado; caso contrário mostra o botão sem popup intrusivo
      if (navigator.permissions?.query) {
        navigator.permissions
          .query({ name: 'geolocation' })
          .then((status) => {
            if (status.state === 'granted') {
              requestLocationAndLoadTab(false);
            } else {
              void fetchTableTab(null);
            }
          })
          .catch(() => {
            void fetchTableTab(null);
          });
      } else {
        void fetchTableTab(null);
      }
      return;
    }

    void fetchTableTab(null);
  }, [menu, qrToken, fetchTableTab, requestLocationAndLoadTab]);

  // Atualização automática (8s na aba Meu Pedido; 20s no Cardápio; apenas com a aba visível)
  useEffect(() => {
    if (!qrToken || !tableTab) return undefined;
    if (
      tableTab.tabAccess !== 'VISIBLE' &&
      tableTab.tabAccess !== 'NO_ACTIVE_TAB'
    ) {
      return undefined;
    }

    const pollIntervalMs = activeView === 'order' ? 8_000 : 20_000;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchTableTab();
      }
    }, pollIntervalMs);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchTableTab();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [qrToken, tableTab, activeView, fetchTableTab]);

  const trimmedSearch = searchQuery.trim().toLowerCase();

  const featuredProducts = useMemo(() => {
    if (!menu) return [];
    return menu.categories
      .flatMap((cat) => cat.products)
      .filter((product) => product.featured && product.available);
  }, [menu]);

  const visibleCategories = useMemo(() => {
    if (!menu) return [];

    if (trimmedSearch) {
      return menu.categories
        .map((cat) => ({
          ...cat,
          products: cat.products.filter(
            (product) =>
              product.name.toLowerCase().includes(trimmedSearch) ||
              (product.description ?? '').toLowerCase().includes(trimmedSearch),
          ),
        }))
        .filter((cat) => cat.products.length > 0);
    }

    if (selectedCategoryId === 'ALL') {
      return menu.categories;
    }

    return menu.categories.filter((cat) => cat.id === selectedCategoryId);
  }, [menu, trimmedSearch, selectedCategoryId]);

  const orderSummary = useMemo(
    () => getOrderStatusSummary(tableTab?.activeTab?.items ?? [], primaryColor),
    [tableTab?.activeTab?.items, primaryColor],
  );

  const showTableExperience = Boolean(
    qrToken && menu?.company.menuShowTableTab,
  );

  const showFloatingTabBar = Boolean(
    showTableExperience &&
      activeView === 'menu' &&
      tableTab &&
      ((tableTab.tabAccess === 'VISIBLE' && orderSummary.totalQuantity > 0) ||
        tableTab.tabAccess === 'LOCATION_REQUIRED'),
  );

  if (loadingMenu) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
        <Skeleton variant="rectangular" height={160} />
        <Container maxWidth="md" sx={{ py: 3 }}>
          <Stack spacing={2}>
            <Skeleton variant="rounded" height={44} />
            <Skeleton variant="rounded" height={100} />
            <Skeleton variant="rounded" height={100} />
            <Skeleton variant="rounded" height={100} />
          </Stack>
        </Container>
      </Box>
    );
  }

  if (menuError || !menu) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          bgcolor: 'background.default',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 3,
        }}
      >
        <Paper
          variant="outlined"
          sx={{ p: 4, maxWidth: 420, textAlign: 'center', borderRadius: 3 }}
        >
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              bgcolor: 'action.hover',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              mb: 2,
              color: 'text.secondary',
            }}
          >
            <IconToolsKitchen2 size={28} />
          </Box>
          <Typography variant="h6" fontWeight={800} mb={1}>
            Cardápio indisponível
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {menuError ||
              'Este cardápio não está disponível no momento. Tente novamente em instantes.'}
          </Typography>
        </Paper>
      </Box>
    );
  }

  const { company } = menu;
  const whatsappHref = buildWhatsappHref(company.whatsapp);
  const logoSrc = getOptimizedCloudinaryUrl(company.logoUrl, {
    width: 240,
    height: 240,
    crop: 'fill',
  });
  const bannerSrc = getOptimizedCloudinaryUrl(company.bannerUrl, {
    width: 1400,
    crop: 'limit',
  });

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        color: 'text.primary',
        pb: showFloatingTabBar ? 12 : 6,
      }}
    >
      {/* Capa ou Faixa de Marca */}
      <Box
        sx={{
          position: 'relative',
          height: bannerSrc ? { xs: 155, sm: 220 } : 88,
          bgcolor: primaryColor,
          backgroundImage: bannerSrc
            ? `linear-gradient(to bottom, rgba(0,0,0,0.12), rgba(0,0,0,0.45)), url(${bannerSrc})`
            : `linear-gradient(135deg, ${primaryColor}, ${alpha(primaryColor, 0.78)})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />

      {/* Cabeçalho da Loja */}
      <Container maxWidth="md" sx={{ px: { xs: 1.75, sm: 3 } }}>
        <Paper
          elevation={0}
          variant="outlined"
          sx={{
            mt: -4.5,
            p: { xs: 2, sm: 2.5 },
            borderRadius: 3,
            bgcolor: 'background.paper',
            position: 'relative',
            zIndex: 2,
          }}
        >
          <Stack
            direction="row"
            spacing={2}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
          >
            {logoSrc ? (
              <Box
                component="img"
                src={logoSrc}
                alt={company.name}
                sx={{
                  width: { xs: 68, sm: 80 },
                  height: { xs: 68, sm: 80 },
                  borderRadius: 2.5,
                  objectFit: 'cover',
                  border: '2px solid',
                  borderColor: 'background.paper',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
                  flexShrink: 0,
                  bgcolor: 'background.paper',
                }}
              />
            ) : (
              <Box
                sx={{
                  width: { xs: 60, sm: 72 },
                  height: { xs: 60, sm: 72 },
                  borderRadius: 2.5,
                  bgcolor: alpha(primaryColor, 0.12),
                  color: primaryColor,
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
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                <Typography
                  variant="h5"
                  fontWeight={800}
                  sx={{
                    fontSize: { xs: '1.25rem', sm: '1.5rem' },
                    lineHeight: 1.2,
                  }}
                >
                  {company.name}
                </Typography>

                {tableTab && tableTab.tabAccess !== 'DISABLED' ? (
                  <Chip
                    size="small"
                    icon={<IconReceipt2 size={14} />}
                    label={`Mesa ${String(tableTab.table.number).padStart(2, '0')}`}
                    onClick={() => handleSelectView('order')}
                    sx={{
                      fontWeight: 800,
                      height: 24,
                      bgcolor: alpha(primaryColor, 0.12),
                      color: primaryColor,
                      '& .MuiChip-icon': { color: primaryColor },
                    }}
                  />
                ) : null}
              </Stack>

              {company.menuDescription ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 0.5, lineHeight: 1.4 }}
                >
                  {company.menuDescription}
                </Typography>
              ) : null}

              <Stack
                direction="row"
                spacing={1.5}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
                mt={1}
              >
                {company.openingHours ? (
                  <Stack
                    direction="row"
                    spacing={0.5}
                    alignItems="center"
                    sx={{ color: 'text.secondary' }}
                  >
                    <IconClock size={14} />
                    <Typography variant="caption" fontWeight={600}>
                      {company.openingHours}
                    </Typography>
                  </Stack>
                ) : null}

                {company.address ? (
                  <Stack
                    direction="row"
                    spacing={0.5}
                    alignItems="center"
                    sx={{ color: 'text.secondary' }}
                  >
                    <IconMapPin size={14} />
                    <Typography variant="caption" fontWeight={500}>
                      {company.address}
                    </Typography>
                  </Stack>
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
                      height: 26,
                      px: 1.25,
                      borderRadius: 999,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      textTransform: 'none',
                      color: '#198754',
                      borderColor: alpha('#198754', 0.4),
                    }}
                  >
                    WhatsApp
                  </Button>
                ) : null}
              </Stack>
            </Box>
          </Stack>
        </Paper>

        {/* Âncora para rolagem suave ao trocar entre Cardápio e Meu Pedido */}
        <Box ref={tabsAnchorRef} />

        {/* Abas Fixas (QR da Mesa) + Busca/Categorias */}
        <Box
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 15,
            bgcolor: 'background.default',
            pt: 1.5,
            pb: 1.15,
          }}
        >
          {showTableExperience ? (
            <Paper
              variant="outlined"
              sx={{
                p: 0.5,
                mb: activeView === 'menu' ? 1.25 : 0,
                borderRadius: 2.5,
                bgcolor: 'background.paper',
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 0.5,
              }}
            >
              <Button
                size="small"
                disableElevation
                variant={activeView === 'menu' ? 'contained' : 'text'}
                startIcon={<IconToolsKitchen2 size={16} />}
                onClick={() => handleSelectView('menu')}
                sx={{
                  borderRadius: 2,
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
                onClick={() => handleSelectView('order')}
                sx={{
                  borderRadius: 2,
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
                            ? '#198754'
                            : 'text.secondary',
                      }),
                }}
              >
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <span>Meu Pedido</span>
                  {tableTab?.tabAccess === 'VISIBLE' &&
                  orderSummary.totalQuantity > 0 ? (
                    <Box
                      component="span"
                      sx={{
                        px: 0.75,
                        py: 0.1,
                        minWidth: 20,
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
                              : alpha(primaryColor, 0.14),
                        color:
                          orderSummary.ready > 0
                            ? '#FFFFFF'
                            : activeView === 'order'
                              ? primaryContrast
                              : primaryColor,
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
              <TextField
                size="small"
                fullWidth
                placeholder="Buscar prato, bebida ou ingrediente..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <IconSearch size={17} />
                    </InputAdornment>
                  ),
                  endAdornment: searchQuery ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label="Limpar busca"
                        onClick={() => setSearchQuery('')}
                      >
                        <IconX size={16} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                }}
                sx={{
                  mb: !trimmedSearch && menu.categories.length > 1 ? 1.25 : 0,
                  '& .MuiOutlinedInput-root': {
                    bgcolor: 'background.paper',
                    borderRadius: 2.5,
                  },
                }}
              />

              {!trimmedSearch && menu.categories.length > 1 ? (
                <Box
                  sx={{
                    display: 'flex',
                    gap: 0.75,
                    overflowX: 'auto',
                    pb: 0.25,
                    '&::-webkit-scrollbar': { display: 'none' },
                    scrollbarWidth: 'none',
                  }}
                >
                  <Button
                    size="small"
                    variant={
                      selectedCategoryId === 'ALL' ? 'contained' : 'outlined'
                    }
                    onClick={() => setSelectedCategoryId('ALL')}
                    sx={{
                      flexShrink: 0,
                      borderRadius: 999,
                      px: 1.75,
                      minHeight: 34,
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      textTransform: 'none',
                      ...(selectedCategoryId === 'ALL'
                        ? {
                            bgcolor: primaryColor,
                            color: primaryContrast,
                            '&:hover': { bgcolor: primaryColor },
                          }
                        : {
                            bgcolor: 'background.paper',
                            borderColor: 'divider',
                            color: 'text.secondary',
                          }),
                    }}
                  >
                    Todos
                  </Button>
                  {menu.categories.map((cat) => {
                    const selected = selectedCategoryId === cat.id;
                    return (
                      <Button
                        key={cat.id}
                        size="small"
                        variant={selected ? 'contained' : 'outlined'}
                        onClick={() => setSelectedCategoryId(cat.id)}
                        sx={{
                          flexShrink: 0,
                          borderRadius: 999,
                          px: 1.75,
                          minHeight: 34,
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          textTransform: 'none',
                          ...(selected
                            ? {
                                bgcolor: primaryColor,
                                color: primaryContrast,
                                '&:hover': { bgcolor: primaryColor },
                              }
                            : {
                                bgcolor: 'background.paper',
                                borderColor: 'divider',
                                color: 'text.secondary',
                              }),
                        }}
                      >
                        {cat.name}
                      </Button>
                    );
                  })}
                </Box>
              ) : null}
            </Fragment>
          ) : null}
        </Box>

        {showTableExperience && activeView === 'order' ? (
          <PublicOrderTracker
            tableTab={tableTab}
            loading={loadingTableTab}
            error={tableTabError}
            primaryColor={primaryColor}
            refreshing={refreshingTab}
            lastUpdatedAt={lastUpdatedAt}
            locating={locating}
            locationError={locationError}
            onRefresh={() => void fetchTableTab()}
            onRequestLocation={() => requestLocationAndLoadTab(true)}
            onBackToMenu={() => handleSelectView('menu')}
          />
        ) : (
          <Fragment>
            {/* Cartão de Destaque ao Vivo do Pedido na aba Cardápio */}
            {showTableExperience ? (
              <Box mb={2}>
                <LiveOrderBanner
                  tableTab={tableTab}
                  loading={loadingTableTab}
                  error={tableTabError}
                  primaryColor={primaryColor}
                  locating={locating}
                  onOpenOrderTab={() => handleSelectView('order')}
                  onRequestLocation={() => requestLocationAndLoadTab(true)}
                />
              </Box>
            ) : null}

            {/* Seção Destaques */}
            {!trimmedSearch &&
            selectedCategoryId === 'ALL' &&
            featuredProducts.length > 0 ? (
              <Box mt={1} mb={3}>
            <Stack direction="row" spacing={0.75} alignItems="center" mb={1.25}>
              <IconStarFilled size={17} color="#E69A00" />
              <Typography variant="subtitle1" fontWeight={800}>
                Destaques da Casa
              </Typography>
            </Stack>

            <Box
              sx={{
                display: 'flex',
                gap: 1.5,
                overflowX: 'auto',
                pb: 0.5,
                '&::-webkit-scrollbar': { display: 'none' },
                scrollbarWidth: 'none',
              }}
            >
              {featuredProducts.map((product) => {
                const photoUrl = getOptimizedCloudinaryUrl(product.imageUrl, {
                  width: 420,
                  height: 280,
                  crop: 'fill',
                });
                return (
                  <Paper
                    key={`feat-${product.id}`}
                    variant="outlined"
                    onClick={() => setSelectedProduct(product)}
                    sx={{
                      width: 210,
                      flexShrink: 0,
                      borderRadius: 2.5,
                      overflow: 'hidden',
                      bgcolor: 'background.paper',
                      cursor: 'pointer',
                      transition: 'transform 0.12s ease',
                      '&:active': { transform: 'scale(0.98)' },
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
                          height: 120,
                          objectFit: 'cover',
                          display: 'block',
                        }}
                      />
                    ) : (
                      <Box
                        sx={{
                          height: 70,
                          bgcolor: alpha(primaryColor, 0.08),
                          color: primaryColor,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <IconStarFilled size={22} />
                      </Box>
                    )}
                    <Box sx={{ p: 1.5 }}>
                      <Typography variant="subtitle2" fontWeight={800} noWrap>
                        {product.name}
                      </Typography>
                      <Typography
                        variant="subtitle2"
                        fontWeight={800}
                        sx={{ color: primaryColor, mt: 0.4 }}
                      >
                        {formatBRL(product.price)}
                      </Typography>
                    </Box>
                  </Paper>
                );
              })}
            </Box>
          </Box>
        ) : null}

        {/* Listagem de Categorias e Produtos */}
        {visibleCategories.length === 0 ? (
          <Paper
            variant="outlined"
            sx={{
              p: 4,
              textAlign: 'center',
              borderRadius: 2.5,
              bgcolor: 'background.paper',
            }}
          >
            <Typography color="text.secondary">
              {trimmedSearch
                ? 'Nenhum item encontrado para sua busca.'
                : 'Nenhum produto disponível no cardápio no momento.'}
            </Typography>
          </Paper>
        ) : (
          <Stack spacing={3}>
            {visibleCategories.map((category) => (
              <Box key={category.id}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="baseline"
                  mb={1.25}
                >
                  <Typography variant="h6" fontWeight={800}>
                    {category.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {category.products.length}{' '}
                    {category.products.length === 1 ? 'item' : 'itens'}
                  </Typography>
                </Stack>

                <Grid container spacing={1.5}>
                  {category.products.map((product) => {
                    const photoUrl = getOptimizedCloudinaryUrl(
                      product.imageUrl,
                      { width: 280, height: 280, crop: 'fill' },
                    );
                    const isUnavailable = !product.available;

                    return (
                      <Grid item xs={12} sm={6} key={product.id}>
                        <Paper
                          variant="outlined"
                          onClick={() => setSelectedProduct(product)}
                          sx={{
                            p: 1.5,
                            height: '100%',
                            borderRadius: 2.5,
                            bgcolor: 'background.paper',
                            cursor: 'pointer',
                            opacity: isUnavailable ? 0.58 : 1,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'stretch',
                            gap: 1.5,
                            transition:
                              'transform 0.12s ease, border-color 0.15s ease',
                            '&:active': { transform: 'scale(0.99)' },
                            '&:hover': {
                              borderColor: alpha(primaryColor, 0.5),
                            },
                          }}
                        >
                          <Stack
                            justifyContent="space-between"
                            sx={{ flex: 1, minWidth: 0 }}
                          >
                            <Box>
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
                                  sx={{ lineHeight: 1.25 }}
                                >
                                  {product.name}
                                </Typography>
                                {isUnavailable ? (
                                  <Chip
                                    size="small"
                                    label="Indisponível"
                                    sx={{
                                      height: 19,
                                      fontSize: '0.66rem',
                                      fontWeight: 700,
                                    }}
                                  />
                                ) : null}
                              </Stack>

                              {product.description ? (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{
                                    mt: 0.4,
                                    display: '-webkit-box',
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: 'vertical',
                                    overflow: 'hidden',
                                    lineHeight: 1.35,
                                  }}
                                >
                                  {product.description}
                                </Typography>
                              ) : null}
                            </Box>

                            <Stack
                              direction="row"
                              spacing={1}
                              alignItems="center"
                              mt={1}
                            >
                              <Typography
                                variant="subtitle2"
                                fontWeight={800}
                                sx={{ color: primaryColor }}
                              >
                                {formatBRL(product.price)}
                              </Typography>
                              {product.addons.length > 0 ? (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{ fontSize: '0.7rem' }}
                                >
                                  · {product.addons.length}{' '}
                                  {product.addons.length === 1
                                    ? 'opcional'
                                    : 'opcionais'}
                                </Typography>
                              ) : null}
                            </Stack>
                          </Stack>

                          {photoUrl ? (
                            <Box
                              component="img"
                              src={photoUrl}
                              alt={product.name}
                              loading="lazy"
                              sx={{
                                width: 92,
                                height: 92,
                                borderRadius: 2,
                                objectFit: 'cover',
                                flexShrink: 0,
                                alignSelf: 'center',
                              }}
                            />
                          ) : null}
                        </Paper>
                      </Grid>
                    );
                  })}
                </Grid>
              </Box>
            ))}
          </Stack>
        )}
          </Fragment>
        )}

        {/* Rodapé discreto */}
        <Box mt={5} textAlign="center">
          <Typography variant="caption" color="text.secondary">
            Cardápio digital por <strong>Tavola</strong>
          </Typography>
        </Box>
      </Container>

      {/* Barra Flutuante "Meu Pedido" (exibida ao navegar no Cardápio quando há pedido ativo ou GPS pendente) */}
      {showFloatingTabBar && tableTab ? (
        <Box
          sx={{
            position: 'fixed',
            bottom: 16,
            left: 16,
            right: 16,
            zIndex: 1200,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          {(() => {
            const barBg =
              orderSummary.ready > 0 ? '#198754' : primaryColor;
            const barFg =
              orderSummary.ready > 0 ? '#FFFFFF' : primaryContrast;

            return (
              <Paper
                elevation={8}
                onClick={() =>
                  tableTab.tabAccess === 'LOCATION_REQUIRED'
                    ? requestLocationAndLoadTab(true)
                    : handleSelectView('order')
                }
                sx={{
                  pointerEvents: 'auto',
                  width: '100%',
                  maxWidth: 520,
                  px: 2,
                  py: 1.35,
                  borderRadius: 999,
                  bgcolor: barBg,
                  color: barFg,
                  cursor: 'pointer',
                  transition: 'transform 0.12s ease',
                  '&:active': { transform: 'scale(0.98)' },
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={1.5}
                >
                  <Stack direction="row" spacing={1.25} alignItems="center">
                    {orderSummary.ready > 0 ? (
                      <IconBellRinging size={21} />
                    ) : (
                      <IconReceipt2 size={21} />
                    )}
                    <Box>
                      <Typography
                        variant="subtitle2"
                        fontWeight={800}
                        sx={{ lineHeight: 1.2, color: barFg }}
                      >
                        Mesa {String(tableTab.table.number).padStart(2, '0')} ·{' '}
                        {tableTab.tabAccess === 'VISIBLE'
                          ? orderSummary.headline
                          : 'Ver Meu Pedido'}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{
                          color: alpha(barFg, 0.88),
                          display: 'block',
                          lineHeight: 1.2,
                        }}
                      >
                        {tableTab.tabAccess === 'VISIBLE'
                          ? `${orderSummary.totalQuantity} ${orderSummary.totalQuantity === 1 ? 'item pedido' : 'itens pedidos'} · Toque para acompanhar`
                          : 'Confirme sua localização no restaurante'}
                      </Typography>
                    </Box>
                  </Stack>

                  {tableTab.tabAccess === 'VISIBLE' && tableTab.activeTab ? (
                    <Typography
                      variant="subtitle1"
                      fontWeight={800}
                      sx={{ color: barFg, flexShrink: 0 }}
                    >
                      {formatBRL(tableTab.activeTab.total)}
                    </Typography>
                  ) : (
                    <Chip
                      size="small"
                      label="Abrir"
                      sx={{
                        bgcolor: alpha(barFg, 0.2),
                        color: barFg,
                        fontWeight: 700,
                      }}
                    />
                  )}
                </Stack>
              </Paper>
            );
          })()}
        </Box>
      ) : null}

      {/* Modal de Detalhe do Produto */}
      <Dialog
        open={Boolean(selectedProduct)}
        onClose={() => setSelectedProduct(null)}
        fullWidth
        maxWidth="xs"
        PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' } }}
      >
        {selectedProduct ? (
          <Fragment>
            <Box sx={{ position: 'relative' }}>
              {selectedProduct.imageUrl ? (
                <Box
                  component="img"
                  src={
                    getOptimizedCloudinaryUrl(selectedProduct.imageUrl, {
                      width: 900,
                      crop: 'limit',
                    }) ?? selectedProduct.imageUrl
                  }
                  alt={selectedProduct.name}
                  sx={{
                    width: '100%',
                    maxHeight: 260,
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
              ) : null}
              <IconButton
                size="small"
                aria-label="Fechar detalhes"
                onClick={() => setSelectedProduct(null)}
                sx={{
                  position: 'absolute',
                  top: 10,
                  right: 10,
                  bgcolor: 'rgba(255,255,255,0.92)',
                  color: '#111827',
                  '&:hover': { bgcolor: '#FFFFFF' },
                }}
              >
                <IconX size={18} />
              </IconButton>
            </Box>

            <DialogContent sx={{ p: 2.5 }}>
              <Stack spacing={1.5}>
                <Box sx={{ pr: selectedProduct.imageUrl ? 0 : 4 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="h6" fontWeight={800}>
                      {selectedProduct.name}
                    </Typography>
                    {!selectedProduct.available ? (
                      <Chip size="small" label="Indisponível" />
                    ) : null}
                  </Stack>
                  <Typography
                    variant="h6"
                    fontWeight={800}
                    sx={{ color: primaryColor, mt: 0.5 }}
                  >
                    {formatBRL(selectedProduct.price)}
                  </Typography>
                </Box>

                {selectedProduct.description ? (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ lineHeight: 1.5 }}
                  >
                    {selectedProduct.description}
                  </Typography>
                ) : null}

                {selectedProduct.addons.length > 0 ? (
                  <>
                    <Divider />
                    <Box>
                      <Typography
                        variant="subtitle2"
                        fontWeight={800}
                        mb={1}
                      >
                        Adicionais / Variações disponíveis
                      </Typography>
                      <Stack spacing={0.75}>
                        {selectedProduct.addons.map((addon) => (
                          <Stack
                            key={addon.id}
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                          >
                            <Typography variant="body2">
                              + {addon.name}
                            </Typography>
                            <Typography
                              variant="body2"
                              fontWeight={700}
                              color="text.secondary"
                            >
                              {addon.price > 0
                                ? `+ ${formatBRL(addon.price)}`
                                : 'Sem acréscimo'}
                            </Typography>
                          </Stack>
                        ))}
                      </Stack>
                    </Box>
                  </>
                ) : null}

                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ pt: 0.5 }}
                >
                  Para pedir este item, chame um garçom na sua mesa.
                </Typography>
              </Stack>
            </DialogContent>
          </Fragment>
        ) : null}
      </Dialog>
    </Box>
  );
};

export default PublicMenu;
