export type WeekDayKey = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom';

export interface WeekDayOption {
  key: WeekDayKey;
  shortLabel: string;
  fullLabel: string;
}

export const WEEK_DAYS: readonly WeekDayOption[] = [
  { key: 'seg', shortLabel: 'Seg', fullLabel: 'Segunda' },
  { key: 'ter', shortLabel: 'Ter', fullLabel: 'Terça' },
  { key: 'qua', shortLabel: 'Qua', fullLabel: 'Quarta' },
  { key: 'qui', shortLabel: 'Qui', fullLabel: 'Quinta' },
  { key: 'sex', shortLabel: 'Sex', fullLabel: 'Sexta' },
  { key: 'sab', shortLabel: 'Sáb', fullLabel: 'Sábado' },
  { key: 'dom', shortLabel: 'Dom', fullLabel: 'Domingo' },
];

export const WEEK_DAY_PRESETS: readonly {
  label: string;
  days: readonly WeekDayKey[];
}[] = [
  {
    label: 'Todos os dias',
    days: ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'],
  },
  {
    label: 'Seg a Sex',
    days: ['seg', 'ter', 'qua', 'qui', 'sex'],
  },
  {
    label: 'Ter a Dom',
    days: ['ter', 'qua', 'qui', 'sex', 'sab', 'dom'],
  },
  {
    label: 'Fim de semana',
    days: ['sex', 'sab', 'dom'],
  },
];

export const TIME_OPTIONS: readonly string[] = Array.from(
  { length: 48 },
  (_, index) => {
    const hours = String(Math.floor(index / 2)).padStart(2, '0');
    const minutes = index % 2 === 0 ? '00' : '30';
    return `${hours}:${minutes}`;
  },
);

export interface OpeningHoursRule {
  id: string;
  days: WeekDayKey[];
  openTime: string;
  closeTime: string;
}

const DAY_INDEX: Record<WeekDayKey, number> = {
  seg: 0,
  ter: 1,
  qua: 2,
  qui: 3,
  sex: 4,
  sab: 5,
  dom: 6,
};

const DAY_LABEL: Record<WeekDayKey, string> = {
  seg: 'Seg',
  ter: 'Ter',
  qua: 'Qua',
  qui: 'Qui',
  sex: 'Sex',
  sab: 'Sáb',
  dom: 'Dom',
};

const DAY_ALIASES: Record<string, WeekDayKey> = {
  seg: 'seg',
  segunda: 'seg',
  'segunda-feira': 'seg',
  ter: 'ter',
  terca: 'ter',
  'terca-feira': 'ter',
  qua: 'qua',
  quarta: 'qua',
  'quarta-feira': 'qua',
  qui: 'qui',
  quinta: 'qui',
  'quinta-feira': 'qui',
  sex: 'sex',
  sexta: 'sex',
  'sexta-feira': 'sex',
  sab: 'sab',
  sabado: 'sab',
  dom: 'dom',
  domingo: 'dom',
};

function stripAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function sortWeekDays(days: readonly WeekDayKey[]): WeekDayKey[] {
  const unique = Array.from(new Set(days));
  return unique.sort((a, b) => DAY_INDEX[a] - DAY_INDEX[b]);
}

export function formatWeekDays(days: readonly WeekDayKey[]): string {
  const sorted = sortWeekDays(days);
  if (sorted.length === 0) return '';
  if (sorted.length === 7) return 'Todos os dias';

  const runs: WeekDayKey[][] = [];
  for (const day of sorted) {
    const currentRun = runs[runs.length - 1];
    if (
      currentRun &&
      DAY_INDEX[day] === DAY_INDEX[currentRun[currentRun.length - 1]] + 1
    ) {
      currentRun.push(day);
    } else {
      runs.push([day]);
    }
  }

  const tokens: string[] = [];
  for (const run of runs) {
    if (run.length >= 3) {
      tokens.push(`${DAY_LABEL[run[0]]} a ${DAY_LABEL[run[run.length - 1]]}`);
    } else {
      for (const day of run) {
        tokens.push(DAY_LABEL[day]);
      }
    }
  }

  if (tokens.length === 1) return tokens[0];
  return `${tokens.slice(0, -1).join(', ')} e ${tokens[tokens.length - 1]}`;
}

export function formatTimeBr(hhmm: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return hhmm;
  const [, hours, minutes] = match;
  return minutes === '00' ? `${hours}h` : `${hours}h${minutes}`;
}

export function formatOpeningHoursRule(rule: OpeningHoursRule): string {
  const daysText = formatWeekDays(rule.days);
  if (!daysText || !rule.openTime || !rule.closeTime) return '';
  return `${daysText} · ${formatTimeBr(rule.openTime)} às ${formatTimeBr(rule.closeTime)}`;
}

export function formatOpeningHours(rules: readonly OpeningHoursRule[]): string {
  return rules
    .map((rule) => formatOpeningHoursRule(rule))
    .filter((part) => part.length > 0)
    .join(' | ');
}

function parseTimeToken(hoursRaw: string, minutesRaw?: string): string | null {
  const h = Number(hoursRaw);
  const m = minutesRaw ? Number(minutesRaw) : 0;
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseDayAlias(token: string): WeekDayKey | null {
  const clean = stripAccents(token).replace(/[^a-z-]/g, '');
  return DAY_ALIASES[clean] ?? null;
}

function parseDaysExpression(rawDays: string): WeekDayKey[] | null {
  const normalized = stripAccents(rawDays).trim();
  if (!normalized) return null;

  if (
    normalized.includes('todos os dias') ||
    normalized === 'diariamente' ||
    normalized === 'todos dias'
  ) {
    return WEEK_DAYS.map((d) => d.key);
  }

  const collected: WeekDayKey[] = [];
  // Divide por vírgula ou " e "
  const chunks = normalized
    .split(/\s*,\s*|\s+e\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  if (chunks.length === 0) return null;

  for (const chunk of chunks) {
    const rangeMatch = /^([a-z-]+)\s+(?:a|ate|-|–)\s+([a-z-]+)$/.exec(chunk);
    if (rangeMatch) {
      const startDay = parseDayAlias(rangeMatch[1]);
      const endDay = parseDayAlias(rangeMatch[2]);
      if (!startDay || !endDay) return null;

      let cursor = DAY_INDEX[startDay];
      const endIdx = DAY_INDEX[endDay];
      collected.push(WEEK_DAYS[cursor].key);
      let guard = 0;
      while (cursor !== endIdx && guard < 7) {
        cursor = (cursor + 1) % 7;
        collected.push(WEEK_DAYS[cursor].key);
        guard += 1;
      }
      continue;
    }

    const single = parseDayAlias(chunk);
    if (!single) return null;
    collected.push(single);
  }

  return sortWeekDays(collected);
}

export interface ParsedOpeningHours {
  rules: OpeningHoursRule[];
  legacyText: string | null;
}

export function createEmptyOpeningHoursRule(id: string): OpeningHoursRule {
  return {
    id,
    days: [],
    openTime: '18:00',
    closeTime: '23:00',
  };
}

export function parseOpeningHours(
  raw: string | null | undefined,
): ParsedOpeningHours {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { rules: [], legacyText: null };
  }

  const segments = trimmed
    .split(/\s*[|;]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length === 0) {
    return { rules: [], legacyText: null };
  }

  const timeRangeRegex =
    /(\d{1,2})(?:(?::|h)(\d{2})|h)\s*(?:às|as|a|-|–)\s*(\d{1,2})(?:(?::|h)(\d{2})|h)\s*$/i;

  const parsedRules: OpeningHoursRule[] = [];

  for (let i = 0; i < segments.length; i += 1) {
    const segment = segments[i];
    const match = timeRangeRegex.exec(segment);
    if (!match) {
      return { rules: [], legacyText: trimmed };
    }

    const openTime = parseTimeToken(match[1], match[2]);
    const closeTime = parseTimeToken(match[3], match[4]);
    if (!openTime || !closeTime) {
      return { rules: [], legacyText: trimmed };
    }

    const daysPart = segment
      .slice(0, match.index)
      .replace(/[\s·•:,-]+$/g, '')
      .trim();

    const days = parseDaysExpression(daysPart);
    if (!days || days.length === 0) {
      return { rules: [], legacyText: trimmed };
    }

    parsedRules.push({
      id: `rule-${i + 1}`,
      days,
      openTime,
      closeTime,
    });
  }

  return { rules: parsedRules, legacyText: null };
}

/**
 * Aplica máscara brasileira de telefone/WhatsApp:
 * - Fixo (10 dígitos): (11) 3333-4444
 * - Celular (11 dígitos): (11) 99999-9999
 * Também remove automaticamente o DDI "55" quando colado com 12 ou 13 dígitos.
 */
export function formatBrazilPhoneMask(rawValue: string): string {
  let digits = rawValue.replace(/\D/g, '');

  if (
    (digits.length === 12 || digits.length === 13) &&
    digits.startsWith('55')
  ) {
    digits = digits.slice(2);
  }

  digits = digits.slice(0, 11);

  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function extractPhoneDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function isValidBrazilPhoneOrEmpty(value: string): boolean {
  const digits = extractPhoneDigits(value);
  return digits.length === 0 || digits.length === 10 || digits.length === 11;
}

export function normalizeSearchText(value: string): string {
  return stripAccents(value).trim();
}

export interface OpeningStatusInfo {
  isOpen: boolean;
  label: string;
  detail: string;
}

const JS_DAY_TO_KEY: readonly WeekDayKey[] = [
  'dom',
  'seg',
  'ter',
  'qua',
  'qui',
  'sex',
  'sab',
];

function hhmmToMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

/**
 * Avalia se o estabelecimento está aberto agora com base no horário estruturado salvo.
 * Suporta múltiplos turnos e horários que viram a madrugada (ex.: 18h às 02h).
 * Retorna null quando o horário está vazio ou em formato de texto livre não estruturado.
 */
export function getOpeningStatus(
  rawOpeningHours: string | null | undefined,
  now: Date = new Date(),
): OpeningStatusInfo | null {
  const parsed = parseOpeningHours(rawOpeningHours);
  if (parsed.legacyText || parsed.rules.length === 0) {
    return null;
  }

  const todayJsDay = now.getDay();
  const todayKey = JS_DAY_TO_KEY[todayJsDay];
  const yesterdayKey = JS_DAY_TO_KEY[(todayJsDay + 6) % 7];
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  for (const rule of parsed.rules) {
    const openMin = hhmmToMinutes(rule.openTime);
    const closeMin = hhmmToMinutes(rule.closeTime);
    if (openMin === null || closeMin === null) continue;

    const crossesMidnight = closeMin <= openMin;

    if (!crossesMidnight) {
      if (
        rule.days.includes(todayKey) &&
        nowMinutes >= openMin &&
        nowMinutes < closeMin
      ) {
        return {
          isOpen: true,
          label: 'Aberto agora',
          detail: `até ${formatTimeBr(rule.closeTime)}`,
        };
      }
    } else {
      const openFromToday =
        rule.days.includes(todayKey) && nowMinutes >= openMin;
      const openFromYesterday =
        rule.days.includes(yesterdayKey) && nowMinutes < closeMin;

      if (openFromToday || openFromYesterday) {
        return {
          isOpen: true,
          label: 'Aberto agora',
          detail: `até ${formatTimeBr(rule.closeTime)}`,
        };
      }
    }
  }

  // Fechado agora: procura o próximo horário de abertura nos próximos 7 dias
  for (let offset = 0; offset < 7; offset += 1) {
    const dayKey = JS_DAY_TO_KEY[(todayJsDay + offset) % 7];
    const candidates = parsed.rules
      .filter((rule) => rule.days.includes(dayKey))
      .map((rule) => ({
        openMin: hhmmToMinutes(rule.openTime) ?? 9999,
        openTime: rule.openTime,
      }))
      .filter((c) => (offset === 0 ? c.openMin > nowMinutes : c.openMin < 9999))
      .sort((a, b) => a.openMin - b.openMin);

    if (candidates.length > 0) {
      const next = candidates[0];
      const dayLabel =
        offset === 0
          ? 'hoje'
          : offset === 1
            ? 'amanhã'
            : DAY_LABEL[dayKey];
      return {
        isOpen: false,
        label: 'Fechado agora',
        detail: `abre ${dayLabel} às ${formatTimeBr(next.openTime)}`,
      };
    }
  }

  return {
    isOpen: false,
    label: 'Fechado agora',
    detail: '',
  };
}
