import { alpha, Theme } from '@mui/material/styles';
import { DESIGN_TOKENS } from './tokens';

const components = (theme: Theme): Theme['components'] => {
  const isDark = theme.palette.mode === 'dark';

  return {
    MuiCssBaseline: {
      styleOverrides: {
        '*': {
          boxSizing: 'border-box',
        },
        html: {
          height: '100%',
          width: '100%',
        },
        a: {
          textDecoration: 'none',
        },
        body: {
          height: '100%',
          margin: 0,
          padding: 0,
          backgroundColor: theme.palette.background.default,
          color: theme.palette.text.primary,
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        },
        '#root': {
          height: '100%',
        },
        "*[dir='rtl'] .buyNowImg": {
          transform: 'scaleX(-1)',
        },
        '.border-none': {
          border: '0px',
          td: {
            border: '0px',
          },
        },
        pre: {
          background: `${theme.palette.grey[100]} !important`,
        },
        '.btn-xs': {
          minWidth: '30px !important',
          width: '30px',
          height: '30px',
          borderRadius: '4px !important',
          padding: '0px !important',
        },
        '.hover-text-primary:hover .text-hover': {
          color: theme.palette.primary.main,
        },
        '.hoverCard:hover': {
          boxShadow: theme.shadows[2],
          transition: DESIGN_TOKENS.transition.fast,
        },
        '.MuiCardHeader-action': {
          alignSelf: 'center !important',
        },
        '.scrollbar-container': {
          borderRight: '0 !important',
        },
        '.MuiAlert-root .MuiAlert-icon': {
          color: 'inherit !important',
        },
        '.simplebar-scrollbar:before': {
          background: `${theme.palette.grey[300]} !important`,
        },
        '@keyframes gradient': {
          '0%': {
            backgroundPosition: '0% 50%',
          },
          '50%': {
            backgroundPosition: '100% 50%',
          },
          '100%': {
            backgroundPosition: '0% 50%',
          },
        },
      },
    },
    MuiButtonGroup: {
      styleOverrides: {
        root: {
          boxShadow: 'none',
          borderRadius: DESIGN_TOKENS.radius.button,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          borderRadius: DESIGN_TOKENS.radius.card,
        },
        outlined: {
          borderColor: theme.palette.divider,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          width: '100%',
          backgroundImage: 'none',
          borderRadius: DESIGN_TOKENS.radius.card,
          border: `1px solid ${theme.palette.divider}`,
        },
      },
    },
    MuiCardHeader: {
      styleOverrides: {
        root: {
          padding: '16px 20px',
        },
        title: {
          fontSize: '1.0625rem',
          fontWeight: 600,
        },
      },
    },
    MuiCardContent: {
      styleOverrides: {
        root: {
          padding: '20px',
          '&:last-child': {
            paddingBottom: '20px',
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: DESIGN_TOKENS.radius.dialog,
          border: `1px solid ${theme.palette.divider}`,
          backgroundImage: 'none',
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontSize: '1.125rem',
          fontWeight: 600,
        },
      },
    },
    MuiFab: {
      styleOverrides: {
        root: {
          boxShadow: 'none',
        },
        sizeSmall: {
          width: 32,
          height: 32,
          minHeight: 32,
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: DESIGN_TOKENS.radius.button,
          transition: DESIGN_TOKENS.transition.fast,
          '&:hover': {
            backgroundColor: theme.palette.action.hover,
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          boxShadow: 'none',
          borderRadius: DESIGN_TOKENS.radius.button,
          fontWeight: 500,
          transition: DESIGN_TOKENS.transition.fast,
          '&:hover': {
            boxShadow: 'none',
          },
        },
        sizeSmall: {
          minHeight: 36,
          padding: '6px 12px',
        },
        sizeMedium: {
          minHeight: 40,
          padding: '8px 16px',
        },
        sizeLarge: {
          minHeight: 46,
          padding: '10px 20px',
        },
        outlined: {
          borderWidth: '1px',
          '&:hover': {
            borderWidth: '1px',
          },
        },
        outlinedPrimary: {
          '&:hover': {
            backgroundColor: alpha(theme.palette.primary.main, 0.08),
          },
        },
        outlinedSecondary: {
          '&:hover': {
            backgroundColor: alpha(theme.palette.secondary.main, 0.08),
          },
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          minHeight: 44,
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-head': {
            fontWeight: 600,
            fontSize: '0.8rem',
            letterSpacing: '0.01em',
            color: theme.palette.grey[600],
            backgroundColor: isDark
              ? DESIGN_TOKENS.surface.darkSubtle
              : DESIGN_TOKENS.surface.lightSubtle,
            borderBottom: `2px solid ${theme.palette.divider}`,
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${theme.palette.divider}`,
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&:last-child td': {
            borderBottom: 0,
          },
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          backgroundColor: theme.palette.grey[200],
          borderRadius: DESIGN_TOKENS.radius.chip,
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: theme.palette.divider,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: DESIGN_TOKENS.radius.chip,
          fontWeight: 600,
          fontSize: '0.75rem',
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: DESIGN_TOKENS.radius.button,
        },
        standardSuccess: {
          backgroundColor: theme.palette.success.light,
          color: theme.palette.success.dark,
          border: `1px solid ${alpha(theme.palette.success.main, isDark ? 0.4 : 0.35)}`,
        },
        standardError: {
          backgroundColor: theme.palette.error.light,
          color: theme.palette.error.dark,
          border: `1px solid ${alpha(theme.palette.error.main, isDark ? 0.4 : 0.35)}`,
        },
        standardWarning: {
          backgroundColor: theme.palette.warning.light,
          color: theme.palette.warning.dark,
          border: `1px solid ${alpha(theme.palette.warning.main, isDark ? 0.4 : 0.35)}`,
        },
        standardInfo: {
          backgroundColor: theme.palette.info.light,
          color: theme.palette.info.dark,
          border: `1px solid ${alpha(theme.palette.info.main, isDark ? 0.4 : 0.35)}`,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: DESIGN_TOKENS.radius.input,
          backgroundColor: theme.palette.background.paper,
          transition:
            'border-color 150ms ease-in-out, box-shadow 150ms ease-in-out',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: isDark
              ? DESIGN_TOKENS.surface.darkInputBorder
              : DESIGN_TOKENS.surface.lightInputBorder,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: isDark
              ? theme.palette.grey[500]
              : theme.palette.grey[400],
          },
          '&.Mui-focused': {
            boxShadow: `0 0 0 0.2rem ${alpha(theme.palette.primary.main, 0.25)}`,
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: isDark ? theme.palette.primary.main : '#86B7FE',
              borderWidth: '1px',
            },
          },
          '&.Mui-error.Mui-focused': {
            boxShadow: `0 0 0 0.2rem ${alpha(theme.palette.error.main, 0.25)}`,
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: theme.palette.error.main,
              borderWidth: '1px',
            },
          },
        },
        input: {
          paddingTop: 12,
          paddingBottom: 12,
        },
        inputSizeSmall: {
          paddingTop: 9,
          paddingBottom: 9,
        },
        inputMultiline: {
          padding: 0,
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          borderRadius: DESIGN_TOKENS.radius.chip,
          fontSize: '0.75rem',
          fontWeight: 500,
          color: '#FFFFFF',
          backgroundColor: '#212529',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          borderColor: theme.palette.divider,
          backgroundImage: 'none',
        },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: {
          borderRadius: DESIGN_TOKENS.radius.card,
          border: `1px solid ${theme.palette.divider}`,
          boxShadow: theme.shadows[4],
        },
      },
    },
  };
};

export default components;
