import type { OccasionNow } from "@/lib/occasions/occasions";
import type { Weather } from "@/lib/weather/forecast";
import type { Spots } from "../land/spots";
import type { Light } from "../landscape";
import { ease } from "../noise";
import { blazeOf, drawBonfire } from "./bonfire";
import { drawLamps } from "./lamps";
import { type Evening, glowOf } from "./lights";
import type { Taken } from "./room";
import { drawFireworks, drawKites } from "./sky";
import { drawStrand, paperOf } from "./strand";
import { drawTree } from "./tree";

interface Drawn {
  defs: string;
  /** Goes behind the land, and on it. */
  sky: string;
  land: string;
}

/**
 * What people have put out for an occasion, seen from the same roof as always.
 * It comes last: everything else has its place already, and this keeps clear.
 */
export function drawOccasion({
  occasion: { custom, isEve },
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
  if (!custom) return null;
  const k = height / 2174;
  const isFoggy = weather?.isFoggy ?? false;
  const falling = weather?.falling ?? null;
  const hour = minute / 60;
  const { seed } = spots;
  // Nothing is ever put higher than this, so what is up there does not matter.
  const top = 0.52 * height;
  const low = {
    ...taken,
    stars: taken.stars.filter(({ y }) => y > top),
    lines: taken.lines.filter(([a, b]) => a.y > top || b.y > top),
  };
  const sky = { taken: low, height, k, air, seed, uid };

  if (custom === "kites") {
    if (sun.altitude < 3 || isFoggy || falling) return null;
    const kites = drawKites({ ...sky, sunX: sun.x, hour });
    return kites && { defs: kites.defs, sky: kites.body, land: "" };
  }
  if (custom === "fireworks") {
    const isLivedIn = spots.square !== null || spots.houses.length > 0;
    if (sun.altitude > -6 || isFoggy || falling || !isLivedIn) return null;
    const fireworks = drawFireworks({ ...sky, minute });
    return fireworks && { defs: fireworks.defs, sky: fireworks.body, land: "" };
  }

  const strength = ease(-0.5, -7, sun.altitude);
  if (strength < 0.03) return null;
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
  const land =
    custom === "lamps"
      ? drawLamps(evening)
      : custom === "tree"
        ? drawTree(evening)
        : custom === "bonfire"
          ? drawBonfire(evening)
          : drawStrand(evening, custom === "lanterns");
  if (!land) return null;
  const defs =
    custom === "lanterns"
      ? glowOf(evening, "#ff7a4a") + paperOf(evening)
      : custom === "bonfire"
        ? glowOf(evening, "#ff9a4a") + blazeOf(evening)
        : glowOf(evening);
  return { defs, sky: "", land };
}
