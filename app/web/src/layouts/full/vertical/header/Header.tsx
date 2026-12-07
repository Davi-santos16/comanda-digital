import {
  AppBar,
  Box,
  Button,
  IconButton,
  Stack,
  Toolbar,
  Tooltip,
  useMediaQuery,
} from '@mui/material';
import { styled, Theme } from '@mui/material/styles';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppState, useDispatch, useSelector } from 'src/store/Store';
import {
  setDarkMode,
  toggleMobileSidebar,
  toggleSidebar,
} from 'src/store/customizer/CustomizerSlice';
import {
  IconChartBar,
  IconDeviceDesktop,
  IconMenu2,
  IconMoon,
  IconSun,
} from '@tabler/icons-react';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import { getStoredAuthUser } from 'src/utils/axios';
import Logo from '../../shared/logo/Logo';
import Profile from './Profile';
import RealtimeStatus from './RealtimeStatus';

const AppBarStyled = styled(AppBar)(({ theme }) => ({
  boxShadow: theme.shadows[1],
  backgroundColor: theme.palette.background.paper,
  borderBottom: `1px solid ${theme.palette.divider}`,
  justifyContent: 'center',
}));

const ToolbarStyled = styled(Toolbar)(({ theme }) => ({
  width: '100%',
  color: theme.palette.text.secondary,
}));

const Header = () => {
  const lgUp = useMediaQuery((theme: Theme) => theme.breakpoints.up('lg'));
  const customizer = useSelector((state: AppState) => state.customizer);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredAuthUser();
  const isAdmin = user?.role === 'ADMIN';
  const isWaiter = user?.role === 'WAITER';
  const isOnOperationHub = location.pathname.startsWith('/empresa/operacao');
  const isDark = customizer.activeMode === 'dark';

  return (
    <AppBarStyled
      position="sticky"
      color="default"
      sx={{
        minHeight: isWaiter ? { xs: 56, sm: 56 } : { lg: customizer.TopbarHeight },
        ...(isWaiter && { boxShadow: 'none' }),
      }}
    >
      <ToolbarStyled
        sx={{
          minHeight: isWaiter ? { xs: 56, sm: 56 } : { lg: customizer.TopbarHeight },
          px: isWaiter ? { xs: 1.5, sm: 2.5 } : undefined,
        }}
      >
        {isWaiter ? (
          <Box sx={{ '& a': { minHeight: 48 } }}>
            <Logo />
          </Box>
        ) : (
          <Tooltip title={lgUp ? 'Recolher/expandir menu' : 'Abrir menu'}>
            <IconButton
              color="inherit"
              aria-label="menu"
              onClick={
                lgUp
                  ? () => dispatch(toggleSidebar())
                  : () => dispatch(toggleMobileSidebar())
              }
              sx={{ borderRadius: `${DESIGN_TOKENS.radius.button}px` }}
            >
              <IconMenu2 size={20} stroke={1.75} />
            </IconButton>
          </Tooltip>
        )}

        <Box flexGrow={1} />

        <Stack spacing={1} direction="row" alignItems="center">
          {isAdmin ? (
            isOnOperationHub ? (
              <Button
                variant="outlined"
                size="small"
                startIcon={<IconChartBar size={17} />}
                onClick={() => navigate('/empresa/dashboard')}
                sx={{ fontWeight: 600 }}
              >
                Dashboard
              </Button>
            ) : (
              <Button
                variant="contained"
                size="small"
                startIcon={<IconDeviceDesktop size={17} />}
                onClick={() => navigate('/empresa/operacao')}
                sx={{ fontWeight: 600 }}
              >
                Central Operacional
              </Button>
            )
          ) : null}

          <RealtimeStatus />

          <Tooltip
            title={
              isDark ? 'Alternar para modo claro' : 'Alternar para modo escuro'
            }
          >
            <IconButton
              size="large"
              color="inherit"
              aria-label={
                isDark
                  ? 'Alternar para modo claro'
                  : 'Alternar para modo escuro'
              }
              onClick={() => dispatch(setDarkMode(isDark ? 'light' : 'dark'))}
              sx={{
                borderRadius: `${DESIGN_TOKENS.radius.button}px`,
                border: (theme) => `1px solid ${theme.palette.divider}`,
                width: 38,
                height: 38,
              }}
            >
              {isDark ? (
                <IconSun size={20} stroke={1.75} />
              ) : (
                <IconMoon size={20} stroke={1.75} />
              )}
            </IconButton>
          </Tooltip>
          <Profile />
        </Stack>
      </ToolbarStyled>
    </AppBarStyled>
  );
};

export default Header;
