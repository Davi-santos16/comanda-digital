import { Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from 'src/components/shared/DashboardCard';

const Home = () => {
  return (
    <PageContainer title="Comanda Digital" description="Sistema de Comanda Digital">
      <DashboardCard title="Início">
        <Typography variant="body1" color="textSecondary">
          Bem-vindo ao projeto Comanda Digital. Estrutura inicial pronta para desenvolvimento.
        </Typography>
      </DashboardCard>
    </PageContainer>
  );
};

export default Home;
