import { useEffect, useState } from 'react';
import { Box, Tooltip, Typography, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import { getStoredAuthUser } from 'src/utils/axios';
import {
  connectSocket,
  isSocketConnected,
  subscribeSocketConnection,
} from 'src/utils/socket';

const RealtimeStatus = () => {
  const theme = useTheme();
  const user = getStoredAuthUser();
  const isTenantUser = Boolean(user && user.role !== 'MASTER');

  const [isConnected, setIsConnected] = useState<boolean>(() =>
    isSocketConnected(),
  );

  useEffect(() => {
    if (!isTenantUser) {
      return undefined;
    }

    const unsubscribe = subscribeSocketConnection(setIsConnected);
    connectSocket();

    return unsubscribe;
  }, [isTenantUser]);

  if (!isTenantUser) {
    return null;
  }

  const isDark = theme.palette.mode === 'dark';
  const accentColor = isConnected
    ? theme.palette.operational.tableFree
    : theme.palette.operational.tableOccupied;

  const tooltipTitle = isConnected
    ? 'Sincronização em tempo real ativa'
    : 'Atualizações automáticas pausadas';

  return (
    <Tooltip title={tooltipTitle}>
      <Box
        role="status"
        aria-live="polite"
        aria-label={isConnected ? 'Ao vivo' : 'Reconectando…'}
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 1,
          height: 36,
          px: { xs: 1.25, sm: 1.5 },
          borderRadius: `${DESIGN_TOKENS.radius.button}px`,
          border: `1px solid ${alpha(accentColor, isDark ? 0.38 : 0.32)}`,
          bgcolor: alpha(accentColor, isDark ? 0.14 : 0.08),
          userSelect: 'none',
        }}
      >
        <Box
          component="span"
          sx={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            flexShrink: 0,
            bgcolor: accentColor,
          }}
        />
        <Typography
          component="span"
          variant="caption"
          sx={{
            display: { xs: 'none', sm: 'inline' },
            fontWeight: 600,
            lineHeight: 1,
            color: accentColor,
            whiteSpace: 'nowrap',
          }}
        >
          {isConnected ? 'Ao vivo' : 'Reconectando…'}
        </Typography>
      </Box>
    </Tooltip>
  );
};

export default RealtimeStatus;
