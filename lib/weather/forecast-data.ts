import { unstable_cache } from "next/cache";
import type { Place } from "@/lib/astronomy/ephemeris";
import type { Forecast, Reading } from "./forecast";

const MINUTE = 60_000;
/** The picture has to be ready while a phone waits for it. */
const TIMEOUT = 2500;
const FRESH = 15 * MINUTE;
/** How far the forecast reaches back and ahead. */
const PAST_HOURS = 25;
const AHEAD_HOURS = 38;

/** Whether it is worth asking for the weather at a moment. */
export function isInForecast(moment: Date): boolean {
  const hours = (moment.getTime() - Date.now()) / (60 * MINUTE);
  return hours > -PAST_HOURS - 1 && hours < AHEAD_HOURS + 1;
}

type Columns = Record<string, (number | null)[]>;

function reading(columns: Columns, i: number): Reading {
  const [at, code, cover, celsius] = [
    "time",
    "weather_code",
    "cloud_cover",
    "temperature_2m",
  ].map((name) => {
    const value = columns[name]?.[i];
    if (typeof value !== "number" || !Number.isFinite(value))
      throw new Error(`no ${name}`);
    return value;
  });
  return {
    at: at * 1000,
    code,
    cover: Math.min(1, Math.max(0, cover / 100)),
    celsius,
    chance: (columns.precipitation_probability?.[i] ?? 0) / 100,
  };
}

async function load(latitude: number, longitude: number): Promise<Forecast> {
  const fields = "weather_code,cloud_cover,temperature_2m";
  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=${fields}&hourly=${fields},precipitation_probability&timeformat=unixtime&past_hours=${PAST_HOURS}&forecast_hours=${AHEAD_HOURS}`,
    { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT) },
  );
  if (!response.ok) throw new Error(`status ${response.status}`);
  const { current, hourly } = await response.json();
  const now = Object.fromEntries(
    Object.entries(current).map(([name, value]) => [name, [value]]),
  ) as Columns;
  return {
    current: reading(now, 0),
    hours: (hourly as Columns).time.map((_, i) => reading(hourly, i)),
  };
}

/**
 * The forecast from Open-Meteo, or null if it cannot be had. Only a rounded
 * place is passed on, good to about 10 km, which also lets neighbours share
 * one answer. The quarter of an hour is part of the key because a cache that
 * refreshes in the background would show each hourly visit the last hour.
 */
export async function getForecast(place: Place): Promise<Forecast | null> {
  const [latitude, longitude] = [place.latitude, place.longitude].map(
    (degrees) => Math.round(degrees * 10) / 10,
  );
  const quarter = Math.floor(Date.now() / FRESH);
  try {
    return await unstable_cache(
      () => load(latitude, longitude),
      ["weather", String(latitude), String(longitude), String(quarter)],
      { revalidate: 3600 },
    )();
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    console.warn(`[weather] not available: ${reason}`);
    return null;
  }
}
