import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { IconBuildingStore } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import axiosServices from 'src/utils/axios';

export interface CompanyItem {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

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
                {companies.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      <Typography color="textSecondary" py={2}>
                        Nenhuma empresa cadastrada.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  companies.map((company) => (
                    <TableRow key={company.id}>
                      <TableCell>
                        <Typography fontWeight={600}>{company.name}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          color="primary"
                          variant="outlined"
                          label={company.slug}
                        />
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
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default Companies;
