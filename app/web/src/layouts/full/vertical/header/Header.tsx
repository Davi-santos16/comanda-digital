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
import { alpha, styled, Theme } from '@mui/material/styles';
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
import { getStoredAuthUser } from 'src/utils/axios';
import Profile from './Profile';
import RealtimeStatus from './RealtimeStatus';

const AppBarStyled = styled(AppBar)(({ theme }) => ({
  boxShadow: 'none',
  backgroundColor: alpha(
    theme.palette.background.paper,
    theme.palette.mode === 'dark' ? 0.88 : 0.92,
  ),
  borderBottom: `1px solid ${theme.palette.divider}`,
  justifyContent: 'center',
  backdropFilter: 'blur(8px)',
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
  const isOnOperationHub = location.pathname.startsWith('/empresa/operacao');
  const isDark = customizer.activeMode === 'dark';

  return (
    <AppBarStyled
      position="sticky"
      color="default"
      sx={{
        minHeight: { lg: customizer.TopbarHeight },
      }}
    >
      <ToolbarStyled sx={{ minHeight: { lg: customizer.TopbarHeight } }}>
        <Tooltip title={lgUp ? 'Recolher/expandir menu' : 'Abrir menu'}>
          <IconButton
            color="inherit"
            aria-label="menu"
            onClick={
              lgUp
                ? () => dispatch(toggleSidebar())
                : () => dispatch(toggleMobileSidebar())
            }
            sx={{ borderRadius: '10px' }}
          >
            <IconMenu2 size={20} stroke={1.75} />
          </IconButton>
        </Tooltip>

        <Box flexGrow={1} />

        <Stack spacing={1} direction="row" alignItems="center">
          {isAdmin ? (
            isOnOperationHub ? (
              <Button
                variant="outlined"
                size="small"
                startIcon={<IconChartBar size={17} />}
                onClick={() => navigate('/empresa/dashboard')}
                sx={{ fontWeight: 700 }}
              >
                Dashboard
              </Button>
            ) : (
              <Button
                variant="contained"
                size="small"
                startIcon={<IconDeviceDesktop size={17} />}
                onClick={() => navigate('/empresa/operacao')}
                sx={{ fontWeight: 700 }}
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
                borderRadius: '10px',
                border: (theme) => `1px solid ${theme.palette.divider}`,
                width: 40,
                height: 40,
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
