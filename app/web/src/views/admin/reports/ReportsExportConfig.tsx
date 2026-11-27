import {
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconCash,
  IconCategory,
  IconChartBar,
  IconFileSpreadsheet,
  IconFileText,
  IconReceipt2,
  IconRestore,
  IconToolsKitchen2,
  IconUsers,
} from '@tabler/icons-react';
import DashboardCard from 'src/components/shared/DashboardCard';
import { DESIGN_TOKENS } from 'src/theme/tokens';
import {
  CATEGORIES_COLUMNS,
  getDefaultSelectedColumnIds,
  PAYMENTS_COLUMNS,
  PRODUCTS_COLUMNS,
  SALES_COLUMNS,
  WAITERS_COLUMNS,
} from './reportColumns';
import {
  CsvDelimiter,
  CsvNumberFormat,
  EXPORT_PERIOD_LABELS,
  ExportReportPeriod,
  FilterOptionItem,
  PdfOrientation,
  REPORT_PRESET_INFO,
  ReportBuilderConfig,
  ReportPresetType,
  ReportSectionKey,
  SalesOriginFilter,
  SalesPaymentFilter,
} from './reportExport.types';

interface ReportsExportConfigProps {
  config: ReportBuilderConfig;
  availableWaiters: FilterOptionItem[];
  availableCategories: FilterOptionItem[];
  onChange: (updater: (prev: ReportBuilderConfig) => ReportBuilderConfig) => void;
}

const PRESET_ICONS: Record<ReportPresetType, typeof IconUsers> = {
  WAITERS: IconUsers,
  MANAGERIAL: IconChartBar,
  SALES: IconReceipt2,
  PRODUCTS: IconToolsKitchen2,
  CATEGORIES: IconCategory,
  PAYMENTS: IconCash,
};

const SECTION_LABELS: Array<{ key: ReportSectionKey; label: string }> = [
  { key: 'waiters', label: 'Vendas e Comissões por Garçom' },
  { key: 'payments', label: 'Faturamento por Forma de Pagamento' },
  { key: 'products', label: 'Ranking de Pratos e Produtos' },
  { key: 'categories', label: 'Vendas por Categoria' },
  { key: 'daily', label: 'Evolução Diária do Período' },
  { key: 'sales', label: 'Extrato Detalhado de Comandas Fechadas' },
];

type ColumnSetKey = keyof ReportBuilderConfig['selectedColumns'];

const COLUMN_CATALOG_BY_KEY: Record<
  ColumnSetKey,
  {
    title: string;
    columns: ReadonlyArray<{ id: string; label: string }>;
    defaults: string[];
  }
> = {
  waiters: {
    title: 'Colunas da Tabela de Garçons',
    columns: WAITERS_COLUMNS,
    defaults: getDefaultSelectedColumnIds(WAITERS_COLUMNS),
  },
  sales: {
    title: 'Colunas do Extrato de Vendas Concluídas',
    columns: SALES_COLUMNS,
    defaults: getDefaultSelectedColumnIds(SALES_COLUMNS),
  },
  products: {
    title: 'Colunas do Ranking de Produtos',
    columns: PRODUCTS_COLUMNS,
    defaults: getDefaultSelectedColumnIds(PRODUCTS_COLUMNS),
  },
  categories: {
    title: 'Colunas de Vendas por Categoria',
    columns: CATEGORIES_COLUMNS,
    defaults: getDefaultSelectedColumnIds(CATEGORIES_COLUMNS),
  },
  payments: {
    title: 'Colunas de Formas de Pagamento',
    columns: PAYMENTS_COLUMNS,
    defaults: getDefaultSelectedColumnIds(PAYMENTS_COLUMNS),
  },
};

function getEditableColumnKeysForPreset(
  config: ReportBuilderConfig,
): ColumnSetKey[] {
  switch (config.preset) {
    case 'WAITERS':
      return config.enabledSections.sales && config.waiterId !== 'ALL'
        ? ['waiters', 'sales']
        : ['waiters'];
    case 'SALES':
      return ['sales'];
    case 'PRODUCTS':
      return ['products'];
    case 'CATEGORIES':
      return ['categories'];
    case 'PAYMENTS':
      return ['payments'];
    case 'MANAGERIAL': {
      const keys: ColumnSetKey[] = [];
      if (config.enabledSections.waiters) keys.push('waiters');
      if (config.enabledSections.payments) keys.push('payments');
      if (config.enabledSections.products) keys.push('products');
      if (config.enabledSections.categories) keys.push('categories');
      if (config.enabledSections.sales) keys.push('sales');
      return keys.length > 0 ? keys : ['waiters'];
    }
  }
}

export const ReportsExportConfig = ({
  config,
  availableWaiters,
  availableCategories,
  onChange,
}: ReportsExportConfigProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const handleToggleColumn = (groupKey: ColumnSetKey, colId: string) => {
    onChange((prev) => {
      const current = prev.selectedColumns[groupKey];
      const exists = current.includes(colId);
      if (exists && current.length <= 1) {
        return prev;
      }
      const next = exists
        ? current.filter((id) => id !== colId)
        : [...current, colId];
      return {
        ...prev,
        selectedColumns: {
          ...prev.selectedColumns,
          [groupKey]: next,
        },
      };
    });
  };

  const handleResetColumns = (groupKey: ColumnSetKey) => {
    onChange((prev) => ({
      ...prev,
      selectedColumns: {
        ...prev.selectedColumns,
        [groupKey]: COLUMN_CATALOG_BY_KEY[groupKey].defaults,
      },
    }));
  };

  const editableColumnKeys = getEditableColumnKeysForPreset(config);

  return (
    <Stack spacing={3}>
      {/* 1. Escolha do Modelo de Relatório */}
      <DashboardCard
        title="1. Escolha o Modelo de Relatório"
        subtitle="Selecione o foco principal do arquivo PDF ou CSV que deseja gerar para a empresa"
      >
        <Grid container spacing={1.5}>
          {(Object.keys(REPORT_PRESET_INFO) as ReportPresetType[]).map(
            (presetKey) => {
              const info = REPORT_PRESET_INFO[presetKey];
              const IconComp = PRESET_ICONS[presetKey];
              const isSelected = config.preset === presetKey;

              return (
                <Grid item xs={12} sm={6} md={4} key={presetKey}>
                  <Paper
                    variant="outlined"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        preset: presetKey,
                      }))
                    }
                    sx={{
                      p: 2,
                      height: '100%',
                      cursor: 'pointer',
                      borderRadius: `${DESIGN_TOKENS.radius.card}px`,
                      transition: DESIGN_TOKENS.transition.fast,
                      borderColor: isSelected
                        ? theme.palette.primary.main
                        : theme.palette.divider,
                      borderWidth: isSelected ? '2px' : '1px',
                      backgroundColor: isSelected
                        ? alpha(
                            theme.palette.primary.main,
                            isDark ? 0.14 : 0.06,
                          )
                        : theme.palette.background.paper,
                      '&:hover': {
                        borderColor: theme.palette.primary.main,
                        backgroundColor: alpha(
                          theme.palette.primary.main,
                          isDark ? 0.1 : 0.04,
                        ),
                      },
                    }}
                  >
                    <Stack spacing={1}>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                      >
                        <Stack
                          direction="row"
                          spacing={1}
                          alignItems="center"
                        >
                          <Box
                            sx={{
                              width: 34,
                              height: 34,
                              borderRadius: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              bgcolor: isSelected
                                ? theme.palette.primary.main
                                : alpha(theme.palette.primary.main, 0.12),
                              color: isSelected
                                ? theme.palette.primary.contrastText
                                : theme.palette.primary.main,
                            }}
                          >
                            <IconComp size={18} />
                          </Box>
                          <Typography variant="subtitle1" fontWeight={700}>
                            {info.shortLabel}
                          </Typography>
                        </Stack>
                        {presetKey === 'WAITERS' ? (
                          <Chip
                            size="small"
                            color="primary"
                            label="Garçons"
                            sx={{ height: 20, fontSize: '0.68rem' }}
                          />
                        ) : null}
                      </Stack>
                      <Typography variant="caption" color="textSecondary">
                        {info.description}
                      </Typography>
                    </Stack>
                  </Paper>
                </Grid>
              );
            },
          )}
        </Grid>
      </DashboardCard>

      {/* 2. Período e Filtros de Recorte */}
      <DashboardCard
        title="2. Período e Filtros dos Dados"
        subtitle="Filtre por período ou datas específicas, garçom, origem (mesa/balcão), forma de pagamento ou categoria"
      >
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={6} md={2.5}>
            <FormControl fullWidth size="small">
              <InputLabel id="report-period-select-label">Período</InputLabel>
              <Select
                labelId="report-period-select-label"
                label="Período"
                value={config.period}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    period: e.target.value as ExportReportPeriod,
                  }))
                }
              >
                {(Object.keys(EXPORT_PERIOD_LABELS) as ExportReportPeriod[]).map(
                  (key) => (
                    <MenuItem key={key} value={key}>
                      {EXPORT_PERIOD_LABELS[key]}
                    </MenuItem>
                  ),
                )}
              </Select>
            </FormControl>
          </Grid>

          {config.period === 'custom' ? (
            <>
              <Grid item xs={12} sm={6} md={2}>
                <TextField
                  label="Data Inicial"
                  type="date"
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  value={config.startDate}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      startDate: e.target.value,
                    }))
                  }
                />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <TextField
                  label="Data Final"
                  type="date"
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  value={config.endDate}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      endDate: e.target.value,
                    }))
                  }
                />
              </Grid>
            </>
          ) : null}

          <Grid item xs={12} sm={6} md={2.5}>
            <FormControl fullWidth size="small">
              <InputLabel id="report-waiter-select-label">
                Garçom / Atendente
              </InputLabel>
              <Select
                labelId="report-waiter-select-label"
                label="Garçom / Atendente"
                value={config.waiterId}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    waiterId: e.target.value,
                  }))
                }
              >
                <MenuItem value="ALL">Todos os garçons</MenuItem>
                {availableWaiters.map((w) => (
                  <MenuItem key={w.id} value={w.id}>
                    {w.name}
                  </MenuItem>
                ))}
                <MenuItem value="unassigned">Não identificado</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} sm={6} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel id="report-origin-select-label">Origem</InputLabel>
              <Select
                labelId="report-origin-select-label"
                label="Origem"
                value={config.tabType}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    tabType: e.target.value as SalesOriginFilter,
                  }))
                }
              >
                <MenuItem value="ALL">Todas (Mesa + Balcão)</MenuItem>
                <MenuItem value="TABLE">Somente Mesas</MenuItem>
                <MenuItem value="COUNTER">Somente Balcão</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} sm={6} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel id="report-payment-select-label">
                Forma de Pagamento
              </InputLabel>
              <Select
                labelId="report-payment-select-label"
                label="Forma de Pagamento"
                value={config.paymentMethod}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    paymentMethod: e.target.value as SalesPaymentFilter,
                  }))
                }
              >
                <MenuItem value="ALL">Todas</MenuItem>
                <MenuItem value="PIX">PIX</MenuItem>
                <MenuItem value="CARD">Cartão</MenuItem>
                <MenuItem value="CASH">Dinheiro</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} sm={6} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel id="report-category-select-label">
                Categoria do Cardápio
              </InputLabel>
              <Select
                labelId="report-category-select-label"
                label="Categoria do Cardápio"
                value={config.categoryId}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    categoryId: e.target.value,
                  }))
                }
              >
                <MenuItem value="ALL">Todas as categorias</MenuItem>
                {availableCategories.map((cat) => (
                  <MenuItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          {config.preset === 'WAITERS' || config.preset === 'MANAGERIAL' ? (
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                label="Comissão do Garçom (%)"
                type="number"
                size="small"
                fullWidth
                inputProps={{ min: 0, max: 100, step: 0.5 }}
                value={config.customCommissionPercent}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    customCommissionPercent: Number(e.target.value) || 0,
                  }))
                }
              />
            </Grid>
          ) : null}
        </Grid>
      </DashboardCard>

      {/* 3. Personalização do Arquivo PDF e CSV */}
      <DashboardCard
        title="3. Personalizar Estrutura do PDF e do CSV"
        subtitle="Monte o arquivo exatamente como sua empresa precisa: escolha seções, colunas, layout do PDF e formatação do CSV"
      >
        <Grid container spacing={3}>
          {/* Opções de PDF */}
          <Grid item xs={12} md={6}>
            <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <IconFileText
                    size={19}
                    color={theme.palette.primary.main}
                  />
                  <Typography variant="subtitle1" fontWeight={700}>
                    Aparência e Layout do PDF
                  </Typography>
                </Stack>

                <TextField
                  label="Título Personalizado do Relatório"
                  placeholder={REPORT_PRESET_INFO[config.preset].defaultDocTitle}
                  size="small"
                  fullWidth
                  value={config.customTitle}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      customTitle: e.target.value,
                    }))
                  }
                />

                <TextField
                  label="Observação / Nota no Cabeçalho (Opcional)"
                  placeholder="Ex: Fechamento quinzenal para pagamento de comissões da equipe"
                  size="small"
                  fullWidth
                  value={config.customNotes}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      customNotes: e.target.value,
                    }))
                  }
                />

                <FormControl size="small" fullWidth>
                  <InputLabel id="pdf-orientation-select-label">
                    Orientação da Página (PDF)
                  </InputLabel>
                  <Select
                    labelId="pdf-orientation-select-label"
                    label="Orientação da Página (PDF)"
                    value={config.pdfOrientation}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        pdfOrientation: e.target.value as PdfOrientation,
                      }))
                    }
                  >
                    <MenuItem value="landscape">
                      Paisagem (A4 Horizontal — ideal para tabelas com muitas colunas)
                    </MenuItem>
                    <MenuItem value="portrait">
                      Retrato (A4 Vertical)
                    </MenuItem>
                  </Select>
                </FormControl>

                <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1}>
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={config.includeCompanyHeader}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            includeCompanyHeader: e.target.checked,
                          }))
                        }
                      />
                    }
                    label={
                      <Typography variant="body2">
                        Cabeçalho da empresa
                      </Typography>
                    }
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={config.includeSummaryCards}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            includeSummaryCards: e.target.checked,
                          }))
                        }
                      />
                    }
                    label={
                      <Typography variant="body2">
                        Cartões de resumo (KPIs)
                      </Typography>
                    }
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        checked={config.includeTotalsRow}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            includeTotalsRow: e.target.checked,
                          }))
                        }
                      />
                    }
                    label={
                      <Typography variant="body2">
                        Linha de TOTAL nas tabelas
                      </Typography>
                    }
                  />
                </Stack>
              </Stack>
            </Paper>
          </Grid>

          {/* Opções de CSV */}
          <Grid item xs={12} md={6}>
            <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <IconFileSpreadsheet
                    size={19}
                    color={theme.palette.success.main}
                  />
                  <Typography variant="subtitle1" fontWeight={700}>
                    Formatação do CSV (Excel / Planilhas)
                  </Typography>
                </Stack>

                <FormControl size="small" fullWidth>
                  <InputLabel id="csv-delimiter-select-label">
                    Separador de Colunas (CSV)
                  </InputLabel>
                  <Select
                    labelId="csv-delimiter-select-label"
                    label="Separador de Colunas (CSV)"
                    value={config.csvDelimiter}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        csvDelimiter: e.target.value as CsvDelimiter,
                      }))
                    }
                  >
                    <MenuItem value=";">
                      Ponto e vírgula (;) — Recomendado para Excel em Português
                    </MenuItem>
                    <MenuItem value=",">
                      Vírgula (,) — Padrão Internacional / Google Sheets
                    </MenuItem>
                  </Select>
                </FormControl>

                <FormControl size="small" fullWidth>
                  <InputLabel id="csv-number-format-label">
                    Formato dos Valores Numéricos (CSV)
                  </InputLabel>
                  <Select
                    labelId="csv-number-format-label"
                    label="Formato dos Valores Numéricos (CSV)"
                    value={config.csvNumberFormat}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        csvNumberFormat: e.target.value as CsvNumberFormat,
                      }))
                    }
                  >
                    <MenuItem value="pt-BR">
                      Virgula decimal (1234,56 — Padrão Brasil)
                    </MenuItem>
                    <MenuItem value="iso">
                      Ponto decimal (1234.56 — Padrão Sistema/BI)
                    </MenuItem>
                  </Select>
                </FormControl>

                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={config.csvIncludeMetadata}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          csvIncludeMetadata: e.target.checked,
                        }))
                      }
                    />
                  }
                  label={
                    <Typography variant="body2">
                      Incluir cabeçalho da empresa e resumo no topo do CSV (desmarque para exportar apenas a tabela pura)
                    </Typography>
                  }
                />

                {config.preset === 'WAITERS' && config.waiterId !== 'ALL' ? (
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={config.enabledSections.sales}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            enabledSections: {
                              ...prev.enabledSections,
                              sales: e.target.checked,
                            },
                          }))
                        }
                      />
                    }
                    label={
                      <Typography variant="body2" fontWeight={600}>
                        Anexar extrato das comandas atendidas por este garçom
                      </Typography>
                    }
                  />
                ) : null}

                {config.preset === 'PAYMENTS' ? (
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={config.enabledSections.daily}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            enabledSections: {
                              ...prev.enabledSections,
                              daily: e.target.checked,
                            },
                          }))
                        }
                      />
                    }
                    label={
                      <Typography variant="body2" fontWeight={600}>
                        Incluir tabela de evolução diária de faturamento
                      </Typography>
                    }
                  />
                ) : null}
              </Stack>
            </Paper>
          </Grid>

          {/* Seções do Relatório Gerencial Completo */}
          {config.preset === 'MANAGERIAL' ? (
            <Grid item xs={12}>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={700} mb={1}>
                  Seções Incluídas no Relatório Gerencial Completo
                </Typography>
                <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1.5}>
                  {SECTION_LABELS.map((sec) => (
                    <FormControlLabel
                      key={sec.key}
                      control={
                        <Checkbox
                          size="small"
                          checked={config.enabledSections[sec.key]}
                          onChange={(e) =>
                            onChange((prev) => ({
                              ...prev,
                              enabledSections: {
                                ...prev.enabledSections,
                                [sec.key]: e.target.checked,
                              },
                            }))
                          }
                        />
                      }
                      label={
                        <Typography variant="body2">{sec.label}</Typography>
                      }
                    />
                  ))}
                </Stack>
              </Paper>
            </Grid>
          ) : null}

          {/* Seleção de Colunas */}
          <Grid item xs={12}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={2}>
                {editableColumnKeys.map((groupKey, idx) => {
                  const catalog = COLUMN_CATALOG_BY_KEY[groupKey];
                  const selectedIds = config.selectedColumns[groupKey];

                  return (
                    <Box key={groupKey}>
                      {idx > 0 ? <Divider sx={{ mb: 2 }} /> : null}
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        flexWrap="wrap"
                        mb={1}
                      >
                        <Typography variant="subtitle2" fontWeight={700}>
                          {catalog.title}
                        </Typography>
                        <Button
                          size="small"
                          variant="text"
                          startIcon={<IconRestore size={15} />}
                          onClick={() => handleResetColumns(groupKey)}
                        >
                          Restaurar padrão
                        </Button>
                      </Stack>
                      <Stack
                        direction="row"
                        flexWrap="wrap"
                        useFlexGap
                        spacing={1}
                      >
                        {catalog.columns.map((col) => {
                          const checked = selectedIds.includes(col.id);
                          return (
                            <Chip
                              key={col.id}
                              label={col.label}
                              color={checked ? 'primary' : 'default'}
                              variant={checked ? 'filled' : 'outlined'}
                              onClick={() =>
                                handleToggleColumn(groupKey, col.id)
                              }
                              sx={{ fontWeight: 600 }}
                            />
                          );
                        })}
                      </Stack>
                    </Box>
                  );
                })}
              </Stack>
            </Paper>
          </Grid>
        </Grid>
      </DashboardCard>
    </Stack>
  );
};

export default ReportsExportConfig;
