import {
  Button,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
} from '@mui/material';
import { IconFilterOff } from '@tabler/icons-react';
import {
  EXPORT_PERIOD_LABELS,
  ExportReportPeriod,
  FilterOptionItem,
  SalesOriginFilter,
  SimpleReportFilters,
} from './reportExport.types';

interface ReportsExportConfigProps {
  filters: SimpleReportFilters;
  availableWaiters: FilterOptionItem[];
  onChange: (
    updater: (prev: SimpleReportFilters) => SimpleReportFilters,
  ) => void;
}

const PERIOD_KEYS: ReadonlyArray<ExportReportPeriod> = [
  'today',
  '7d',
  '30d',
  'month',
  'all',
  'custom',
];

export const ReportsExportConfig = ({
  filters,
  availableWaiters,
  onChange,
}: ReportsExportConfigProps) => {
  const hasSecondaryFilter =
    filters.waiterId !== 'ALL' || filters.tabType !== 'ALL';

  const handleClearSecondaryFilters = () => {
    onChange((prev) => ({
      ...prev,
      waiterId: 'ALL',
      tabType: 'ALL',
    }));
  };

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Stack spacing={1.5}>
        {/* Linha principal: Períodos em 1 clique + Filtros essenciais */}
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', lg: 'center' }}
          spacing={1.5}
        >
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {PERIOD_KEYS.map((periodKey) => {
              const selected = filters.period === periodKey;
              return (
                <Chip
                  key={periodKey}
                  label={EXPORT_PERIOD_LABELS[periodKey]}
                  color={selected ? 'primary' : 'default'}
                  variant={selected ? 'filled' : 'outlined'}
                  onClick={() =>
                    onChange((prev) => ({ ...prev, period: periodKey }))
                  }
                  sx={{
                    fontWeight: selected ? 800 : 600,
                    height: 36,
                    px: 0.5,
                  }}
                />
              );
            })}
          </Stack>

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.25}
            alignItems={{ xs: 'stretch', sm: 'center' }}
          >
            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 185 } }}>
              <InputLabel id="simple-report-waiter-label">Garçom</InputLabel>
              <Select
                labelId="simple-report-waiter-label"
                label="Garçom"
                value={filters.waiterId}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    waiterId: e.target.value,
                  }))
                }
              >
                <MenuItem value="ALL">Todos os garçons</MenuItem>
                {availableWaiters.map((waiter) => (
                  <MenuItem key={waiter.id} value={waiter.id}>
                    {waiter.name}
                  </MenuItem>
                ))}
                <MenuItem value="unassigned">Não identificado</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 165 } }}>
              <InputLabel id="simple-report-origin-label">Origem</InputLabel>
              <Select
                labelId="simple-report-origin-label"
                label="Origem"
                value={filters.tabType}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    tabType: e.target.value as SalesOriginFilter,
                  }))
                }
              >
                <MenuItem value="ALL">Todas as origens</MenuItem>
                <MenuItem value="TABLE">Somente Mesas</MenuItem>
                <MenuItem value="COUNTER">Somente Balcão</MenuItem>
                <MenuItem value="TAKEOUT">Somente Retirada</MenuItem>
              </Select>
            </FormControl>

            {hasSecondaryFilter ? (
              <Button
                size="small"
                color="inherit"
                startIcon={<IconFilterOff size={16} />}
                onClick={handleClearSecondaryFilters}
                sx={{ whiteSpace: 'nowrap', minHeight: 38 }}
              >
                Limpar
              </Button>
            ) : null}
          </Stack>
        </Stack>

        {/* Datas exibidas apenas quando Período = Personalizado */}
        {filters.period === 'custom' ? (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            alignItems={{ xs: 'stretch', sm: 'center' }}
          >
            <TextField
              label="Data Inicial"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={filters.startDate}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  startDate: e.target.value,
                }))
              }
              sx={{ minWidth: 170 }}
            />
            <TextField
              label="Data Final"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={filters.endDate}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  endDate: e.target.value,
                }))
              }
              sx={{ minWidth: 170 }}
            />
          </Stack>
        ) : null}
      </Stack>
    </Paper>
  );
};

export default ReportsExportConfig;
