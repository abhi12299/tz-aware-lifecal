import { gunzipSync } from "node:zlib";
import { unstable_cache } from "next/cache";
import type { Place } from "@/lib/astronomy/ephemeris";
import type { Reading } from "./forecast";

const MINUTE = 60_000;
/** The latest report of every airport in one file, renewed each minute. */
const SOURCE = "https://aviationweather.gov/data/cache/metars.cache.csv.gz";
const TIMEOUT = 2500;
const FRESH = 10 * MINUTE;

/** How far away, how old and how much higher or lower a report may be from. */
const NEAR = 40;
const RECENT = 80 * MINUTE;
const LEVEL = 400;

/** One report, kept short because there are thousands of them. */
type Report = [
  latitude: number,
  longitude: number,
  /** Metres above the sea. */
  height: number,
  /** Minutes since 1970. */
  at: number,
  celsius: number | null,
  /** Share of the sky, or null if nobody looked. */
  cover: number | null,
  /** As airports write it: "-RA BR" is light rain and mist. */
  weather: string,
];

const COVERS: Record<string, number> = {
  FEW: 0.2,
  SCT: 0.4,
  BKN: 0.75,
  OVC: 1,
  // The sky cannot be seen at all.
  OVX: 1,
  VV: 1,
};
/** No cloud low enough to matter to a pilot. There may be some high up. */
const NO_LOW_CLOUD = /^(CLR|SKC|NSC|NCD|CAVOK)$/;
const HIGH_CLOUD = 0.3;

/**
 * What an airport saw, as the number forecasts use for the same weather, or
 * null if nothing but cloud. Weather "in the vicinity" is not at the airport,
 * so it does not count.
 */
export function codeFor(weather: string): number | null {
  const parts = weather
    .split(" ")
    .filter((part) => part && !/^(VC|RE)/.test(part));
  const find = (pattern: RegExp) => parts.find((part) => pattern.test(part));
  /** Light, moderate or heavy. */
  const pick = (part: string, codes: [number, number, number]) =>
    codes[part.startsWith("-") ? 0 : part.startsWith("+") ? 2 : 1];

  const storm = find(/TS/);
  if (storm) return /GR|GS/.test(storm) ? 96 : storm.startsWith("+") ? 97 : 95;
  const hasSnow = find(/SN/);
  const hasRain = find(/RA|DZ/);
  if (find(/PL/) || (hasSnow && hasRain))
    return (hasSnow ?? find(/PL/))?.startsWith("+") ? 69 : 68;
  if (hasSnow)
    return pick(hasSnow, /SH/.test(hasSnow) ? [85, 85, 86] : [71, 73, 75]);
  const rain = find(/RA/);
  if (rain) {
    if (/FZ/.test(rain)) return pick(rain, [66, 67, 67]);
    return pick(rain, /SH/.test(rain) ? [80, 81, 82] : [61, 63, 65]);
  }
  const drizzle = find(/DZ/);
  if (drizzle)
    return pick(drizzle, /FZ/.test(drizzle) ? [56, 57, 57] : [51, 53, 55]);
  if (find(/GR|GS/)) return 81;
  if (find(/SG|IC/)) return 77;
  if (find(/UP/)) return 61;
  const fog = find(/FG/);
  if (fog) return /FZ/.test(fog) ? 48 : /MI|BC|PR/.test(fog) ? 11 : 45;
  if (find(/BR/)) return 10;
  if (find(/HZ/)) return 5;
  if (find(/FU/)) return 4;
  return find(/DU|SA|DS|SS|PO/) ? 6 : null;
}

function parse(file: string): Report[] {
  const lines = file.split("\n");
  const start = lines.findIndex((line) => line.startsWith("raw_text,"));
  if (start === -1) throw new Error("no heading");
  const names = lines[start].trim().split(",");
  const column = (name: string) => names.indexOf(name);
  const [when, lat, lon, temp, wx, height] = [
    "observation_time",
    "latitude",
    "longitude",
    "temp_c",
    "wx_string",
    "elevation_m",
  ].map(column);
  const covers = names.flatMap((name, i) => (name === "sky_cover" ? [i] : []));
  const number = (value: string | undefined) =>
    value?.trim() ? Number(value) : Number.NaN;

  return lines.slice(start + 1).flatMap((line): Report[] => {
    // The report itself comes first, in quotes, and may hold commas.
    const values = line.replace(/^"[^"]*"/, "").split(",");
    const [latitude, longitude] = [number(values[lat]), number(values[lon])];
    const at = Date.parse(values[when]) / MINUTE;
    if (![latitude, longitude, at].every(Number.isFinite)) return [];
    const layers = covers.map((i) => values[i]).filter(Boolean);
    const celsius = number(values[temp]);
    return [
      [
        latitude,
        longitude,
        number(values[height]) || 0,
        Math.round(at),
        Number.isFinite(celsius) ? celsius : null,
        layers.length === 0
          ? null
          : layers.every((layer) => NO_LOW_CLOUD.test(layer))
            ? 0
            : Math.max(...layers.map((layer) => COVERS[layer] ?? 0)),
        values[wx] ?? "",
      ],
    ];
  });
}

async function load(): Promise<Report[]> {
  const response = await fetch(SOURCE, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`status ${response.status}`);
  const packed = new Uint8Array(await response.arrayBuffer());
  const reports = parse(gunzipSync(packed).toString("utf8"));
  if (reports.length < 1000) throw new Error("too few reports");
  return reports;
}

/** Every airport's latest report, or none if they cannot be had. */
export async function getReports(): Promise<Report[]> {
  try {
    return await unstable_cache(
      load,
      ["airports", String(Math.floor(Date.now() / FRESH))],
      { revalidate: 3600 },
    )();
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    console.warn(`[airports] not available: ${reason}`);
    return [];
  }
}

/**
 * What the nearest airport sees now, or null if there is none close by. What
 * it does not say is filled in from the forecast.
 */
export function seenNear(
  reports: Report[],
  { latitude, longitude }: Place,
  height: number,
  expected: Reading,
): Reading | null {
  const now = Date.now();
  let nearest: Report | null = null;
  let best = NEAR;
  for (const report of reports) {
    const north = (report[0] - latitude) * 111;
    if (Math.abs(north) > best) continue;
    const turn = ((report[1] - longitude + 540) % 360) - 180;
    const east = turn * 111 * Math.cos((latitude * Math.PI) / 180);
    const away = Math.hypot(north, east);
    if (away >= best) continue;
    // A valley says little about the ridge above it.
    if (Math.abs(report[2] - height) > LEVEL) continue;
    if (now - report[3] * MINUTE > RECENT) continue;
    nearest = report;
    best = away;
  }
  if (!nearest) return null;
  const [, , , , celsius, cover, weather] = nearest;
  return {
    at: now,
    code: codeFor(weather) ?? 3,
    cover:
      cover === null
        ? expected.cover
        : cover === 0
          ? Math.min(expected.cover, HIGH_CLOUD)
          : cover,
    celsius: celsius ?? expected.celsius,
    chance: expected.chance,
  };
}
