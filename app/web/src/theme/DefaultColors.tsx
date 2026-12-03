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
      main: '#198754',
      light: '#D1E7DD',
      dark: '#0F5132',
      contrastText: '#FFFFFF',
    },
    info: {
      main: '#0AA2C0',
      light: '#CFF4FC',
      dark: '#055160',
      contrastText: '#FFFFFF',
    },
    error: {
      main: '#DC3545',
      light: '#F8D7DA',
      dark: '#842029',
      contrastText: '#FFFFFF',
    },
    warning: {
      main: '#C67F00',
      light: '#FFF3CD',
      dark: '#664D03',
      contrastText: '#FFFFFF',
    },
    grey: {
      50: '#F8F9FA',
      100: '#E9ECEF',
      200: '#DEE2E6',
      300: '#CED4DA',
      400: '#ADB5BD',
      500: '#6C757D',
      600: '#495057',
      700: '#343A40',
      800: '#212529',
    },
    text: {
      primary: '#212529',
      secondary: '#6C757D',
    },
    action: {
      disabledBackground: 'rgba(33, 37, 41, 0.12)',
      hoverOpacity: 0.05,
      hover: '#E9ECEF',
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
      light: 'rgba(61, 139, 253, 0.18)',
      dark: DESIGN_TOKENS.brand.primaryDarkHover,
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#6C757D',
      light: 'rgba(173, 181, 189, 0.16)',
      dark: '#5C636A',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#2EA068',
      light: 'rgba(25, 135, 84, 0.18)',
      dark: '#75B798',
      contrastText: '#FFFFFF',
    },
    info: {
      main: '#3DD5F3',
      light: 'rgba(13, 202, 240, 0.16)',
      dark: '#6EDFF6',
      contrastText: '#212529',
    },
    error: {
      main: '#E35D6A',
      light: 'rgba(220, 53, 69, 0.18)',
      dark: '#EA868F',
      contrastText: '#FFFFFF',
    },
    warning: {
      main: '#FFCA2C',
      light: 'rgba(255, 193, 7, 0.18)',
      dark: '#FFDA6A',
      contrastText: '#212529',
    },
    grey: {
      50: '#2B3035',
      100: '#2B3035',
      200: '#343A40',
      300: '#495057',
      400: '#6C757D',
      500: '#ADB5BD',
      600: '#DEE2E6',
      700: '#E9ECEF',
      800: '#F8F9FA',
    },
    text: {
      primary: '#F8F9FA',
      secondary: '#ADB5BD',
    },
    action: {
      disabledBackground: 'rgba(173, 181, 189, 0.14)',
      hoverOpacity: 0.08,
      hover: '#2B3035',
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
