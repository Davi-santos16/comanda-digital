import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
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
  IconExternalLink,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import TableFilterBar from 'src/components/shared/TableFilterBar';
import { useClientTablePagination } from 'src/hooks/useClientTablePagination';
import axiosServices from 'src/utils/axios';

export interface CompanyItem {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

type CompanyStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

function formatSlug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const Companies = () => {
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] =
    useState<CompanyStatusFilter>('ALL');

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchCompanies = useCallback(async () => {
    try {
      const response = await axiosServices.get<CompanyItem[]>('/companies');
      setCompanies(response.data);
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao carregar empresas.');
    }
  }, []);

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);

  const handleNameChange = (newName: string) => {
    setName(newName);
    if (!slugManuallyEdited) {
      setSlug(formatSlug(newName));
    }
  };

  const handleCopySlug = async (companySlug: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(companySlug);
    setSuccessMessage(`Código "${companySlug}" copiado para a área de transferência!`);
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
    setLoading(true);

    try {
      await axiosServices.post('/companies', {
        name: name.trim(),
        slug: slug.trim(),
        ...(adminName.trim() ? { adminName: adminName.trim() } : {}),
        ...(adminEmail.trim() ? { adminEmail: adminEmail.trim() } : {}),
        ...(adminPassword ? { adminPassword } : {}),
      });

      setName('');
      setSlug('');
      setSlugManuallyEdited(false);
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      setSuccessMessage('Empresa cadastrada com sucesso!');
      await fetchCompanies();
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(apiError?.message || 'Erro ao cadastrar empresa.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleCompanyStatus = async (company: CompanyItem) => {
    setErrorMessage(null);
    try {
      const response = await axiosServices.patch<CompanyItem>(
        `/companies/${company.id}/status`,
        {
          active: !company.active,
        },
      );
      setCompanies((prev) =>
        prev.map((item) => (item.id === company.id ? response.data : item)),
      );
    } catch (err) {
      const apiError = err as { message?: string };
      setErrorMessage(
        apiError?.message || 'Erro ao alterar status da empresa.',
      );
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
      if (!normalizedQuery) return true;

      return (
        company.name.toLowerCase().includes(normalizedQuery) ||
        company.slug.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [companies, searchQuery, statusFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || statusFilter !== 'ALL';

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
  };

  const {
    page,
    rowsPerPage,
    paginatedItems,
    handleChangePage,
    handleChangeRowsPerPage,
  } = useClientTablePagination(filteredCompanies, {
    initialRowsPerPage: 10,
    resetDeps: [searchQuery, statusFilter],
  });

  return (
    <PageContainer
      title="Empresas | Admin Master"
      description="Cadastro e Gerenciamento de Empresas"
    >
      <DashboardCard
        title="Empresas Cadastradas (Admin Master)"
        subtitle="Cadastre novas empresas, defina o Código (Slug) usado no login por PIN e crie o acesso do Administrador da empresa"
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

          <Box component="form" onSubmit={handleCreateCompany} mb={4}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} sm={3}>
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
              <Grid item xs={12} sm={2}>
                <TextField
                  label="Código / Slug (Login PIN)"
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
              <Grid item xs={12} sm={2}>
                <TextField
                  label="Nome do Admin (Opcional)"
                  fullWidth
                  size="small"
                  placeholder="Ex: João Silva"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={3}>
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
              <Grid item xs={12} sm={2}>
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
              <Grid item xs={12}>
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  startIcon={<IconBuildingStore size={18} />}
                  disabled={loading}
                >
                  Cadastrar Empresa
                </Button>
              </Grid>
            </Grid>
          </Box>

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
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 155 } }}>
              <InputLabel id="companies-status-filter-label">
                Status
              </InputLabel>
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
          </TableFilterBar>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Empresa</TableCell>
                  <TableCell>Código / Slug (PIN)</TableCell>
                  <TableCell>Criada em</TableCell>
                  <TableCell align="center">Ativa</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhuma empresa encontrada.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedItems.map((company) => (
                    <TableRow key={company.id}>
                      <TableCell>
                        <Typography fontWeight={600}>{company.name}</Typography>
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Chip
                            size="small"
                            color="primary"
                            variant="outlined"
                            label={company.slug}
                          />
                          <Tooltip title="Copiar código da empresa">
                            <IconButton
                              size="small"
                              onClick={() => handleCopySlug(company.slug)}
                            >
                              <IconCopy size={16} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Copiar link direto de login por PIN da equipe">
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={() =>
                                handleCopyPinLoginLink(company.slug)
                              }
                            >
                              <IconExternalLink size={16} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        {new Date(company.createdAt).toLocaleDateString(
                          'pt-BR',
                        )}
                      </TableCell>
                      <TableCell align="center">
                        <Switch
                          checked={company.active}
                          color="success"
                          onChange={() => handleToggleCompanyStatus(company)}
                        />
                      </TableCell>
                    </TableRow>
                  ))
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
    </PageContainer>
  );
};

export default Companies;
