import type { ThemeOptions } from '@mui/material/styles';

type TypographyConfig = NonNullable<ThemeOptions['typography']>;

const typography: TypographyConfig = {
  fontFamily:
    'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans", "Liberation Sans", Arial, sans-serif',
  h1: {
    fontWeight: 600,
    fontSize: '2rem',
    lineHeight: 1.2,
    letterSpacing: '-0.01em',
  },
  h2: {
    fontWeight: 600,
    fontSize: '1.75rem',
    lineHeight: 1.25,
    letterSpacing: '-0.005em',
  },
  h3: {
    fontWeight: 600,
    fontSize: '1.5rem',
    lineHeight: 1.25,
  },
  h4: {
    fontWeight: 600,
    fontSize: '1.25rem',
    lineHeight: 1.3,
  },
  h5: {
    fontWeight: 600,
    fontSize: '1.125rem',
    lineHeight: 1.35,
  },
  h6: {
    fontWeight: 600,
    fontSize: '0.95rem',
    lineHeight: 1.35,
  },
  button: {
    textTransform: 'none',
    fontWeight: 500,
    letterSpacing: '0rem',
  },
  body1: {
    fontSize: '0.875rem',
    fontWeight: 400,
    lineHeight: 1.5,
  },
  body2: {
    fontSize: '0.8125rem',
    letterSpacing: '0rem',
    fontWeight: 400,
    lineHeight: 1.45,
  },
  subtitle1: {
    fontSize: '0.9375rem',
    fontWeight: 600,
    lineHeight: 1.4,
  },
  subtitle2: {
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: 1.4,
  },
};

export default typography;
