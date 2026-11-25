import { DESIGN_TOKENS, NamedThemeOption } from './tokens';

const DarkThemeColors: NamedThemeOption[] = [
  {
    name: 'GASTRONOMIA_THEME',
    palette: {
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
        main: '#60A5FA',
        light: 'rgba(96, 165, 250, 0.16)',
        dark: '#3B82F6',
        contrastText: '#0F172A',
      },
      secondary: {
        main: '#38BDF8',
        light: 'rgba(56, 189, 248, 0.16)',
        dark: '#0284C7',
        contrastText: '#082F49',
      },
    },
  },
  {
    name: 'GREEN_THEME',
    palette: {
      primary: {
        main: '#34D399',
        light: 'rgba(52, 211, 153, 0.16)',
        dark: '#10B981',
        contrastText: '#022C22',
      },
      secondary: {
        main: '#475569',
        light: 'rgba(148, 163, 184, 0.16)',
        dark: '#334155',
        contrastText: '#F8FAFC',
      },
    },
  },
];

export { DarkThemeColors };
