import {
  Avatar,
  Box,
  IconButton,
  Theme,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useSelector, AppState } from 'src/store/Store';
import img1 from 'src/assets/images/profile/user-1.jpg';
import { IconPower } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import { clearAuthSession, getStoredAuthUser } from 'src/utils/axios';

export const Profile = () => {
  const navigate = useNavigate();
  const customizer = useSelector((state: AppState) => state.customizer);
  const lgUp = useMediaQuery((theme: Theme) => theme.breakpoints.up('lg'));
  const hideMenu = lgUp ? customizer.isCollapse && !customizer.isSidebarHover : false;
  const user = getStoredAuthUser();

  const handleLogout = () => {
    clearAuthSession();
    navigate('/auth/login', { replace: true });
  };

  if (hideMenu) {
    return null;
  }

  return (
    <Box
      display="flex"
      alignItems="center"
      gap={1.5}
      sx={{
        m: 2,
        p: 1.5,
        borderRadius: `${DESIGN_TOKENS.radius.card}px`,
        bgcolor: DESIGN_TOKENS.sidebar.bgDarker,
        border: `1px solid ${DESIGN_TOKENS.sidebar.divider}`,
      }}
    >
      <Avatar
        alt={user?.name || 'Usuário'}
        src={img1}
        sx={{ width: 36, height: 36 }}
      />

      <Box sx={{ minWidth: 0 }}>
        <Typography
          variant="subtitle2"
          noWrap
          sx={{ color: DESIGN_TOKENS.sidebar.textActive, fontWeight: 600 }}
        >
          {user?.name || 'Usuário'}
        </Typography>
        <Typography
          variant="caption"
          noWrap
          sx={{ color: DESIGN_TOKENS.sidebar.textMuted, display: 'block' }}
        >
          Comanda Digital
        </Typography>
      </Box>
      <Box sx={{ ml: 'auto', flexShrink: 0 }}>
        <Tooltip title="Sair" placement="top">
          <IconButton
            onClick={handleLogout}
            aria-label="sair"
            size="small"
            sx={{
              color: DESIGN_TOKENS.sidebar.text,
              '&:hover': {
                color: DESIGN_TOKENS.sidebar.textActive,
                bgcolor: DESIGN_TOKENS.sidebar.hoverBg,
              },
            }}
          >
            <IconPower size="18" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
};
