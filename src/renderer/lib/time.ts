/**
 * Time helpers built on the JavaScript Intl API, which uses the operating system's
 * time zone database — so daylight saving transitions are handled automatically.
 */

export interface ZonedParts {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number; // 0–23
  minute: number;
  second: number;
  weekday: number; // 0 = Sunday
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const partsCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone?: string): Intl.DateTimeFormat {
  const key = timeZone ?? '';
  let f = partsCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      weekday: 'short',
    });
    partsCache.set(key, f);
  }
  return f;
}

/** Wall-clock components of `date` in `timeZone` (system zone when omitted). */
export function getZonedParts(date: Date, timeZone?: string): ZonedParts {
  const out: Record<string, string> = {};
  for (const p of partsFormatter(timeZone).formatToParts(date)) out[p.type] = p.value;
  const hour = Number(out.hour) % 24; // some engines emit "24" at midnight
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour,
    minute: Number(out.minute),
    second: Number(out.second),
    weekday: WEEKDAYS.indexOf(out.weekday),
  };
}

export interface ClockDigits {
  hours: string;
  minutes: string;
  seconds: string;
  period: 'AM' | 'PM' | null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 24 h → "09"; 12 h → "9" (no leading zero), with AM/PM. */
export function clockDigits(p: Pick<ZonedParts, 'hour' | 'minute' | 'second'>, hour12: boolean): ClockDigits {
  if (!hour12) return { hours: pad(p.hour), minutes: pad(p.minute), seconds: pad(p.second), period: null };
  const h = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return { hours: String(h), minutes: pad(p.minute), seconds: pad(p.second), period: p.hour < 12 ? 'AM' : 'PM' };
}

/** Minutes east of UTC for `timeZone` at `date` (e.g. Asia/Kolkata → 330). */
export function offsetMinutes(date: Date, timeZone?: string): number {
  const p = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtc - truncated) / 60000);
}

export function formatOffset(minutes: number): string {
  const sign = minutes >= 0 ? '+' : '−';
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `GMT${sign}${h}${m ? `:${pad(m)}` : ''}`;
}

/** "+5h 30m", "−8h", "Same time" — difference between two offsets. */
export function formatDifference(minutes: number): string {
  if (minutes === 0) return 'Same time';
  const sign = minutes > 0 ? '+' : '−';
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${h ? `${h}h` : ''}${h && m ? ' ' : ''}${m ? `${m}m` : ''}`;
}

/** Short zone name such as "IST", "GMT+5:30" or "EST", as the OS reports it. */
export function zoneAbbreviation(date: Date, timeZone?: string, locale?: string): string {
  try {
    const parts = new Intl.DateTimeFormat(locale ?? 'en-US', { timeZone, timeZoneName: 'short' }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
  } catch {
    return '';
  }
}

export function systemTimeZone(): string {
  return canonicalZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
}

// Some systems still report legacy IANA names; show the current ones.
const ZONE_ALIASES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Pacific/Ponape': 'Pacific/Pohnpei',
};

export function canonicalZone(tz: string): string {
  return ZONE_ALIASES[tz] ?? tz;
}

/** "Asia/Kolkata" → "Kolkata". */
export function zoneCityName(tz: string): string {
  return (canonicalZone(tz).split('/').pop() ?? tz).replace(/_/g, ' ');
}

/** Calendar-day relationship of another zone to a reference zone: -1 yesterday, 0 today, 1 tomorrow. */
export function dayDelta(date: Date, timeZone: string, referenceZone?: string): number {
  const a = getZonedParts(date, timeZone);
  const b = getZonedParts(date, referenceZone);
  const da = Date.UTC(a.year, a.month - 1, a.day);
  const db = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((da - db) / 86_400_000);
}

export function dayLabel(delta: number): string {
  return delta === 0 ? 'Today' : delta === 1 ? 'Tomorrow' : delta === -1 ? 'Yesterday' : delta > 0 ? `+${delta} days` : `${delta} days`;
}

/** ISO-8601 week number. */
export function isoWeek(year: number, month: number, day: number): number {
  const d = new Date(Date.UTC(year, month - 1, day));
  const dow = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dow);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Locale-formatted date line, e.g. "Monday, 30 November 2026". */
export function formatDateLine(
  date: Date,
  opts: { weekday: boolean; date: boolean; timeZone?: string; locale?: string },
): string {
  if (!opts.weekday && !opts.date) return '';
  const f = new Intl.DateTimeFormat(opts.locale, {
    timeZone: opts.timeZone,
    weekday: opts.weekday ? 'long' : undefined,
    day: opts.date ? 'numeric' : undefined,
    month: opts.date ? 'long' : undefined,
    year: opts.date ? 'numeric' : undefined,
  });
  return f.format(date);
}

/** The instant at which `timeZone` shows the given wall-clock time on the given date. */
export function zonedTimeToInstant(
  wall: { year: number; month: number; day: number; hour: number; minute: number },
  timeZone?: string,
): Date {
  const guess = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
  // Two passes resolve the offset correctly except inside a DST gap, where the result
  // lands on the first valid instant after it.
  let t = guess - offsetMinutes(new Date(guess), timeZone) * 60000;
  t = guess - offsetMinutes(new Date(t), timeZone) * 60000;
  return new Date(t);
}
