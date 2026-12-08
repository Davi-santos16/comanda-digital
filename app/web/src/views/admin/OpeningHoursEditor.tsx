import {
  Alert,
  Box,
  Button,
  Chip,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { IconClock, IconPlus, IconTrash } from '@tabler/icons-react';
import {
  OpeningHoursRule,
  TIME_OPTIONS,
  WEEK_DAYS,
  WEEK_DAY_PRESETS,
  WeekDayKey,
  createEmptyOpeningHoursRule,
  formatOpeningHours,
  sortWeekDays,
} from 'src/utils/menuFormatting';

interface OpeningHoursEditorProps {
  rules: OpeningHoursRule[];
  legacyText: string | null;
  onChange: (nextRules: OpeningHoursRule[], nextLegacyText: string | null) => void;
}

const MAX_RULES = 3;

function buildTimeOptionsWithCustom(currentTime: string): string[] {
  if (!currentTime || TIME_OPTIONS.includes(currentTime)) {
    return [...TIME_OPTIONS];
  }
  return [...TIME_OPTIONS, currentTime].sort();
}

function isSameDaySelection(
  current: readonly WeekDayKey[],
  preset: readonly WeekDayKey[],
): boolean {
  if (current.length !== preset.length) return false;
  const set = new Set(current);
  return preset.every((day) => set.has(day));
}

const OpeningHoursEditor = ({
  rules,
  legacyText,
  onChange,
}: OpeningHoursEditorProps) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const activeRules =
    rules.length > 0 ? rules : [createEmptyOpeningHoursRule('rule-1')];

  const previewText = legacyText || formatOpeningHours(activeRules);

  const updateRule = (
    ruleId: string,
    updater: (rule: OpeningHoursRule) => OpeningHoursRule,
  ) => {
    const next = activeRules.map((rule) =>
      rule.id === ruleId ? updater(rule) : rule,
    );
    onChange(next, null);
  };

  const handleToggleDay = (ruleId: string, day: WeekDayKey) => {
    updateRule(ruleId, (rule) => {
      const exists = rule.days.includes(day);
      const nextDays = exists
        ? rule.days.filter((item) => item !== day)
        : sortWeekDays([...rule.days, day]);
      return { ...rule, days: nextDays };
    });
  };

  const handleApplyPreset = (ruleId: string, presetDays: readonly WeekDayKey[]) => {
    updateRule(ruleId, (rule) => ({
      ...rule,
      days: [...presetDays],
    }));
  };

  const handleAddRule = () => {
    if (activeRules.length >= MAX_RULES) return;
    const usedDays = new Set(activeRules.flatMap((rule) => rule.days));
    const remainingDays = WEEK_DAYS.map((d) => d.key).filter(
      (day) => !usedDays.has(day),
    );
    const nextRule: OpeningHoursRule = {
      id: `rule-${Date.now()}`,
      days: remainingDays.length > 0 ? remainingDays : [],
      openTime: '18:00',
      closeTime: '23:00',
    };
    onChange([...activeRules, nextRule], null);
  };

  const handleRemoveRule = (ruleId: string) => {
    const remaining = activeRules.filter((rule) => rule.id !== ruleId);
    onChange(
      remaining.length > 0 ? remaining : [createEmptyOpeningHoursRule('rule-1')],
      null,
    );
  };

  const handleClearAll = () => {
    onChange([createEmptyOpeningHoursRule('rule-1')], null);
  };

  return (
    <Stack spacing={2}>
      {legacyText ? (
        <Alert
          severity="info"
          action={
            <Button
              size="small"
              color="inherit"
              onClick={() =>
                onChange([createEmptyOpeningHoursRule('rule-1')], null)
              }
            >
              Usar seletores
            </Button>
          }
        >
          Horário personalizado salvo atualmente:{' '}
          <strong>{legacyText}</strong>. Selecione os dias abaixo para
          substituir.
        </Alert>
      ) : null}

      {activeRules.map((rule, index) => {
        const openOptions = buildTimeOptionsWithCustom(rule.openTime);
        const closeOptions = buildTimeOptionsWithCustom(rule.closeTime);

        return (
          <Paper
            key={rule.id}
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 2,
              bgcolor: isDark
                ? alpha(theme.palette.common.white, 0.02)
                : alpha(theme.palette.primary.main, 0.02),
            }}
          >
            <Stack spacing={1.75}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                spacing={1}
              >
                <Typography
                  variant="caption"
                  fontWeight={800}
                  color="text.secondary"
                  sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}
                >
                  {activeRules.length > 1
                    ? `Faixa de Horário ${index + 1}`
                    : 'Dias abertos na semana'}
                </Typography>

                {activeRules.length > 1 ? (
                  <Tooltip title="Remover esta faixa de horário">
                    <IconButton
                      size="small"
                      color="error"
                      aria-label="Remover faixa de horário"
                      onClick={() => handleRemoveRule(rule.id)}
                    >
                      <IconTrash size={16} />
                    </IconButton>
                  </Tooltip>
                ) : null}
              </Stack>

              {/* Atalhos rápidos */}
              <Stack
                direction="row"
                spacing={0.75}
                flexWrap="wrap"
                useFlexGap
              >
                {WEEK_DAY_PRESETS.map((preset) => {
                  const selected = isSameDaySelection(rule.days, preset.days);
                  return (
                    <Chip
                      key={preset.label}
                      label={preset.label}
                      size="small"
                      clickable
                      color={selected ? 'primary' : 'default'}
                      variant={selected ? 'filled' : 'outlined'}
                      onClick={() => handleApplyPreset(rule.id, preset.days)}
                      sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                    />
                  );
                })}
              </Stack>

              {/* Botões dos dias da semana */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                  gap: 0.75,
                }}
              >
                {WEEK_DAYS.map((day) => {
                  const selected = rule.days.includes(day.key);
                  return (
                    <Tooltip key={day.key} title={day.fullLabel}>
                      <Button
                        type="button"
                        size="small"
                        variant={selected ? 'contained' : 'outlined'}
                        color={selected ? 'primary' : 'inherit'}
                        onClick={() => handleToggleDay(rule.id, day.key)}
                        sx={{
                          minWidth: 0,
                          px: 0.5,
                          py: 0.85,
                          borderRadius: 1.5,
                          fontWeight: 800,
                          fontSize: '0.75rem',
                          textTransform: 'none',
                          borderColor: selected ? 'primary.main' : 'divider',
                          color: selected
                            ? 'primary.contrastText'
                            : 'text.secondary',
                          bgcolor: selected ? 'primary.main' : 'background.paper',
                          boxShadow: 'none',
                          '&:hover': {
                            boxShadow: 'none',
                            borderColor: 'primary.main',
                            bgcolor: selected
                              ? 'primary.dark'
                              : alpha(theme.palette.primary.main, 0.08),
                          },
                        }}
                      >
                        {day.shortLabel}
                      </Button>
                    </Tooltip>
                  );
                })}
              </Box>

              {/* Selects de Abertura e Fechamento */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 1.5,
                }}
              >
                <FormControl fullWidth size="small">
                  <InputLabel id={`open-time-${rule.id}`}>Abre às</InputLabel>
                  <Select
                    labelId={`open-time-${rule.id}`}
                    label="Abre às"
                    value={rule.openTime}
                    onChange={(e) =>
                      updateRule(rule.id, (prev) => ({
                        ...prev,
                        openTime: e.target.value,
                      }))
                    }
                    MenuProps={{ PaperProps: { sx: { maxHeight: 280 } } }}
                  >
                    {openOptions.map((time) => (
                      <MenuItem key={time} value={time}>
                        {time}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth size="small">
                  <InputLabel id={`close-time-${rule.id}`}>
                    Fecha às
                  </InputLabel>
                  <Select
                    labelId={`close-time-${rule.id}`}
                    label="Fecha às"
                    value={rule.closeTime}
                    onChange={(e) =>
                      updateRule(rule.id, (prev) => ({
                        ...prev,
                        closeTime: e.target.value,
                      }))
                    }
                    MenuProps={{ PaperProps: { sx: { maxHeight: 280 } } }}
                  >
                    {closeOptions.map((time) => (
                      <MenuItem key={time} value={time}>
                        {time}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            </Stack>
          </Paper>
        );
      })}

      {/* Ações extras (adicionar turno / limpar) */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        gap={1}
      >
        {activeRules.length < MAX_RULES ? (
          <Button
            type="button"
            size="small"
            variant="outlined"
            startIcon={<IconPlus size={15} />}
            onClick={handleAddRule}
            sx={{ textTransform: 'none', fontWeight: 700 }}
          >
            Adicionar outro turno / dia
          </Button>
        ) : (
          <Box />
        )}

        {previewText ? (
          <Button
            type="button"
            size="small"
            color="inherit"
            onClick={handleClearAll}
            sx={{
              textTransform: 'none',
              color: 'text.secondary',
              fontSize: '0.75rem',
            }}
          >
            Limpar horário
          </Button>
        ) : null}
      </Stack>

      {/* Prévia em tempo real */}
      <Box
        sx={{
          px: 1.5,
          py: 1.15,
          borderRadius: 1.75,
          border: '1px dashed',
          borderColor: previewText ? 'primary.main' : 'divider',
          bgcolor: previewText
            ? alpha(theme.palette.primary.main, isDark ? 0.1 : 0.05)
            : 'background.default',
          display: 'flex',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <IconClock
          size={17}
          color={
            previewText
              ? theme.palette.primary.main
              : theme.palette.text.disabled
          }
          style={{ flexShrink: 0 }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            display="block"
            sx={{ lineHeight: 1.2 }}
          >
            Como aparece no cardápio:
          </Typography>
          <Typography
            variant="body2"
            fontWeight={700}
            color={previewText ? 'text.primary' : 'text.disabled'}
            sx={{ wordBreak: 'break-word' }}
          >
            {previewText || 'Nenhum dia selecionado (horário oculto)'}
          </Typography>
        </Box>
      </Box>
    </Stack>
  );
};

export default OpeningHoursEditor;
