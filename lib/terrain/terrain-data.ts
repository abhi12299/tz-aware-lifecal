import type { Place } from "@/lib/astronomy/ephemeris";
import { firstGood } from "@/lib/first-good";
import { storedCopy } from "@/lib/stored-copy";
import { cityAt } from "./cities";
import { type Climate, climateAt, coverFrom, isIcy } from "./climate";
import { heightsFromTiles } from "./height-tiles";
import { getSights } from "./landmarks";
import type { Scene, Terrain } from "./terrain";

const TIMEOUT = 10_000;
/** How long a phone waits the first time it is at a new place. */
const PATIENCE = 3500;
/** What Open-Meteo gets before the height maps are asked as well. */
const HEAD_START = 1500;
/** Land hardly changes, so an answer is kept for a season. */
const FRESH = 90 * 24 * 3_600_000;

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

export function pointsAround({ latitude, longitude }: Place): Place[] {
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
  climate: Climate;
}

export function terrainFrom(place: Place, survey: Survey): Terrain {
  const { heights } = survey;
  const climate = climateAt(survey.climate, heights[0]);
  const share = (count: number, level: number) =>
    heights.slice(0, count).filter((height) => height === level).length / count;
  const sorted = [...heights].sort((a, b) => a - b);
  const at = (part: number) => sorted[Math.floor(part * (sorted.length - 1))];
  const range = at(1) - at(0);

  const isBySea = share(WITHIN_9, 0) >= 0.12 || share(WITHIN_16, 0) >= 0.2;
  // How much the land rises and falls, without the odd peak or gorge.
  const relief = at(0.9) - at(0.1);
  const cover = coverFrom(climate, place.latitude);
  const isFrozen = isIcy(climate);
  // A big lake is one perfectly level sheet among land that is not. Where it
  // never rains that is salt, and where it never thaws it is ice.
  const level = heights.find((height) => share(WITHIN_16, height) >= 0.25);
  const isLake =
    level !== undefined &&
    level > 0 &&
    range >= 25 &&
    cover !== "bare" &&
    !isFrozen;
  const coldest = Math.min(...climate.celsius);

  let scene: Scene = "plains";
  if (isBySea || isLake) scene = "coast";
  else if (relief >= 450) scene = "mountains";
  // Sand lies where the land is dry and does not rise much. Above that is rock.
  else if (cover === "bare" && relief < 200) scene = "desert";
  else if (relief >= 130) scene = "hills";
  return {
    scene,
    cover,
    // Firs where winters freeze, and on mountains that are not warm.
    trees:
      coldest < 0 || (scene === "mountains" && coldest < 10) ? "fir" : "broad",
    isCity: cityAt(place) !== null,
    isTropical: coldest >= 18,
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

function numbers(values: unknown, count: number): number[] {
  const list = Array.isArray(values)
    ? values.filter((value) => typeof value === "number" && value > -900)
    : [];
  if (list.length < count) throw new Error("numbers missing");
  return list;
}

async function loadHeights(points: Place[]): Promise<number[]> {
  const list = (key: keyof Place) =>
    points.map((point) => point[key].toFixed(3)).join(",");
  const { elevation } = await get(
    `https://api.open-meteo.com/v1/elevation?latitude=${list("latitude")}&longitude=${list("longitude")}`,
  );
  return numbers(elevation, points.length);
}

const MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
const DAYS = 30.44;

/** Averages over many years, from NASA POWER. */
async function loadPower({ latitude, longitude }: Place): Promise<Climate> {
  const { geometry, properties } = await get(
    `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=T2M,PRECTOTCORR&community=AG&latitude=${latitude}&longitude=${longitude}&format=JSON`,
  );
  const months = (name: string) =>
    numbers(
      MONTHS.map((month) => properties.parameter[name][month]),
      12,
    );
  return {
    celsius: months("T2M"),
    rain: months("PRECTOTCORR").map((daily) => daily * DAYS),
    height: numbers(geometry.coordinates, 3)[2],
  };
}

/** The last two years, from Open-Meteo. */
async function loadRecent({ latitude, longitude }: Place): Promise<Climate> {
  const year = new Date().getUTCFullYear();
  const { daily, elevation } = await get(
    `https://archive-api.open-meteo.com/v1/archive?latitude=${latitude}&longitude=${longitude}&start_date=${year - 2}-01-01&end_date=${year - 1}-12-31&daily=precipitation_sum,temperature_2m_mean&timezone=GMT`,
  );
  const months = (values: unknown[]) =>
    MONTHS.map((_, month) => {
      const days = numbers(
        values.filter(
          (_, i) => Number(daily.time[i].slice(5, 7)) === month + 1,
        ),
        20,
      );
      return days.reduce((a, b) => a + b, 0) / days.length;
    });
  return {
    celsius: months(daily.temperature_2m_mean),
    rain: months(daily.precipitation_sum).map((mean) => mean * DAYS),
    height: elevation,
  };
}

/**
 * The land around a place, or null if it cannot be looked up, which leaves the
 * plain hills. As with the weather, only a rounded place is passed on.
 */
export async function getTerrain(place: Place): Promise<Terrain | null> {
  const [latitude, longitude] = [place.latitude, place.longitude].map(
    (degrees) => Math.round(degrees * 10) / 10,
  );
  const rounded = { latitude, longitude };
  const points = pointsAround(rounded);
  const sights = getSights(rounded);
  const survey = await storedCopy(
    ["survey", String(latitude), String(longitude)],
    async () => {
      const [heights, climate] = await Promise.all([
        firstGood(
          [
            ["Open-Meteo heights", () => loadHeights(points)],
            ["AWS heights", () => heightsFromTiles(points)],
          ],
          HEAD_START,
        ),
        firstGood([
          ["NASA POWER", () => loadPower(rounded)],
          ["Open-Meteo climate", () => loadRecent(rounded)],
        ]),
      ]);
      return { heights, climate };
    },
    { fresh: FRESH, good: Number.POSITIVE_INFINITY, patience: PATIENCE },
  );
  // What was measured is kept, not what it means, so that better rules reach
  // every place at once.
  if (!survey) return null;
  const terrain = terrainFrom(rounded, survey);
  const landmarks = await sights;
  return landmarks.length ? { ...terrain, landmarks } : terrain;
}
