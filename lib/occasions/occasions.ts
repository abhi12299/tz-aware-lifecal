import type { Place } from "@/lib/astronomy/ephemeris";
import { type CalendarDate, minutesInTimezone } from "@/lib/calendar/date";
import { fitsClock } from "@/lib/calendar/location";
import {
  BY_AGREEMENT,
  BY_EYE,
  BY_MECCA,
  byEither,
  chineseNewYear,
  type DateRule,
  dayNumber,
  fixed,
  indianMonth,
  islamicMonth,
  type Sighting,
} from "./dates";
import * as At from "./places";

/** What people put out, and so what can be seen of it from a roof. */
export type Custom =
  "kites" | "lamps" | "bulbs" | "lanterns" | "tree" | "bonfire" | "fireworks";

interface Occasion {
  /** What it is called there. */
  name: string;
  on: DateRule;
  /** Null where it is kept, but not with anything seen from a roof. */
  custom: Custom | null;
  places: string[];
  /** Left out although a group in `places` has them. */
  except?: string[];
}

/** Its evenings, counted from the date itself, and the main one first. */
const EVENINGS: Partial<Record<Custom, number[]>> = {
  lamps: [0, -1],
  bulbs: [0, -1],
  lanterns: [0, -1, 1],
  tree: [0, -1],
  bonfire: [-1],
};

// The Sun among the stars, in degrees, when the month of each one is right.
const FISHES = 330;
const SCALES = 180;
/** The day after the last full moon of the Indian year. */
const holi: DateRule = (day, place) =>
  indianMonth({ sun: FISHES, lunarDay: 15, hour: 17, hours: [16, 18.5] })(
    day - 1,
    place,
  );
/** The last lunar day before the new moon, as the lamps are lit. */
const diwali = indianMonth({
  sun: SCALES,
  lunarDay: 30,
  hour: 18.5,
  hours: [17.5, 20],
});
/** In the south it is the lunar day before that, ahead of sunrise. */
const deepavali = indianMonth({
  sun: SCALES,
  lunarDay: 29,
  hour: 5,
  hours: [4, 6],
});

/** The feast after the month of fasting, and the one of the pilgrimage. */
const EIDS: [month: number, date: number][] = [
  [10, 1],
  [12, 10],
];
/**
 * Everywhere some go by Mecca and others by a crescent of their own, whatever
 * the country as a whole does, so both count.
 */
const eid =
  (sighting: Sighting, feasts = EIDS): DateRule =>
  (day, place) => {
    for (const [month, date] of feasts) {
      const found = byEither(
        islamicMonth(month, date, sighting),
        islamicMonth(month, date, BY_MECCA),
      )(day, place);
      if (found) return found;
    }
    return null;
  };

/**
 * One row for each name, date and custom. Where two fall together the first of
 * them is drawn. To add one, add a row: the rest follows from it.
 */
const OCCASIONS: Occasion[] = [
  {
    name: "Diwali",
    on: diwali,
    custom: "lamps",
    places: At.INDIA,
  },
  { name: "Tihar", on: diwali, custom: "lamps", places: At.NEPAL },
  { name: "Deepavali", on: deepavali, custom: "lamps", places: At.TAMIL },
  {
    name: "Holi",
    on: holi,
    custom: "bonfire",
    places: At.INDIA,
  },
  {
    name: "Independence Day",
    on: fixed(8, 15),
    custom: "kites",
    places: At.INDIA,
  },
  {
    name: "Eid",
    on: eid(BY_EYE),
    custom: "bulbs",
    places: At.OWN_CRESCENT,
  },
  { name: "Eid", on: eid(BY_MECCA), custom: "bulbs", places: At.ARAB },
  {
    name: "Bayram",
    on: eid(BY_MECCA),
    custom: "bulbs",
    places: At.TURKEY,
  },
  {
    name: "Hari Raya",
    on: eid(BY_AGREEMENT),
    custom: "bulbs",
    places: At.MALAY,
  },
  {
    name: "Lebaran",
    on: eid(BY_AGREEMENT, [EIDS[0]]),
    custom: "bulbs",
    places: At.INDONESIA,
  },
  {
    name: "Lunar New Year",
    on: chineseNewYear(8),
    custom: "lanterns",
    places: At.CHINESE,
  },
  {
    name: "Tet",
    on: chineseNewYear(7),
    custom: "lanterns",
    places: At.VIETNAM,
  },
  {
    name: "Christmas",
    on: fixed(12, 25),
    custom: "tree",
    places: At.CHRISTMAS,
    except: [...At.CHRISTMAS_LATE, ...At.TURKEY],
  },
  {
    name: "Christmas",
    on: fixed(1, 7),
    custom: "tree",
    places: At.CHRISTMAS_LATE,
  },
  {
    name: "New Year",
    on: fixed(1, 1),
    custom: "fireworks",
    places: At.MIDNIGHT,
  },
  {
    name: "New Year",
    on: fixed(1, 1),
    custom: null,
    places: At.QUIET_MIDNIGHT,
  },
];

export interface OccasionNow {
  /** For the words. Null on the evening before, and where dates are divided. */
  name: string | null;
  custom: Custom | null;
  /** Whether it is the day or the evening for that custom. */
  isOut: boolean;
  /** Only the evening before or after the main one, when less is put out. */
  isEve: boolean;
}

/** The new year is seen in for the first hour, and phones may run early. */
const MIDNIGHT_FROM = 23 * 60 + 50;
const MIDNIGHT_UNTIL = 60;
/** Until noon a night still belongs to the evening it began with. */
const NOON = 12 * 60;

/** What people keep at a place on this day or evening, if anything. */
export function occasionAt({
  date,
  now,
  timezone,
  place,
}: {
  date: CalendarDate;
  now: Date;
  timezone: string;
  place: Place;
}): OccasionNow | null {
  const today = dayNumber(date);
  const minutes = minutesInTimezone(timezone, now);
  const ahead = today * 1440 + minutes - now.getTime() / 60_000;
  if (!fitsClock(place, timezone, ahead)) return null;

  const evening = minutes < NOON ? today - 1 : today;
  let best: (OccasionNow & { rank: number }) | null = null;
  for (const { name, on, custom, places, except = [] } of OCCASIONS) {
    if (!At.isAmong(timezone, places) || At.isAmong(timezone, except)) continue;
    const isToday = on(today, place);
    let isOut = false;
    let isEve = false;
    if (custom === "kites") isOut = isToday !== null;
    else if (custom === "fireworks")
      isOut =
        (minutes < MIDNIGHT_UNTIL && isToday !== null) ||
        (minutes >= MIDNIGHT_FROM && on(today + 1, place) !== null);
    else if (custom) {
      const evenings = EVENINGS[custom] ?? [];
      const night = evenings.findIndex((after) => {
        const found = on(evening - after, place);
        // There is one fire, so it is not lit on two evenings to be safe.
        return custom === "bonfire" ? found === "sure" : found !== null;
      });
      isOut = night >= 0;
      isEve = night > 0;
    }
    if (!isToday && !isOut) continue;
    // The day itself comes before the evening before another.
    const rank = isToday ? 0 : isEve ? 2 : 1;
    if (best && best.rank <= rank) continue;
    const title = isToday === "sure" ? name : null;
    best = { name: title, custom, isOut, isEve, rank };
  }
  return best;
}
