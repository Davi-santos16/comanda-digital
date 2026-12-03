import { DESIGN_TOKENS, NamedThemeOption } from './tokens';

const DarkThemeColors: NamedThemeOption[] = [
  {
    name: 'GASTRONOMIA_THEME',
    palette: {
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
      background: {
        default: DESIGN_TOKENS.surface.darkCanvas,
        paper: DESIGN_TOKENS.surface.darkPaper,
      },
    },
  },
  {
    name: 'BLUE_THEME',
    palette: {
      primary: {
        main: '#3D8BFD',
        light: 'rgba(61, 139, 253, 0.18)',
        dark: '#0D6EFD',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: '#6C757D',
        light: 'rgba(173, 181, 189, 0.16)',
        dark: '#5C636A',
        contrastText: '#FFFFFF',
      },
    },
  },
  {
    name: 'GREEN_THEME',
    palette: {
      primary: {
        main: '#2EA068',
        light: 'rgba(46, 160, 104, 0.18)',
        dark: '#198754',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: '#6C757D',
        light: 'rgba(173, 181, 189, 0.16)',
        dark: '#5C636A',
        contrastText: '#FFFFFF',
      },
    },
  },
];

export { DarkThemeColors };
