import { CssBaseline, ThemeProvider } from '@mui/material';
import { useLocation, useRoutes } from 'react-router-dom';

import { ThemeSettings } from './theme/Theme';

import ErrorBoundary from './components/shared/ErrorBoundary';
import ScrollToTop from './components/shared/ScrollToTop';
import Router from './routes/Router';

function App() {
  const location = useLocation();
  const routing = useRoutes(Router);
  const theme = ThemeSettings();

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary resetKey={location.pathname}>
        <ScrollToTop>{routing}</ScrollToTop>
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default App;
