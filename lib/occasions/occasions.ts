import type { Place } from "@/lib/astronomy/ephemeris";
import { type CalendarDate, minutesInTimezone } from "@/lib/calendar/date";
import { fitsClock } from "@/lib/calendar/location";

/** What people put out, and so what can be seen of it from a roof. */
export type Custom =
  | "kites"
  | "lamps"
  | "lanterns"
  | "tree"
  | "colors"
  | "party"
  /** Nothing, so only the name shows. */
  | "none";

/** A day in the holiday calendar of a country, as it is written there. */
export interface Holiday {
  /** Written as YYYY-MM-DD. */
  date: string;
  name: string;
  /** Whether it is a day off, and not only a day that some people keep. */
  isPublic: boolean;
}

/** A holiday that there is a drawing for. */
export interface Festival {
  date: string;
  /** Its plain name, for the words. */
  name: string;
  custom: Custom;
}

/**
 * What is drawn for which holiday. When and where each one is kept comes from
 * the calendars, so there are no dates or lists of countries here. The part of
 * a name in brackets is the one that is shown.
 */
const DRAWINGS: {
  custom: Custom;
  names: RegExp;
  /** Its plain name, where that is not a part of the one in the calendar. */
  called?: string;
  /** Only in this country, where others use the name for a day of their own. */
  country?: string;
  /** Only on this day, where other days have the same name. */
  day?: string;
  /** Also where it is not a day off. */
  isForAll?: boolean;
  /** Countries that list it, but where only its name shows. */
  named?: string[];
}[] = [
  { custom: "lamps", names: /^(Diwali|Deepavali)\b|^Laxmi Puja \((Tihar)\)/ },
  { custom: "colors", names: /^(Holi)\b|\((Holi)\)$/ },
  { custom: "kites", names: /^(Independence Day)$/, country: "IN" },
  {
    custom: "lanterns",
    names:
      /^((?:Chinese|Lunar|Vietnamese) New Year)(?:'s Day)?(?: \(First Day\))?$/,
  },
  {
    custom: "tree",
    names:
      /^(?:Orthodox |Coptic |Catholic )?(Christmas)(?: Day)?(?: \((?:Orthodox|Catholic\/Protestant|regional holiday)\))?$/,
  },
  {
    custom: "party",
    names:
      /^(?:Western |International )?(New Year)(?:'s)?(?: Day)?(?: Holiday)?(?: \(regional holiday\))?$/,
    day: "01-01",
    isForAll: true,
    named: ["BN", "SO"],
  },
  // Taiwan, Slovakia and Cuba list it as the day of their state.
  {
    custom: "party",
    names: /^(?:Republic|Liberation) Day$/,
    called: "New Year",
    day: "01-01",
  },
];

/** The holidays of a country that there is something to draw for. */
export function festivalsFrom(
  country: string,
  holidays: Holiday[],
): Festival[] {
  return holidays.flatMap(({ date, name, isPublic }) => {
    const plain = name.replace(/[’´]/g, "'");
    for (const row of DRAWINGS) {
      const { custom, names, called, day, isForAll, named } = row;
      const only = row.country;
      if ((only && only !== country) || !(isPublic || isForAll)) continue;
      if (day && !date.endsWith(day)) continue;
      const found = plain.match(names);
      const shown = called ?? found?.slice(1).find(Boolean);
      if (!found || !shown) continue;
      const isNamed = named?.includes(country);
      return [{ date, name: shown, custom: isNamed ? "none" : custom }];
    }
    return [];
  });
}

/** Its evenings, counted from the date itself, and the main one first. */
const EVENINGS: Partial<Record<Custom, number[]>> = {
  lamps: [0, -1],
  lanterns: [0, -1, 1],
  tree: [0, -1],
  colors: [-1],
};
/** On the last evening of the year people come together from this hour. */
const PARTY_FROM = 21 * 60;
/** Until noon a night still belongs to the evening it began with. */
const NOON = 12 * 60;

export interface OccasionNow {
  /** For the words. Null on the evening before. */
  name: string | null;
  custom: Custom;
  /** Whether it is the day itself. */
  isDay: boolean;
  /** Only the evening before or after the main one. */
  isEve: boolean;
}

const DAY = 86_400_000;

/** What people keep at a place on this day or evening, if anything. */
export function occasionAt({
  festivals,
  date: { year, month, day },
  now,
  timezone,
  place,
}: {
  festivals: Festival[];
  date: CalendarDate;
  now: Date;
  timezone: string;
  place: Place;
}): OccasionNow | null {
  const today = Date.UTC(year, month - 1, day) / DAY;
  const minutes = minutesInTimezone(timezone, now);
  const ahead = today * 1440 + minutes - now.getTime() / 60_000;
  if (!fitsClock(place, timezone, ahead)) return null;

  const evening = minutes < NOON ? today - 1 : today;
  let best: (OccasionNow & { rank: number }) | null = null;
  for (const { date, name, custom } of festivals) {
    const on = Date.parse(date) / DAY;
    if (Math.abs(on - today) > 2) continue;
    const isDay = on === today;
    const night = (EVENINGS[custom] ?? []).indexOf(evening - on);
    const isEve =
      custom === "party"
        ? on === today + 1 && minutes >= PARTY_FROM
        : custom === "colors"
          ? night === 0
          : night > 0;
    if (!isDay && !isEve && night < 0) continue;
    // The day itself comes before the evening before another.
    const rank = isDay ? 0 : isEve ? 2 : 1;
    if (best && best.rank <= rank) continue;
    best = { name: isDay ? name : null, custom, isDay, isEve, rank };
  }
  return best;
}
