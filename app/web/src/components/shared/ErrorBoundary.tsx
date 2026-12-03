import { Component, ErrorInfo, ReactNode } from 'react';
import {
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react';
import { DESIGN_TOKENS } from 'src/theme/tokens';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkLoadError: boolean;
  errorMessage: string | null;
}

function isChunkLoadFailure(error: Error): boolean {
  const message = `${error.name} ${error.message}`.toLowerCase();
  return (
    message.includes('chunkloaderror') ||
    message.includes('failed to fetch dynamically imported module') ||
    message.includes('importing a module script failed') ||
    message.includes('error loading dynamically imported module')
  );
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    isChunkLoadError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      isChunkLoadError: isChunkLoadFailure(error),
      errorMessage: error.message || null,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary capturou um erro:', error, info);
    }
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({
        hasError: false,
        isChunkLoadError: false,
        errorMessage: null,
      });
    }
  }

  private handleRetry = (): void => {
    this.setState({
      hasError: false,
      isChunkLoadError: false,
      errorMessage: null,
    });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { isChunkLoadError, errorMessage } = this.state;

    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
          px: 2,
          py: 4,
        }}
      >
        <Paper
          variant="outlined"
          sx={{
            width: '100%',
            maxWidth: 460,
            p: { xs: 3, sm: 4 },
            borderRadius: `${DESIGN_TOKENS.radius.base}px`,
            borderColor: 'divider',
            textAlign: 'center',
          }}
        >
          <Box
            sx={{
              width: 56,
              height: 56,
              mx: 'auto',
              mb: 2,
              borderRadius: `${DESIGN_TOKENS.radius.base}px`,
              bgcolor: isChunkLoadError ? 'warning.light' : 'error.light',
              color: isChunkLoadError ? 'warning.main' : 'error.main',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconAlertTriangle size={28} stroke={1.85} />
          </Box>

          <Typography variant="h4" fontWeight={800} mb={1}>
            {isChunkLoadError
              ? 'Nova atualização disponível'
              : 'Algo deu errado nesta tela'}
          </Typography>

          <Typography variant="body2" color="text.secondary" mb={3}>
            {isChunkLoadError
              ? `Uma nova versão do ${DESIGN_TOKENS.brand.name} foi publicada. Recarregue a página para carregar os arquivos mais recentes.`
              : 'Ocorreu um erro inesperado ao exibir esta tela. Você pode tentar novamente ou recarregar a página.'}
          </Typography>

          {import.meta.env.DEV && errorMessage ? (
            <Alert
              severity="error"
              sx={{ mb: 3, textAlign: 'left', wordBreak: 'break-word' }}
            >
              {errorMessage}
            </Alert>
          ) : null}

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            justifyContent="center"
          >
            {isChunkLoadError ? (
              <>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<IconRefresh size={18} />}
                  onClick={this.handleReload}
                >
                  Recarregar página
                </Button>
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={this.handleRetry}
                >
                  Tentar novamente
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={this.handleRetry}
                >
                  Tentar novamente
                </Button>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<IconRefresh size={18} />}
                  onClick={this.handleReload}
                >
                  Recarregar página
                </Button>
              </>
            )}
          </Stack>
        </Paper>
      </Box>
    );
  }
}

export default ErrorBoundary;
