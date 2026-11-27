import { ReactNode, useMemo } from 'react';
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconFilterOff, IconSearch, IconX } from '@tabler/icons-react';
import { DESIGN_TOKENS } from 'src/theme/tokens';

export interface TableFilterBarProps {
  searchPlaceholder?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  totalCount?: number;
  filteredCount?: number;
  itemLabelSingular?: string;
  itemLabelPlural?: string;
  children?: ReactNode;
}

export const TableFilterBar = ({
  searchPlaceholder = 'Buscar...',
  searchValue,
  onSearchChange,
  hasActiveFilters = false,
  onClearFilters,
  totalCount,
  filteredCount,
  itemLabelSingular = 'registro',
  itemLabelPlural = 'registros',
  children,
}: TableFilterBarProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const countText = useMemo(() => {
    if (typeof filteredCount !== 'number') return null;
    const label =
      filteredCount === 1 ? itemLabelSingular : itemLabelPlural;
    if (
      typeof totalCount === 'number' &&
      totalCount !== filteredCount
    ) {
      return `${filteredCount} de ${totalCount} ${itemLabelPlural}`;
    }
    return `${filteredCount} ${label}`;
  }, [filteredCount, totalCount, itemLabelSingular, itemLabelPlural]);

  return (
    <Box
      sx={{
        mb: 2,
        p: 1.5,
        borderRadius: `${DESIGN_TOKENS.radius.base}px`,
        border: `1px solid ${theme.palette.divider}`,
        backgroundColor: alpha(
          theme.palette.text.primary,
          isDark ? 0.025 : 0.015,
        ),
      }}
    >
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.5}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
        flexWrap="wrap"
        useFlexGap
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.25}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          flexWrap="wrap"
          useFlexGap
          sx={{ flex: 1, minWidth: 0 }}
        >
          <TextField
            size="small"
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            sx={{
              minWidth: { xs: '100%', sm: 230, md: 260 },
              flexShrink: 0,
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <IconSearch
                    size={17}
                    color={theme.palette.text.secondary}
                  />
                </InputAdornment>
              ),
              endAdornment: searchValue ? (
                <InputAdornment position="end">
                  <Tooltip title="Limpar busca">
                    <IconButton
                      size="small"
                      edge="end"
                      aria-label="limpar busca"
                      onClick={() => onSearchChange('')}
                    >
                      <IconX size={15} />
                    </IconButton>
                  </Tooltip>
                </InputAdornment>
              ) : undefined,
            }}
          />

          {children}
        </Stack>

        <Stack
          direction="row"
          spacing={1.25}
          alignItems="center"
          justifyContent="flex-end"
          flexShrink={0}
        >
          {countText ? (
            <Typography
              variant="caption"
              color="textSecondary"
              fontWeight={600}
              sx={{ whiteSpace: 'nowrap' }}
            >
              {countText}
            </Typography>
          ) : null}

          {hasActiveFilters && onClearFilters ? (
            <Button
              size="small"
              variant="outlined"
              color="secondary"
              startIcon={<IconFilterOff size={15} />}
              onClick={onClearFilters}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Limpar filtros
            </Button>
          ) : null}
        </Stack>
      </Stack>
    </Box>
  );
};

export default TableFilterBar;
