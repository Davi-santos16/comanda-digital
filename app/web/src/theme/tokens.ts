import { alpha, Theme, ThemeOptions } from '@mui/material/styles';

export interface OperationalPalette {
  tableFree: string;
  tableOccupied: string;
  tableClosing: string;
  orderPending: string;
  orderPreparing: string;
  orderReady: string;
  counterTab: string;
  paymentPix: string;
  paymentCard: string;
  paymentCash: string;
  neutralMuted: string;
}

declare module '@mui/material/styles' {
  interface Palette {
    operational: OperationalPalette;
  }

  interface PaletteOptions {
    operational?: Partial<OperationalPalette>;
  }
}

export interface NamedThemeOption extends ThemeOptions {
  name: string;
}

export const DESIGN_TOKENS = {
  brand: {
    name: 'Comanda Digital',
    primaryLight: '#EA580C',
    primaryLightHover: '#C2410C',
    primaryLightSoft: '#FFEDD5',
    primaryDark: '#FB923C',
    primaryDarkHover: '#EA580C',
    secondaryLight: '#0F172A',
    secondaryLightHover: '#020617',
    secondaryLightSoft: '#E2E8F0',
    secondaryDark: '#38BDF8',
    secondaryDarkHover: '#0EA5E9',
  },
  surface: {
    lightCanvas: '#FAF8F5',
    lightPaper: '#FFFFFF',
    lightSubtle: '#F4EFE6',
    lightDivider: '#E7E2DA',
    darkCanvas: '#0B1120',
    darkPaper: '#111827',
    darkSubtle: '#1E293B',
    darkDivider: '#1F2937',
  },
  radius: {
    base: 12,
    button: 10,
    input: 10,
    chip: 8,
    card: 12,
    dialog: 14,
  },
  transition: {
    fast: '150ms cubic-bezier(0.4, 0, 0.2, 1)',
    normal: '220ms cubic-bezier(0.4, 0, 0.2, 1)',
  },
} as const;

export const LIGHT_OPERATIONAL_PALETTE: OperationalPalette = {
  tableFree: '#15803D',
  tableOccupied: '#D97706',
  tableClosing: '#DC2626',
  orderPending: '#D97706',
  orderPreparing: '#0284C7',
  orderReady: '#15803D',
  counterTab: '#7C3AED',
  paymentPix: '#0D9488',
  paymentCard: '#2563EB',
  paymentCash: '#D97706',
  neutralMuted: '#64748B',
};

export const DARK_OPERATIONAL_PALETTE: OperationalPalette = {
  tableFree: '#4ADE80',
  tableOccupied: '#FBBF24',
  tableClosing: '#F87171',
  orderPending: '#FBBF24',
  orderPreparing: '#38BDF8',
  orderReady: '#4ADE80',
  counterTab: '#A78BFA',
  paymentPix: '#2DD4BF',
  paymentCard: '#60A5FA',
  paymentCash: '#FBBF24',
  neutralMuted: '#94A3B8',
};

export interface StatusSurfaceStyle {
  accentColor: string;
  backgroundColor: string;
  activeBackgroundColor: string;
  borderColor: string;
}

export function getStatusSurfaceStyle(
  theme: Theme,
  accentColor: string,
): StatusSurfaceStyle {
  const isDark = theme.palette.mode === 'dark';

  return {
    accentColor,
    backgroundColor: alpha(accentColor, isDark ? 0.13 : 0.06),
    activeBackgroundColor: alpha(accentColor, isDark ? 0.22 : 0.12),
    borderColor: alpha(accentColor, isDark ? 0.35 : 0.26),
  };
}
