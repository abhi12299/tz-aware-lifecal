const DAY_MS = 86_400_000;

/** A calendar date as someone in a given timezone would read it off the wall. */
export interface CalendarDate {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
}

export interface YearProgress {
  dayOfYear: number;
  daysInYear: number;
  daysLeft: number;
}

export function dateInTimezone(
  timezone: string,
  now: Date = new Date(),
): CalendarDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [year, month, day] = parts.split("-").map(Number);
  return { year, month, day };
}

/** Reads "YYYY-MM-DD", or returns null if it is not a real date. */
export function parseCalendarDate(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isReal =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return isReal ? { year, month, day } : null;
}

export function daysInYear(year: number): number {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
}

/**
 * Counts in UTC, where every day is exactly 24 hours. Subtracting local
 * midnights loses an hour once summer time starts, which puts the count a day
 * behind.
 */
export function yearProgress({ year, month, day }: CalendarDate): YearProgress {
  const total = daysInYear(year);
  const dayOfYear =
    (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / DAY_MS + 1;
  return { dayOfYear, daysInYear: total, daysLeft: total - dayOfYear };
}

export function dateFromDayOfYear(
  year: number,
  dayOfYear: number,
): CalendarDate {
  const date = new Date(Date.UTC(year, 0, dayOfYear));
  return {
    year,
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

/** The moment a clock in `timezone` shows `minutes` past midnight on a date. */
export function momentInTimezone(
  { year, month, day }: CalendarDate,
  minutes: number,
  timezone: string,
): Date {
  const wanted = Date.UTC(year, month - 1, day, 0, minutes);
  const shownAt = (moment: number) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
      })
        .formatToParts(moment)
        .map(({ type, value }) => [type, Number(value)]),
    );
    return Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
    );
  };
  // Twice, because the first guess can land on the far side of a clock change.
  let moment = wanted;
  for (let i = 0; i < 2; i++) moment += wanted - shownAt(moment);
  return new Date(moment);
}

/** Minutes since midnight on a clock in `timezone`. */
export function minutesInTimezone(timezone: string, now: Date): number {
  const [hour, minute] = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(now)
    .split(":")
    .map(Number);
  return hour * 60 + minute;
}

export function formatClock(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = String(Math.floor(minutes % 60)).padStart(2, "0");
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? "am" : "pm"}`;
}

export function formatTime(moment: Date, timezone: string): string {
  // Nearest minute, not the minute just gone.
  const rounded = new Date(Math.round(moment.getTime() / 60_000) * 60_000);
  return formatClock(minutesInTimezone(timezone, rounded));
}

/** Reads "HH:MM" as minutes since midnight, or null if it is not a time. */
export function parseClock(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}
