import { Box, Card, Grid, Typography, useTheme } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import Logo from 'src/layouts/full/shared/logo/Logo';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import AuthLogin from '../authForms/AuthLogin';

const Login = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <PageContainer title="Login | Tavola" description="Acesso ao sistema Tavola">
      <Box
        sx={{
          position: 'relative',
          minHeight: '100vh',
          backgroundColor: isDark ? theme.palette.background.default : '#E9ECEF',
          px: 2,
        }}
      >
        <Grid
          container
          spacing={0}
          justifyContent="center"
          alignItems="center"
          sx={{ minHeight: '100vh' }}
        >
          <Grid
            item
            xs={12}
            sm={10}
            md={6}
            lg={5}
            xl={4}
            display="flex"
            justifyContent="center"
            alignItems="center"
          >
            <Card
              elevation={0}
              sx={{
                position: 'relative',
                zIndex: 1,
                width: '100%',
                maxWidth: 440,
                p: { xs: 3, sm: 4 },
                borderRadius: `${DESIGN_TOKENS.radius.card}px`,
                backgroundColor: theme.palette.background.paper,
                border: `1px solid ${theme.palette.divider}`,
                borderTop: `3px solid ${theme.palette.primary.main}`,
                boxShadow: theme.shadows[2],
              }}
            >
              <Box
                display="flex"
                alignItems="center"
                justifyContent="center"
                mb={1.5}
              >
                <Logo />
              </Box>
              <AuthLogin
                subtext={
                  <Typography
                    variant="body2"
                    textAlign="center"
                    color="text.secondary"
                    mb={2.5}
                  >
                    Entre com suas credenciais para gerenciar o salão, a cozinha
                    e o caixa
                  </Typography>
                }
              />
            </Card>
          </Grid>
        </Grid>
      </Box>
    </PageContainer>
  );
};

export default Login;
