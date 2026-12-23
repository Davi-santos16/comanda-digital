import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  IconBuildingStore,
  IconCopy,
  IconCrown,
  IconExternalLink,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import TableFilterBar from 'src/components/shared/TableFilterBar';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import axiosServices from 'src/utils/axios';
import MasterOverviewCharts from './MasterOverviewCharts';
import {
  CompanyItem,
  CompanyPlan,
  formatMasterBRL,
  formatMasterDate,
  formatRelativeActivity,
  MasterCompanyRow,
  MasterOverviewResponse,
  MasterPeriodDays,
  PLAN_META,
  SUBSCRIPTION_STATUS_META,
  SubscriptionStatus,
} from './master.types';

export type { CompanyItem };

type CompanyStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';
type CompanyPlanFilter = 'ALL' | CompanyPlan;
type SubscriptionStatusFilter = 'ALL' | SubscriptionStatus;

function formatSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

const Companies = () => {
  const [periodDays, setPeriodDays] = useState<MasterPeriodDays>(30);
  const [overview, setOverview] = useState<MasterOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState<boolean>(true);
  const [refreshingOverview, setRefreshingOverview] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] =
    useState<CompanyStatusFilter>('ALL');
  const [planFilter, setPlanFilter] = useState<CompanyPlanFilter>('ALL');
  const [subscriptionFilter, setSubscriptionFilter] =
    useState<SubscriptionStatusFilter>('ALL');

  // Formulário de cadastro de nova empresa
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [newPlan, setNewPlan] = useState<CompanyPlan>('FREE');
  const [newSubscriptionStatus, setNewSubscriptionStatus] =
    useState<SubscriptionStatus>('TRIAL');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // Modal de edição de plano e limites da empresa
  const [editingPlanCompany, setEditingPlanCompany] =
    useState<MasterCompanyRow | null>(null);
  const [editPlan, setEditPlan] = useState<CompanyPlan>('FREE');
  const [editSubscriptionStatus, setEditSubscriptionStatus] =
    useState<SubscriptionStatus>('TRIAL');
  const [editPlanExpiresAt, setEditPlanExpiresAt] = useState<string>('');
  const [editMaxTables, setEditMaxTables] = useState<string>('');
  const [editMaxUsers, setEditMaxUsers] = useState<string>('');
  const [savingPlan, setSavingPlan] = useState<boolean>(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [creatingCompany, setCreatingCompany] = useState<boolean>(false);

  const fetchOverview = useCallback(
    async (targetPeriod: MasterPeriodDays, isInitial = false) => {
      if (isInitial) {
        setLoadingOverview(true);
      } else {
        setRefreshingOverview(true);
      }
      try {
        const response = await axiosServices.get<MasterOverviewResponse>(
          '/companies/overview',
          {
            params: { periodDays: targetPeriod },
          },
        );
        setOverview(response.data);
      } catch (err) {
        const apiError = err as { message?: string };
        setErrorMessage(
          apiError?.message || 'Erro ao carregar métricas e empresas.',
        );
      } finally {
        setLoadingOverview(false);
        setRefreshingOverview(false);
      }
    },
    [],
  );

  useEffect(() => {
    void fetchOverview(periodDays, overview === null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodDays, fetchOverview]);

  const companies = useMemo(() => overview?.companies ?? [], [overview]);

  const handleNameChange = (newName: string) => {
    setName(newName);
    if (!slugManuallyEdited) {
      setSlug(formatSlug(newName));
    }
  };

  const handleCopySlug = async (companySlug: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(companySlug);
    setSuccessMessage(
      `Código "${companySlug}" copiado para a área de transferência!`,
    );
  };

  const handleCopyPinLoginLink = async (companySlug: string) => {
    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !navigator.clipboard
    ) {
      return;
    }
    const url = `${window.location.origin}/auth/login?empresa=${encodeURIComponent(
      companySlug,
    )}`;
    await navigator.clipboard.writeText(url);
    setSuccessMessage(
      `Link direto de login por PIN da empresa "${companySlug}" copiado!`,
    );
  };

  const handleCreateCompany = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !slug.trim()) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setCreatingCompany(true);

    try {
      await axiosServices.post('/companies', {
        name: name.trim(),
        slug: slug.trim(),
        plan: newPlan,
        subscriptionStatus: newSubscriptionStatus,
        ...(adminName.trim() ? { adminName: adminName.trim() } : {}),
        ...(adminEmail.trim() ? { adminEmail: adminEmail.trim() } : {}),
        ...(adminPassword ? { adminPassword } : {}),
      });

      setName('');
      setSlug('');
      setSlugManuallyEdited(false);
      setNewPlan('FREE');
      setNewSubscriptionStatus('TRIAL');
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      setSuccessMessage('Empresa cadastrada com sucesso!');
      await fetchOverview(periodDays);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao cadastrar empresa.');
    } finally {
      setCreatingCompany(false);
    }
  };

  const handleToggleCompanyStatus = async (company: MasterCompanyRow) => {
    setErrorMessage(null);
    try {
      await axiosServices.patch<CompanyItem>(
        `/companies/${company.id}/status`,
        {
          active: !company.active,
        },
      );
      setSuccessMessage(
        `Empresa "${company.name}" ${!company.active ? 'ativada' : 'desativada'} com sucesso.`,
      );
      await fetchOverview(periodDays);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao alterar status da empresa.',
      );
    }
  };

  const handleOpenPlanDialog = (company: MasterCompanyRow) => {
    setEditingPlanCompany(company);
    setEditPlan(company.plan);
    setEditSubscriptionStatus(company.subscriptionStatus);
    setEditPlanExpiresAt(toDateInputValue(company.planExpiresAt));
    setEditMaxTables(company.maxTables !== null ? String(company.maxTables) : '');
    setEditMaxUsers(company.maxUsers !== null ? String(company.maxUsers) : '');
  };

  const handleSavePlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingPlanCompany) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setSavingPlan(true);

    try {
      await axiosServices.patch<CompanyItem>(
        `/companies/${editingPlanCompany.id}/plan`,
        {
          plan: editPlan,
          subscriptionStatus: editSubscriptionStatus,
          planExpiresAt: editPlanExpiresAt.trim() || null,
          maxTables: editMaxTables.trim() ? Number(editMaxTables.trim()) : null,
          maxUsers: editMaxUsers.trim() ? Number(editMaxUsers.trim()) : null,
        },
      );

      setSuccessMessage(
        `Plano e assinatura de "${editingPlanCompany.name}" atualizados com sucesso!`,
      );
      setEditingPlanCompany(null);
      await fetchOverview(periodDays);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao atualizar plano da empresa.',
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const filteredCompanies = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return companies.filter((company) => {
      if (statusFilter === 'ACTIVE' && !company.active) {
        return false;
      }
      if (statusFilter === 'INACTIVE' && company.active) {
        return false;
      }
      if (planFilter !== 'ALL' && company.plan !== planFilter) {
        return false;
      }
      if (
        subscriptionFilter !== 'ALL' &&
        company.subscriptionStatus !== subscriptionFilter
      ) {
        return false;
      }
      if (!normalizedQuery) return true;

      return (
        company.name.toLowerCase().includes(normalizedQuery) ||
        company.slug.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [companies, searchQuery, statusFilter, planFilter, subscriptionFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'ALL' ||
    planFilter !== 'ALL' ||
    subscriptionFilter !== 'ALL';

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setPlanFilter('ALL');
    setSubscriptionFilter('ALL');
  };

  const {
    page,
    rowsPerPage,
    paginatedItems,
    handleChangePage,
    handleChangeRowsPerPage,
  } = useClientTablePagination(filteredCompanies, {
    initialRowsPerPage: 10,
    resetDeps: [searchQuery, statusFilter, planFilter, subscriptionFilter],
  });

  return (
    <PageContainer
      title="Painel Master | Métricas e Empresas"
      description="Métricas globais da plataforma, gestão de empresas e base de planos"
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

      {/* Métricas Globais, Gráfico de Atividade e Distribuição de Planos */}
      {loadingOverview && !overview ? (
        <Box mb={3}>
          <Skeleton variant="rounded" height={76} sx={{ mb: 3 }} />
          <Grid container spacing={3} mb={3}>
            {[1, 2, 3, 4].map((card) => (
              <Grid item xs={12} sm={6} lg={3} key={card}>
                <Skeleton variant="rounded" height={138} />
              </Grid>
            ))}
          </Grid>
          <Grid container spacing={3}>
            <Grid item xs={12} lg={8}>
              <Skeleton variant="rounded" height={360} />
            </Grid>
            <Grid item xs={12} lg={4}>
              <Skeleton variant="rounded" height={360} />
            </Grid>
          </Grid>
        </Box>
      ) : overview ? (
        <MasterOverviewCharts
          overview={overview}
          periodDays={periodDays}
          refreshing={refreshingOverview}
          onPeriodChange={setPeriodDays}
          onRefresh={() => void fetchOverview(periodDays)}
        />
      ) : null}

      {/* Cadastro e Tabela de Empresas com Uso e Planos */}
      <DashboardCard
        title="Empresas Cadastradas e Planos"
        subtitle="Cadastre novas empresas, acompanhe o uso individual de cada tenant e configure plano, assinatura e limites"
      >
        <Box>
          <Box component="form" onSubmit={handleCreateCompany} mb={4}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  label="Nome da Empresa"
                  fullWidth
                  required
                  size="small"
                  placeholder="Ex: Pizzaria do João"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <TextField
                  label="Código / Slug (PIN)"
                  fullWidth
                  required
                  size="small"
                  placeholder="Ex: pizzaria-joao"
                  value={slug}
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, ''),
                    );
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <FormControl fullWidth size="small">
                  <InputLabel id="new-company-plan-label">Plano</InputLabel>
                  <Select
                    labelId="new-company-plan-label"
                    label="Plano"
                    value={newPlan}
                    onChange={(e) => setNewPlan(e.target.value as CompanyPlan)}
                  >
                    <MenuItem value="FREE">Free</MenuItem>
                    <MenuItem value="STARTER">Starter</MenuItem>
                    <MenuItem value="PRO">Pro</MenuItem>
                    <MenuItem value="ENTERPRISE">Enterprise</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <FormControl fullWidth size="small">
                  <InputLabel id="new-company-subscription-label">
                    Assinatura
                  </InputLabel>
                  <Select
                    labelId="new-company-subscription-label"
                    label="Assinatura"
                    value={newSubscriptionStatus}
                    onChange={(e) =>
                      setNewSubscriptionStatus(
                        e.target.value as SubscriptionStatus,
                      )
                    }
                  >
                    <MenuItem value="TRIAL">Trial</MenuItem>
                    <MenuItem value="ACTIVE">Ativa</MenuItem>
                    <MenuItem value="PAST_DUE">Em atraso</MenuItem>
                    <MenuItem value="CANCELED">Cancelada</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  label="Nome do Admin (Opcional)"
                  fullWidth
                  size="small"
                  placeholder="Ex: João Silva"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField
                  label="E-mail do Admin da Empresa"
                  type="email"
                  fullWidth
                  size="small"
                  placeholder="admin@empresa.com"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  label="Senha do Admin"
                  type="password"
                  fullWidth
                  size="small"
                  placeholder="Mín. 6 dígitos"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={5}>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  startIcon={<IconBuildingStore size={18} />}
                  disabled={creatingCompany}
                >
                  {creatingCompany ? 'Cadastrando...' : 'Cadastrar Empresa'}
                </Button>
              </Grid>
            </Grid>
          </Box>

          <Divider sx={{ mb: 3 }} />

          <TableFilterBar
            searchPlaceholder="Buscar empresa por nome ou código/slug..."
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
            totalCount={companies.length}
            filteredCount={filteredCompanies.length}
            itemLabelSingular="empresa"
            itemLabelPlural="empresas"
          >
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 135 } }}>
              <InputLabel id="companies-status-filter-label">Status</InputLabel>
              <Select
                labelId="companies-status-filter-label"
                label="Status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as CompanyStatusFilter)
                }
              >
                <MenuItem value="ALL">Todas</MenuItem>
                <MenuItem value="ACTIVE">Ativas</MenuItem>
                <MenuItem value="INACTIVE">Inativas</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 140 } }}>
              <InputLabel id="companies-plan-filter-label">Plano</InputLabel>
              <Select
                labelId="companies-plan-filter-label"
                label="Plano"
                value={planFilter}
                onChange={(e) =>
                  setPlanFilter(e.target.value as CompanyPlanFilter)
                }
              >
                <MenuItem value="ALL">Todos os planos</MenuItem>
                <MenuItem value="FREE">Free</MenuItem>
                <MenuItem value="STARTER">Starter</MenuItem>
                <MenuItem value="PRO">Pro</MenuItem>
                <MenuItem value="ENTERPRISE">Enterprise</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 155 } }}>
              <InputLabel id="companies-subscription-filter-label">
                Assinatura
              </InputLabel>
              <Select
                labelId="companies-subscription-filter-label"
                label="Assinatura"
                value={subscriptionFilter}
                onChange={(e) =>
                  setSubscriptionFilter(
                    e.target.value as SubscriptionStatusFilter,
                  )
                }
              >
                <MenuItem value="ALL">Todas</MenuItem>
                <MenuItem value="ACTIVE">Ativa</MenuItem>
                <MenuItem value="TRIAL">Trial</MenuItem>
                <MenuItem value="PAST_DUE">Em atraso</MenuItem>
                <MenuItem value="CANCELED">Cancelada</MenuItem>
              </Select>
            </FormControl>
          </TableFilterBar>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Empresa / Slug (PIN)</TableCell>
                  <TableCell>Plano e Assinatura</TableCell>
                  <TableCell>Estrutura & Uso</TableCell>
                  <TableCell>Volume ({periodDays}d)</TableCell>
                  <TableCell>Última Atividade</TableCell>
                  <TableCell align="center">Ativa</TableCell>
                  <TableCell align="right">Plano</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center">
                      <Typography color="textSecondary" py={3}>
                        Nenhuma empresa encontrada com os filtros aplicados.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedItems.map((company) => {
                    const planMeta = PLAN_META[company.plan];
                    const subscriptionMeta =
                      SUBSCRIPTION_STATUS_META[company.subscriptionStatus];
                    const tablesLimitReached =
                      company.maxTables !== null &&
                      company.metrics.activeTablesCount > company.maxTables;
                    const usersLimitReached =
                      company.maxUsers !== null &&
                      company.metrics.activeUsersCount > company.maxUsers;

                    return (
                      <TableRow key={company.id} hover>
                        <TableCell>
                          <Typography fontWeight={700}>
                            {company.name}
                          </Typography>
                          <Stack
                            direction="row"
                            spacing={0.5}
                            alignItems="center"
                            mt={0.5}
                          >
                            <Chip
                              size="small"
                              color="primary"
                              variant="outlined"
                              label={company.slug}
                            />
                            <Tooltip title="Copiar código da empresa">
                              <IconButton
                                size="small"
                                onClick={() =>
                                  void handleCopySlug(company.slug)
                                }
                              >
                                <IconCopy size={15} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Copiar link direto de login por PIN da equipe">
                              <IconButton
                                size="small"
                                color="primary"
                                onClick={() =>
                                  void handleCopyPinLoginLink(company.slug)
                                }
                              >
                                <IconExternalLink size={15} />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        </TableCell>

                        <TableCell>
                          <Stack
                            direction="row"
                            spacing={0.75}
                            alignItems="center"
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Chip
                              size="small"
                              color={planMeta.chipColor}
                              variant={
                                company.plan === 'FREE' ? 'outlined' : 'filled'
                              }
                              label={planMeta.label}
                              sx={{ fontWeight: 700 }}
                            />
                            <Chip
                              size="small"
                              color={subscriptionMeta.chipColor}
                              variant="outlined"
                              label={subscriptionMeta.label}
                              sx={{ fontWeight: 700 }}
                            />
                          </Stack>
                          <Typography
                            variant="caption"
                            color="textSecondary"
                            display="block"
                            mt={0.5}
                          >
                            {company.planExpiresAt
                              ? `Validade: ${formatMasterDate(company.planExpiresAt)}`
                              : `Criada em ${formatMasterDate(company.createdAt)}`}
                          </Typography>
                        </TableCell>

                        <TableCell>
                          <Typography
                            variant="body2"
                            fontWeight={600}
                            color={
                              usersLimitReached ? 'warning.main' : 'text.primary'
                            }
                          >
                            Usuários: {company.metrics.activeUsersCount}
                            {company.maxUsers !== null
                              ? ` / ${company.maxUsers}`
                              : ` (${company.metrics.totalUsersCount} tot.)`}
                          </Typography>
                          <Typography
                            variant="caption"
                            color={
                              tablesLimitReached
                                ? 'warning.main'
                                : 'textSecondary'
                            }
                            display="block"
                          >
                            Mesas: {company.metrics.activeTablesCount}
                            {company.maxTables !== null
                              ? ` / ${company.maxTables}`
                              : ''}{' '}
                            · Produtos: {company.metrics.productsCount}
                          </Typography>
                          {company.metrics.openTabsCount > 0 ? (
                            <Chip
                              size="small"
                              color="warning"
                              label={`${company.metrics.openTabsCount} aberta(s) agora`}
                              sx={{ mt: 0.5, height: 20, fontSize: '0.7rem' }}
                            />
                          ) : null}
                        </TableCell>

                        <TableCell>
                          <Typography
                            variant="body2"
                            fontWeight={700}
                            color="success.main"
                          >
                            {formatMasterBRL(company.metrics.revenueInPeriod)}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="textSecondary"
                            display="block"
                          >
                            {company.metrics.tabsInPeriodCount} comandas ·{' '}
                            {company.metrics.orderItemsInPeriodCount} itens
                          </Typography>
                        </TableCell>

                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>
                            {formatRelativeActivity(
                              company.metrics.lastActivityAt,
                            )}
                          </Typography>
                          <Typography variant="caption" color="textSecondary">
                            {company.menuEnabled
                              ? 'Cardápio digital ativo'
                              : 'Cardápio oculto'}
                          </Typography>
                        </TableCell>

                        <TableCell align="center">
                          <Switch
                            checked={company.active}
                            color="success"
                            onChange={() =>
                              void handleToggleCompanyStatus(company)
                            }
                          />
                        </TableCell>

                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<IconCrown size={15} />}
                            onClick={() => handleOpenPlanDialog(company)}
                          >
                            Gerenciar
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <TablePagination
            component="div"
            count={filteredCompanies.length}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[10, 25, 50]}
            labelRowsPerPage="Empresas por página:"
          />
        </Box>
      </DashboardCard>

      {/* Dialog de Gestão de Plano, Assinatura e Limites */}
      <Dialog
        open={Boolean(editingPlanCompany)}
        onClose={() => {
          if (!savingPlan) setEditingPlanCompany(null);
        }}
        maxWidth="sm"
        fullWidth
      >
        <Box component="form" onSubmit={handleSavePlan}>
          <DialogTitle fontWeight={800}>
            Plano e Assinatura — {editingPlanCompany?.name}
          </DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2.5} pt={0.5}>
              <Alert severity="info">
                Base estrutural de planos e limites por empresa. Deixe os campos
                de limite em branco para manter sem teto configurado.
              </Alert>

              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel id="edit-company-plan-label">Plano</InputLabel>
                    <Select
                      labelId="edit-company-plan-label"
                      label="Plano"
                      value={editPlan}
                      onChange={(e) =>
                        setEditPlan(e.target.value as CompanyPlan)
                      }
                    >
                      <MenuItem value="FREE">Free (Degustação)</MenuItem>
                      <MenuItem value="STARTER">Starter (Essencial)</MenuItem>
                      <MenuItem value="PRO">Pro (Completo)</MenuItem>
                      <MenuItem value="ENTERPRISE">
                        Enterprise (Sob medida)
                      </MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={6}>
                  <FormControl fullWidth size="small">
                    <InputLabel id="edit-company-subscription-label">
                      Status da Assinatura
                    </InputLabel>
                    <Select
                      labelId="edit-company-subscription-label"
                      label="Status da Assinatura"
                      value={editSubscriptionStatus}
                      onChange={(e) =>
                        setEditSubscriptionStatus(
                          e.target.value as SubscriptionStatus,
                        )
                      }
                    >
                      <MenuItem value="TRIAL">Trial (Avaliação)</MenuItem>
                      <MenuItem value="ACTIVE">Ativa</MenuItem>
                      <MenuItem value="PAST_DUE">Em atraso</MenuItem>
                      <MenuItem value="CANCELED">Cancelada</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} sm={4}>
                  <TextField
                    label="Validade / Renovação"
                    type="date"
                    fullWidth
                    size="small"
                    InputLabelProps={{ shrink: true }}
                    value={editPlanExpiresAt}
                    onChange={(e) => setEditPlanExpiresAt(e.target.value)}
                  />
                </Grid>

                <Grid item xs={12} sm={4}>
                  <TextField
                    label="Limite de Mesas"
                    type="number"
                    fullWidth
                    size="small"
                    placeholder="Ilimitado"
                    inputProps={{ min: 1, max: 10000 }}
                    value={editMaxTables}
                    onChange={(e) => setEditMaxTables(e.target.value)}
                    helperText={
                      editingPlanCompany
                        ? `Atual: ${editingPlanCompany.metrics.activeTablesCount} ativas`
                        : undefined
                    }
                  />
                </Grid>

                <Grid item xs={12} sm={4}>
                  <TextField
                    label="Limite de Usuários"
                    type="number"
                    fullWidth
                    size="small"
                    placeholder="Ilimitado"
                    inputProps={{ min: 1, max: 10000 }}
                    value={editMaxUsers}
                    onChange={(e) => setEditMaxUsers(e.target.value)}
                    helperText={
                      editingPlanCompany
                        ? `Atual: ${editingPlanCompany.metrics.activeUsersCount} ativos`
                        : undefined
                    }
                  />
                </Grid>
              </Grid>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setEditingPlanCompany(null)}
              disabled={savingPlan}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={savingPlan}
              startIcon={<IconCrown size={16} />}
            >
              {savingPlan ? 'Salvando...' : 'Salvar Plano'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      </Box>
    </PageContainer>
  );
};

export default Companies;
