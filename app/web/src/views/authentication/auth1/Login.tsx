import { Box, Card, Grid, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import PageContainer from 'src/components/container/PageContainer';
import Logo from 'src/layouts/full/shared/logo/Logo';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import AuthLogin from '../authForms/AuthLogin';

const Login = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <PageContainer title="Login" description="Acesso ao sistema Comanda Digital">
      <Box
        sx={{
          position: 'relative',
          minHeight: '100vh',
          backgroundColor: theme.palette.background.default,
          px: 2,
          '&:before': {
            content: '""',
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background: isDark
              ? `radial-gradient(circle at 20% 20%, ${alpha(
                  theme.palette.primary.main,
                  0.18,
                )} 0%, transparent 45%), radial-gradient(circle at 80% 80%, ${alpha(
                  theme.palette.secondary.light,
                  0.22,
                )} 0%, transparent 45%)`
              : `radial-gradient(circle at 20% 20%, ${alpha(
                  theme.palette.primary.main,
                  0.14,
                )} 0%, transparent 48%), radial-gradient(circle at 80% 80%, ${alpha(
                  theme.palette.secondary.main,
                  0.06,
                )} 0%, transparent 45%), linear-gradient(180deg, ${
                  theme.palette.background.default
                } 0%, ${alpha(theme.palette.primary.light, 0.35)} 100%)`,
          },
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
                p: { xs: 3, sm: 4.5 },
                borderRadius: `${DESIGN_TOKENS.radius.base}px`,
                backgroundColor: theme.palette.background.paper,
                border: `1px solid ${theme.palette.divider}`,
                borderTop: `3px solid ${theme.palette.primary.main}`,
                boxShadow: theme.shadows[4],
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
