import { Box, Chip, Stack, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';
import { getStoredAuthUser, UserRole } from 'src/utils/axios';

const ROLE_WORKSPACE_INFO: Record<
  UserRole,
  { title: string; subtitle: string; badge: string }
> = {
  ADMIN: {
    title: 'Painel Administrativo',
    subtitle: 'Gerencie produtos, categorias, mesas e usuários da loja.',
    badge: 'Administrador',
  },
  WAITER: {
    title: 'Área do Garçom',
    subtitle: 'Selecione uma mesa para abrir comanda e lançar pedidos.',
    badge: 'Garçom',
  },
  KITCHEN: {
    title: 'Fila da Cozinha (KDS)',
    subtitle: 'Acompanhe os pedidos por ordem de chegada e atualize o preparo.',
    badge: 'Cozinha',
  },
  CASHIER: {
    title: 'Frente de Caixa',
    subtitle: 'Confira comandas em fechamento e registre pagamentos.',
    badge: 'Caixa',
  },
};

const Home = () => {
  const user = getStoredAuthUser();
  const roleInfo = user ? ROLE_WORKSPACE_INFO[user.role] : ROLE_WORKSPACE_INFO.WAITER;

  return (
    <PageContainer
      title={`${roleInfo.title} | Comanda Digital`}
      description="Sistema de Comanda Digital"
    >
      <DashboardCard title={roleInfo.title} subtitle={roleInfo.subtitle}>
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" mb={2}>
            <Typography variant="h6">
              Olá, {user?.name || 'Usuário'}!
            </Typography>
            <Chip size="small" color="primary" label={roleInfo.badge} />
          </Stack>
          <Typography variant="body1" color="textSecondary">
            Você está autenticado na área exclusiva de <strong>{roleInfo.badge}</strong>.
          </Typography>
        </Box>
      </DashboardCard>
    </PageContainer>
  );
};

export default Home;
