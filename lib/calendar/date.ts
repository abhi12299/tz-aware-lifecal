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
