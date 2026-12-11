import { alpha, Theme, ThemeOptions } from '@mui/material/styles';

export interface OperationalPalette {
  tableFree: string;
  tableOccupied: string;
  tableClosing: string;
  orderPending: string;
  orderPreparing: string;
  orderReady: string;
  counterTab: string;
  takeoutTab: string;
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
    name: 'Tavola',
    primaryLight: '#0D6EFD',
    primaryLightHover: '#0B5ED7',
    primaryLightSoft: '#E7F1FF',
    primaryDark: '#3D8BFD',
    primaryDarkHover: '#0D6EFD',
    secondaryLight: '#6C757D',
    secondaryLightHover: '#5C636A',
    secondaryLightSoft: '#E9ECEF',
    secondaryDark: '#ADB5BD',
    secondaryDarkHover: '#6C757D',
  },
  surface: {
    lightCanvas: '#F4F6F9',
    lightPaper: '#FFFFFF',
    lightSubtle: '#F8F9FA',
    lightDivider: '#DEE2E6',
    lightInputBorder: '#CED4DA',
    darkCanvas: '#1A1D20',
    darkPaper: '#212529',
    darkSubtle: '#2B3035',
    darkDivider: '#343A40',
    darkInputBorder: '#495057',
  },
  sidebar: {
    bg: '#343A40',
    bgDarker: '#2B3035',
    border: '#2B3035',
    divider: 'rgba(255, 255, 255, 0.1)',
    text: '#C2C7D0',
    textMuted: '#8B95A1',
    textActive: '#FFFFFF',
    brandAccent: '#6EA8FE',
    hoverBg: 'rgba(255, 255, 255, 0.08)',
    activeBg: '#0D6EFD',
    activeHoverBg: '#0B5ED7',
  },
  radius: {
    base: 4,
    button: 6,
    input: 6,
    chip: 4,
    card: 6,
    dialog: 8,
  },
  transition: {
    fast: '150ms ease-in-out',
    normal: '200ms ease-in-out',
  },
} as const;

export const LIGHT_OPERATIONAL_PALETTE: OperationalPalette = {
  tableFree: '#198754',
  tableOccupied: '#C67F00',
  tableClosing: '#DC3545',
  orderPending: '#C67F00',
  orderPreparing: '#0D6EFD',
  orderReady: '#198754',
  counterTab: '#495057',
  takeoutTab: '#6F42C1',
  paymentPix: '#198754',
  paymentCard: '#0D6EFD',
  paymentCash: '#6C757D',
  neutralMuted: '#6C757D',
};

export const DARK_OPERATIONAL_PALETTE: OperationalPalette = {
  tableFree: '#47C186',
  tableOccupied: '#FFCA2C',
  tableClosing: '#EA868F',
  orderPending: '#FFCA2C',
  orderPreparing: '#6EA8FE',
  orderReady: '#47C186',
  counterTab: '#ADB5BD',
  takeoutTab: '#A98EDA',
  paymentPix: '#47C186',
  paymentCard: '#6EA8FE',
  paymentCash: '#CED4DA',
  neutralMuted: '#ADB5BD',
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
    backgroundColor: alpha(accentColor, isDark ? 0.14 : 0.06),
    activeBackgroundColor: alpha(accentColor, isDark ? 0.22 : 0.12),
    borderColor: alpha(accentColor, isDark ? 0.36 : 0.3),
  };
}
