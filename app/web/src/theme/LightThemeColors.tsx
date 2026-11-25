import { DESIGN_TOKENS, NamedThemeOption } from './tokens';

const LightThemeColors: NamedThemeOption[] = [
  {
    name: 'GASTRONOMIA_THEME',
    palette: {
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
    },
  },
  {
    name: 'BLUE_THEME',
    palette: {
      primary: {
        main: '#2563EB',
        light: '#DBEAFE',
        dark: '#1D4ED8',
        contrastText: '#ffffff',
      },
      secondary: {
        main: '#0284C7',
        light: '#E0F2FE',
        dark: '#0369A1',
        contrastText: '#ffffff',
      },
    },
  },
  {
    name: 'GREEN_THEME',
    palette: {
      primary: {
        main: '#059669',
        light: '#D1FAE5',
        dark: '#047857',
        contrastText: '#ffffff',
      },
      secondary: {
        main: '#111827',
        light: '#E5E7EB',
        dark: '#030712',
        contrastText: '#ffffff',
      },
    },
  },
];

export { LightThemeColors };
