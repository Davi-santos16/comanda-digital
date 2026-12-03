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
        main: '#0D6EFD',
        light: '#E7F1FF',
        dark: '#0B5ED7',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: '#6C757D',
        light: '#E9ECEF',
        dark: '#5C636A',
        contrastText: '#FFFFFF',
      },
    },
  },
  {
    name: 'GREEN_THEME',
    palette: {
      primary: {
        main: '#198754',
        light: '#D1E7DD',
        dark: '#146C43',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: '#6C757D',
        light: '#E9ECEF',
        dark: '#5C636A',
        contrastText: '#FFFFFF',
      },
    },
  },
];

export { LightThemeColors };
