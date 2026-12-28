import { nextCrossing } from "@/lib/astronomy/almanac";
import {
  moonPhaseAt,
  moonPosition,
  type Place,
  separation,
  sunEcliptic,
  sunPosition,
} from "@/lib/astronomy/ephemeris";
import type { CalendarDate } from "@/lib/calendar/date";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Days from one new moon to the next, on average. */
const LUNATION = 29.530588853;

/** A date on the calendar as a whole number: days since 1 January 1970. */
export type DayNumber = number;

/**
 * How surely an occasion falls on a date: "sure", or "maybe" where people of the
 * same country may keep one of two days. Null if it does not.
 */
export type Certainty = "sure" | "maybe" | null;
export type DateRule = (day: DayNumber, place: Place) => Certainty;

export const dayNumber = ({ year, month, day }: CalendarDate): DayNumber =>
  Date.UTC(year, month - 1, day) / DAY;

/** What clocks `zone` hours ahead of Greenwich show, as a moment and back. */
const momentOf = (day: DayNumber, hour: number, zone: number) =>
  new Date(day * DAY + (hour - zone) * HOUR);
const dayOf = (moment: Date, zone: number): DayNumber =>
  Math.floor((moment.getTime() + zone * HOUR) / DAY);

/** Signed difference between two angles, from -180 to 180. */
const turn = (from: number, to: number) =>
  ((((to - from) % 360) + 540) % 360) - 180;

/** The new moon closest to a moment. */
function newMoonNear(moment: Date): Date {
  let at = moment.getTime();
  for (let i = 0; i < 5; i++)
    at -= (turn(0, moonPhaseAt(new Date(at)) * 360) / 360) * LUNATION * DAY;
  return new Date(at);
}

const newMoonAfter = (newMoon: Date, months = 1) =>
  newMoonNear(new Date(newMoon.getTime() + months * LUNATION * DAY));

/** The same date every year. */
export const fixed =
  (month: number, date: number): DateRule =>
  (day) => {
    const at = new Date(day * DAY);
    const isIt = at.getUTCMonth() === month - 1 && at.getUTCDate() === date;
    return isIt ? "sure" : null;
  };

/** Some days after another rule. */
export const daysAfter =
  (days: number, rule: DateRule): DateRule =>
  (day, place) =>
    rule(day - days, place);

/**
 * For a feast that parts of a country keep by different rules. It is only sure
 * where all of them are, and on the same day.
 */
export const byEither =
  (...rules: DateRule[]): DateRule =>
  (day, place) => {
    const found = rules.map((rule) => rule(day, place));
    if (found.every((one) => one === "sure")) return "sure";
    return found.some((one) => one !== null) ? "maybe" : null;
  };

/** India keeps one date for the whole country, by its own clock. */
const INDIA = 5.5;

/**
 * The Sun's place among the stars, as Indian calendars count it. They start
 * from a star, and the usual count from the equinox drifts away from that.
 */
function sunAmongStars(moment: Date): number {
  const years = (moment.getTime() - Date.UTC(2000, 0, 1)) / (365.25 * DAY);
  return sunEcliptic(moment).longitude - (23.857 + 0.013956 * years);
}

/**
 * A day of an Indian lunar month. The month is the one in which the Sun reaches
 * `sun` degrees among the stars, so an extra month, which has no such moment,
 * never counts. Its 30 lunar days run from new moon to new moon, and are longer
 * or shorter than a day. The date is the last one on which that lunar day is
 * running at `hour`, or else the one on which it begins. If it also touches the
 * hours that the custom looks at on another date, almanacs are divided.
 */
export const indianMonth =
  ({
    sun,
    lunarDay,
    hour,
    hours: [from, to],
  }: {
    sun: number;
    lunarDay: number;
    hour: number;
    hours: [from: number, to: number];
  }): DateRule =>
  (day) => {
    /** Lunar days since the one we look for began, from -15 to 15. */
    const since = (date: DayNumber, at: number) =>
      turn((lunarDay - 1) * 12, moonPhaseAt(momentOf(date, at, INDIA)) * 360) /
      12;
    const runsAt = (date: DayNumber, at: number) =>
      since(date, at) >= 0 && since(date, at) < 1;
    const touches = (date: DayNumber) =>
      since(date, to) >= 0 && since(date, from) < 1;
    const isIt =
      (runsAt(day, hour) && !runsAt(day + 1, hour)) ||
      (since(day, hour) < 0 && since(day + 1, hour) >= 1);
    if (!isIt && !touches(day)) return null;
    // Halfway through the month, to find the new moons on both sides of it.
    const away = (0.5 - (lunarDay - 0.5) / 30) * LUNATION * DAY;
    const middle = momentOf(day, hour, INDIA).getTime() + away;
    const start = newMoonNear(new Date(middle - (LUNATION / 2) * DAY));
    const end = newMoonAfter(start);
    if (
      turn(sun, sunAmongStars(start)) >= 0 ||
      turn(sun, sunAmongStars(end)) < 0
    )
      return null;
    return isIt && !touches(day - 1) && !touches(day + 1) ? "sure" : "maybe";
  };

/**
 * The first day of the Chinese year, by clocks `zone` hours ahead of Greenwich.
 * The winter solstice is always in month 11, and a year of 13 months repeats the
 * first one in which the Sun does not enter a new twelfth of its circle.
 */
export const chineseNewYear =
  (zone: number): DateRule =>
  (day) => {
    const month = new Date(day * DAY).getUTCMonth();
    if (month > 1) return null;
    // Any other day has no new moon, and that is quick to see.
    const newMoon = newMoonNear(momentOf(day, 12, zone));
    if (dayOf(newMoon, zone) !== day) return null;
    const year = new Date(day * DAY).getUTCFullYear();
    const eleventh = (of: number) => {
      const solstice = dayOf(solsticeOf(of), zone);
      const near = newMoonNear(momentOf(solstice, 12, zone));
      return dayOf(near, zone) <= solstice ? near : newMoonAfter(near, -1);
    };
    const start = eleventh(year - 1);
    const starts = Array.from({ length: 14 }, (_, i) =>
      dayOf(newMoonAfter(start, i), zone),
    );
    const isLong = starts[13] === dayOf(eleventh(year), zone);
    const twelfth = (date: DayNumber) =>
      Math.floor(sunEcliptic(momentOf(date, 0, zone)).longitude / 30);
    const hasTerm = (i: number) =>
      twelfth(starts[i]) !== twelfth(starts[i + 1]);
    const isRepeated = isLong && (!hasTerm(1) || !hasTerm(2));
    return day === starts[isRepeated ? 3 : 2] ? "sure" : null;
  };

function solsticeOf(year: number): Date {
  let at = Date.UTC(year, 11, 21, 12);
  for (let i = 0; i < 4; i++)
    at += turn(sunEcliptic(new Date(at)).longitude, 270) * 1.0146 * DAY;
  return new Date(at);
}

/** How a country decides that the crescent which begins a month has come. */
export interface Sighting {
  /** Where it is looked for, if not at the place itself. */
  from?: Place;
  /**
   * Degrees above the horizon at sunset, and degrees from the Sun: the least
   * with which it has been reported, and what leaves no doubt.
   */
  least: [altitude: number, away: number];
  plain: [altitude: number, away: number];
}

/** The calendar of Mecca, which most Arab countries go by. */
export const BY_MECCA: Sighting = {
  from: { latitude: 21.42, longitude: 39.83 },
  least: [-0.3, 0],
  plain: [5, 5],
};
/** Around the 3 and 6.4 degrees that South East Asia has agreed on. */
export const BY_AGREEMENT: Sighting = { least: [2.5, 5.8], plain: [5, 8] };
/** An estimate of what a good eye can make out at the place itself. */
export const BY_EYE: Sighting = { least: [7.5, 9.4], plain: [11, 12] };

/** A new moon whose crescent began Shawwal, the tenth month. */
const SHAWWAL = Date.UTC(2026, 2, 19, 1, 23);

/**
 * A day of a month of the Islamic year, which is always 12 months from new moon
 * to new moon. A month begins once its first crescent has been seen at sunset.
 * This only estimates when that will be. If it is a close call, both dates are
 * possible.
 */
export const islamicMonth =
  (month: number, date: number, sighting: Sighting): DateRule =>
  (day, place) => {
    const from = sighting.from ?? place;
    const zone = from.longitude / 15;
    const first = day - date + 1;
    const newMoon = newMoonNear(momentOf(first - 1, 0, zone));
    const months = Math.round((newMoon.getTime() - SHAWWAL) / DAY / LUNATION);
    if ((months + 10 - month) % 12 !== 0) return null;
    const isSeen = (
      evening: DayNumber,
      [altitude, away]: [altitude: number, away: number],
    ) => {
      const noon = momentOf(evening, 12, zone);
      const sunset = nextCrossing((at) => sunPosition(from, at), noon)?.at;
      if (!sunset || sunset < newMoon) return false;
      const moon = moonPosition(from, sunset);
      return (
        moon.altitude >= altitude &&
        separation(moon, sunPosition(from, sunset)) >= away
      );
    };
    // By the third evening every month has begun.
    const start = dayOf(newMoon, zone);
    const [earliest, latest] = [sighting.least, sighting.plain].map(
      (limits) =>
        [start, start + 1].find((evening) => isSeen(evening, limits)) ??
        start + 2,
    );
    if (first <= earliest || first > latest + 1) return null;
    return earliest === latest ? "sure" : "maybe";
  };
