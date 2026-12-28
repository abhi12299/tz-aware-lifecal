import type { Place } from "@/lib/astronomy/ephemeris";
import { storedCopy } from "@/lib/stored-copy";
import { regionAt } from "@/lib/terrain/region";
import { type Festival, festivalsFrom, type Holiday } from "./occasions";

const TIMEOUT = 10_000;
/** How long the first phone in a country waits for its calendar. */
const PATIENCE = 2500;
/** Calendars are filled in years ahead, but dates can still be corrected. */
const FRESH = 7 * 24 * 3_600_000;

/**
 * Google's holiday calendars go by the code of the country, but for the oldest
 * ones, which have a name of their own. One of those is "sa", for South Africa.
 */
const NAMED: Record<string, string> = {
  AT: "austrian",
  AU: "australian",
  BG: "bulgarian",
  BR: "brazilian",
  CA: "canadian",
  CN: "china",
  CZ: "czech",
  DE: "german",
  DK: "danish",
  ES: "spain",
  FI: "finnish",
  FR: "french",
  GB: "uk",
  GR: "greek",
  HK: "hong_kong",
  HR: "croatian",
  HU: "hungarian",
  ID: "indonesian",
  IE: "irish",
  IL: "jewish",
  IN: "indian",
  IT: "italian",
  JP: "japanese",
  KR: "south_korea",
  LT: "lithuanian",
  LV: "latvian",
  MX: "mexican",
  MY: "malaysia",
  NL: "dutch",
  NO: "norwegian",
  NZ: "new_zealand",
  PH: "philippines",
  PL: "polish",
  PT: "portuguese",
  RO: "romanian",
  RU: "russian",
  SA: "saudiarabian",
  SE: "swedish",
  SG: "singapore",
  SI: "slovenian",
  SK: "slovak",
  TR: "turkish",
  TW: "taiwan",
  UA: "ukrainian",
  US: "usa",
  VN: "vietnamese",
  ZA: "sa",
};

/**
 * Days that are shown in a country although its own calendar leaves them out,
 * and the country whose calendar has their dates.
 */
const BORROWED: Record<string, { from: string; names: RegExp }> = {
  IN: { from: "GB", names: /^Halloween$/ },
  // China lists the evening of the full Moon itself, others the day after it.
  SG: { from: "CN", names: /^Mid-Autumn Festival$/ },
  VN: { from: "CN", names: /^Mid-Autumn Festival$/ },
};

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const CODES = LETTERS.flatMap((a) => LETTERS.map((b) => a + b));
/** The country of each timezone, as far as the codes have been looked at. */
const countries = new Map<string, string>();
let looked = 0;

/** The timezones of a country. None for a code that no country has now. */
function zonesOf(code: string): string[] {
  // Codes of countries that are no more turn into those that came after.
  const [name] = Intl.getCanonicalLocales(`und-${code}`);
  if (name !== `und-${code}`) return [];
  const locale = new Intl.Locale(name) as Intl.Locale & {
    getTimeZones?: () => string[] | undefined;
    timeZones?: string[];
  };
  return locale.getTimeZones?.() ?? locale.timeZones ?? [];
}

/**
 * The country a timezone belongs to, from the timezone database that comes with
 * the runtime. Null for one that has none, such as UTC.
 */
export function countryOf(timezone: string): string | null {
  // One name for a timezone that has several, such as Asia/Calcutta.
  const { timeZone } = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
  }).resolvedOptions();
  const find = () => countries.get(timezone) ?? countries.get(timeZone);
  // Each code takes a moment to look up, so that is only done once.
  while (!find() && looked < CODES.length) {
    const code = CODES[looked++];
    for (const zone of zonesOf(code))
      if (!countries.has(zone)) countries.set(zone, code);
  }
  return find() ?? null;
}

/**
 * Reads the days out of a calendar file. Long lines go on after a space. Half a
 * file is no good, since it would take the place of a whole one.
 */
export function readCalendar(file: string): Holiday[] {
  const text = file
    .replace(/\r/g, "")
    .replace(/\n[ \t]/g, "")
    .trim();
  const count = (line: string) => text.split(`\n${line}`).length;
  const isWhole =
    text.startsWith("BEGIN:VCALENDAR\n") &&
    text.endsWith("\nEND:VCALENDAR") &&
    count("BEGIN:VEVENT") === count("END:VEVENT");
  if (!isWhole) throw new Error("not a whole calendar");
  const holidays = text
    .split("BEGIN:VEVENT")
    .slice(1)
    .flatMap((event): Holiday[] => {
      const read = (key: string) =>
        event.match(new RegExp(`^${key}[^:\n]*:(.*)$`, "m"))?.[1] ?? "";
      const [, year, month, day] =
        read("DTSTART").match(/^(\d{4})(\d\d)(\d\d)$/) ?? [];
      const name = read("SUMMARY").replace(/\\(.)/g, "$1").trim();
      if (!year || !name) return [];
      return [
        {
          date: `${year}-${month}-${day}`,
          name,
          isPublic: read("DESCRIPTION").startsWith("Public holiday"),
        },
      ];
    });
  if (holidays.length === 0) throw new Error("no days in it");
  return holidays.sort((a, b) => a.date.localeCompare(b.date));
}

async function loadCalendar(name: string): Promise<Holiday[]> {
  const id = encodeURIComponent(
    `en.${name}#holiday@group.v.calendar.google.com`,
  );
  const response = await fetch(
    `https://calendar.google.com/calendar/ical/${id}/public/basic.ics`,
    { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT) },
  );
  if (!response.ok) throw new Error(`status ${response.status}`);
  return readCalendar(await response.text());
}

/** The last copy of the calendar of a country. Null if there is none yet. */
function calendarOf(country: string): Promise<Holiday[] | null> {
  const name = NAMED[country] ?? country.toLowerCase();
  // The calendar is kept as it came, so that better rules count at once.
  return storedCopy(["holidays", name], () => loadCalendar(name), {
    fresh: FRESH,
    good: Number.POSITIVE_INFINITY,
    patience: PATIENCE,
  });
}

/**
 * The festivals of the country that a timezone belongs to, and how they are kept
 * in the part of it that a place is in. Only the name of the country is passed
 * on. Null if they cannot be looked up, and then the picture is that of an
 * ordinary day. The list is whole if every calendar for it was there.
 */
export async function getFestivals(
  timezone: string,
  place: Place,
): Promise<{ festivals: Festival[]; isWhole: boolean } | null> {
  const country = countryOf(timezone);
  if (!country) return null;
  const extra = BORROWED[country];
  // Both at once, so that the second one makes nobody wait longer.
  const [holidays, others] = await Promise.all([
    calendarOf(country),
    extra ? calendarOf(extra.from) : null,
  ]);
  if (!holidays) return null;
  // Abroad with the clock of home, or right by a border, there is no region.
  const area = regionAt(place);
  const region = area?.country === country ? area.region : null;
  const borrowed = (others ?? []).filter(({ name }) => extra.names.test(name));
  return {
    festivals: festivalsFrom(country, [...holidays, ...borrowed], region),
    isWhole: !extra || others !== null,
  };
}
