interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const dateTimeFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = dateTimeFormatterCache.get(timeZone);

  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    dateTimeFormatterCache.set(timeZone, formatter);
  }

  return formatter;
}

export function getDatePartsInTimeZone(
  date: Date,
  timeZone: string,
): ZonedDateParts {
  const parts = getDateTimeFormatter(timeZone).formatToParts(date);
  const values: Record<string, number> = {};

  for (const part of parts) {
    if (part.type !== 'literal') {
      values[part.type] = Number(part.value);
    }
  }

  const rawHour = values.hour ?? 0;

  return {
    year: values.year ?? date.getUTCFullYear(),
    month: values.month ?? date.getUTCMonth() + 1,
    day: values.day ?? date.getUTCDate(),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: values.minute ?? 0,
    second: values.second ?? 0,
  };
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = getDatePartsInTimeZone(date, timeZone);
  const asUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const truncatedMs = Math.floor(date.getTime() / 1000) * 1000;
  return asUtcMs - truncatedMs;
}

function shiftCalendarDays(
  year: number,
  month: number,
  day: number,
  deltaDays: number,
): { year: number; month: number; day: number } {
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

function zonedMidnightToUtcDate(
  year: number,
  month: number,
  day: number,
  timeZone: string,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const initialOffset = getTimeZoneOffsetMs(new Date(utcGuess), timeZone);
  const adjustedGuess = utcGuess - initialOffset;
  const refinedOffset = getTimeZoneOffsetMs(new Date(adjustedGuess), timeZone);

  return new Date(utcGuess - refinedOffset);
}

export function getStartOfDayInTimeZone(
  referenceDate: Date,
  timeZone: string,
  offsetDays = 0,
): Date {
  const parts = getDatePartsInTimeZone(referenceDate, timeZone);
  const target = shiftCalendarDays(
    parts.year,
    parts.month,
    parts.day,
    offsetDays,
  );
  return zonedMidnightToUtcDate(
    target.year,
    target.month,
    target.day,
    timeZone,
  );
}

export function getDayBoundsInTimeZone(
  referenceDate: Date,
  timeZone: string,
): { start: Date; end: Date } {
  const parts = getDatePartsInTimeZone(referenceDate, timeZone);
  const start = zonedMidnightToUtcDate(
    parts.year,
    parts.month,
    parts.day,
    timeZone,
  );
  const nextDay = shiftCalendarDays(parts.year, parts.month, parts.day, 1);
  const end = zonedMidnightToUtcDate(
    nextDay.year,
    nextDay.month,
    nextDay.day,
    timeZone,
  );

  return { start, end };
}

export function formatDateKeyInTimeZone(date: Date, timeZone: string): string {
  const parts = getDatePartsInTimeZone(date, timeZone);
  const year = String(parts.year);
  const month = String(parts.month).padStart(2, '0');
  const day = String(parts.day).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateLabelInTimeZone(
  date: Date,
  timeZone: string,
): string {
  const parts = getDatePartsInTimeZone(date, timeZone);
  const day = String(parts.day).padStart(2, '0');
  const month = String(parts.month).padStart(2, '0');
  return `${day}/${month}`;
}

export function getRecentDateEntriesInTimeZone(
  referenceDate: Date,
  timeZone: string,
  daysCount: number,
): Array<{ date: string; label: string }> {
  const parts = getDatePartsInTimeZone(referenceDate, timeZone);
  const entries: Array<{ date: string; label: string }> = [];

  for (let offset = -(daysCount - 1); offset <= 0; offset += 1) {
    const target = shiftCalendarDays(
      parts.year,
      parts.month,
      parts.day,
      offset,
    );
    const monthStr = String(target.month).padStart(2, '0');
    const dayStr = String(target.day).padStart(2, '0');
    entries.push({
      date: `${target.year}-${monthStr}-${dayStr}`,
      label: `${dayStr}/${monthStr}`,
    });
  }

  return entries;
}
