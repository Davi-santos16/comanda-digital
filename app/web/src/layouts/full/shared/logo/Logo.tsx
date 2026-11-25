import { FC } from 'react';
import { Box, Stack, Typography, useTheme } from '@mui/material';
import { Link } from 'react-router-dom';

interface LogoProps {
  collapsed?: boolean;
}

const Logo: FC<LogoProps> = ({ collapsed = false }) => {
  const theme = useTheme();
  const badgeBg = theme.palette.primary.main;
  const badgeFg = theme.palette.primary.contrastText;

  return (
    <Box
      component={Link}
      to="/"
      aria-label="Comanda Digital"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1.5,
        minHeight: 64,
        maxWidth: '100%',
        textDecoration: 'none',
        color: 'inherit',
        overflow: 'hidden',
      }}
    >
      <Box
        component="svg"
        width={38}
        height={38}
        viewBox="0 0 38 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        sx={{ flexShrink: 0, display: 'block' }}
      >
        <rect x="1" y="1" width="36" height="36" rx="10" fill={badgeBg} />
        <circle cx="19" cy="11.5" r="1.75" fill={badgeFg} />
        <path
          d="M9.5 23.5C9.5 17.5 13.75 13.5 19 13.5C24.25 13.5 28.5 17.5 28.5 23.5"
          stroke={badgeFg}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M14.2 18.4C15.3 16.9 17 16.1 19 16.1"
          stroke={badgeFg}
          strokeWidth="1.9"
          strokeLinecap="round"
          opacity="0.85"
        />
        <path
          d="M7.5 26.2H30.5"
          stroke={badgeFg}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </Box>

      {!collapsed ? (
        <Stack spacing={0.15} sx={{ minWidth: 0 }}>
          <Typography
            component="span"
            sx={{
              fontWeight: 800,
              fontSize: '1.0625rem',
              lineHeight: 1.1,
              letterSpacing: '-0.025em',
              color: theme.palette.text.primary,
              whiteSpace: 'nowrap',
            }}
          >
            Comanda{' '}
            <Box
              component="span"
              sx={{
                color: theme.palette.primary.main,
              }}
            >
              Digital
            </Box>
          </Typography>
          <Typography
            component="span"
            sx={{
              fontWeight: 600,
              fontSize: '0.65rem',
              lineHeight: 1.2,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              color: theme.palette.text.secondary,
              whiteSpace: 'nowrap',
            }}
          >
            Gestão Gastronômica
          </Typography>
        </Stack>
      ) : null}
    </Box>
  );
};

export default Logo;
