import { createSlice, PayloadAction } from '@reduxjs/toolkit';

const THEME_MODE_STORAGE_KEY = 'comanda_digital_theme_mode';

export type ThemeMode = 'light' | 'dark';
export type TextDirection = 'ltr' | 'rtl';

function getInitialThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);
  return stored === 'dark' ? 'dark' : 'light';
}

interface CustomizerState {
  activeDir: TextDirection;
  activeMode: ThemeMode;
  activeTheme: string;
  SidebarWidth: number;
  MiniSidebarWidth: number;
  TopbarHeight: number;
  isCollapse: boolean;
  isLayout: 'full' | 'boxed';
  isSidebarHover: boolean;
  isMobileSidebar: boolean;
  isHorizontal: boolean;
  isLanguage: string;
  isCardShadow: boolean;
  borderRadius: number;
}

const initialState: CustomizerState = {
  activeDir: 'ltr',
  activeMode: getInitialThemeMode(),
  activeTheme: 'GASTRONOMIA_THEME',
  SidebarWidth: 270,
  MiniSidebarWidth: 87,
  TopbarHeight: 70,
  isLayout: 'full',
  isCollapse: false,
  isSidebarHover: false,
  isMobileSidebar: false,
  isHorizontal: false,
  isLanguage: 'pt',
  isCardShadow: false,
  borderRadius: 12,
};

export const CustomizerSlice = createSlice({
  name: 'customizer',
  initialState,
  reducers: {
    setTheme: (state, action: PayloadAction<string>) => {
      state.activeTheme = action.payload;
    },
    setDarkMode: (state, action: PayloadAction<ThemeMode>) => {
      state.activeMode = action.payload;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(THEME_MODE_STORAGE_KEY, action.payload);
      }
    },
    setDir: (state, action: PayloadAction<TextDirection>) => {
      state.activeDir = action.payload;
    },
    setLanguage: (state, action: PayloadAction<string>) => {
      state.isLanguage = action.payload;
    },
    setCardShadow: (state, action: PayloadAction<boolean>) => {
      state.isCardShadow = action.payload;
    },
    toggleSidebar: (state) => {
      state.isCollapse = !state.isCollapse;
    },
    hoverSidebar: (state, action: PayloadAction<boolean>) => {
      state.isSidebarHover = action.payload;
    },
    toggleMobileSidebar: (state) => {
      state.isMobileSidebar = !state.isMobileSidebar;
    },
    toggleLayout: (state, action: PayloadAction<'full' | 'boxed'>) => {
      state.isLayout = action.payload;
    },
    toggleHorizontal: (state, action: PayloadAction<boolean>) => {
      state.isHorizontal = action.payload;
    },
    setBorderRadius: (state, action: PayloadAction<number>) => {
      state.borderRadius = action.payload;
    },
  },
});

export const {
  setTheme,
  setDarkMode,
  setDir,
  toggleSidebar,
  hoverSidebar,
  toggleMobileSidebar,
  toggleLayout,
  setBorderRadius,
  toggleHorizontal,
  setLanguage,
  setCardShadow,
} = CustomizerSlice.actions;

export default CustomizerSlice.reducer;
