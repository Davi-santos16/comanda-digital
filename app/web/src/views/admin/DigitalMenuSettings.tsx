import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  IconBrandWhatsapp,
  IconCheck,
  IconClock,
  IconCopy,
  IconCurrentLocation,
  IconDeviceFloppy,
  IconDownload,
  IconExternalLink,
  IconMapPin,
  IconPhoto,
  IconPrinter,
  IconQrcode,
  IconRefresh,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';
import {
  getOptimizedCloudinaryUrl,
  prepareImageForUpload,
} from 'src/utils/imageUpload';
import {
  OpeningHoursRule,
  createEmptyOpeningHoursRule,
  formatBrazilPhoneMask,
  formatOpeningHours,
  isValidBrazilPhoneOrEmpty,
  parseOpeningHours,
} from 'src/utils/menuFormatting';
import {
  downloadQrPng,
  generateQrDataUrl,
  printQrCards,
} from 'src/utils/qrCodePrint';
import OpeningHoursEditor from './OpeningHoursEditor';
import { RestaurantTableItem } from './Tables';

interface CompanyMenuSettings {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  menuEnabled: boolean;
  menuShowTableTab: boolean;
  menuDescription: string | null;
  menuPrimaryColor: string | null;
  whatsapp: string | null;
  address: string | null;
  openingHours: string | null;
  latitude: number | null;
  longitude: number | null;
  geofenceRadiusMeters: number | null;
  storageConfigured: boolean;
  updatedAt: string;
}

const COLOR_PRESETS = [
  { label: 'Azul Tavola', hex: '#0D6EFD' },
  { label: 'Terracota', hex: '#C84B31' },
  { label: 'Esmeralda', hex: '#198754' },
  { label: 'Vinho', hex: '#8B1E3F' },
  { label: 'Âmbar', hex: '#C67F00' },
  { label: 'Grafite', hex: '#212529' },
];

const RADIUS_PRESETS = [100, 150, 300, 500];

const DigitalMenuSettings = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'settings' | 'qrcodes'>('settings');

  const [settings, setSettings] = useState<CompanyMenuSettings | null>(null);
  const [tables, setTables] = useState<RestaurantTableItem[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);

  // Campos do formulário
  const [name, setName] = useState('');
  const [menuEnabled, setMenuEnabled] = useState(true);
  const [menuShowTableTab, setMenuShowTableTab] = useState(true);
  const [menuDescription, setMenuDescription] = useState('');
  const [menuPrimaryColor, setMenuPrimaryColor] = useState('#0D6EFD');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [openingHoursRules, setOpeningHoursRules] = useState<
    OpeningHoursRule[]
  >([createEmptyOpeningHoursRule('rule-1')]);
  const [legacyOpeningHours, setLegacyOpeningHours] = useState<string | null>(
    null,
  );
  const [geofenceEnabled, setGeofenceEnabled] = useState(false);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [geofenceRadius, setGeofenceRadius] = useState('150');

  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [locating, setLocating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [printingQrs, setPrintingQrs] = useState(false);

  const [generalQrDataUrl, setGeneralQrDataUrl] = useState<string>('');
  const [tableQrDataUrls, setTableQrDataUrls] = useState<
    Record<string, string>
  >({});

  const [tableToRegenerate, setTableToRegenerate] =
    useState<RestaurantTableItem | null>(null);
  const [regeneratingTable, setRegeneratingTable] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);

  const hydrateForm = (data: CompanyMenuSettings) => {
    setSettings(data);
    setName(data.name);
    setMenuEnabled(data.menuEnabled);
    setMenuShowTableTab(data.menuShowTableTab);
    setMenuDescription(data.menuDescription ?? '');
    setMenuPrimaryColor(data.menuPrimaryColor ?? '#0D6EFD');
    setWhatsapp(formatBrazilPhoneMask(data.whatsapp ?? ''));
    setAddress(data.address ?? '');
    const parsedHours = parseOpeningHours(data.openingHours);
    setOpeningHoursRules(
      parsedHours.rules.length > 0
        ? parsedHours.rules
        : [createEmptyOpeningHoursRule('rule-1')],
    );
    setLegacyOpeningHours(parsedHours.legacyText);
    const hasCoords = data.latitude !== null && data.longitude !== null;
    setGeofenceEnabled(hasCoords);
    setLatitude(data.latitude !== null ? String(data.latitude) : '');
    setLongitude(data.longitude !== null ? String(data.longitude) : '');
    setGeofenceRadius(String(data.geofenceRadiusMeters ?? 150));
  };

  const fetchData = useCallback(async () => {
    try {
      const [settingsRes, tablesRes] = await Promise.all([
        axiosServices.get<CompanyMenuSettings>('/company/menu-settings'),
        axiosServices.get<RestaurantTableItem[]>('/tables?onlyActive=true'),
      ]);
      hydrateForm(settingsRes.data);
      setTables(tablesRes.data);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          'Não foi possível carregar as configurações do cardápio digital.',
      );
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const generalMenuUrl = settings
    ? `${origin}/cardapio/${settings.slug}`
    : '';

  const getTableMenuUrl = useCallback(
    (table: RestaurantTableItem): string => {
      if (!settings || !table.qrToken) return '';
      return `${origin}/cardapio/${settings.slug}/m/${table.qrToken}`;
    },
    [origin, settings],
  );

  // Gera os previews de QR Code quando o usuário acessa a aba de QR Codes
  useEffect(() => {
    if (activeTab !== 'qrcodes' || !settings) return;

    let cancelled = false;

    const buildQrPreviews = async () => {
      try {
        const mainUrl = await generateQrDataUrl(generalMenuUrl, 240);
        if (!cancelled) {
          setGeneralQrDataUrl(mainUrl);
        }

        const entries = await Promise.all(
          tables
            .filter((t) => Boolean(t.qrToken))
            .map(async (t) => {
              const url = getTableMenuUrl(t);
              const dataUrl = await generateQrDataUrl(url, 200);
              return [t.id, dataUrl] as const;
            }),
        );

        if (!cancelled) {
          setTableQrDataUrls(Object.fromEntries(entries));
        }
      } catch {
        // Erro de renderização de QR ignorado silenciosamente
      }
    };

    void buildQrPreviews();

    return () => {
      cancelled = true;
    };
  }, [activeTab, generalMenuUrl, getTableMenuUrl, settings, tables]);

  const handleCopyLink = async (key: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      setErrorMessage('Não foi possível copiar o link automaticamente.');
    }
  };

  const handleUploadMedia = async (
    kind: 'logo' | 'banner',
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    if (kind === 'logo') {
      setUploadingLogo(true);
    } else {
      setUploadingBanner(true);
    }

    try {
      const prepared = await prepareImageForUpload(file, {
        maxDimension: kind === 'logo' ? 512 : 1600,
      });
      const formData = new FormData();
      formData.append('file', prepared);

      const response = await axiosServices.post<CompanyMenuSettings>(
        kind === 'logo' ? '/company/logo' : '/company/banner',
        formData,
      );
      hydrateForm(response.data);
      setSuccessMessage(
        kind === 'logo'
          ? 'Logo atualizada com sucesso!'
          : 'Imagem de capa atualizada com sucesso!',
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          `Não foi possível enviar ${kind === 'logo' ? 'a logo' : 'a capa'}.`,
      );
    } finally {
      if (kind === 'logo') {
        setUploadingLogo(false);
        if (logoInputRef.current) logoInputRef.current.value = '';
      } else {
        setUploadingBanner(false);
        if (bannerInputRef.current) bannerInputRef.current.value = '';
      }
    }
  };

  const handleRemoveMedia = async (kind: 'logo' | 'banner') => {
    setErrorMessage(null);
    setSuccessMessage(null);
    if (kind === 'logo') {
      setUploadingLogo(true);
    } else {
      setUploadingBanner(true);
    }

    try {
      const response = await axiosServices.delete<CompanyMenuSettings>(
        kind === 'logo' ? '/company/logo' : '/company/banner',
      );
      hydrateForm(response.data);
      setSuccessMessage(
        kind === 'logo' ? 'Logo removida.' : 'Imagem de capa removida.',
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message ||
          `Não foi possível remover ${kind === 'logo' ? 'a logo' : 'a capa'}.`,
      );
    } finally {
      if (kind === 'logo') setUploadingLogo(false);
      else setUploadingBanner(false);
    }
  };

  const handleDetectCurrentLocation = () => {
    if (!navigator.geolocation) {
      setErrorMessage(
        'Seu navegador não suporta captura automática de localização.',
      );
      return;
    }

    setErrorMessage(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(6));
        setLongitude(position.coords.longitude.toFixed(6));
        setLocating(false);
        setSuccessMessage(
          'Localização atual capturada! Clique em Salvar Configurações para aplicar.',
        );
      },
      () => {
        setLocating(false);
        setErrorMessage(
          'Não foi possível obter a localização. Verifique a permissão de GPS no navegador.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSaveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isValidBrazilPhoneOrEmpty(whatsapp)) {
      setErrorMessage(
        'Informe um número de WhatsApp válido com DDD (10 ou 11 dígitos) ou deixe o campo em branco.',
      );
      return;
    }

    let parsedLat: number | null = null;
    let parsedLng: number | null = null;
    let parsedRadius: number | null = null;

    if (geofenceEnabled) {
      const latNum = Number(latitude.replace(',', '.'));
      const lngNum = Number(longitude.replace(',', '.'));
      const radiusNum = Number(geofenceRadius);

      if (
        !latitude.trim() ||
        !longitude.trim() ||
        Number.isNaN(latNum) ||
        Number.isNaN(lngNum)
      ) {
        setErrorMessage(
          'Informe a latitude e a longitude do restaurante (ou use o botão de captura automática).',
        );
        return;
      }

      parsedLat = latNum;
      parsedLng = lngNum;
      parsedRadius =
        Number.isNaN(radiusNum) || radiusNum < 30 ? 150 : Math.round(radiusNum);
    }

    const formattedOpeningHours =
      legacyOpeningHours || formatOpeningHours(openingHoursRules);

    setSaving(true);
    try {
      const response = await axiosServices.put<CompanyMenuSettings>(
        '/company/menu-settings',
        {
          name: name.trim(),
          menuEnabled,
          menuShowTableTab,
          menuDescription: menuDescription.trim() || null,
          menuPrimaryColor: menuPrimaryColor.trim() || null,
          whatsapp: whatsapp.trim() || null,
          address: address.trim() || null,
          openingHours: formattedOpeningHours || null,
          latitude: parsedLat,
          longitude: parsedLng,
          geofenceRadiusMeters: parsedRadius,
        },
      );
      hydrateForm(response.data);
      setSuccessMessage('Configurações do cardápio digital salvas!');
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao salvar configurações do cardápio.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRegenerateQr = async () => {
    if (!tableToRegenerate) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setRegeneratingTable(true);

    try {
      const response = await axiosServices.patch<RestaurantTableItem>(
        `/tables/${tableToRegenerate.id}/regenerate-qr`,
      );
      setTables((prev) =>
        prev.map((item) =>
          item.id === response.data.id ? response.data : item,
        ),
      );
      setSuccessMessage(
        `Novo QR Code gerado para a Mesa ${String(response.data.number).padStart(2, '0')}. Lembre-se de reimprimir a placa desta mesa.`,
      );
      setTableToRegenerate(null);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Não foi possível regenerar o QR Code da mesa.',
      );
    } finally {
      setRegeneratingTable(false);
    }
  };

  const handlePrintGeneralQr = async () => {
    if (!settings) return;
    setErrorMessage(null);
    setPrintingQrs(true);
    try {
      await printQrCards({
        companyName: settings.name,
        logoUrl: settings.logoUrl,
        primaryColor: settings.menuPrimaryColor,
        cards: [
          {
            title: 'Cardápio Digital',
            subtitle: 'Aponte a câmera do celular para ver nosso cardápio',
            url: generalMenuUrl,
          },
        ],
      });
    } catch (err) {
      const e = err as { message?: string };
      setErrorMessage(e?.message || 'Erro ao preparar impressão do QR Code.');
    } finally {
      setPrintingQrs(false);
    }
  };

  const handlePrintTableQrs = async (targetTables: RestaurantTableItem[]) => {
    if (!settings) return;
    const validTables = targetTables.filter((t) => Boolean(t.qrToken));
    if (validTables.length === 0) return;

    setErrorMessage(null);
    setPrintingQrs(true);
    try {
      await printQrCards({
        companyName: settings.name,
        logoUrl: settings.logoUrl,
        primaryColor: settings.menuPrimaryColor,
        cards: validTables.map((table) => ({
          title: `Mesa ${String(table.number).padStart(2, '0')}`,
          subtitle: settings.menuShowTableTab
            ? 'Aponte a câmera para ver o cardápio e acompanhar sua comanda'
            : 'Aponte a câmera do celular para acessar nosso cardápio digital',
          url: getTableMenuUrl(table),
        })),
      });
    } catch (err) {
      const e = err as { message?: string };
      setErrorMessage(e?.message || 'Erro ao preparar impressão dos QR Codes.');
    } finally {
      setPrintingQrs(false);
    }
  };

  return (
    <PageContainer
      title="Cardápio Digital | Admin"
      description="Personalize a logo, identidade e QR Codes do Cardápio Digital"
    >
      <DashboardCard
        title="Cardápio Digital & QR Codes"
        subtitle="Configure a identidade visual do restaurante e imprima os QR Codes fixos das mesas"
        action={
          settings ? (
            <Stack
              direction="row"
              spacing={1}
              flexWrap="wrap"
              useFlexGap
            >
              <Button
                variant="outlined"
                size="small"
                startIcon={
                  copiedKey === 'header' ? (
                    <IconCheck size={16} />
                  ) : (
                    <IconCopy size={16} />
                  )
                }
                onClick={() => handleCopyLink('header', generalMenuUrl)}
              >
                {copiedKey === 'header' ? 'Link copiado!' : 'Copiar Link'}
              </Button>
              <Button
                variant="contained"
                size="small"
                startIcon={<IconExternalLink size={16} />}
                onClick={() => window.open(generalMenuUrl, '_blank')}
              >
                Abrir Cardápio
              </Button>
            </Stack>
          ) : null
        }
      >
        <Box>
          {errorMessage ? (
            <Alert
              severity="error"
              sx={{ mb: 2 }}
              onClose={() => setErrorMessage(null)}
            >
              {errorMessage}
            </Alert>
          ) : null}

          {successMessage ? (
            <Alert
              severity="success"
              sx={{ mb: 2 }}
              onClose={() => setSuccessMessage(null)}
            >
              {successMessage}
            </Alert>
          ) : null}

          {settings && !settings.storageConfigured ? (
            <Alert severity="warning" sx={{ mb: 2 }}>
              <strong>Cloudinary ainda não configurada na API:</strong> defina{' '}
              <code>CLOUDINARY_CLOUD_NAME</code>, <code>CLOUDINARY_API_KEY</code>{' '}
              e <code>CLOUDINARY_API_SECRET</code> no arquivo{' '}
              <code>app/api/.env</code> para habilitar o upload de logo, capa e
              fotos dos produtos.
            </Alert>
          ) : null}

          <Paper variant="outlined" sx={{ mb: 3, borderRadius: 2 }}>
            <Tabs
              value={activeTab}
              onChange={(_e, val: 'settings' | 'qrcodes') => setActiveTab(val)}
            >
              <Tab
                value="settings"
                label="Identidade & Configurações"
                sx={{ fontWeight: 700, textTransform: 'none', minHeight: 48 }}
              />
              <Tab
                value="qrcodes"
                icon={<IconQrcode size={17} />}
                iconPosition="start"
                label={`Links & QR Codes (${tables.length} ${tables.length === 1 ? 'mesa' : 'mesas'})`}
                sx={{ fontWeight: 700, textTransform: 'none', minHeight: 48 }}
              />
            </Tabs>
          </Paper>

          {initialLoading ? (
            <Stack spacing={2}>
              <Skeleton variant="rounded" height={160} />
              <Skeleton variant="rounded" height={240} />
            </Stack>
          ) : activeTab === 'settings' ? (
            <Box component="form" onSubmit={handleSaveSettings}>
              <Grid container spacing={3} alignItems="flex-start">
                {/* Coluna Esquerda: Identidade Visual + Publicação */}
                <Grid item xs={12} lg={5}>
                  <Stack spacing={2.5}>
                    {/* Identidade Visual (Logo, Capa e Cor) */}
                    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                      <Typography variant="subtitle1" fontWeight={800} mb={0.25}>
                        Identidade Visual
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                        mb={2}
                      >
                        Personalize a logo, imagem de capa e a cor principal do
                        seu cardápio.
                      </Typography>

                      <Stack spacing={2.25}>
                        {/* Logo */}
                        <Box>
                          <Typography
                            variant="body2"
                            fontWeight={700}
                            mb={1}
                          >
                            Logo do Restaurante
                          </Typography>

                          <input
                            ref={logoInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            hidden
                            onChange={(e) => handleUploadMedia('logo', e)}
                          />

                          <Stack
                            direction="row"
                            spacing={2}
                            alignItems="center"
                          >
                            <Box
                              sx={{
                                width: 76,
                                height: 76,
                                borderRadius: 2,
                                flexShrink: 0,
                                overflow: 'hidden',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '1px solid',
                                borderColor: 'divider',
                                bgcolor: 'background.default',
                                color: 'text.disabled',
                              }}
                            >
                              {uploadingLogo ? (
                                <CircularProgress size={24} />
                              ) : settings?.logoUrl ? (
                                <Box
                                  component="img"
                                  src={
                                    getOptimizedCloudinaryUrl(
                                      settings.logoUrl,
                                      {
                                        width: 240,
                                        height: 240,
                                        crop: 'fill',
                                      },
                                    ) ?? settings.logoUrl
                                  }
                                  alt={settings.name}
                                  sx={{
                                    width: '100%',
                                    height: '100%',
                                    objectFit: 'cover',
                                  }}
                                />
                              ) : (
                                <IconPhoto size={28} />
                              )}
                            </Box>

                            <Stack spacing={0.75} sx={{ minWidth: 0 }}>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                Exibida no topo do cardápio e nas placas de QR
                                Code.
                              </Typography>
                              <Stack
                                direction="row"
                                spacing={1}
                                flexWrap="wrap"
                                useFlexGap
                              >
                                <Button
                                  size="small"
                                  variant="contained"
                                  disabled={uploadingLogo}
                                  startIcon={<IconUpload size={15} />}
                                  onClick={() => logoInputRef.current?.click()}
                                >
                                  {uploadingLogo
                                    ? 'Enviando...'
                                    : settings?.logoUrl
                                      ? 'Trocar Logo'
                                      : 'Enviar Logo'}
                                </Button>
                                {settings?.logoUrl ? (
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    disabled={uploadingLogo}
                                    startIcon={<IconTrash size={15} />}
                                    onClick={() => handleRemoveMedia('logo')}
                                  >
                                    Remover
                                  </Button>
                                ) : null}
                              </Stack>
                            </Stack>
                          </Stack>
                        </Box>

                        <Divider />

                        {/* Capa / Banner */}
                        <Box>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="baseline"
                            mb={1}
                          >
                            <Typography variant="body2" fontWeight={700}>
                              Capa do Cardápio
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              Opcional · horizontal
                            </Typography>
                          </Stack>

                          <input
                            ref={bannerInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            hidden
                            onChange={(e) => handleUploadMedia('banner', e)}
                          />

                          <Box
                            sx={{
                              width: '100%',
                              height: 108,
                              borderRadius: 2,
                              overflow: 'hidden',
                              mb: 1.25,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              border: '1px solid',
                              borderColor: 'divider',
                              bgcolor: 'background.default',
                              color: 'text.disabled',
                            }}
                          >
                            {uploadingBanner ? (
                              <CircularProgress size={26} />
                            ) : settings?.bannerUrl ? (
                              <Box
                                component="img"
                                src={
                                  getOptimizedCloudinaryUrl(
                                    settings.bannerUrl,
                                    {
                                      width: 800,
                                      crop: 'limit',
                                    },
                                  ) ?? settings.bannerUrl
                                }
                                alt="Capa do cardápio"
                                sx={{
                                  width: '100%',
                                  height: '100%',
                                  objectFit: 'cover',
                                }}
                              />
                            ) : (
                              <Stack alignItems="center" spacing={0.5}>
                                <IconPhoto size={24} />
                                <Typography variant="caption">
                                  Sem capa
                                </Typography>
                              </Stack>
                            )}
                          </Box>

                          <Stack
                            direction="row"
                            spacing={1}
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Button
                              size="small"
                              variant="outlined"
                              disabled={uploadingBanner}
                              startIcon={<IconUpload size={15} />}
                              onClick={() => bannerInputRef.current?.click()}
                            >
                              {uploadingBanner
                                ? 'Enviando...'
                                : settings?.bannerUrl
                                  ? 'Trocar Capa'
                                  : 'Enviar Capa'}
                            </Button>
                            {settings?.bannerUrl ? (
                              <Button
                                size="small"
                                variant="outlined"
                                color="error"
                                disabled={uploadingBanner}
                                startIcon={<IconTrash size={15} />}
                                onClick={() => handleRemoveMedia('banner')}
                              >
                                Remover
                              </Button>
                            ) : null}
                          </Stack>
                        </Box>

                        <Divider />

                        {/* Cor Principal */}
                        <Box>
                          <Typography variant="body2" fontWeight={700} mb={1}>
                            Cor de Destaque
                          </Typography>
                          <Stack
                            direction="row"
                            spacing={1.25}
                            alignItems="center"
                            justifyContent="space-between"
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Stack
                              direction="row"
                              spacing={0.9}
                              alignItems="center"
                              flexWrap="wrap"
                              useFlexGap
                            >
                              {COLOR_PRESETS.map((preset) => {
                                const selected =
                                  menuPrimaryColor.toLowerCase() ===
                                  preset.hex.toLowerCase();
                                return (
                                  <Tooltip key={preset.hex} title={preset.label}>
                                    <Box
                                      onClick={() =>
                                        setMenuPrimaryColor(preset.hex)
                                      }
                                      sx={{
                                        width: 28,
                                        height: 28,
                                        borderRadius: '50%',
                                        bgcolor: preset.hex,
                                        cursor: 'pointer',
                                        border: selected
                                          ? '3px solid #111827'
                                          : '2px solid transparent',
                                        boxShadow: selected
                                          ? '0 0 0 2px #fff inset'
                                          : 'none',
                                      }}
                                    />
                                  </Tooltip>
                                );
                              })}
                              <Box
                                component="input"
                                type="color"
                                aria-label="Selecionar cor personalizada"
                                value={
                                  /^#[0-9A-Fa-f]{6}$/.test(menuPrimaryColor)
                                    ? menuPrimaryColor
                                    : '#0D6EFD'
                                }
                                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                  setMenuPrimaryColor(
                                    e.target.value.toUpperCase(),
                                  )
                                }
                                sx={{
                                  width: 32,
                                  height: 32,
                                  border: 'none',
                                  bgcolor: 'transparent',
                                  cursor: 'pointer',
                                  p: 0,
                                }}
                              />
                            </Stack>

                            <TextField
                              size="small"
                              label="Hex"
                              value={menuPrimaryColor}
                              onChange={(e) =>
                                setMenuPrimaryColor(e.target.value)
                              }
                              placeholder="#0D6EFD"
                              sx={{ width: 122 }}
                            />
                          </Stack>
                        </Box>
                      </Stack>
                    </Paper>

                    {/* Publicação & Comanda na Mesa */}
                    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                      <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
                        Publicação & Comanda na Mesa
                      </Typography>

                      <Stack spacing={1.5}>
                        <FormControlLabel
                          control={
                            <Switch
                              checked={menuEnabled}
                              color="success"
                              onChange={(e) => setMenuEnabled(e.target.checked)}
                            />
                          }
                          label={
                            <Box>
                              <Typography variant="body2" fontWeight={700}>
                                Cardápio Digital Ativo
                              </Typography>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                Quando desligado, o link público não fica
                                acessível aos clientes.
                              </Typography>
                            </Box>
                          }
                        />

                        <Divider />

                        <FormControlLabel
                          control={
                            <Switch
                              checked={menuShowTableTab}
                              color="primary"
                              onChange={(e) =>
                                setMenuShowTableTab(e.target.checked)
                              }
                            />
                          }
                          label={
                            <Box>
                              <Typography variant="body2" fontWeight={700}>
                                Mostrar comanda ativa pelo QR Code da mesa
                              </Typography>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                Quem escanear o QR fixo da mesa ganha uma sessão
                                temporária para acompanhar pedidos e conta. Ao
                                pagar ou transferir a mesa, a sessão anterior
                                expira automaticamente — ninguém que salvou o
                                link vê pedidos de outros clientes.
                              </Typography>
                            </Box>
                          }
                        />

                        {menuShowTableTab ? (
                          <Box
                            sx={{
                              p: 1.75,
                              borderRadius: 2,
                              bgcolor: 'background.default',
                              border: '1px solid',
                              borderColor: 'divider',
                            }}
                          >
                            <FormControlLabel
                              control={
                                <Switch
                                  size="small"
                                  checked={geofenceEnabled}
                                  color="primary"
                                  onChange={(e) =>
                                    setGeofenceEnabled(e.target.checked)
                                  }
                                />
                              }
                              label={
                                <Stack
                                  direction="row"
                                  spacing={0.75}
                                  alignItems="center"
                                >
                                  <IconMapPin size={16} />
                                  <Typography variant="body2" fontWeight={700}>
                                    Trava de privacidade por localização (GPS)
                                  </Typography>
                                </Stack>
                              }
                            />

                            <Typography
                              variant="caption"
                              color="text.secondary"
                              display="block"
                              mt={0.5}
                            >
                              Proteção extra opcional: além de expirar sessões
                              antigas ao fechar a conta, exige GPS no check-in
                              para impedir que alguém fotografe a placa do QR
                              Code e re-escaneie de fora do restaurante.
                            </Typography>

                            <Collapse in={geofenceEnabled}>
                              <Stack spacing={1.5} mt={2}>
                                <Box>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    disabled={locating}
                                    startIcon={
                                      <IconCurrentLocation size={16} />
                                    }
                                    onClick={handleDetectCurrentLocation}
                                  >
                                    {locating
                                      ? 'Obtendo localização...'
                                      : 'Usar minha localização atual'}
                                  </Button>
                                </Box>

                                <Box
                                  sx={{
                                    display: 'grid',
                                    gridTemplateColumns: {
                                      xs: '1fr',
                                      sm: 'repeat(3, minmax(0, 1fr))',
                                    },
                                    gap: 1.5,
                                  }}
                                >
                                  <TextField
                                    size="small"
                                    label="Latitude"
                                    fullWidth
                                    value={latitude}
                                    onChange={(e) =>
                                      setLatitude(e.target.value)
                                    }
                                  />
                                  <TextField
                                    size="small"
                                    label="Longitude"
                                    fullWidth
                                    value={longitude}
                                    onChange={(e) =>
                                      setLongitude(e.target.value)
                                    }
                                  />
                                  <TextField
                                    size="small"
                                    label="Raio (metros)"
                                    type="number"
                                    inputProps={{ min: 30, max: 5000 }}
                                    fullWidth
                                    value={geofenceRadius}
                                    onChange={(e) =>
                                      setGeofenceRadius(e.target.value)
                                    }
                                  />
                                </Box>

                                <Stack
                                  direction="row"
                                  spacing={0.75}
                                  flexWrap="wrap"
                                  useFlexGap
                                >
                                  {RADIUS_PRESETS.map((r) => (
                                    <Chip
                                      key={r}
                                      size="small"
                                      label={`${r}m`}
                                      color={
                                        Number(geofenceRadius) === r
                                          ? 'primary'
                                          : 'default'
                                      }
                                      onClick={() =>
                                        setGeofenceRadius(String(r))
                                      }
                                    />
                                  ))}
                                </Stack>
                              </Stack>
                            </Collapse>
                          </Box>
                        ) : null}
                      </Stack>
                    </Paper>
                  </Stack>
                </Grid>

                {/* Coluna Direita: Dados da Loja + Horário de Funcionamento */}
                <Grid item xs={12} lg={7}>
                  <Stack spacing={2.5}>
                    {/* Dados do Estabelecimento */}
                    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                      <Typography variant="subtitle1" fontWeight={800} mb={0.25}>
                        Informações do Estabelecimento
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                        mb={2}
                      >
                        Nome, contato e endereço exibidos no cabeçalho do seu
                        cardápio digital.
                      </Typography>

                      <Stack spacing={2}>
                        <TextField
                          label="Nome do Restaurante no Cardápio"
                          size="small"
                          fullWidth
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />

                        <TextField
                          label="Descrição / Slogan"
                          placeholder="Ex: Hambúrgueres artesanais na brasa e chope gelado"
                          size="small"
                          fullWidth
                          multiline
                          rows={2}
                          value={menuDescription}
                          onChange={(e) => setMenuDescription(e.target.value)}
                        />

                        <Box
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: {
                              xs: '1fr',
                              sm: 'minmax(0, 5fr) minmax(0, 7fr)',
                            },
                            gap: 2,
                            alignItems: 'start',
                          }}
                        >
                          <TextField
                            label="WhatsApp"
                            placeholder="(11) 99999-9999"
                            size="small"
                            fullWidth
                            value={whatsapp}
                            onChange={(e) =>
                              setWhatsapp(
                                formatBrazilPhoneMask(e.target.value),
                              )
                            }
                            error={
                              whatsapp.length > 0 &&
                              !isValidBrazilPhoneOrEmpty(whatsapp)
                            }
                            helperText={
                              whatsapp.length > 0 &&
                              !isValidBrazilPhoneOrEmpty(whatsapp)
                                ? 'Digite o DDD + número completo'
                                : 'Com DDD · ex: (11) 99999-9999'
                            }
                            inputProps={{
                              inputMode: 'tel',
                              maxLength: 15,
                            }}
                            InputProps={{
                              startAdornment: (
                                <InputAdornment position="start">
                                  <IconBrandWhatsapp
                                    size={17}
                                    color="#198754"
                                  />
                                </InputAdornment>
                              ),
                            }}
                          />

                          <TextField
                            label="Endereço"
                            placeholder="Rua Exemplo, 123 — Centro"
                            size="small"
                            fullWidth
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            InputProps={{
                              startAdornment: (
                                <InputAdornment position="start">
                                  <IconMapPin size={17} />
                                </InputAdornment>
                              ),
                            }}
                          />
                        </Box>
                      </Stack>
                    </Paper>

                    {/* Horário de Funcionamento */}
                    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        mb={0.25}
                      >
                        <IconClock size={19} />
                        <Typography variant="subtitle1" fontWeight={800}>
                          Horário de Funcionamento
                        </Typography>
                      </Stack>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                        mb={2}
                      >
                        Marque os dias em que a loja abre e escolha os horários
                        nos seletores abaixo.
                      </Typography>

                      <OpeningHoursEditor
                        rules={openingHoursRules}
                        legacyText={legacyOpeningHours}
                        onChange={(nextRules, nextLegacy) => {
                          setOpeningHoursRules(nextRules);
                          setLegacyOpeningHours(nextLegacy);
                        }}
                      />
                    </Paper>
                  </Stack>
                </Grid>
              </Grid>

              {/* Barra de ação final */}
              <Paper
                variant="outlined"
                sx={{
                  mt: 3,
                  px: 2.5,
                  py: 1.75,
                  borderRadius: 2,
                  bgcolor: 'background.default',
                }}
              >
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1.5}
                  justifyContent="space-between"
                  alignItems={{ xs: 'stretch', sm: 'center' }}
                >
                  <Typography variant="caption" color="text.secondary">
                    Logo e capa são salvos ao enviar. Clique ao lado para salvar
                    os dados da loja, horários e configurações.
                  </Typography>
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={saving}
                    startIcon={<IconDeviceFloppy size={18} />}
                    sx={{
                      minHeight: 44,
                      px: 3,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {saving ? 'Salvando...' : 'Salvar Configurações'}
                  </Button>
                </Stack>
              </Paper>
            </Box>
          ) : (
            /* Aba 2: Links & QR Codes */
            <Stack spacing={3}>
              {/* QR Code Geral */}
              <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
                <Grid container spacing={2.5} alignItems="center">
                  <Grid item xs={12} sm="auto">
                    <Box
                      sx={{
                        width: 156,
                        height: 156,
                        mx: { xs: 'auto', sm: 0 },
                        borderRadius: 2,
                        border: '1px solid',
                        borderColor: 'divider',
                        bgcolor: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {generalQrDataUrl ? (
                        <Box
                          component="img"
                          src={generalQrDataUrl}
                          alt="QR Code geral do cardápio"
                          sx={{ width: '100%', height: '100%' }}
                        />
                      ) : (
                        <CircularProgress size={24} />
                      )}
                    </Box>
                  </Grid>

                  <Grid item xs={12} sm>
                    <Typography variant="h6" fontWeight={800} mb={0.5}>
                      QR Code Geral do Cardápio
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      mb={1.5}
                    >
                      Ideal para colocar na bio do Instagram, WhatsApp, fachada
                      ou panfletos (mostra apenas o cardápio, sem vínculo com
                      mesa).
                    </Typography>

                    <TextField
                      size="small"
                      fullWidth
                      value={generalMenuUrl}
                      InputProps={{ readOnly: true }}
                      sx={{ mb: 1.5 }}
                    />

                    <Stack
                      direction="row"
                      spacing={1}
                      flexWrap="wrap"
                      useFlexGap
                    >
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={
                          copiedKey === 'general' ? (
                            <IconCheck size={16} />
                          ) : (
                            <IconCopy size={16} />
                          )
                        }
                        onClick={() =>
                          handleCopyLink('general', generalMenuUrl)
                        }
                      >
                        {copiedKey === 'general' ? 'Copiado!' : 'Copiar Link'}
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<IconDownload size={16} />}
                        onClick={() =>
                          void downloadQrPng(
                            generalMenuUrl,
                            `cardapio-${settings?.slug || 'tavola'}.png`,
                          )
                        }
                      >
                        Baixar PNG
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={printingQrs}
                        startIcon={<IconPrinter size={16} />}
                        onClick={() => void handlePrintGeneralQr()}
                      >
                        Imprimir Placa
                      </Button>
                    </Stack>
                  </Grid>
                </Grid>
              </Paper>

              {/* QR Codes Fixos das Mesas */}
              <Box>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={1.5}
                  mb={2}
                >
                  <Box>
                    <Typography variant="h6" fontWeight={800}>
                      QR Codes Fixos por Mesa ({tables.length})
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Cada mesa tem um código exclusivo e permanente. Imprima
                      uma única vez e cole na mesa.
                    </Typography>
                  </Box>

                  {tables.length > 0 ? (
                    <Button
                      variant="contained"
                      color="primary"
                      disabled={printingQrs}
                      startIcon={<IconPrinter size={18} />}
                      onClick={() => void handlePrintTableQrs(tables)}
                      sx={{ fontWeight: 700 }}
                    >
                      {printingQrs
                        ? 'Preparando...'
                        : `Imprimir Todas (${tables.length})`}
                    </Button>
                  ) : null}
                </Stack>

                {tables.length === 0 ? (
                  <Paper
                    variant="outlined"
                    sx={{ p: 4, textAlign: 'center', borderRadius: 2 }}
                  >
                    <Typography color="text.secondary" mb={2}>
                      Nenhuma mesa ativa cadastrada ainda.
                    </Typography>
                    <Button
                      variant="contained"
                      onClick={() => navigate('/empresa/mesas')}
                    >
                      Ir para Cadastro de Mesas
                    </Button>
                  </Paper>
                ) : (
                  <Grid container spacing={2}>
                    {tables.map((table) => {
                      const tableUrl = getTableMenuUrl(table);
                      const qrSrc = tableQrDataUrls[table.id];
                      const padded = String(table.number).padStart(2, '0');

                      return (
                        <Grid item xs={6} sm={4} md={3} key={table.id}>
                          <Card variant="outlined" sx={{ borderRadius: 2 }}>
                            <CardContent sx={{ p: 2, textAlign: 'center' }}>
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                                mb={1}
                              >
                                <Typography
                                  variant="subtitle1"
                                  fontWeight={800}
                                >
                                  Mesa {padded}
                                </Typography>
                                <Tooltip title="Regenerar QR Code (invalida o anterior)">
                                  <IconButton
                                    size="small"
                                    onClick={() => setTableToRegenerate(table)}
                                  >
                                    <IconRefresh size={16} />
                                  </IconButton>
                                </Tooltip>
                              </Stack>

                              <Box
                                sx={{
                                  width: 136,
                                  height: 136,
                                  mx: 'auto',
                                  mb: 1.5,
                                  borderRadius: 1.5,
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  bgcolor: '#fff',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  overflow: 'hidden',
                                }}
                              >
                                {qrSrc ? (
                                  <Box
                                    component="img"
                                    src={qrSrc}
                                    alt={`QR Code Mesa ${padded}`}
                                    sx={{ width: '100%', height: '100%' }}
                                  />
                                ) : (
                                  <CircularProgress size={22} />
                                )}
                              </Box>

                              <Stack
                                direction="row"
                                spacing={0.5}
                                justifyContent="center"
                              >
                                <Tooltip
                                  title={
                                    copiedKey === table.id
                                      ? 'Copiado!'
                                      : 'Copiar link da mesa'
                                  }
                                >
                                  <IconButton
                                    size="small"
                                    color={
                                      copiedKey === table.id
                                        ? 'success'
                                        : 'default'
                                    }
                                    onClick={() =>
                                      handleCopyLink(table.id, tableUrl)
                                    }
                                  >
                                    {copiedKey === table.id ? (
                                      <IconCheck size={17} />
                                    ) : (
                                      <IconCopy size={17} />
                                    )}
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Abrir link da mesa">
                                  <IconButton
                                    size="small"
                                    onClick={() =>
                                      window.open(tableUrl, '_blank')
                                    }
                                  >
                                    <IconExternalLink size={17} />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Baixar PNG">
                                  <IconButton
                                    size="small"
                                    onClick={() =>
                                      void downloadQrPng(
                                        tableUrl,
                                        `mesa-${padded}-${settings?.slug || 'tavola'}.png`,
                                      )
                                    }
                                  >
                                    <IconDownload size={17} />
                                  </IconButton>
                                </Tooltip>
                                <Tooltip title="Imprimir placa desta mesa">
                                  <IconButton
                                    size="small"
                                    color="primary"
                                    onClick={() =>
                                      void handlePrintTableQrs([table])
                                    }
                                  >
                                    <IconPrinter size={17} />
                                  </IconButton>
                                </Tooltip>
                              </Stack>
                            </CardContent>
                          </Card>
                        </Grid>
                      );
                    })}
                  </Grid>
                )}
              </Box>
            </Stack>
          )}
        </Box>
      </DashboardCard>

      {/* Confirmação de Regeneração do QR Code da Mesa */}
      <Dialog
        open={Boolean(tableToRegenerate)}
        onClose={() => !regeneratingTable && setTableToRegenerate(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          Regenerar QR Code da Mesa{' '}
          {tableToRegenerate
            ? String(tableToRegenerate.number).padStart(2, '0')
            : ''}
          ?
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary">
            O QR Code anterior desta mesa deixará de funcionar imediatamente e
            você precisará imprimir o novo código para colar na mesa.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            color="inherit"
            disabled={regeneratingTable}
            onClick={() => setTableToRegenerate(null)}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="warning"
            disabled={regeneratingTable}
            startIcon={<IconRefresh size={16} />}
            onClick={handleConfirmRegenerateQr}
          >
            {regeneratingTable ? 'Gerando...' : 'Gerar Novo QR'}
          </Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
};

export default DigitalMenuSettings;
