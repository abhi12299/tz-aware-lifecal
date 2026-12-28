import type { Custom, OccasionNow } from "@/lib/occasions/occasions";
import type { Weather } from "@/lib/weather/forecast";
import type { Near, NearPlace } from "../land/near";
import type { Spots } from "../land/spots";
import type { Light } from "../landscape";
import { ease } from "../noise";
import { barbecue } from "./barbecue";
import { children } from "./children";
import { christmas } from "./christmas";
import { chuseok } from "./chuseok";
import { diwali } from "./diwali";
import { dragonboat } from "./dragonboat";
import { drawFireworks, type Firework, placeFireworks } from "./fireworks";
import { halloween } from "./halloween";
import { handi } from "./handi";
import { holi } from "./holi";
import { kitefest, kites } from "./kites";
import type { Lantern } from "./lanterns";
import { type Evening, mirrored } from "./lights";
import { lunar } from "./lunar";
import { midautumn } from "./midautumn";
import { fire, flowers } from "./midsummer";
import { nauryz } from "./nauryz";
import { party } from "./party";
import { rakhi } from "./rakhi";
import type { Taken } from "./room";
import type { Festive, Scene, When } from "./scene";
import { songkran } from "./songkran";
import { streamers } from "./streamers";

/** One drawing for each custom. Those without one only show their name. */
const FESTIVE: Partial<Record<Custom, Festive>> = {
  party,
  mochi: party,
  tree: christmas,
  tree7: christmas,
  kites,
  kitefest,
  lamps: diwali,
  lanterns: lunar,
  colors: holi,
  flowers,
  fire,
  water: songkran,
  thread: rakhi,
  pumpkin: halloween,
  streamers,
  children,
  pot: handi,
  boat: dragonboat,
  harvest: chuseok,
  moon: midautumn,
  grill: barbecue,
  tents: nauryz,
};

/** Hours and weather, as far as they matter for what people put out. */
function whenAt(
  { isDay, isEve, isAfter }: OccasionNow,
  { altitude, minute, weather }: Moment,
): When {
  const falling = weather?.falling ?? null;
  return {
    altitude,
    minute,
    isDay,
    isEve,
    isAfter,
    isDark: strengthAt(altitude) >= 0.03,
    isDry: !weather?.isFoggy && !falling,
    isFalling: falling !== null,
  };
}

interface Moment {
  /** Height of the Sun in degrees, and minutes since midnight. */
  altitude: number;
  minute: number;
  weather: Weather | null;
}

/** How far lights are up, from 0 by day to 1. */
const strengthAt = (altitude: number) => ease(-0.5, -7, altitude);

/**
 * The one that has the picture, and the words: the first of them with anything
 * to show at that moment, or else the first.
 */
export const pickOccasion = (kept: OccasionNow[], moment: Moment) =>
  kept.find((now) => isShown(now, moment)) ?? kept[0] ?? null;

/** Whether there is anything to see of it at that moment. */
function isShown(now: OccasionNow, moment: Moment): boolean {
  const festive = FESTIVE[now.custom];
  if (!festive) return false;
  return festive.isShown?.(whenAt(now, moment)) ?? true;
}

/** The place close to us that its main thing is on. */
export const placeOf = (now: OccasionNow, moment: Moment) =>
  isShown(now, moment)
    ? (FESTIVE[now.custom]?.place?.(now, moment.minute, whenAt(now, moment)) ??
      null)
    : null;

/** Whether people are up late, so that more windows are lit. */
export const isLate = ({ custom }: OccasionNow) =>
  FESTIVE[custom]?.isLate ?? false;

interface Drawn {
  defs: string;
  /** Goes behind the land, and on it. */
  sky: string;
  land: string;
  /** Goes over the shade that the words stand on. */
  over: string;
  /** The fireworks there are at this moment, and the paper lanterns that fly. */
  fireworks: Firework[];
  lanterns: Lantern[];
}

/**
 * What people have put out for an occasion, seen from the same roof as always.
 * It comes last: everything else has its place already, and this keeps clear.
 */
export function drawOccasion({
  occasion,
  spots,
  taken,
  height,
  light,
  air,
  haze,
  weather,
  sun,
  minute,
  timezone,
  latitude,
  uid,
}: {
  occasion: OccasionNow;
  spots: Spots;
  taken: Taken;
  height: number;
  light: Light;
  /** The colour of the air over the land, and how thick it is. */
  air: string;
  haze: number;
  weather: Weather | null;
  sun: { altitude: number; x: number };
  /** Minutes since midnight. */
  minute: number;
  timezone: string;
  latitude: number;
  uid: string;
}): Drawn | null {
  const k = height / 2174;
  const falling = weather?.falling ?? null;
  const hour = minute / 60;
  const { seed, landmark } = spots;
  // Nothing is ever put higher than this, so what is up there does not matter.
  const top = 0.46 * height;
  const low = {
    ...taken,
    stars: taken.stars.filter(({ y }) => y > top),
    lines: taken.lines.filter(([a, b]) => a.y > top || b.y > top),
  };
  const sky = { taken: low, landmark, height, k, air, seed, uid };

  const { custom, isEve } = occasion;
  const moment = { altitude: sun.altitude, minute, weather };
  const when = whenAt(occasion, moment);
  const { isDry } = when;
  const strength = strengthAt(sun.altitude);
  const evening: Evening = {
    spots,
    taken: low,
    horizon: 0.665 * height,
    k,
    air,
    haze,
    strength,
    near: light.near,
    isRaining: falling === "rain" || falling === "storm",
    isStormy: falling === "storm",
    isEve,
    hour,
    seed,
    uid,
  };
  const { near } = spots;
  const scene: Scene = {
    evening,
    taken,
    sky: { ...sky, sunX: sun.x, hour },
    timezone,
    latitude,
    ...when,
    isFlying: sun.altitude >= 3 && isDry && spots.isHome,
    onNear<T extends Near>(
      place: NearPlace<T>,
      draw: (evening: Evening, near: T) => string,
    ) {
      if (near?.place !== (place as NearPlace)) return {};
      // It was drawn by this place, so it is of its kind.
      const own = near.near as T;
      const land = near.isFlipped
        ? `<g transform="matrix(-1 0 0 1 1000 0)">${draw(mirrored(evening), own)}</g>`
        : draw(evening, own);
      return { land };
    },
    fly: (drawing) =>
      drawing ? { defs: drawing.defs, sky: drawing.body } : {},
    fireworks(count, colors) {
      // A village beyond the fields has a few as well.
      const most = spots.houses.length > 0 ? count : Math.min(4, count);
      if (sun.altitude > -6 || !isDry || most === 0 || !spots.isHome) return {};
      const show = { ...sky, minute, count: most, colors };
      const fireworks = placeFireworks(show);
      return { ...scene.fly(drawFireworks(show, fireworks)), fireworks };
    },
  };
  const festive = FESTIVE[custom];
  const layers =
    festive && isShown(occasion, moment) ? festive.draw(scene) : [];
  if (!layers.some(({ sky, land, over }) => sky || land || over)) return null;
  const all = (of: "defs" | "sky" | "land" | "over") =>
    layers.map((layer) => layer[of] ?? "").join("");
  return {
    defs: all("defs"),
    sky: all("sky"),
    land: all("land"),
    over: all("over"),
    fireworks: layers.flatMap((layer) => layer.fireworks ?? []),
    lanterns: layers.flatMap((layer) => layer.lanterns ?? []),
  };
}
