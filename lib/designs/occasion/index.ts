import type { Custom, OccasionNow } from "@/lib/occasions/occasions";
import type { Weather } from "@/lib/weather/forecast";
import type { Near, NearPlace } from "../land/near";
import type { Spots } from "../land/spots";
import type { Light } from "../landscape";
import { ease } from "../noise";
import { blazeOf, drawBonfire } from "./bonfire";
import { drawFireworks, type Firework, placeFireworks } from "./fireworks";
import { drawLamps } from "./lamps";
import { type Evening, glowOf, mirrored } from "./lights";
import { party } from "./party";
import { drawPowder } from "./powder";
import type { Taken } from "./room";
import type { Festive, Layer, Scene, When } from "./scene";
import { drawKites } from "./sky";
import { drawStrands, paperOf } from "./strand";
import { drawTree, shadowOf } from "./tree";

const tree: Festive = {
  isShown: ({ isDark, isDay }) => isDark || isDay,
  draw: ({ evening }) => [
    { defs: glowOf(evening) + shadowOf(evening), land: drawTree(evening) },
  ],
};

/** One drawing for each custom. Those without one only show their name. */
const FESTIVE: Partial<Record<Custom, Festive>> = {
  party,
  mochi: party,
  tree,
  tree7: tree,
  kites: {
    isShown: ({ altitude, isDry }) => altitude >= 3 && isDry,
    draw: ({ fly, sky }) => [fly(drawKites(sky))],
  },
  lamps: {
    isShown: ({ isDark }) => isDark,
    draw: ({ evening, isEve, minute, fireworks }) => [
      { defs: glowOf(evening), land: drawLamps(evening) },
      fireworks(
        minute >= 720 ? (isEve ? 1 : 5) : minute < 60 && !isEve ? 2 : 0,
      ),
    ],
  },
  lanterns: {
    isShown: ({ isDark }) => isDark,
    draw: ({ evening }) => [
      {
        defs: glowOf(evening, "#ff7a4a") + paperOf(evening),
        land: drawStrands(evening, "lanterns", { most: 1 }),
      },
    ],
  },
  colors: {
    isShown: ({ altitude, isDark, isDay, isEve, isFalling }) =>
      (isEve && isDark) || (isDay && altitude >= 3 && !isFalling),
    draw({ evening, taken, altitude, isDark, isDay, isEve, isFalling }) {
      const layers: Layer[] = [];
      if (isEve && isDark)
        layers.push({
          defs: glowOf(evening, "#ff9a4a") + blazeOf(evening),
          land: drawBonfire(evening),
        });
      if (isDay && altitude >= 3 && !isFalling) {
        const powder = drawPowder({ ...evening, taken });
        if (powder) layers.push({ defs: powder.defs, land: powder.body });
      }
      return layers;
    },
  },
};

/** Hours and weather, as far as they matter for what people put out. */
function whenAt(
  { isDay, isEve }: OccasionNow,
  { altitude, minute, weather }: Moment,
): When {
  const falling = weather?.falling ?? null;
  return {
    altitude,
    minute,
    isDay,
    isEve,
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
  kept.find((now) => {
    const festive = FESTIVE[now.custom];
    return festive && (festive.isShown?.(whenAt(now, moment)) ?? true);
  }) ??
  kept[0] ??
  null;

/** The place close to us that its main thing is on. */
export const placeOf = (now: OccasionNow) =>
  FESTIVE[now.custom]?.place?.(now) ?? null;

/** Whether people are up late, so that more windows are lit. */
export const isLate = ({ custom }: OccasionNow) =>
  FESTIVE[custom]?.isLate ?? false;

interface Drawn {
  defs: string;
  /** Goes behind the land, and on it. */
  sky: string;
  land: string;
  /** The fireworks there are at this moment. */
  fireworks: Firework[];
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
    fireworks(count) {
      // A village beyond the fields has a few as well.
      const most = spots.houses.length > 0 ? count : Math.min(4, count);
      if (sun.altitude > -6 || !isDry || most === 0 || !spots.isHome) return {};
      const show = { ...sky, minute, count: most };
      const fireworks = placeFireworks(show);
      return { ...scene.fly(drawFireworks(show, fireworks)), fireworks };
    },
  };
  const festive = FESTIVE[custom];
  const isShown = festive && (festive.isShown?.(when) ?? true);
  const layers = isShown ? festive.draw(scene) : [];
  if (!layers.some(({ sky, land }) => sky || land)) return null;
  const all = (of: "defs" | "sky" | "land") =>
    layers.map((layer) => layer[of] ?? "").join("");
  return {
    defs: all("defs"),
    sky: all("sky"),
    land: all("land"),
    fireworks: layers.flatMap((layer) => layer.fireworks ?? []),
  };
}
