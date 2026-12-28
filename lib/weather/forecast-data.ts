import type { Place } from "@/lib/astronomy/ephemeris";
import { firstGood } from "@/lib/first-good";
import { storedCopy } from "@/lib/stored-copy";
import { getReports, seenNear } from "./airports";
import type { Forecast, Outlook, Reading } from "./forecast";
import { loadMetNorway } from "./met-norway";

const MINUTE = 60_000;
/** The picture has to be ready while a phone waits for it. */
const PATIENCE = 2500;
const TIMEOUT = 10_000;
/** What Open-Meteo gets before MET Norway is asked as well. */
const HEAD_START = 1500;
/**
 * The weather services renew their forecasts every one to six hours, so one
 * from the last hourly visit is as good as new. What it is doing now comes from
 * the airports. MET Norway asks not to be asked again within half an hour.
 */
const FRESH = 45 * MINUTE;
const GOOD = 3 * 60 * MINUTE;
/** How far the forecast reaches back and ahead. */
const PAST_HOURS = 25;
const AHEAD_HOURS = 38;

/** Whether it is worth asking for the weather at a moment. */
export function isInForecast(moment: Date): boolean {
  const hours = (moment.getTime() - Date.now()) / (60 * MINUTE);
  return hours > -PAST_HOURS - 1 && hours < AHEAD_HOURS + 1;
}

/**
 * Forecasts from seven weather services. Any one of them can see rain where
 * there is none, so they vote. Over two days at 18 airports, that was wrong
 * about rain a third less often than the one Open-Meteo picks for a place.
 */
const MODELS = [
  "ecmwf_ifs025",
  "gfs_seamless",
  "icon_seamless",
  "ukmo_seamless",
  "meteofrance_seamless",
  "gem_seamless",
  "jma_seamless",
];
/** Millimetres in an hour that count as rain or snow. */
const WET = 0.1;
/** Rain or snow takes five of the seven. Fog takes four. */
const AGREED = 0.7;

type Columns = Record<string, (number | null)[]>;

const middle = (values: number[]) =>
  values.sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** What most of the forecasts say about one hour. */
function vote(columns: Columns, i: number): Reading {
  const read = (field: string) =>
    MODELS.map((model) => columns[`${field}_${model}`]?.[i]);
  const all = (field: string) => {
    const values = read(field).filter((value) => typeof value === "number");
    if (values.length === 0) throw new Error(`no ${field}`);
    return values;
  };
  const codes = read("weather_code");
  const amounts = read("precipitation");
  const votes = MODELS.flatMap((_, k) => {
    const [code, amount] = [codes[k], amounts[k]];
    return typeof code === "number" && typeof amount === "number"
      ? [{ code, amount, isWet: amount >= WET && code >= 51 }]
      : [];
  });
  if (votes.length === 0) throw new Error("no weather_code");
  const wet = votes
    .filter(({ isWet }) => isWet)
    .sort((a, b) => a.amount - b.amount);
  const share = wet.length / votes.length;
  const foggy = votes.filter(({ code }) => code === 45 || code === 48);
  return {
    at: Number(columns.time[i]) * 1000,
    code:
      share > AGREED
        ? wet[Math.floor(wet.length / 2)].code
        : foggy.length / votes.length > 0.5
          ? 45
          : 3,
    cover: Math.min(1, Math.max(0, middle(all("cloud_cover")) / 100)),
    celsius: middle(all("temperature_2m")),
    chance: share,
  };
}

async function loadOpenMeteo(
  latitude: number,
  longitude: number,
): Promise<Outlook> {
  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&hourly=weather_code,precipitation,cloud_cover,temperature_2m&models=${MODELS.join(",")}&timeformat=unixtime&past_hours=${PAST_HOURS}&forecast_hours=${AHEAD_HOURS}`,
    { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT) },
  );
  if (!response.ok) throw new Error(`status ${response.status}`);
  const { hourly, elevation } = await response.json();
  return {
    hours: (hourly as Columns).time.map((_, i) => vote(hourly, i)),
    height: typeof elevation === "number" ? elevation : 0,
  };
}

/**
 * The weather, or null if it cannot be had: what the nearest airport sees now,
 * and what the forecasts from Open-Meteo agree on for the hours around it, or
 * what MET Norway says if Open-Meteo cannot be had. The
 * airports come in one file for the whole world, so nobody is told where you
 * are for that. For the forecasts, only a rounded place is passed on, good to
 * about 10 km, which also lets neighbours share one answer.
 */
export async function getForecast(place: Place): Promise<Forecast | null> {
  const [latitude, longitude] = [place.latitude, place.longitude].map(
    (degrees) => Math.round(degrees * 10) / 10,
  );
  const [outlook, reports] = await Promise.all([
    storedCopy(
      ["outlook", String(latitude), String(longitude)],
      () =>
        firstGood(
          [
            ["Open-Meteo", () => loadOpenMeteo(latitude, longitude)],
            ["MET Norway", () => loadMetNorway(latitude, longitude)],
          ],
          HEAD_START,
        ),
      { fresh: FRESH, good: GOOD, patience: PATIENCE },
    ),
    getReports(PATIENCE),
  ]);
  if (!outlook) return null;
  const { hours, height } = outlook;
  const expected = hours.find(({ at }) => at >= Date.now());
  // The copy is so old that it says nothing about now.
  if (!expected) return null;
  return { current: seenNear(reports, place, height, expected), hours };
}
