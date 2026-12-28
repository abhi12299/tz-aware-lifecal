import type { Place } from "@/lib/astronomy/ephemeris";
import {
  type CalendarDate,
  minutesInTimezone,
  parseCalendarDate,
} from "@/lib/calendar/date";
import { fitsClock } from "@/lib/calendar/location";
import { hasEve, isAtHome, truthAt } from "./where";

/** What people put out, and so what can be seen of it from a roof. */
export type Custom =
  | "kites"
  | "lamps"
  | "lanterns"
  | "tree"
  /** The same tree, but Christmas is in January. */
  | "tree7"
  | "colors"
  | "party"
  /** New Year in Japan. */
  | "mochi"
  | "pot"
  | "flowers"
  | "fire"
  | "streamers"
  | "children"
  | "moon"
  | "grill"
  | "harvest"
  | "boat"
  | "tents"
  | "water"
  | "thread"
  | "kitefest"
  | "pumpkin"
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
  /** Kept in many countries, so it gives way to a festival of the country. */
  isWorldwide?: boolean;
  /** Not a day off. */
  isMinor?: boolean;
  /** At home in this part of the country. */
  isLocal?: boolean;
  /** Nothing is put out on the evening before. */
  hasNoEve?: boolean;
}

const DAY = 86_400_000;

const CHRISTMAS =
  /^(?:Orthodox |Coptic |Catholic )?(Christmas)(?: Day)?(?: \((?:Orthodox|Catholic\/Protestant|regional holiday)\))?$/;
const NEW_YEAR =
  /^(?:Western |International )?(New Year)(?:'s)?(?: Day)?(?: Holiday)?(?: \(regional holiday\))?$/;

/**
 * What is drawn for which holiday. When each one is kept comes from the
 * calendars, so there are no dates of festivals here. The part of a name in
 * brackets is the one that is shown.
 */
const DRAWINGS: {
  custom: Custom;
  names: RegExp;
  /** Its plain name, where that is not a part of the one in the calendar. */
  called?: string;
  /** Only in these countries, where others use the name for another day. */
  countries?: string[];
  /** Only on these days, where other days have the same name. */
  days?: string[];
  /** How many days later than the festival the calendar has it. */
  late?: number;
  /** Also where it is not a day off. */
  isForAll?: boolean;
  /** Kept in many countries, so a festival of the country comes first. */
  isWorldwide?: boolean;
  /** Nothing is put out on the evening before. */
  hasNoEve?: boolean;
}[] = [
  {
    custom: "lamps",
    names:
      /^(Diwali|Divali|Deepavali)(?:\/Deepavali)?(?: \(regional holiday\))?$|^Laxmi Puja \((Tihar)\)$/,
  },
  { custom: "colors", names: /^(Holi)(?: Phagwa)?$|\((Holi)\)$/ },
  { custom: "kites", names: /^(Independence Day)$/, countries: ["IN"] },
  {
    custom: "lanterns",
    names:
      /^((?:Chinese|Lunar|Vietnamese) New Year)(?:'s Day)?(?: \(First Day\))?$/,
  },
  // The new year of the Moon in Korea, which is kept without lanterns.
  { custom: "none", names: /^(Seollal)$/ },
  {
    custom: "tree7",
    names: CHRISTMAS,
    days: ["01-06", "01-07"],
    isWorldwide: true,
  },
  { custom: "tree", names: CHRISTMAS, isWorldwide: true },
  {
    custom: "mochi",
    names: NEW_YEAR,
    countries: ["JP"],
    days: ["01-01"],
    isForAll: true,
  },
  {
    custom: "party",
    names: NEW_YEAR,
    days: ["01-01"],
    isForAll: true,
    isWorldwide: true,
  },
  // Taiwan, Slovakia and Cuba list it as the day of their state.
  {
    custom: "party",
    names: /^(?:Republic|Liberation) Day$/,
    called: "New Year",
    days: ["01-01"],
    isWorldwide: true,
  },
  { custom: "pot", names: /^(Janmashtami)$/, countries: ["IN"] },
  // Swedes raise a pole with flowers. Everybody else lights a fire.
  { custom: "flowers", names: /^(Midsummer) Day$/, countries: ["SE"] },
  // The dance is on the day before, which is listed but is no day off.
  {
    custom: "flowers",
    names: /^(Midsummer Eve)$/,
    countries: ["SE"],
    isForAll: true,
    hasNoEve: true,
  },
  // Finland and Latvia list the evening of the fire as a day of its own.
  { custom: "fire", names: /^(Midsummer Eve)$/, hasNoEve: true },
  { custom: "fire", names: /^(Midsummer)(?: Day)?$/ },
  { custom: "fire", names: /^(St John's Day)$/, countries: ["LT"] },
  { custom: "streamers", names: /^(Children's Day)$/, countries: ["JP"] },
  // In Uruguay the calendar has the name for the day of the Three Kings.
  {
    custom: "children",
    names: /^(?:International )?(Children's Day)$/,
    countries: ["CV", "KR", "MD", "MN", "RO", "ST", "TW", "VU"],
  },
  { custom: "harvest", names: /^(Chuseok)$/ },
  // On that evening families in Taiwan have a barbecue outdoors.
  { custom: "grill", names: /^(Mid-Autumn Festival)$/, countries: ["TW"] },
  { custom: "moon", names: /^(Mid-Autumn Festival)$/, isForAll: true },
  {
    custom: "moon",
    names: /^Day after the Mid-Autumn-Festival$/,
    called: "Mid-Autumn Festival",
    countries: ["MO"],
    late: 1,
  },
  { custom: "boat", names: /^(Dragon Boat Festival)$/ },
  {
    custom: "tents",
    names:
      /^(Nauryz|Nooruz|Nowruz|Navruz)(?: Holiday| Bayram| Celebration| National Holiday|\/Spring Holiday)?$/,
  },
  { custom: "water", names: /^(Songkran)(?: Holiday)?$|^Maha (Thingyan)\b/ },
  { custom: "thread", names: /^(Raksha Bandhan)$/, isForAll: true },
  { custom: "kitefest", names: /^(Makar Sankranti)$/, isForAll: true },
  {
    custom: "pumpkin",
    names: /^(Halloween)$/,
    isForAll: true,
    isWorldwide: true,
  },
];

/** The holidays that there is something to draw for in a part of a country. */
export function festivalsFrom(
  country: string,
  holidays: Holiday[],
  region: string | null = null,
): Festival[] {
  return holidays.flatMap(({ date, name, isPublic }) => {
    if (!parseCalendarDate(date)) return [];
    const plain = name.replace(/[’´]/g, "'").replace(/ \(tentative\)$/, "");
    for (const row of DRAWINGS) {
      const { custom, names, called, countries, days, late = 0 } = row;
      if (countries && !countries.includes(country)) continue;
      if (!isPublic && !row.isForAll) continue;
      if (days && !days.some((day) => date.endsWith(day))) continue;
      const found = plain.match(names);
      const shown = called ?? found?.slice(1).find(Boolean);
      if (!found || !shown) continue;
      const truth = truthAt(custom, country, region);
      if (truth === "none") return [];
      const on = new Date(Date.parse(date) - late * DAY);
      return [
        {
          date: on.toISOString().slice(0, 10),
          name: shown,
          custom: truth === "drawn" ? custom : "none",
          ...(row.isWorldwide && { isWorldwide: true }),
          ...(!isPublic && { isMinor: true }),
          ...(isAtHome(custom, region) && { isLocal: true }),
          ...((row.hasNoEve || !hasEve(custom, country, region)) && {
            hasNoEve: true,
          }),
        },
      ];
    }
    return [];
  });
}

/** The evenings it is kept on, counted from the date itself. */
const EVENINGS: Partial<Record<Custom, number[]>> = {
  lamps: [0, -1],
  lanterns: [0, -1, 1],
  tree: [0, -1],
  tree7: [0, -1],
  colors: [-1],
  pot: [0],
  flowers: [-1],
  fire: [-1],
  moon: [0],
  grill: [0],
  harvest: [-1],
  pumpkin: [0],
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
  /** Which of the two: whether it is the one after. */
  isAfter: boolean;
}

/**
 * What people keep at a place on this day or evening. Nearly always that is one
 * festival or none. If two meet, the first one here has the picture:
 *
 * 1. a festival of the country before one that is kept worldwide, also on the
 *    evening before it,
 * 2. a day off before one that is only listed, and the day itself before the
 *    evening before another,
 * 3. one that is at home in this part of the country.
 *
 * What has no drawing comes last. If the first one has nothing to show at that
 * hour or in that weather, the next one may. The words are always those of the
 * country's own festival, if there is one that day.
 */
export function occasionsAt({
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
}): OccasionNow[] {
  const today = Date.UTC(year, month - 1, day) / DAY;
  const minutes = minutesInTimezone(timezone, now);
  const ahead = today * 1440 + minutes - now.getTime() / 60_000;
  if (!fitsClock(place, timezone, ahead)) return [];

  const evening = minutes < NOON ? today - 1 : today;
  const found = festivals.flatMap((festival) => {
    const { date, name, custom, isWorldwide, isMinor, isLocal } = festival;
    const on = Date.parse(date) / DAY;
    if (Math.abs(on - today) > 2) return [];
    const isDay = on === today;
    const isKept =
      (EVENINGS[custom] ?? []).includes(evening - on) &&
      !(festival.hasNoEve && evening < on);
    const isEve =
      custom === "party" || custom === "mochi"
        ? on === today + 1 && minutes >= PARTY_FROM
        : isKept && evening !== on;
    if (!isDay && !isEve && !isKept) return [];
    const isAfter = isEve && evening > on;
    const order = [
      custom === "none",
      isWorldwide,
      isMinor,
      !isDay,
      isEve,
      !isLocal,
    ].map((one) => (one ? 1 : 0));
    return [
      {
        now: { name: isDay ? name : null, custom, isDay, isEve, isAfter },
        order,
        isOwn: !isWorldwide,
      },
    ];
  });
  const first = (a: number[], b: number[]) => {
    const at = a.findIndex((value, i) => value !== b[i]);
    return at < 0 ? 0 : a[at] - b[at];
  };
  found.sort((a, b) => first(a.order, b.order));
  const own = found.find(({ now, isOwn }) => isOwn && now.name)?.now.name;
  const all = found.map(({ now: one, isOwn }) => {
    // Some calendars list the eve too, and the same picture belongs to both.
    const same = found.filter(({ now }) => now.custom === one.custom);
    const name = one.name ?? same.find(({ now }) => now.name)?.now.name ?? null;
    return {
      ...one,
      name: isOwn ? name : (own ?? name),
      isDay: same.some(({ now }) => now.isDay),
      isEve: same.some(({ now }) => now.isEve),
    };
  });
  const keys = all.map((one) => JSON.stringify(one));
  return all.filter((_, i) => keys.indexOf(keys[i]) === i);
}
