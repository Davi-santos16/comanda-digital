import type { ThemeOptions } from '@mui/material/styles';
import {
  DARK_OPERATIONAL_PALETTE,
  DESIGN_TOKENS,
  LIGHT_OPERATIONAL_PALETTE,
} from './tokens';

const baselightTheme: ThemeOptions = {
  direction: 'ltr',
  palette: {
    mode: 'light',
    primary: {
      main: DESIGN_TOKENS.brand.primaryLight,
      light: DESIGN_TOKENS.brand.primaryLightSoft,
      dark: DESIGN_TOKENS.brand.primaryLightHover,
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: DESIGN_TOKENS.brand.secondaryLight,
      light: DESIGN_TOKENS.brand.secondaryLightSoft,
      dark: DESIGN_TOKENS.brand.secondaryLightHover,
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#15803D',
      light: '#DCFCE7',
      dark: '#166534',
      contrastText: '#FFFFFF',
    },
    info: {
      main: '#0284C7',
      light: '#E0F2FE',
      dark: '#0369A1',
      contrastText: '#FFFFFF',
    },
    error: {
      main: '#DC2626',
      light: '#FEE2E2',
      dark: '#B91C1C',
      contrastText: '#FFFFFF',
    },
    warning: {
      main: '#D97706',
      light: '#FEF3C7',
      dark: '#B45309',
      contrastText: '#FFFFFF',
    },
    grey: {
      50: '#FAF8F5',
      100: '#F4EFE6',
      200: '#E7E2DA',
      300: '#D6CFC4',
      400: '#64748B',
      500: '#475569',
      600: '#0F172A',
    },
    text: {
      primary: '#0F172A',
      secondary: '#475569',
    },
    action: {
      disabledBackground: 'rgba(15, 23, 42, 0.12)',
      hoverOpacity: 0.06,
      hover: '#F4EFE6',
    },
    divider: DESIGN_TOKENS.surface.lightDivider,
    background: {
      default: DESIGN_TOKENS.surface.lightCanvas,
      paper: DESIGN_TOKENS.surface.lightPaper,
    },
    operational: LIGHT_OPERATIONAL_PALETTE,
  },
};

const baseDarkTheme: ThemeOptions = {
  direction: 'ltr',
  palette: {
    mode: 'dark',
    primary: {
      main: DESIGN_TOKENS.brand.primaryDark,
      light: 'rgba(251, 146, 60, 0.16)',
      dark: DESIGN_TOKENS.brand.primaryDarkHover,
      contrastText: '#0F172A',
    },
    secondary: {
      main: '#334155',
      light: 'rgba(148, 163, 184, 0.16)',
      dark: '#1E293B',
      contrastText: '#F8FAFC',
    },
    success: {
      main: '#22C55E',
      light: 'rgba(34, 197, 94, 0.16)',
      dark: '#16A34A',
      contrastText: '#052E16',
    },
    info: {
      main: '#38BDF8',
      light: 'rgba(56, 189, 248, 0.16)',
      dark: '#0284C7',
      contrastText: '#082F49',
    },
    error: {
      main: '#F87171',
      light: 'rgba(248, 113, 113, 0.16)',
      dark: '#DC2626',
      contrastText: '#450A0A',
    },
    warning: {
      main: '#FBBF24',
      light: 'rgba(251, 191, 36, 0.16)',
      dark: '#D97706',
      contrastText: '#451A03',
    },
    grey: {
      50: '#1E293B',
      100: '#1E293B',
      200: '#334155',
      300: '#475569',
      400: '#94A3B8',
      500: '#CBD5E1',
      600: '#F8FAFC',
    },
    text: {
      primary: '#F8FAFC',
      secondary: '#94A3B8',
    },
    action: {
      disabledBackground: 'rgba(148, 163, 184, 0.14)',
      hoverOpacity: 0.08,
      hover: '#1E293B',
    },
    divider: DESIGN_TOKENS.surface.darkDivider,
    background: {
      default: DESIGN_TOKENS.surface.darkCanvas,
      paper: DESIGN_TOKENS.surface.darkPaper,
    },
    operational: DARK_OPERATIONAL_PALETTE,
  },
};

export { baseDarkTheme, baselightTheme };
