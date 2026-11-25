import React, { ComponentType } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Chip,
  ChipProps,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { DESIGN_TOKENS } from 'src/theme/tokens';

type TablerIconComponent = ComponentType<{ stroke?: number; size?: string }>;

export interface NavGroup {
  [x: string]: unknown;
  id?: string;
  navlabel?: boolean;
  subheader?: string;
  title?: string;
  subtitle?: string;
  icon?: unknown;
  href?: string;
  children?: NavGroup[];
  chip?: string;
  chipColor?: string;
  variant?: string;
  external?: boolean;
  disabled?: boolean;
  level?: number;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
}

interface ItemType {
  item: NavGroup;
  hideMenu?: string | boolean;
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
  level?: number;
  pathDirect: string;
}

const VALID_CHIP_COLORS: ReadonlyArray<NonNullable<ChipProps['color']>> = [
  'default',
  'primary',
  'secondary',
  'error',
  'info',
  'success',
  'warning',
];

const resolveChipColor = (color?: string): ChipProps['color'] =>
  VALID_CHIP_COLORS.find((valid) => valid === color) ?? 'default';

const resolveChipVariant = (variant?: string): ChipProps['variant'] =>
  variant === 'outlined' ? 'outlined' : 'filled';

const NavItem = ({
  item,
  level = 1,
  pathDirect,
  hideMenu,
  onClick,
}: ItemType) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const IconComponent =
    typeof item?.icon === 'function' ||
    (typeof item?.icon === 'object' && item?.icon !== null)
      ? (item.icon as TablerIconComponent)
      : null;

  const isSelected =
    pathDirect === item?.href ||
    (item?.href === '/garcom/mesas' && pathDirect.startsWith('/garcom/comanda/'));
  const isNested = level > 1;
  const isHideMenu = Boolean(hideMenu);

  const itemSx = {
    whiteSpace: 'nowrap',
    mb: 0.5,
    py: 1.05,
    px: 1.5,
    pl: isHideMenu ? '12px' : level > 2 ? `${level * 15}px` : '12px',
    justifyContent: isHideMenu ? 'center' : 'flex-start',
    borderRadius: `${DESIGN_TOKENS.radius.button}px`,
    color:
      isNested && isSelected
        ? theme.palette.primary.main
        : theme.palette.text.secondary,
    transition: theme.transitions.create(
      ['background-color', 'color', 'transform'],
      { duration: theme.transitions.duration.shortest },
    ),
    '&:hover': {
      backgroundColor: alpha(theme.palette.primary.main, isDark ? 0.16 : 0.08),
      color: theme.palette.primary.main,
    },
    '&.Mui-selected': isNested
      ? {
          color: theme.palette.primary.main,
          backgroundColor: alpha(
            theme.palette.primary.main,
            isDark ? 0.14 : 0.08,
          ),
          '&:hover': {
            backgroundColor: alpha(
              theme.palette.primary.main,
              isDark ? 0.2 : 0.12,
            ),
            color: theme.palette.primary.main,
          },
        }
      : {
          color: theme.palette.primary.contrastText,
          backgroundColor: theme.palette.primary.main,
          boxShadow: `0 4px 12px ${alpha(theme.palette.primary.main, isDark ? 0.28 : 0.22)}`,
          '&:hover': {
            backgroundColor: theme.palette.primary.dark,
            color: theme.palette.primary.contrastText,
          },
        },
  };

  const itemContent = (
    <>
      <ListItemIcon
        sx={{
          minWidth: isHideMenu ? 0 : 34,
          p: '2px 0',
          color: 'inherit',
          justifyContent: 'center',
        }}
      >
        {IconComponent ? (
          <IconComponent stroke={1.75} size={isNested ? '1rem' : '1.25rem'} />
        ) : null}
      </ListItemIcon>

      {!isHideMenu ? (
        <ListItemText
          primary={item?.title}
          primaryTypographyProps={{
            fontWeight: isSelected ? 700 : 600,
            fontSize: '0.875rem',
            lineHeight: 1.25,
          }}
          secondary={
            item?.subtitle ? (
              <Typography variant="caption" color="inherit" sx={{ opacity: 0.85 }}>
                {item.subtitle}
              </Typography>
            ) : undefined
          }
        />
      ) : null}

      {item?.chip && !isHideMenu ? (
        <Chip
          color={resolveChipColor(item?.chipColor)}
          variant={resolveChipVariant(item?.variant)}
          size="small"
          label={item.chip}
          sx={
            isSelected && !isNested
              ? {
                  bgcolor: alpha(theme.palette.primary.contrastText, 0.2),
                  color: theme.palette.primary.contrastText,
                  borderColor: 'transparent',
                  fontWeight: 700,
                }
              : undefined
          }
        />
      ) : null}
    </>
  );

  return (
    <List component="li" disablePadding key={item?.id ?? item?.title}>
      {item?.external ? (
        <ListItemButton
          component="a"
          href={item?.href ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          disabled={Boolean(item?.disabled)}
          selected={isSelected}
          onClick={onClick}
          sx={itemSx}
        >
          {itemContent}
        </ListItemButton>
      ) : (
        <ListItemButton
          component={NavLink}
          to={item?.href ?? '#'}
          disabled={Boolean(item?.disabled)}
          selected={isSelected}
          onClick={onClick}
          sx={itemSx}
        >
          {itemContent}
        </ListItemButton>
      )}
    </List>
  );
};

export default NavItem;
