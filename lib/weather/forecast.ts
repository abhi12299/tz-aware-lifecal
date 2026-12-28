import { formatTime } from "@/lib/calendar/date";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** The weather at one moment, or over the hour before it for rain and snow. */
export interface Reading {
  /** Milliseconds since 1970. */
  at: number;
  /** What kind of weather, as a WMO code: 0 is clear, 95 a thunderstorm. */
  code: number;
  /** How much of the sky is covered, from 0 to 1. */
  cover: number;
  celsius: number;
  /** The share of forecasts that have rain or snow, from 0 to 1. */
  chance: number;
}

/** What the forecasts say, without what is seen right now. */
export interface Outlook {
  /** One an hour. */
  hours: Reading[];
  /** Metres above the sea. */
  height: number;
}

export interface Forecast {
  /** What an airport close by sees now, if there is one. */
  current: Reading | null;
  /** One an hour, from yesterday until tomorrow. */
  hours: Reading[];
}

type Falling = "rain" | "snow" | "storm";
type Kind = [name: string, falling?: Falling, strength?: number];

const KINDS: Record<number, Kind> = {
  4: ["Smoky"],
  5: ["Hazy"],
  6: ["Dusty"],
  10: ["Misty"],
  11: ["Patchy fog"],
  45: ["Foggy"],
  48: ["Freezing fog"],
  51: ["Light drizzle", "rain", 0.2],
  53: ["Drizzle", "rain", 0.3],
  55: ["Heavy drizzle", "rain", 0.4],
  56: ["Freezing drizzle", "rain", 0.3],
  57: ["Freezing drizzle", "rain", 0.4],
  61: ["Light rain", "rain", 0.45],
  63: ["Rain", "rain", 0.7],
  65: ["Heavy rain", "rain", 1],
  66: ["Freezing rain", "rain", 0.45],
  67: ["Freezing rain", "rain", 0.9],
  68: ["Sleet", "rain", 0.45],
  69: ["Heavy sleet", "rain", 0.9],
  71: ["Light snow", "snow", 0.4],
  73: ["Snow", "snow", 0.7],
  75: ["Heavy snow", "snow", 1],
  77: ["Light snow", "snow", 0.3],
  80: ["Light showers", "rain", 0.45],
  81: ["Showers", "rain", 0.7],
  82: ["Heavy showers", "rain", 1],
  85: ["Snow showers", "snow", 0.5],
  86: ["Heavy snow showers", "snow", 1],
  95: ["Thunderstorm", "storm", 0.8],
  96: ["Thunderstorm, hail", "storm", 0.9],
  97: ["Heavy thunderstorm", "storm", 1],
  99: ["Thunderstorm, hail", "storm", 1],
};
/** With nothing else going on, the name says how full of cloud the sky is. */
function cloudiness(cover: number): string {
  if (cover < 0.12) return "Clear";
  if (cover < 0.35) return "Mostly clear";
  if (cover < 0.65) return "Partly cloudy";
  return cover < 0.88 ? "Mostly cloudy" : "Cloudy";
}

const COMING: Record<Falling, string> = {
  rain: "Rain",
  snow: "Snow",
  storm: "Thunderstorm",
};

/** How far ahead to warn, and how likely it has to be. */
const AHEAD = 12 * HOUR;
const LIKELY = 0.5;

export interface Weather {
  name: string;
  celsius: number;
  cover: number;
  isFoggy: boolean;
  /** Thin mist, smoke or dust in the air. */
  isHazy: boolean;
  falling: Falling | null;
  /** How hard it is coming down, from 0 to 1. */
  strength: number;
  /** What is about to change, when that is worth knowing. */
  news: string | null;
}

/** The weather at a moment, or null if the forecast does not reach it. */
export function weatherAt(
  { current, hours }: Forecast,
  now: Date,
  timezone: string,
): Weather | null {
  const time = now.getTime();
  const next = hours.findIndex(({ at }) => at >= time);
  if (next < 1) return null;
  const [from, to] = [hours[next - 1], hours[next]];
  const share = (time - from.at) / (to.at - from.at);
  const between = (a: number, b: number) => a + (b - a) * share;
  const seen =
    current && Math.abs(current.at - time) < 30 * MINUTE
      ? current
      : {
          code: to.code,
          cover: between(from.cover, to.cover),
          celsius: between(from.celsius, to.celsius),
        };
  const [name, falling = null, strength = 0] = KINDS[seen.code] ?? [
    cloudiness(seen.cover),
  ];
  const isFoggy = seen.code === 45 || seen.code === 48;
  const isHazy = seen.code >= 4 && seen.code <= 11;

  // Each hour's rain fell in the hour before it, so that is when it began.
  const ahead = hours
    .slice(next)
    .map((hour) => ({
      kind: KINDS[hour.code]?.[1],
      chance: hour.chance,
      from: hour.at - HOUR,
    }))
    .filter((hour) => hour.from < time + AHEAD);
  const when = (start: number, soon: string, later: string) =>
    start < time + 30 * MINUTE
      ? soon
      : `${later} ${formatTime(new Date(start), timezone).replace(":00", "")}`;
  const likely = ahead.filter(({ kind, chance }) => kind && chance >= LIKELY);
  const storm = likely.find(({ kind }) => kind === "storm");
  const coming = falling === "storm" ? undefined : (storm ?? likely[0]);
  // Only worth saying if the forecasts knew about this rain.
  const dry = ahead[0]?.kind ? ahead.find(({ kind }) => !kind) : undefined;

  let news: string | null = null;
  if (coming?.kind && (!falling || coming.kind === "storm")) {
    const what = `${COMING[coming.kind]} likely`;
    news = when(coming.from, `${what} soon`, `${what} from`);
  } else if (falling && dry) news = when(dry.from, "Easing soon", "Easing by");

  return {
    name,
    celsius: seen.celsius,
    // Rain never falls from a clear sky, whatever the numbers say, and there
    // is no seeing through fog.
    cover: Math.max(seen.cover, falling ? 0.75 : 0, isFoggy ? 1 : 0),
    isFoggy,
    isHazy,
    falling,
    strength,
    news,
  };
}

/** The timezones of the United States, which goes by Fahrenheit. */
const FAHRENHEIT =
  /^(US\/|Pacific\/Honolulu$|America\/(Adak|Anchorage|Boise|Chicago|Denver|Detroit|Indiana|Juneau|Kentucky|Los_Angeles|Menominee|Metlakatla|New_York|Nome|North_Dakota|Phoenix|Sitka|Yakutat)(\/|$))/;

export function formatTemperature(celsius: number, timezone: string): string {
  const degrees = Math.round(
    FAHRENHEIT.test(timezone) ? celsius * 1.8 + 32 : celsius,
  );
  return `${degrees < 0 ? "–" : ""}${Math.abs(degrees)}°`;
}
