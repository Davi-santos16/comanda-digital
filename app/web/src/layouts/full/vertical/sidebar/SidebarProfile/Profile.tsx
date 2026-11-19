import { Box, Avatar, Typography, IconButton, Tooltip, useMediaQuery } from '@mui/material';
import { useSelector, AppState } from 'src/store/Store';
import img1 from 'src/assets/images/profile/user-1.jpg';
import { IconPower } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { clearAuthSession, getStoredAuthUser } from 'src/utils/axios';

export const Profile = () => {
  const navigate = useNavigate();
  const customizer = useSelector((state: AppState) => state.customizer);
  const lgUp = useMediaQuery((theme: any) => theme.breakpoints.up('lg'));
  const hideMenu = lgUp ? customizer.isCollapse && !customizer.isSidebarHover : '';
  const user = getStoredAuthUser();

  const handleLogout = () => {
    clearAuthSession();
    navigate('/auth/login', { replace: true });
  };

  return (
    <Box
      display={'flex'}
      alignItems="center"
      gap={2}
      sx={{ m: 3, p: 2, bgcolor: 'secondary.light' }}
    >
      {!hideMenu ? (
        <>
          <Avatar alt={user?.name || 'Usuário'} src={img1} />

          <Box>
            <Typography variant="h6">{user?.name || 'Usuário'}</Typography>
            <Typography variant="caption">Comanda Digital</Typography>
          </Box>
          <Box sx={{ ml: 'auto' }}>
            <Tooltip title="Sair" placement="top">
              <IconButton
                color="primary"
                onClick={handleLogout}
                aria-label="sair"
                size="small"
              >
                <IconPower size="20" />
              </IconButton>
            </Tooltip>
          </Box>
        </>
      ) : null}
    </Box>
  );
};
