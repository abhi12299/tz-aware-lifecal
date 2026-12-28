import type { Outlook } from "./forecast";

const HOUR = 3_600_000;
const TIMEOUT = 10_000;
/**
 * MET Norway asks no key, but every app has to say who it is and where to
 * reach whoever runs it.
 */
const USER_AGENT = "lifecal/1.0 github.com/abhi12299/tz-aware-lifecal";

interface Entry {
  time: string;
  data: {
    instant: {
      details: { air_temperature?: number; cloud_area_fraction?: number };
    };
    /** Missing from about two and a half days ahead. */
    next_1_hours?: {
      summary: { symbol_code: string };
      details: { precipitation_amount?: number };
    };
  };
}

/** Their name for the weather, such as "lightrainshowers_day", as a WMO code. */
export function codeForSymbol(symbol: string): number {
  const pick = (light: number, moderate: number, heavy: number) =>
    symbol.startsWith("light")
      ? light
      : symbol.startsWith("heavy")
        ? heavy
        : moderate;
  const isShower = symbol.includes("showers");
  if (symbol.includes("thunder")) return pick(95, 95, 97);
  if (symbol.includes("sleet")) return pick(68, 68, 69);
  if (symbol.includes("snow"))
    return isShower ? pick(85, 85, 86) : pick(71, 73, 75);
  if (symbol.includes("rain"))
    return isShower ? pick(80, 81, 82) : pick(61, 63, 65);
  return symbol.startsWith("fog") ? 45 : 3;
}

/** The forecast by MET Norway, for when Open-Meteo cannot be had. */
export async function loadMetNorway(
  latitude: number,
  longitude: number,
): Promise<Outlook> {
  const response = await fetch(
    `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${latitude}&lon=${longitude}`,
    {
      cache: "no-store",
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT),
    },
  );
  if (!response.ok) throw new Error(`status ${response.status}`);
  const { geometry, properties } = (await response.json()) as {
    geometry: { coordinates: number[] };
    properties: { timeseries: Entry[] };
  };
  const entries = properties.timeseries;
  const hours = entries.flatMap(({ time, data }, i) => {
    const at = Date.parse(time);
    const { air_temperature: celsius, cloud_area_fraction: percent } =
      data.instant.details;
    // They give the rain of the hour ahead, and a reading has the hour behind.
    const before = entries[i - 1];
    const isHourly = !before || at - Date.parse(before.time) === HOUR;
    if (!isHourly || celsius === undefined || percent === undefined) return [];
    const code = codeForSymbol(
      before?.data.next_1_hours?.summary.symbol_code ?? "",
    );
    return [
      {
        at,
        code,
        cover: Math.min(1, Math.max(0, percent / 100)),
        celsius,
        chance: code > 48 ? 1 : 0,
      },
    ];
  });
  if (hours.length < 24) throw new Error("too few hours");
  return { hours, height: geometry.coordinates[2] ?? 0 };
}
