/** A local calendar date, formatted `YYYY-MM-DD`. Never derived from UTC. */
export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');
const DAY_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function dayKey(date: Date | number = new Date()): DayKey {
  const d = typeof date === 'number' ? new Date(date) : date;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isDayKey(value: unknown): value is DayKey {
  return typeof value === 'string' && DAY_KEY_RE.test(value);
}

/** Local midnight at the start of the given day. */
export function parseDayKey(key: DayKey): Date {
  const match = DAY_KEY_RE.exec(key);
  if (!match) throw new Error(`Invalid day key: ${key}`);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Calendar arithmetic through `setDate`, so DST days of 23 or 25 hours stay correct. */
export function addDays(key: DayKey, days: number): DayKey {
  const d = parseDayKey(key);
  d.setDate(d.getDate() + days);
  return dayKey(d);
}

/** The `count` days ending on `end`, oldest first. */
export function lastNDays(count: number, end: DayKey): DayKey[] {
  return Array.from({ length: count }, (_, i) => addDays(end, i - count + 1));
}

export function msUntilNextMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

/** Timestamp for a given local hour on a day; used to place migrated entries. */
export function atLocalHour(key: DayKey, hour: number): number {
  const d = parseDayKey(key);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function formatDayLong(key: DayKey): string {
  return parseDayKey(key).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function formatDayShort(key: DayKey): string {
  return parseDayKey(key).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function weekdayShort(key: DayKey): string {
  return parseDayKey(key).toLocaleDateString(undefined, { weekday: 'short' });
}

/** "9 Dec" (order follows the locale). */
export function formatDayMonth(key: DayKey): string {
  return parseDayKey(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** "3 Dec – 9 Dec" (order follows the locale). */
export function formatDayRange(start: DayKey, end: DayKey): string {
  return `${formatDayMonth(start)} – ${formatDayMonth(end)}`;
}

export function relativeDayLabel(key: DayKey, today: DayKey): string {
  if (key === today) return 'Today';
  if (key === addDays(today, -1)) return 'Yesterday';
  return formatDayShort(key);
}

/** The Monday that starts the week holding `key`. Weeks run Monday to Sunday (ISO 8601). */
export function startOfWeek(key: DayKey): DayKey {
  const offset = (parseDayKey(key).getDay() + 6) % 7;
  return addDays(key, -offset);
}

/** "This week", "Last week", or the week's dates for older weeks. */
export function weekLabel(weekStart: DayKey, today: DayKey): string {
  const thisWeek = startOfWeek(today);
  if (weekStart === thisWeek) return 'This week';
  if (weekStart === addDays(thisWeek, -7)) return 'Last week';
  return formatDayRange(weekStart, addDays(weekStart, 6));
}
