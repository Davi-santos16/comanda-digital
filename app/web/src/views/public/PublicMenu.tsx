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
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Stack,
  TextField,
  ThemeProvider,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconArrowUp,
  IconBellRinging,
  IconBrandWhatsapp,
  IconCheck,
  IconClock,
  IconMapPin,
  IconMoon,
  IconPlus,
  IconReceipt2,
  IconSearch,
  IconShare,
  IconStarFilled,
  IconSun,
  IconToolsKitchen2,
  IconX,
} from '@tabler/icons-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { getOptimizedCloudinaryUrl } from 'src/utils/imageUpload';
import {
  getOpeningStatus,
  normalizeSearchText,
} from 'src/utils/menuFormatting';
import publicAxios, { PublicApiError } from 'src/utils/publicAxios';
import {
  clearStoredTableSession,
  getStoredTableSession,
  saveStoredTableSession,
} from 'src/utils/publicTableSession';
import PublicOrderTracker, { LiveOrderBanner } from './PublicOrderTracker';
import PublicProductModal, {
  PublicMenuProductDetail,
} from './PublicProductModal';
import {
  PublicMenuColorMode,
  PublicTableCheckinResponse,
  PublicTableSessionResponse,
  PublicTableTabData,
  buildPublicMenuTheme,
  getInitialPublicColorMode,
  getOrderStatusSummary,
  getReadableAccentColor,
  savePublicColorMode,
} from './publicOrderUtils';

interface PublicMenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  products: PublicMenuProductDetail[];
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

function buildMapsHref(address: string | null): string | null {
  if (!address?.trim()) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

interface PublicMenuContentProps {
  colorMode: PublicMenuColorMode;
  onToggleColorMode: () => void;
}

const PublicMenuContent = ({
  colorMode,
  onToggleColorMode,
}: PublicMenuContentProps) => {
  const theme = useTheme();
  const isDark = colorMode === 'dark';
  const navigate = useNavigate();
  const location = useLocation();
  const { slug, qrToken } = useParams<{ slug: string; qrToken?: string }>();
  const isOrderRoute = location.pathname.endsWith('/minha-conta');
  const activeView: 'menu' | 'order' = isOrderRoute ? 'order' : 'menu';

  const [menu, setMenu] = useState<PublicMenuData | null>(null);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);

  const [activeCategoryId, setActiveCategoryId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] =
    useState<PublicMenuProductDetail | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Estado da sessão temporária da mesa (emitida via check-in no QR fixo e limpa ao encerrar a comanda)
  const [sessionToken, setSessionToken] = useState<string | null>(() =>
    slug ? getStoredTableSession(slug) : null,
  );
  const [tableTab, setTableTab] = useState<PublicTableTabData | null>(null);
  const [loadingTableTab, setLoadingTableTab] = useState<boolean>(
    Boolean(qrToken || isOrderRoute || (slug && getStoredTableSession(slug))),
  );
  const [tableTabError, setTableTabError] = useState<string | null>(null);
  const [refreshingTab, setRefreshingTab] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const pendingQrTokenRef = useRef<string | null>(null);
  const skipNextSessionLoadRef = useRef(false);
  const hadLiveTabRef = useRef(false);
  const tabsAnchorRef = useRef<HTMLDivElement | null>(null);
  const stickyBarRef = useRef<HTMLDivElement | null>(null);
  const categorySectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const categoryChipRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const manualScrollLockUntilRef = useRef<number>(0);

  const pageBg = isDark ? theme.palette.background.default : '#F5F7FB';
  const cardShadow = isDark
    ? '0 2px 10px rgba(0, 0, 0, 0.32)'
    : '0 2px 12px rgba(15, 23, 42, 0.05)';
  const cardBorder = isDark
    ? 'rgba(255, 255, 255, 0.08)'
    : 'rgba(15, 23, 42, 0.07)';

  const primaryColor = useMemo(() => {
    const raw = menu?.company.menuPrimaryColor;
    if (raw && /^#[0-9A-Fa-f]{6}$/.test(raw)) {
      return raw;
    }
    return '#0D6EFD';
  }, [menu?.company.menuPrimaryColor]);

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
          if (response.data.categories.length > 0) {
            setActiveCategoryId(response.data.categories[0].id);
          }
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

  const scrollToTabsIfNeeded = useCallback(() => {
    const anchor = tabsAnchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    if (rect.top < 0) {
      anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const fetchSessionTab = useCallback(
    async (
      overrideToken?: string | null,
      options?: { silentIfExpired?: boolean },
    ) => {
      if (!slug) return;
      const effectiveToken =
        overrideToken !== undefined
          ? overrideToken
          : sessionToken || getStoredTableSession(slug);

      if (!effectiveToken) {
        setTableTab(
          isOrderRoute
            ? { table: null, tabAccess: 'NO_SESSION', activeTab: null }
            : null,
        );
        setLoadingTableTab(false);
        return;
      }

      setRefreshingTab(true);
      try {
        const response = await publicAxios.get<PublicTableSessionResponse>(
          `/public/menu/${encodeURIComponent(slug)}/session`,
          {
            headers: {
              'x-table-session': effectiveToken,
            },
          },
        );
        const data = response.data;

        if (data.refreshedSessionToken) {
          saveStoredTableSession(slug, data.refreshedSessionToken);
          setSessionToken(data.refreshedSessionToken);
        }

        if (data.tabAccess === 'SESSION_EXPIRED') {
          clearStoredTableSession(slug);
          setSessionToken(null);
          const shouldShowExpired =
            !options?.silentIfExpired || isOrderRoute || hadLiveTabRef.current;
          setTableTab(
            shouldShowExpired
              ? {
                  table: data.table,
                  tabAccess: 'SESSION_EXPIRED',
                  activeTab: null,
                }
              : null,
          );
        } else {
          if (
            data.tabAccess === 'VISIBLE' ||
            data.tabAccess === 'NO_ACTIVE_TAB'
          ) {
            hadLiveTabRef.current = true;
          }
          setTableTab({
            table: data.table,
            tabAccess: data.tabAccess,
            activeTab: data.activeTab,
          });
        }

        setTableTabError(null);
        setLastUpdatedAt(new Date());
      } catch (err) {
        const apiErr = err as PublicApiError;
        setTableTabError(
          apiErr?.message ||
            'Não foi possível consultar o pedido desta mesa no momento.',
        );
      } finally {
        setRefreshingTab(false);
        setLoadingTableTab(false);
      }
    },
    [slug, sessionToken, isOrderRoute],
  );

  const performCheckin = useCallback(
    async (
      targetQrToken: string,
      coords?: { lat: number; lng: number } | null,
      options?: { redirectTo?: 'menu' | 'order' },
    ) => {
      if (!slug) return;
      setRefreshingTab(true);
      try {
        const response = await publicAxios.post<PublicTableCheckinResponse>(
          `/public/menu/${encodeURIComponent(slug)}/table/${encodeURIComponent(targetQrToken)}/checkin`,
          coords ? { lat: coords.lat, lng: coords.lng } : {},
        );
        const data = response.data;

        if (data.sessionToken) {
          saveStoredTableSession(slug, data.sessionToken);
          setSessionToken(data.sessionToken);
          pendingQrTokenRef.current = null;
          hadLiveTabRef.current = true;
        } else if (
          data.tabAccess === 'LOCATION_REQUIRED' ||
          data.tabAccess === 'OUT_OF_RANGE'
        ) {
          // Mantém o qrToken somente em memória nesta aba para concluir após permitir GPS
          pendingQrTokenRef.current = targetQrToken;
        } else {
          pendingQrTokenRef.current = null;
        }

        setTableTab({
          table: data.table,
          tabAccess: data.tabAccess,
          activeTab: data.activeTab,
        });
        setTableTabError(null);
        setLastUpdatedAt(new Date());

        // Limpa imediatamente o /m/:qrToken da barra de endereços e do histórico
        const destination = options?.redirectTo;
        if (destination === 'order') {
          skipNextSessionLoadRef.current = true;
          navigate(`/cardapio/${encodeURIComponent(slug)}/minha-conta`, {
            replace: true,
          });
        } else if (destination === 'menu') {
          skipNextSessionLoadRef.current = true;
          navigate(`/cardapio/${encodeURIComponent(slug)}`, { replace: true });
        }
      } catch (err) {
        const apiErr = err as PublicApiError;
        pendingQrTokenRef.current = null;
        setTableTab(null);
        setTableTabError(
          apiErr?.statusCode === 404
            ? 'O QR Code desta mesa foi atualizado ou está inválido. Peça o novo código ao garçom.'
            : apiErr?.message ||
                'Não foi possível validar o QR Code desta mesa no momento.',
        );

        if (options?.redirectTo) {
          skipNextSessionLoadRef.current = true;
          navigate(`/cardapio/${encodeURIComponent(slug)}`, { replace: true });
        }
      } finally {
        setRefreshingTab(false);
        setLoadingTableTab(false);
      }
    },
    [slug, navigate],
  );

  const handleSelectView = useCallback(
    (nextView: 'menu' | 'order') => {
      if (!slug) return;
      const targetPath =
        nextView === 'order'
          ? `/cardapio/${encodeURIComponent(slug)}/minha-conta`
          : `/cardapio/${encodeURIComponent(slug)}`;

      if (location.pathname !== targetPath) {
        navigate(targetPath);
      }

      scrollToTabsIfNeeded();
      if (nextView === 'order') {
        const currentToken = sessionToken || getStoredTableSession(slug);
        if (currentToken) {
          void fetchSessionTab(currentToken);
        } else if (!pendingQrTokenRef.current && !tableTab) {
          setTableTab({ table: null, tabAccess: 'NO_SESSION', activeTab: null });
        }
      }
    },
    [
      slug,
      location.pathname,
      navigate,
      scrollToTabsIfNeeded,
      sessionToken,
      fetchSessionTab,
      tableTab,
    ],
  );

  const requestLocationAndCheckin = useCallback(
    (openOrderAfter = false) => {
      const targetQrToken = qrToken || pendingQrTokenRef.current;
      if (!targetQrToken) {
        setLocationError(
          'Escaneie novamente o QR Code na sua mesa para confirmar a localização.',
        );
        return;
      }

      if (!navigator.geolocation) {
        setLocationError(
          'Seu navegador não suporta verificação de localização.',
        );
        if (openOrderAfter && slug) {
          navigate(`/cardapio/${encodeURIComponent(slug)}/minha-conta`);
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
          setLocating(false);
          void performCheckin(targetQrToken, nextCoords, {
            redirectTo: openOrderAfter ? 'order' : qrToken ? 'menu' : undefined,
          });
        },
        () => {
          setLocating(false);
          setLocationError(
            'Permissão de localização negada. Ative o GPS no navegador para visualizar o pedido da mesa.',
          );
          if (openOrderAfter && slug) {
            navigate(`/cardapio/${encodeURIComponent(slug)}/minha-conta`);
            scrollToTabsIfNeeded();
          }
        },
        { enableHighAccuracy: true, timeout: 10000 },
      );
    },
    [qrToken, slug, navigate, scrollToTabsIfNeeded, performCheckin],
  );

  // Inicialização: faz check-in quando chega pelo QR da mesa, ou valida sessão salva
  useEffect(() => {
    if (!menu || !slug) return;

    if (!menu.company.menuShowTableTab) {
      setLoadingTableTab(false);
      if (qrToken) {
        navigate(`/cardapio/${encodeURIComponent(slug)}`, { replace: true });
      }
      return;
    }

    if (qrToken) {
      setLoadingTableTab(true);
      pendingQrTokenRef.current = qrToken;

      if (menu.company.requiresLocationForTab) {
        // Verifica silenciosamente se o GPS já está autorizado; caso contrário faz check-in sem popup intrusivo
        if (navigator.permissions?.query) {
          navigator.permissions
            .query({ name: 'geolocation' })
            .then((status) => {
              if (status.state === 'granted') {
                requestLocationAndCheckin(false);
              } else {
                void performCheckin(qrToken, null, { redirectTo: 'menu' });
              }
            })
            .catch(() => {
              void performCheckin(qrToken, null, { redirectTo: 'menu' });
            });
        } else {
          void performCheckin(qrToken, null, { redirectTo: 'menu' });
        }
        return;
      }

      void performCheckin(qrToken, null, { redirectTo: 'menu' });
      return;
    }

    if (skipNextSessionLoadRef.current) {
      skipNextSessionLoadRef.current = false;
      return;
    }

    const stored = getStoredTableSession(slug);
    if (stored) {
      setSessionToken(stored);
      setLoadingTableTab(true);
      void fetchSessionTab(stored, { silentIfExpired: !isOrderRoute });
      return;
    }

    setSessionToken(null);
    if (isOrderRoute && !pendingQrTokenRef.current) {
      setTableTab((prev) =>
        prev?.tabAccess === 'SESSION_EXPIRED' ||
        prev?.tabAccess === 'LOCATION_REQUIRED' ||
        prev?.tabAccess === 'OUT_OF_RANGE'
          ? prev
          : { table: null, tabAccess: 'NO_SESSION', activeTab: null },
      );
    }
    setLoadingTableTab(false);
  }, [
    menu,
    slug,
    qrToken,
    isOrderRoute,
    navigate,
    performCheckin,
    requestLocationAndCheckin,
    fetchSessionTab,
  ]);

  // Atualização automática leve (12s na aba Meu Pedido; 20s no Cardápio; pausa quando a aba está oculta)
  useEffect(() => {
    if (!sessionToken || !tableTab) return undefined;
    if (
      tableTab.tabAccess !== 'VISIBLE' &&
      tableTab.tabAccess !== 'NO_ACTIVE_TAB'
    ) {
      return undefined;
    }

    const pollIntervalMs = activeView === 'order' ? 12_000 : 20_000;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchSessionTab(sessionToken);
      }
    }, pollIntervalMs);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchSessionTab(sessionToken);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [sessionToken, tableTab, activeView, fetchSessionTab]);

  const normalizedSearch = useMemo(
    () => normalizeSearchText(searchQuery),
    [searchQuery],
  );

  // Scroll-spy contínuo das categorias + botão voltar ao topo
  useEffect(() => {
    if (!menu || activeView !== 'menu') {
      setShowBackToTop(false);
      return undefined;
    }

    let rafId = 0;

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setShowBackToTop(window.scrollY > 520);

        if (normalizedSearch || menu.categories.length <= 1) return;
        if (Date.now() < manualScrollLockUntilRef.current) return;

        const stickyHeight = stickyBarRef.current?.offsetHeight ?? 116;
        const threshold = stickyHeight + 28;

        let currentId = menu.categories[0].id;
        for (const cat of menu.categories) {
          const el = categorySectionRefs.current[cat.id];
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top <= threshold) {
            currentId = cat.id;
          } else {
            break;
          }
        }

        setActiveCategoryId((prev) => (prev === currentId ? prev : currentId));
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [menu, activeView, normalizedSearch]);

  // Centraliza o chip da categoria ativa na barra horizontal sem rolar a página inteira
  useEffect(() => {
    if (!activeCategoryId || activeView !== 'menu') return;
    const chipEl = categoryChipRefs.current[activeCategoryId];
    if (chipEl?.scrollIntoView) {
      chipEl.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeCategoryId, activeView]);

  const handleJumpToCategory = useCallback((categoryId: string) => {
    setActiveCategoryId(categoryId);
    const targetEl = categorySectionRefs.current[categoryId];
    if (!targetEl) return;

    const stickyHeight = stickyBarRef.current?.offsetHeight ?? 116;
    const targetTop =
      window.scrollY + targetEl.getBoundingClientRect().top - stickyHeight - 14;

    manualScrollLockUntilRef.current = Date.now() + 650;
    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, []);

  const handleShareMenu = useCallback(async () => {
    if (!menu || typeof window === 'undefined') return;
    const publicShareUrl = `${window.location.origin}/cardapio/${encodeURIComponent(menu.company.slug)}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${menu.company.name} — Cardápio Digital`,
          text:
            menu.company.menuDescription ||
            `Confira o cardápio digital de ${menu.company.name}`,
          url: publicShareUrl,
        });
        return;
      } catch {
        // Usuário cancelou ou navegador bloqueou share nativo
      }
    }

    try {
      await navigator.clipboard.writeText(publicShareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      // Sem permissão de clipboard
    }
  }, [menu]);

  const featuredProducts = useMemo(() => {
    if (!menu) return [];
    return menu.categories
      .flatMap((cat) => cat.products)
      .filter((product) => product.featured && product.available);
  }, [menu]);

  const visibleCategories = useMemo(() => {
    if (!menu) return [];

    if (normalizedSearch) {
      return menu.categories
        .map((cat) => {
          const categoryMatches = normalizeSearchText(cat.name).includes(
            normalizedSearch,
          );
          return {
            ...cat,
            products: categoryMatches
              ? cat.products
              : cat.products.filter((product) => {
                  if (
                    normalizeSearchText(product.name).includes(normalizedSearch)
                  ) {
                    return true;
                  }
                  if (
                    normalizeSearchText(product.description ?? '').includes(
                      normalizedSearch,
                    )
                  ) {
                    return true;
                  }
                  return product.addons.some((addon) =>
                    normalizeSearchText(addon.name).includes(normalizedSearch),
                  );
                }),
          };
        })
        .filter((cat) => cat.products.length > 0);
    }

    return menu.categories;
  }, [menu, normalizedSearch]);

  const totalSearchMatches = useMemo(
    () =>
      visibleCategories.reduce((sum, cat) => sum + cat.products.length, 0),
    [visibleCategories],
  );

  const openingStatus = useMemo(
    () => getOpeningStatus(menu?.company.openingHours),
    [menu?.company.openingHours],
  );

  const orderSummary = useMemo(
    () => getOrderStatusSummary(tableTab?.activeTab?.items ?? [], primaryColor),
    [tableTab?.activeTab?.items, primaryColor],
  );

  const hasValidTableBadge = Boolean(
    tableTab &&
      tableTab.table &&
      tableTab.tabAccess !== 'DISABLED' &&
      tableTab.tabAccess !== 'SESSION_EXPIRED' &&
      tableTab.tabAccess !== 'NO_SESSION',
  );

  const showTableExperience = Boolean(
    menu?.company.menuShowTableTab &&
      (Boolean(qrToken) ||
        isOrderRoute ||
        Boolean(sessionToken) ||
        Boolean(pendingQrTokenRef.current) ||
        tableTab !== null ||
        Boolean(tableTabError)),
  );

  const showFloatingTabBar = Boolean(
    showTableExperience &&
      activeView === 'menu' &&
      tableTab &&
      tableTab.table &&
      ((tableTab.tabAccess === 'VISIBLE' && orderSummary.totalQuantity > 0) ||
        tableTab.tabAccess === 'LOCATION_REQUIRED'),
  );

  if (loadingMenu) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: pageBg }}>
        <Skeleton variant="rectangular" height={190} />
        <Container maxWidth="md" sx={{ px: { xs: 1.75, sm: 3 }, mt: -4 }}>
          <Skeleton
            variant="rounded"
            height={132}
            sx={{ borderRadius: 3.5, mb: 2 }}
          />
          <Skeleton
            variant="rounded"
            height={44}
            sx={{ borderRadius: 999, mb: 2 }}
          />
          <Stack spacing={1.5}>
            <Skeleton
              variant="rounded"
              height={112}
              sx={{ borderRadius: 3 }}
            />
            <Skeleton
              variant="rounded"
              height={112}
              sx={{ borderRadius: 3 }}
            />
            <Skeleton
              variant="rounded"
              height={112}
              sx={{ borderRadius: 3 }}
            />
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
          bgcolor: pageBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 3,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 4,
            maxWidth: 420,
            textAlign: 'center',
            borderRadius: 4,
            border: '1px solid',
            borderColor: cardBorder,
            boxShadow: cardShadow,
          }}
        >
          <Box
            sx={{
              width: 60,
              height: 60,
              borderRadius: '50%',
              bgcolor: 'action.hover',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              mb: 2,
              color: 'text.secondary',
            }}
          >
            <IconToolsKitchen2 size={30} />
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
  const mapsHref = buildMapsHref(company.address);
  const logoSrc = getOptimizedCloudinaryUrl(company.logoUrl, {
    width: 260,
    height: 260,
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
        bgcolor: pageBg,
        color: 'text.primary',
        pb: showFloatingTabBar ? 13 : 7,
      }}
    >
      {/* Hero / Capa do Restaurante */}
      <Box
        sx={{
          position: 'relative',
          height: bannerSrc ? { xs: 185, sm: 245 } : { xs: 112, sm: 132 },
          bgcolor: primaryColor,
          backgroundImage: bannerSrc
            ? `linear-gradient(to bottom, rgba(15,23,42,0.28) 0%, rgba(15,23,42,0.12) 45%, rgba(15,23,42,0.62) 100%), url(${bannerSrc})`
            : `linear-gradient(135deg, ${primaryColor} 0%, ${alpha(primaryColor, 0.72)} 100%)`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <Container
          maxWidth="md"
          sx={{
            px: { xs: 1.75, sm: 3 },
            pt: 1.75,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          {hasValidTableBadge && tableTab?.table ? (
            <Chip
              size="small"
              icon={<IconReceipt2 size={15} />}
              label={`Mesa ${String(tableTab.table.number).padStart(2, '0')}`}
              onClick={() => handleSelectView('order')}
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
              title={copiedShare ? 'Link copiado!' : 'Compartilhar cardápio'}
            >
              <Button
                size="small"
                onClick={() => void handleShareMenu()}
                startIcon={
                  copiedShare ? (
                    <IconCheck size={15} />
                  ) : (
                    <IconShare size={15} />
                  )
                }
                sx={{
                  minHeight: 34,
                  px: 1.5,
                  borderRadius: 999,
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  textTransform: 'none',
                  bgcolor: 'rgba(15, 23, 42, 0.54)',
                  color: '#FFFFFF',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.76)' },
                }}
              >
                {copiedShare ? 'Copiado!' : 'Compartilhar'}
              </Button>
            </Tooltip>
          </Stack>
        </Container>
      </Box>

      {/* Container Principal */}
      <Container maxWidth="md" sx={{ px: { xs: 1.75, sm: 3 } }}>
        {/* Cartão de Identidade do Restaurante */}
        <Paper
          elevation={0}
          sx={{
            mt: -5.5,
            p: { xs: 2, sm: 2.75 },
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
            spacing={{ xs: 1.75, sm: 2.25 }}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
          >
            {logoSrc ? (
              <Box
                component="img"
                src={logoSrc}
                alt={company.name}
                sx={{
                  width: { xs: 72, sm: 86 },
                  height: { xs: 72, sm: 86 },
                  borderRadius: 3,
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
                  width: { xs: 68, sm: 80 },
                  height: { xs: 68, sm: 80 },
                  borderRadius: 3,
                  background: `linear-gradient(135deg, ${alpha(accentColor, 0.2)}, ${alpha(accentColor, 0.08)})`,
                  color: accentColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <IconToolsKitchen2 size={32} />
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
                    fontSize: { xs: '1.3rem', sm: '1.6rem' },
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
                      height: 24,
                      fontWeight: 700,
                      fontSize: '0.72rem',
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
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 0.65, lineHeight: 1.45 }}
                >
                  {company.menuDescription}
                </Typography>
              ) : null}

              {(company.openingHours || company.address || whatsappHref) ? (
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                  mt={1.25}
                >
                  {company.openingHours ? (
                    <Stack
                      direction="row"
                      spacing={0.55}
                      alignItems="center"
                      sx={{
                        px: 1.1,
                        py: 0.4,
                        borderRadius: 999,
                        bgcolor: isDark
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(15,23,42,0.04)',
                        color: 'text.secondary',
                      }}
                    >
                      <IconClock size={14} />
                      <Typography variant="caption" fontWeight={600}>
                        {company.openingHours}
                      </Typography>
                    </Stack>
                  ) : null}

                  {company.address && mapsHref ? (
                    <Box
                      component="a"
                      href={mapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.5,
                        px: 1.1,
                        py: 0.4,
                        borderRadius: 999,
                        bgcolor: isDark
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(15,23,42,0.04)',
                        color: 'text.secondary',
                        textDecoration: 'none',
                        transition: 'background-color 140ms ease, color 140ms ease',
                        '&:hover': {
                          bgcolor: alpha(accentColor, 0.14),
                          color: accentColor,
                        },
                      }}
                    >
                      <IconMapPin size={14} />
                      <Typography variant="caption" fontWeight={600}>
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
                        px: 1.35,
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
            </Box>
          </Stack>
        </Paper>

        {/* Âncora para rolagem suave ao trocar entre Cardápio e Meu Pedido */}
        <Box ref={tabsAnchorRef} />

        {/* Barra Fixa com Glassmorphism: Abas + Busca + Categorias (Scroll-Spy) */}
        <Box
          ref={stickyBarRef}
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 15,
            mx: { xs: -1.75, sm: -3 },
            px: { xs: 1.75, sm: 3 },
            pt: 1.5,
            pb: 1.25,
            bgcolor: alpha(pageBg, 0.92),
            backdropFilter: 'blur(12px)',
          }}
        >
          {showTableExperience ? (
            <Paper
              elevation={0}
              sx={{
                p: 0.5,
                mb: activeView === 'menu' ? 1.25 : 0,
                borderRadius: 3,
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: cardBorder,
                boxShadow: cardShadow,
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
                  borderRadius: 2.25,
                  minHeight: 40,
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
                  borderRadius: 2.25,
                  minHeight: 40,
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
                placeholder="Buscar prato, bebida, categoria ou adicional..."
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
                  mb: !normalizedSearch && menu.categories.length > 1 ? 1.15 : 0,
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

              {!normalizedSearch && menu.categories.length > 1 ? (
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
                  {menu.categories.map((cat) => {
                    const selected = activeCategoryId === cat.id;
                    return (
                      <Button
                        key={cat.id}
                        ref={(el) => {
                          categoryChipRefs.current[cat.id] = el;
                        }}
                        size="small"
                        disableElevation
                        variant={selected ? 'contained' : 'outlined'}
                        onClick={() => handleJumpToCategory(cat.id)}
                        sx={{
                          flexShrink: 0,
                          borderRadius: 999,
                          px: 1.85,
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
                                  borderColor: alpha(primaryColor, 0.45),
                                  color: primaryColor,
                                  bgcolor: alpha(primaryColor, 0.04),
                                },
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
            onRefresh={() => void fetchSessionTab()}
            onRequestLocation={() => requestLocationAndCheckin(true)}
            onBackToMenu={() => handleSelectView('menu')}
          />
        ) : (
          <Fragment>
            {/* Cartão de Destaque ao Vivo do Pedido na aba Cardápio */}
            {showTableExperience ? (
              <Box mb={2.25}>
                <LiveOrderBanner
                  tableTab={tableTab}
                  loading={loadingTableTab}
                  error={tableTabError}
                  primaryColor={primaryColor}
                  locating={locating}
                  onOpenOrderTab={() => handleSelectView('order')}
                  onRequestLocation={() => requestLocationAndCheckin(true)}
                />
              </Box>
            ) : null}

            {/* Contagem de resultados da busca */}
            {normalizedSearch ? (
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                mb={1.75}
              >
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  {totalSearchMatches}{' '}
                  {totalSearchMatches === 1
                    ? 'item encontrado'
                    : 'itens encontrados'}{' '}
                  para &ldquo;{searchQuery.trim()}&rdquo;
                </Typography>
                <Button
                  size="small"
                  onClick={() => setSearchQuery('')}
                  sx={{ fontSize: '0.75rem', fontWeight: 700, minHeight: 28 }}
                >
                  Limpar
                </Button>
              </Stack>
            ) : null}

            {/* Vitrine: Destaques da Casa */}
            {!normalizedSearch && featuredProducts.length > 0 ? (
              <Box mt={0.5} mb={3.25}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={1.5}
                >
                  <Stack direction="row" spacing={0.85} alignItems="center">
                    <Box
                      sx={{
                        width: 26,
                        height: 26,
                        borderRadius: 1.5,
                        bgcolor: alpha('#F59E0B', 0.16),
                        color: '#D97706',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <IconStarFilled size={15} />
                    </Box>
                    <Typography
                      variant="subtitle1"
                      fontWeight={800}
                      sx={{ letterSpacing: '-0.015em', fontSize: '1.05rem' }}
                    >
                      Destaques da Casa
                    </Typography>
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    Os mais pedidos
                  </Typography>
                </Stack>

                <Box
                  sx={{
                    display: 'flex',
                    gap: 1.5,
                    overflowX: 'auto',
                    scrollSnapType: 'x proximity',
                    pb: 0.75,
                    mx: { xs: -1.75, sm: 0 },
                    px: { xs: 1.75, sm: 0 },
                    '&::-webkit-scrollbar': { display: 'none' },
                    scrollbarWidth: 'none',
                  }}
                >
                  {featuredProducts.map((product) => {
                    const photoUrl = getOptimizedCloudinaryUrl(
                      product.imageUrl,
                      {
                        width: 460,
                        height: 300,
                        crop: 'fill',
                      },
                    );
                    return (
                      <Paper
                        key={`feat-${product.id}`}
                        elevation={0}
                        onClick={() => setSelectedProduct(product)}
                        sx={{
                          width: { xs: 214, sm: 232 },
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
                          transition:
                            'transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease',
                          '&:hover': {
                            transform: 'translateY(-2px)',
                            borderColor: alpha(primaryColor, 0.35),
                            boxShadow: isDark
                              ? '0 8px 24px rgba(0,0,0,0.45)'
                              : '0 8px 24px rgba(15,23,42,0.09)',
                          },
                          '&:active': { transform: 'scale(0.985)' },
                        }}
                      >
                        <Box sx={{ position: 'relative', height: 132 }}>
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
                        </Box>

                        <Stack
                          justifyContent="space-between"
                          sx={{ p: 1.5, flex: 1 }}
                        >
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
                            mt={1.15}
                          >
                            <Typography
                              variant="subtitle2"
                              fontWeight={800}
                              sx={{ color: accentColor, fontSize: '0.94rem' }}
                            >
                              {formatBRL(product.price)}
                            </Typography>
                            <Box
                              sx={{
                                width: 26,
                                height: 26,
                                borderRadius: '50%',
                                bgcolor: alpha(
                                  accentColor,
                                  isDark ? 0.18 : 0.12,
                                ),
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
                  })}
                </Box>
              </Box>
            ) : null}

            {/* Listagem Contínua de Categorias e Produtos */}
            {visibleCategories.length === 0 ? (
              <Paper
                elevation={0}
                sx={{
                  p: 4,
                  textAlign: 'center',
                  borderRadius: 3.5,
                  bgcolor: 'background.paper',
                  border: '1px solid',
                  borderColor: cardBorder,
                  boxShadow: cardShadow,
                }}
              >
                <Typography fontWeight={700} mb={0.5}>
                  {normalizedSearch
                    ? 'Nenhum item encontrado'
                    : 'Cardápio em atualização'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {normalizedSearch
                    ? 'Tente buscar por outro nome, ingrediente ou categoria.'
                    : 'Nenhum produto disponível no cardápio no momento.'}
                </Typography>
              </Paper>
            ) : (
              <Stack spacing={3.5}>
                {visibleCategories.map((category) => (
                  <Box
                    key={category.id}
                    ref={(el: HTMLDivElement | null) => {
                      categorySectionRefs.current[category.id] = el;
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      mb={1.5}
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Box
                          sx={{
                            width: 4,
                            height: 20,
                            borderRadius: 99,
                            bgcolor: primaryColor,
                          }}
                        />
                        <Typography
                          variant="h6"
                          fontWeight={800}
                          sx={{
                            fontSize: '1.12rem',
                            letterSpacing: '-0.015em',
                          }}
                        >
                          {category.name}
                        </Typography>
                      </Stack>
                      <Chip
                        size="small"
                        label={`${category.products.length} ${category.products.length === 1 ? 'item' : 'itens'}`}
                        sx={{
                          height: 22,
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          bgcolor: isDark
                            ? 'rgba(255,255,255,0.06)'
                            : 'rgba(15,23,42,0.05)',
                          color: 'text.secondary',
                        }}
                      />
                    </Stack>

                    <Grid container spacing={1.5}>
                      {category.products.map((product) => {
                        const photoUrl = getOptimizedCloudinaryUrl(
                          product.imageUrl,
                          { width: 320, height: 320, crop: 'fill' },
                        );
                        const isUnavailable = !product.available;

                        return (
                          <Grid item xs={12} sm={6} key={product.id}>
                            <Paper
                              elevation={0}
                              onClick={() => setSelectedProduct(product)}
                              sx={{
                                p: 1.65,
                                height: '100%',
                                borderRadius: 3,
                                bgcolor: 'background.paper',
                                border: '1px solid',
                                borderColor: cardBorder,
                                boxShadow: cardShadow,
                                cursor: 'pointer',
                                opacity: isUnavailable ? 0.62 : 1,
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'stretch',
                                gap: 1.6,
                                transition:
                                  'transform 150ms ease, box-shadow 150ms ease, border-color 150ms ease',
                                '&:hover': {
                                  borderColor: alpha(primaryColor, 0.4),
                                  boxShadow: isDark
                                    ? '0 8px 22px rgba(0,0,0,0.42)'
                                    : '0 8px 22px rgba(15,23,42,0.08)',
                                  '& .product-thumb': {
                                    transform: 'scale(1.04)',
                                  },
                                },
                                '&:active': { transform: 'scale(0.99)' },
                              }}
                            >
                              <Stack
                                justifyContent="space-between"
                                sx={{ flex: 1, minWidth: 0 }}
                              >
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
                                      <IconStarFilled
                                        size={13}
                                        color="#F59E0B"
                                      />
                                    ) : null}
                                    {isUnavailable ? (
                                      <Chip
                                        size="small"
                                        label="Esgotado"
                                        sx={{
                                          height: 19,
                                          fontSize: '0.65rem',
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
                                        mt: 0.5,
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
                                  flexWrap="wrap"
                                  useFlexGap
                                  mt={1.25}
                                >
                                  <Typography
                                    variant="subtitle2"
                                    fontWeight={800}
                                    sx={{
                                      color: accentColor,
                                      fontSize: '0.96rem',
                                    }}
                                  >
                                    {formatBRL(product.price)}
                                  </Typography>
                                  {product.addons.length > 0 ? (
                                    <Chip
                                      size="small"
                                      label={`+${product.addons.length} ${product.addons.length === 1 ? 'opcional' : 'opcionais'}`}
                                      sx={{
                                        height: 20,
                                        fontSize: '0.67rem',
                                        fontWeight: 700,
                                        bgcolor: alpha(
                                          accentColor,
                                          isDark ? 0.16 : 0.08,
                                        ),
                                        color: accentColor,
                                      }}
                                    />
                                  ) : null}
                                </Stack>
                              </Stack>

                              {photoUrl ? (
                                <Box
                                  sx={{
                                    width: { xs: 94, sm: 102 },
                                    height: { xs: 94, sm: 102 },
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
                                      transition: 'transform 220ms ease',
                                    }}
                                  />
                                </Box>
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

      {/* Botão flutuante Voltar ao Topo */}
      {showBackToTop && activeView === 'menu' ? (
        <Tooltip title="Voltar ao topo">
          <IconButton
            aria-label="Voltar ao topo"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            sx={{
              position: 'fixed',
              right: 18,
              bottom: showFloatingTabBar ? 88 : 22,
              zIndex: 1150,
              width: 42,
              height: 42,
              bgcolor: 'background.paper',
              color: 'text.primary',
              border: '1px solid',
              borderColor: cardBorder,
              boxShadow: '0 6px 20px rgba(15, 23, 42, 0.14)',
              '&:hover': {
                bgcolor: 'background.paper',
                color: accentColor,
              },
            }}
          >
            <IconArrowUp size={19} />
          </IconButton>
        </Tooltip>
      ) : null}

      {/* Barra Flutuante "Meu Pedido" (exibida ao navegar no Cardápio quando há pedido ativo ou GPS pendente) */}
      {showFloatingTabBar && tableTab && tableTab.table ? (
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
                    ? requestLocationAndCheckin(true)
                    : handleSelectView('order')
                }
                sx={{
                  pointerEvents: 'auto',
                  width: '100%',
                  maxWidth: 520,
                  px: 2.25,
                  py: 1.35,
                  borderRadius: 999,
                  bgcolor: barBg,
                  color: barFg,
                  boxShadow: `0 12px 28px ${alpha(barBg, 0.38)}`,
                  cursor: 'pointer',
                  transition: 'transform 140ms ease',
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

      {/* Modal de Detalhe do Produto com Simulador de Opcionais */}
      <PublicProductModal
        product={selectedProduct}
        primaryColor={primaryColor}
        hasActiveTableSession={Boolean(
          tableTab &&
            (tableTab.tabAccess === 'VISIBLE' ||
              tableTab.tabAccess === 'NO_ACTIVE_TAB'),
        )}
        onClose={() => setSelectedProduct(null)}
      />
    </Box>
  );
};

const PublicMenu = () => {
  const [colorMode, setColorMode] = useState<PublicMenuColorMode>(() =>
    getInitialPublicColorMode(),
  );

  const publicTheme = useMemo(
    () => buildPublicMenuTheme(colorMode),
    [colorMode],
  );

  const handleToggleColorMode = useCallback(() => {
    setColorMode((prev) => {
      const next: PublicMenuColorMode = prev === 'dark' ? 'light' : 'dark';
      savePublicColorMode(next);
      return next;
    });
  }, []);

  // Mantém a cor do body sincronizada para evitar faixas claras no overscroll mobile no modo escuro
  useEffect(() => {
    const previousBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor =
      colorMode === 'dark'
        ? publicTheme.palette.background.default
        : '#F5F7FB';

    return () => {
      document.body.style.backgroundColor = previousBg;
    };
  }, [colorMode, publicTheme.palette.background.default]);

  return (
    <ThemeProvider theme={publicTheme}>
      <PublicMenuContent
        colorMode={colorMode}
        onToggleColorMode={handleToggleColorMode}
      />
    </ThemeProvider>
  );
};

export default PublicMenu;
