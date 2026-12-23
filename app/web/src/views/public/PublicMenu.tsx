import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Grid,
  IconButton,
  Paper,
  Skeleton,
  Snackbar,
  Stack,
  ThemeProvider,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  IconArrowUp,
  IconBellRinging,
  IconEye,
  IconEyeOff,
  IconReceipt2,
  IconRefresh,
  IconStarFilled,
  IconToolsKitchen2,
} from '@tabler/icons-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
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
import PublicMenuHeader, { PublicMenuCompanyInfo } from './PublicMenuHeader';
import {
  FeaturedProductCard,
  MenuProductCard,
} from './PublicMenuProductCard';
import PublicMenuStickyNav from './PublicMenuStickyNav';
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
  formatBRL,
  getInitialPublicColorMode,
  getOrderStatusSummary,
  getReadableAccentColor,
  safeAreaBottom,
  savePublicColorMode,
} from './publicOrderUtils';

interface PublicMenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  products: PublicMenuProductDetail[];
}

interface PublicMenuData {
  company: PublicMenuCompanyInfo;
  categories: PublicMenuCategory[];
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
  const [menuReloadCount, setMenuReloadCount] = useState(0);

  const [activeCategoryId, setActiveCategoryId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideUnavailable, setHideUnavailable] = useState(false);
  const [selectedProduct, setSelectedProduct] =
    useState<PublicMenuProductDetail | null>(null);
  const [shareFeedback, setShareFeedback] = useState<
    'idle' | 'copied' | 'error'
  >('idle');
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [compactMobileSearch, setCompactMobileSearch] = useState(false);
  const [isLiveBannerVisible, setIsLiveBannerVisible] = useState(true);
  const [readyToastMessage, setReadyToastMessage] = useState<string | null>(
    null,
  );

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
  const knownReadyIdsRef = useRef<Set<string> | null>(null);
  const tabsAnchorRef = useRef<HTMLDivElement | null>(null);
  const stickyBarRef = useRef<HTMLDivElement | null>(null);
  const liveBannerRef = useRef<HTMLDivElement | null>(null);
  const categorySectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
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

  // Reseta estados transitórios ao navegar entre slugs diferentes
  useEffect(() => {
    setSearchQuery('');
    setHideUnavailable(false);
    setSelectedProduct(null);
    setActiveCategoryId('');
    setTableTab(null);
    setTableTabError(null);
    setLocationError(null);
    setLastUpdatedAt(null);
    pendingQrTokenRef.current = null;
    hadLiveTabRef.current = false;
    knownReadyIdsRef.current = null;
    setReadyToastMessage(null);
    setSessionToken(slug ? getStoredTableSession(slug) : null);
  }, [slug]);

  // Sincroniza a cor da barra de status do navegador mobile (<meta name="theme-color">)
  useEffect(() => {
    const metaTheme = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (!metaTheme) return undefined;
    const previousColor = metaTheme.content;
    metaTheme.content = isDark ? pageBg : primaryColor;
    return () => {
      metaTheme.content = previousColor;
    };
  }, [isDark, pageBg, primaryColor]);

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
  }, [slug, menuReloadCount]);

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

  const currentTabAccess = tableTab?.tabAccess;

  // Atualização automática leve (12s na aba Meu Pedido; 20s no Cardápio; pausa quando a aba está oculta)
  useEffect(() => {
    if (!sessionToken) return undefined;
    if (
      currentTabAccess !== 'VISIBLE' &&
      currentTabAccess !== 'NO_ACTIVE_TAB'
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
  }, [sessionToken, currentTabAccess, activeView, fetchSessionTab]);

  // Avisa discretamente quando algum item muda para "Pronto!" durante a visita
  useEffect(() => {
    if (tableTab?.tabAccess !== 'VISIBLE' || !tableTab.activeTab) {
      return;
    }

    const readyItems = tableTab.activeTab.items.filter(
      (item) => item.status === 'READY',
    );
    const nextReadyIds = new Set(readyItems.map((item) => item.id));

    if (knownReadyIdsRef.current === null) {
      knownReadyIdsRef.current = nextReadyIds;
      return;
    }

    const newlyReady = readyItems.filter(
      (item) => !knownReadyIdsRef.current?.has(item.id),
    );
    knownReadyIdsRef.current = nextReadyIds;

    if (newlyReady.length > 0 && activeView === 'menu') {
      const first = newlyReady[0];
      setReadyToastMessage(
        newlyReady.length === 1
          ? `${first.productName} ficou pronto e está a caminho da sua mesa!`
          : `${newlyReady.length} itens ficaram prontos e estão a caminho da mesa!`,
      );
    }
  }, [tableTab, activeView]);

  const normalizedSearch = useMemo(
    () => normalizeSearchText(searchQuery),
    [searchQuery],
  );

  const unavailableCount = useMemo(() => {
    if (!menu) return 0;
    return menu.categories.reduce(
      (sum, cat) =>
        sum + cat.products.filter((product) => !product.available).length,
      0,
    );
  }, [menu]);

  const featuredProducts = useMemo(() => {
    if (!menu) return [];
    return menu.categories
      .flatMap((cat) => cat.products)
      .filter((product) => product.featured && product.available);
  }, [menu]);

  const visibleCategories = useMemo(() => {
    if (!menu) return [];

    return menu.categories
      .map((cat) => {
        const categoryMatches = normalizedSearch
          ? normalizeSearchText(cat.name).includes(normalizedSearch)
          : false;

        let products = normalizedSearch
          ? categoryMatches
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
              })
          : cat.products;

        if (hideUnavailable) {
          products = products.filter((product) => product.available);
        }

        // Disponíveis sempre primeiro dentro da categoria, mantendo a ordem interna configurada
        const sortedProducts = [...products].sort((a, b) => {
          if (a.available === b.available) return 0;
          return a.available ? -1 : 1;
        });

        return {
          ...cat,
          products: sortedProducts,
        };
      })
      .filter((cat) => cat.products.length > 0);
  }, [menu, normalizedSearch, hideUnavailable]);

  const totalSearchMatches = useMemo(
    () =>
      visibleCategories.reduce((sum, cat) => sum + cat.products.length, 0),
    [visibleCategories],
  );

  // Scroll-spy contínuo das categorias + compactação da busca mobile + botão voltar ao topo
  useEffect(() => {
    if (!menu || activeView !== 'menu') {
      setShowBackToTop(false);
      setCompactMobileSearch(false);
      return undefined;
    }

    let rafId = 0;

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const scrollY = window.scrollY;
        setShowBackToTop(scrollY > 520);
        setCompactMobileSearch(scrollY > 190);

        if (normalizedSearch || visibleCategories.length <= 1) return;
        if (Date.now() < manualScrollLockUntilRef.current) return;

        // Ao chegar ao final da página, garante ativação da última categoria mesmo quando curta
        const reachedBottom =
          window.innerHeight + scrollY >=
          document.documentElement.scrollHeight - 48;
        if (reachedBottom) {
          const lastId = visibleCategories[visibleCategories.length - 1].id;
          setActiveCategoryId((prev) => (prev === lastId ? prev : lastId));
          return;
        }

        const stickyHeight = stickyBarRef.current?.offsetHeight ?? 108;
        const threshold = stickyHeight + 28;

        let currentId = visibleCategories[0].id;
        for (const cat of visibleCategories) {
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
  }, [menu, visibleCategories, activeView, normalizedSearch]);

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

  const handleCloseProductModal = useCallback(() => {
    setSelectedProduct(null);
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
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(publicShareUrl);
        setShareFeedback('copied');
        window.setTimeout(() => setShareFeedback('idle'), 2200);
        return;
      }
    } catch {
      // Sem permissão de clipboard; usa fallback
    }

    setShareFeedback('error');
    window.setTimeout(() => setShareFeedback('idle'), 2600);
  }, [menu]);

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

  // Observa o LiveOrderBanner para só mostrar a barra flutuante quando ele sair da tela
  useEffect(() => {
    if (!showTableExperience || activeView !== 'menu') {
      setIsLiveBannerVisible(true);
      return undefined;
    }

    const bannerEl = liveBannerRef.current;
    if (!bannerEl || typeof IntersectionObserver === 'undefined') {
      setIsLiveBannerVisible(false);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsLiveBannerVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.15 },
    );

    observer.observe(bannerEl);
    return () => observer.disconnect();
  }, [showTableExperience, activeView, currentTabAccess]);

  const showFloatingTabBar = Boolean(
    showTableExperience &&
      activeView === 'menu' &&
      !isLiveBannerVisible &&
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
          <Typography variant="body2" color="text.secondary" mb={2.5}>
            {menuError ||
              'Este cardápio não está disponível no momento. Tente novamente em instantes.'}
          </Typography>
          <Button
            variant="contained"
            disableElevation
            startIcon={<IconRefresh size={17} />}
            onClick={() => setMenuReloadCount((c) => c + 1)}
            sx={{
              borderRadius: 2.5,
              minHeight: 42,
              px: 3,
              fontWeight: 700,
              textTransform: 'none',
            }}
          >
            Tentar novamente
          </Button>
        </Paper>
      </Box>
    );
  }

  const { company } = menu;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: pageBg,
        color: 'text.primary',
        pb: showFloatingTabBar ? safeAreaBottom(104) : safeAreaBottom(56),
      }}
    >
      {/* Hero e Cartão de Identidade do Restaurante */}
      <PublicMenuHeader
        company={company}
        openingStatus={openingStatus}
        tableNumber={tableTab?.table?.number ?? null}
        hasValidTableBadge={hasValidTableBadge}
        isDark={isDark}
        primaryColor={primaryColor}
        accentColor={accentColor}
        cardBorder={cardBorder}
        shareFeedback={shareFeedback}
        onToggleColorMode={onToggleColorMode}
        onShareMenu={() => void handleShareMenu()}
        onOpenOrderTab={() => handleSelectView('order')}
      />

      {/* Container Principal */}
      <Container maxWidth="md" sx={{ px: { xs: 1.75, sm: 3 } }}>
        {/* Âncora para rolagem suave ao trocar entre Cardápio e Meu Pedido */}
        <Box ref={tabsAnchorRef} />

        {/* Barra Fixa com Glassmorphism: Abas + Busca Compactável + Categorias (Scroll-Spy) */}
        <PublicMenuStickyNav
          stickyRef={stickyBarRef}
          showTableExperience={showTableExperience}
          activeView={activeView}
          onSelectView={handleSelectView}
          orderSummary={orderSummary}
          showOrderCountBadge={tableTab?.tabAccess === 'VISIBLE'}
          categories={normalizedSearch ? menu.categories : visibleCategories}
          activeCategoryId={activeCategoryId}
          onJumpToCategory={handleJumpToCategory}
          searchQuery={searchQuery}
          normalizedSearch={normalizedSearch}
          onSearchChange={setSearchQuery}
          compactMobileSearch={compactMobileSearch}
          primaryColor={primaryColor}
          accentColor={accentColor}
          primaryContrast={primaryContrast}
          pageBg={pageBg}
          cardBorder={cardBorder}
          cardShadow={cardShadow}
          isDark={isDark}
        />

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
              <Box ref={liveBannerRef} mb={2}>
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

            {/* Contagem de resultados da busca + atalho para categorias encontradas */}
            {normalizedSearch ? (
              <Box mb={2}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={1}
                >
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    fontWeight={700}
                  >
                    {totalSearchMatches}{' '}
                    {totalSearchMatches === 1
                      ? 'item encontrado'
                      : 'itens encontrados'}{' '}
                    para &ldquo;{searchQuery.trim()}&rdquo;
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => setSearchQuery('')}
                    sx={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      minHeight: 28,
                      color: accentColor,
                      textTransform: 'none',
                    }}
                  >
                    Limpar busca
                  </Button>
                </Stack>

                {visibleCategories.length > 1 ? (
                  <Box
                    sx={{
                      display: 'flex',
                      gap: 0.75,
                      overflowX: 'auto',
                      mt: 1,
                      pb: 0.25,
                      '&::-webkit-scrollbar': { display: 'none' },
                      scrollbarWidth: 'none',
                    }}
                  >
                    {visibleCategories.map((cat) => (
                      <Chip
                        key={`search-cat-${cat.id}`}
                        size="small"
                        clickable
                        label={`${cat.name} (${cat.products.length})`}
                        onClick={() => handleJumpToCategory(cat.id)}
                        sx={{
                          flexShrink: 0,
                          fontWeight: 700,
                          fontSize: '0.73rem',
                          bgcolor: 'background.paper',
                          border: '1px solid',
                          borderColor: cardBorder,
                          '&:hover': {
                            borderColor: accentColor,
                            color: accentColor,
                          },
                        }}
                      />
                    ))}
                  </Box>
                ) : null}
              </Box>
            ) : null}

            {/* Filtro rápido de esgotados (somente quando há produtos indisponíveis) */}
            {unavailableCount > 0 ? (
              <Stack
                direction="row"
                justifyContent="flex-end"
                alignItems="center"
                mb={1.5}
              >
                <Chip
                  size="small"
                  clickable
                  icon={
                    hideUnavailable ? (
                      <IconEye size={14} />
                    ) : (
                      <IconEyeOff size={14} />
                    )
                  }
                  label={
                    hideUnavailable
                      ? `Mostrando só disponíveis (${unavailableCount} ${unavailableCount === 1 ? 'esgotado oculto' : 'esgotados ocultos'})`
                      : `Ocultar esgotados (${unavailableCount})`
                  }
                  onClick={() => setHideUnavailable((prev) => !prev)}
                  sx={{
                    height: 27,
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    bgcolor: hideUnavailable
                      ? alpha(accentColor, isDark ? 0.2 : 0.1)
                      : 'background.paper',
                    color: hideUnavailable ? accentColor : 'text.secondary',
                    border: '1px solid',
                    borderColor: hideUnavailable
                      ? alpha(accentColor, 0.45)
                      : cardBorder,
                    '& .MuiChip-icon': { color: 'inherit', ml: 0.75 },
                  }}
                />
              </Stack>
            ) : null}

            {/* Vitrine: Destaques da Casa */}
            {!normalizedSearch && featuredProducts.length > 0 ? (
              <Box mt={0.25} mb={3.25}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={1.35}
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

                <Box sx={{ position: 'relative' }}>
                  <Box
                    sx={{
                      display: 'flex',
                      gap: 1.35,
                      overflowX: 'auto',
                      scrollSnapType: 'x proximity',
                      pb: 0.75,
                      mx: { xs: -1.75, sm: 0 },
                      px: { xs: 1.75, sm: 0 },
                      '&::-webkit-scrollbar': { display: 'none' },
                      scrollbarWidth: 'none',
                    }}
                  >
                    {featuredProducts.map((product) => (
                      <FeaturedProductCard
                        key={`feat-${product.id}`}
                        product={product}
                        accentColor={accentColor}
                        cardBorder={cardBorder}
                        cardShadow={cardShadow}
                        isDark={isDark}
                        onSelect={setSelectedProduct}
                      />
                    ))}
                  </Box>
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
                    : hideUnavailable
                      ? 'Nenhum item disponível no momento'
                      : 'Cardápio em atualização'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {normalizedSearch
                    ? 'Tente buscar por outro nome, ingrediente ou categoria.'
                    : hideUnavailable
                      ? 'Todos os itens exibidos estão temporariamente esgotados.'
                      : 'Nenhum produto disponível no cardápio no momento.'}
                </Typography>
                {normalizedSearch || hideUnavailable ? (
                  <Stack
                    direction="row"
                    spacing={1}
                    justifyContent="center"
                    mt={2}
                  >
                    {normalizedSearch ? (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setSearchQuery('')}
                        sx={{
                          borderRadius: 2,
                          fontWeight: 700,
                          textTransform: 'none',
                        }}
                      >
                        Limpar busca
                      </Button>
                    ) : null}
                    {hideUnavailable ? (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setHideUnavailable(false)}
                        sx={{
                          borderRadius: 2,
                          fontWeight: 700,
                          textTransform: 'none',
                        }}
                      >
                        Mostrar esgotados
                      </Button>
                    ) : null}
                  </Stack>
                ) : null}
              </Paper>
            ) : (
              <Stack spacing={3.25}>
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
                      mb={1.35}
                    >
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Box
                          sx={{
                            width: 4,
                            height: 20,
                            borderRadius: 99,
                            bgcolor: accentColor,
                          }}
                        />
                        <Typography
                          variant="h6"
                          fontWeight={800}
                          sx={{
                            fontSize: '1.1rem',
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
                      {category.products.map((product) => (
                        <Grid item xs={12} sm={6} key={product.id}>
                          <MenuProductCard
                            product={product}
                            accentColor={accentColor}
                            cardBorder={cardBorder}
                            cardShadow={cardShadow}
                            isDark={isDark}
                            onSelect={setSelectedProduct}
                          />
                        </Grid>
                      ))}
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
              bottom: showFloatingTabBar
                ? safeAreaBottom(88)
                : safeAreaBottom(22),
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
            bottom: safeAreaBottom(16),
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
                role="button"
                tabIndex={0}
                onClick={() =>
                  tableTab.tabAccess === 'LOCATION_REQUIRED'
                    ? requestLocationAndCheckin(true)
                    : handleSelectView('order')
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (tableTab.tabAccess === 'LOCATION_REQUIRED') {
                      requestLocationAndCheckin(true);
                    } else {
                      handleSelectView('order');
                    }
                  }
                }}
                sx={{
                  pointerEvents: 'auto',
                  width: '100%',
                  maxWidth: 520,
                  px: 2.25,
                  py: 1.35,
                  borderRadius: 999,
                  outline: 'none',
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

      {/* Notificação discreta quando algum item fica pronto enquanto navega no cardápio */}
      <Snackbar
        open={Boolean(readyToastMessage)}
        autoHideDuration={6000}
        onClose={() => setReadyToastMessage(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          severity="success"
          variant="filled"
          icon={<IconBellRinging size={19} />}
          onClose={() => setReadyToastMessage(null)}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                setReadyToastMessage(null);
                handleSelectView('order');
              }}
              sx={{ fontWeight: 800, textTransform: 'none' }}
            >
              Ver pedido
            </Button>
          }
          sx={{
            borderRadius: 2.5,
            fontWeight: 700,
            boxShadow: '0 10px 28px rgba(15, 23, 42, 0.25)',
          }}
        >
          {readyToastMessage}
        </Alert>
      </Snackbar>

      {/* Modal de Detalhe do Produto com Simulador de Opcionais */}
      <PublicProductModal
        product={selectedProduct}
        primaryColor={primaryColor}
        hasActiveTableSession={Boolean(
          tableTab &&
            (tableTab.tabAccess === 'VISIBLE' ||
              tableTab.tabAccess === 'NO_ACTIVE_TAB'),
        )}
        onClose={handleCloseProductModal}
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
