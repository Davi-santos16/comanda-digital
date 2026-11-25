import type { ThemeOptions } from '@mui/material/styles';

type TypographyConfig = NonNullable<ThemeOptions['typography']>;

const typography: TypographyConfig = {
  fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  h1: {
    fontWeight: 800,
    fontSize: '2.25rem',
    lineHeight: 1.2,
    letterSpacing: '-0.025em',
  },
  h2: {
    fontWeight: 700,
    fontSize: '1.875rem',
    lineHeight: 1.22,
    letterSpacing: '-0.02em',
  },
  h3: {
    fontWeight: 700,
    fontSize: '1.5rem',
    lineHeight: 1.25,
    letterSpacing: '-0.015em',
  },
  h4: {
    fontWeight: 700,
    fontSize: '1.3125rem',
    lineHeight: 1.3,
    letterSpacing: '-0.01em',
  },
  h5: {
    fontWeight: 700,
    fontSize: '1.125rem',
    lineHeight: 1.35,
  },
  h6: {
    fontWeight: 700,
    fontSize: '1rem',
    lineHeight: 1.35,
  },
  button: {
    textTransform: 'none',
    fontWeight: 700,
    letterSpacing: '0.005em',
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
