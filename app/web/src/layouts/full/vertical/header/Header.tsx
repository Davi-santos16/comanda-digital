import {
  IconButton,
  Box,
  AppBar,
  useMediaQuery,
  Toolbar,
  styled,
  Stack,
  Button,
} from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch, AppState } from 'src/store/Store';
import {
  toggleSidebar,
  toggleMobileSidebar,
  setDarkMode,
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

const Header = () => {
  const lgUp = useMediaQuery((theme: any) => theme.breakpoints.up('lg'));
  const customizer = useSelector((state: AppState) => state.customizer);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredAuthUser();
  const isAdmin = user?.role === 'ADMIN';
  const isOnOperationHub = location.pathname.startsWith('/empresa/operacao');

  const AppBarStyled = styled(AppBar)(({ theme }) => ({
    boxShadow: 'none',
    background: theme.palette.background.paper,
    justifyContent: 'center',
    backdropFilter: 'blur(4px)',
    [theme.breakpoints.up('lg')]: {
      minHeight: customizer.TopbarHeight,
    },
  }));

  const ToolbarStyled = styled(Toolbar)(({ theme }) => ({
    width: '100%',
    color: theme.palette.text.secondary,
  }));

  return (
    <AppBarStyled position="sticky" color="default">
      <ToolbarStyled>
        <IconButton
          color="inherit"
          aria-label="menu"
          onClick={lgUp ? () => dispatch(toggleSidebar()) : () => dispatch(toggleMobileSidebar())}
        >
          <IconMenu2 size="20" />
        </IconButton>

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

          <IconButton
            size="large"
            color="inherit"
            onClick={() =>
              dispatch(setDarkMode(customizer.activeMode === 'light' ? 'dark' : 'light'))
            }
          >
            {customizer.activeMode === 'light' ? (
              <IconMoon size="21" stroke="1.5" />
            ) : (
              <IconSun size="21" stroke="1.5" />
            )}
          </IconButton>
          <Profile />
        </Stack>
      </ToolbarStyled>
    </AppBarStyled>
  );
};

export default Header;
