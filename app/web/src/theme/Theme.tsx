import { useEffect } from 'react';
import { createTheme, Theme, ThemeOptions } from '@mui/material/styles';
import { ptBR } from '@mui/material/locale';
import _ from 'lodash';
import { AppState, useSelector } from 'src/store/Store';
import components from './Components';
import { DarkThemeColors } from './DarkThemeColors';
import { baseDarkTheme, baselightTheme } from './DefaultColors';
import { LightThemeColors } from './LightThemeColors';
import { darkshadows, shadows } from './Shadows';
import { DESIGN_TOKENS } from './tokens';
import typography from './Typography';

interface BuildThemeConfig {
  direction?: 'ltr' | 'rtl';
  theme?: string;
}

export const BuildTheme = (config: BuildThemeConfig = {}): Theme => {
  const activeThemeName = config.theme || 'GASTRONOMIA_THEME';
  const customizer = useSelector((state: AppState) => state.customizer);
  const isDark = customizer.activeMode === 'dark';

  const themeOptions =
    LightThemeColors.find((item) => item.name === activeThemeName) ??
    LightThemeColors[0];
  const darkThemeOptions =
    DarkThemeColors.find((item) => item.name === activeThemeName) ??
    DarkThemeColors[0];

  const defaultTheme = isDark ? baseDarkTheme : baselightTheme;
  const defaultShadow = isDark ? darkshadows : shadows;
  const themeSelect = isDark ? darkThemeOptions : themeOptions;

  const baseMode: ThemeOptions = {
    palette: {
      mode: customizer.activeMode,
    },
    shape: {
      borderRadius: customizer.borderRadius || DESIGN_TOKENS.radius.base,
    },
    shadows: defaultShadow,
    typography,
  };

  const mergedOptions = _.merge(
    {},
    baseMode,
    defaultTheme,
    themeSelect,
    { direction: config.direction ?? 'ltr' },
  ) as ThemeOptions;

  const theme = createTheme(mergedOptions, ptBR);
  theme.components = _.merge({}, theme.components, components(theme));

  return theme;
};

const ThemeSettings = (): Theme => {
  const activeDir = useSelector((state: AppState) => state.customizer.activeDir);
  const activeTheme = useSelector(
    (state: AppState) => state.customizer.activeTheme,
  );
  const theme = BuildTheme({
    direction: activeDir,
    theme: activeTheme,
  });

  useEffect(() => {
    document.dir = activeDir;
  }, [activeDir]);

  return theme;
};

export { ThemeSettings };
