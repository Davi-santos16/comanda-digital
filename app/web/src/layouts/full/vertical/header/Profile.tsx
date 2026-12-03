import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Menu,
  Avatar,
  Typography,
  Divider,
  Button,
  IconButton,
  Stack,
} from '@mui/material';
import { IconUser } from '@tabler/icons-react';
import {
  clearAuthSession,
  getStoredAuthUser,
  UserRole,
} from 'src/utils/axios';

const ROLE_NAMES: Record<UserRole, string> = {
  MASTER: 'Admin Master',
  ADMIN: 'Admin da Empresa',
  WAITER: 'Garçom',
  KITCHEN: 'Cozinha',
  CASHIER: 'Caixa',
};

function getUserInitials(name?: string | null): string {
  if (!name?.trim()) return '';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const Profile = () => {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const user = getStoredAuthUser();
  const initials = getUserInitials(user?.name);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    clearAuthSession();
    setAnchorEl(null);
    navigate('/auth/login', { replace: true });
  };

  return (
    <Box>
      <IconButton
        size="large"
        aria-label="perfil do usuário"
        color="inherit"
        aria-controls="profile-menu"
        aria-haspopup="true"
        sx={{
          ...(typeof anchorEl === 'object' && {
            color: 'primary.main',
          }),
        }}
        onClick={handleClick}
      >
        <Avatar
          alt={user?.name || 'Usuário'}
          sx={{
            width: 34,
            height: 34,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            fontSize: '0.8rem',
            fontWeight: 600,
          }}
        >
          {initials || <IconUser size={18} stroke={1.75} />}
        </Avatar>
      </IconButton>
      <Menu
        id="profile-menu"
        anchorEl={anchorEl}
        keepMounted
        open={Boolean(anchorEl)}
        onClose={handleClose}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        sx={{
          '& .MuiMenu-paper': {
            width: '260px',
            p: 3,
          },
        }}
      >
        <Typography variant="h6">Meu Perfil</Typography>
        <Stack direction="row" py={2} spacing={2} alignItems="center">
          <Avatar
            alt={user?.name || 'Usuário'}
            sx={{
              width: 44,
              height: 44,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              fontSize: '0.95rem',
              fontWeight: 600,
            }}
          >
            {initials || <IconUser size={22} stroke={1.75} />}
          </Avatar>
          <Box>
            <Typography
              variant="subtitle2"
              color="textPrimary"
              fontWeight={600}
            >
              {user?.name || 'Usuário'}
            </Typography>
            <Typography variant="caption" color="textSecondary">
              {user ? ROLE_NAMES[user.role] : 'Tavola'}
            </Typography>
          </Box>
        </Stack>
        <Divider sx={{ mb: 2 }} />
        <Button
          variant="outlined"
          color="primary"
          fullWidth
          onClick={handleLogout}
        >
          Sair
        </Button>
      </Menu>
    </Box>
  );
};

export default Profile;
