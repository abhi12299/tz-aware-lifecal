import { storedCopy } from "@/lib/stored-copy";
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

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
/** One name for a timezone that has several, such as Asia/Calcutta. */
const mainName = (timezone: string) =>
  new Intl.DateTimeFormat("en", { timeZone: timezone }).resolvedOptions()
    .timeZone;
const countries = new Map<string, string | null>();

/**
 * The country a timezone belongs to, from the timezone database that comes with
 * the runtime. Null for one that has none, such as UTC.
 */
export function countryOf(timezone: string): string | null {
  const known = countries.get(timezone);
  if (known !== undefined) return known;
  const wanted = mainName(timezone);
  const isIn = (code: string) => {
    // Codes of countries that are no more turn into those that came after.
    const [name] = Intl.getCanonicalLocales(`und-${code}`);
    if (name !== `und-${code}`) return false;
    const locale = new Intl.Locale(name) as Intl.Locale & {
      getTimeZones?: () => string[] | undefined;
      timeZones?: string[];
    };
    const zones = locale.getTimeZones?.() ?? locale.timeZones ?? [];
    return zones.some((zone) => zone === timezone || zone === wanted);
  };
  const country =
    LETTERS.flatMap((a) => LETTERS.map((b) => a + b)).find(isIn) ?? null;
  countries.set(timezone, country);
  return country;
}

/** Reads the days out of a calendar file. Long lines go on after a space. */
export function readCalendar(file: string): Holiday[] {
  const text = file.replace(/\r/g, "").replace(/\n[ \t]/g, "");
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

/**
 * The festivals of the country that a timezone belongs to. Only the name of the
 * country is passed on. Null if they cannot be looked up, and then the picture
 * is that of an ordinary day.
 */
export async function getFestivals(
  timezone: string,
): Promise<Festival[] | null> {
  const country = countryOf(timezone);
  if (!country) return null;
  const name = NAMED[country] ?? country.toLowerCase();
  const holidays = await storedCopy(
    ["holidays", name],
    () => loadCalendar(name),
    { fresh: FRESH, good: Number.POSITIVE_INFINITY, patience: PATIENCE },
  );
  // The calendar is kept as it came, so that better rules count at once.
  return holidays && festivalsFrom(country, holidays);
}
