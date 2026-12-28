import { unstable_cache } from "next/cache";
import type { Place } from "@/lib/astronomy/ephemeris";
import { cityAt } from "./cities";
import type { Scene, Terrain } from "./terrain";

const TIMEOUT = 2500;
/** Land hardly changes, so an answer is kept for a season. */
const FRESH = 90 * 24 * 3600;

/** Circles to measure the land on: kilometres out, and points on each. */
const RINGS = [
  [4, 8],
  [9, 12],
  [16, 14],
  [28, 14],
];
/** How many of the points, with the middle, lie within 9 and 16 km. */
const WITHIN_9 = 1 + 8 + 12;
const WITHIN_16 = WITHIN_9 + 14;

function pointsAround({ latitude, longitude }: Place): Place[] {
  const shrink = Math.max(0.05, Math.cos((latitude * Math.PI) / 180));
  return [
    { latitude, longitude },
    ...RINGS.flatMap(([distance, count]) =>
      Array.from({ length: count }, (_, i) => {
        const angle = ((i + (distance % 2) / 2) / count) * 2 * Math.PI;
        return {
          latitude: Math.max(
            -90,
            Math.min(90, latitude + (distance / 111) * Math.cos(angle)),
          ),
          longitude:
            ((longitude + (distance / 111 / shrink) * Math.sin(angle) + 540) %
              360) -
            180,
        };
      }),
    ),
  ];
}

export interface Survey {
  /** Metres above the sea at each of the points. Open sea is exactly 0. */
  heights: number[];
  /** Millimetres of rain and snow in a year. */
  rain: number;
  /** Average over the year, in °C. */
  celsius: number;
}

export function terrainFrom(place: Place, survey: Survey): Terrain {
  const { heights, rain, celsius } = survey;
  const share = (count: number, level: number) =>
    heights.slice(0, count).filter((height) => height === level).length / count;
  const sorted = [...heights].sort((a, b) => a - b);
  const at = (part: number) => sorted[Math.floor(part * (sorted.length - 1))];
  const range = at(1) - at(0);

  // A big lake is one perfectly level sheet among land that is not.
  const level = heights.find((height) => share(WITHIN_16, height) >= 0.25);
  const isLake = level !== undefined && level > 0 && range >= 25;
  const isBySea = share(WITHIN_9, 0) >= 0.12 || share(WITHIN_16, 0) >= 0.2;
  // How much the land rises and falls, without the odd peak or gorge.
  const relief = at(0.9) - at(0.1);
  // The warmer it is, the more rain it takes to keep the ground green.
  const isDry = rain < Math.max(80, 12 * celsius + 60);
  // Ice all year. Milder places thaw and turn green in summer.
  const isFrozen = celsius <= -12;

  let scene: Scene = "plains";
  if (isBySea || isLake) scene = "coast";
  else if (relief >= 450) scene = "mountains";
  else if (isDry && !isFrozen) scene = "desert";
  else if (relief >= 130) scene = "hills";
  return {
    scene,
    isCity: cityAt(place) !== null,
    isTropical: celsius >= 21,
    hasSnow: at(1) > 5300 - 55 * Math.abs(place.latitude),
    isFrozen,
    isAtSea: share(WITHIN_16, 0) === 1,
  };
}

async function get(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`status ${response.status}`);
  return response.json();
}

function numbers(values: unknown): number[] {
  const list = Array.isArray(values)
    ? values.filter((value) => typeof value === "number")
    : [];
  if (list.length === 0) throw new Error("no numbers");
  return list;
}

async function load(place: Place, year: number): Promise<Terrain> {
  const points = pointsAround(place);
  const list = (key: keyof Place) =>
    points.map((point) => point[key].toFixed(3)).join(",");
  const [land, climate] = await Promise.all([
    get(
      `https://api.open-meteo.com/v1/elevation?latitude=${list("latitude")}&longitude=${list("longitude")}`,
    ),
    get(
      `https://archive-api.open-meteo.com/v1/archive?latitude=${place.latitude}&longitude=${place.longitude}&start_date=${year - 2}-01-01&end_date=${year - 1}-12-31&daily=precipitation_sum,temperature_2m_mean&timezone=GMT`,
    ),
  ]);
  const heights = numbers(land.elevation);
  if (heights.length !== points.length) throw new Error("points missing");
  const average = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  return terrainFrom(place, {
    heights,
    rain: average(numbers(climate.daily?.precipitation_sum)) * 365.25,
    celsius: average(numbers(climate.daily?.temperature_2m_mean)),
  });
}

/**
 * The land around a place, or null if it cannot be looked up, which leaves the
 * plain hills. As with the weather, only a rounded place is passed on.
 */
export async function getTerrain(place: Place): Promise<Terrain | null> {
  const [latitude, longitude] = [place.latitude, place.longitude].map(
    (degrees) => Math.round(degrees * 10) / 10,
  );
  try {
    return await unstable_cache(
      () => load({ latitude, longitude }, new Date().getUTCFullYear()),
      ["terrain", String(latitude), String(longitude)],
      { revalidate: FRESH },
    )();
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    console.warn(`[terrain] not available: ${reason}`);
    return null;
  }
}
