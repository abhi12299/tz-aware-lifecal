import type { OccasionNow } from "@/lib/occasions/occasions";
import type { Weather } from "@/lib/weather/forecast";
import type { Stage } from "../land/places";
import type { Spots } from "../land/spots";
import type { Light } from "../landscape";
import { ease } from "../noise";
import { blazeOf, drawBonfire } from "./bonfire";
import { drawBulbs, drawFlags, poolOf } from "./festoon";
import { drawLamps } from "./lamps";
import { type Evening, glowOf } from "./lights";
import { drawPowder } from "./powder";
import type { Taken } from "./room";
import { drawBalloons, drawFireworks, drawKites } from "./sky";
import { drawStrands, paperOf } from "./strand";
import { drawTownTree } from "./town-tree";
import { drawTree, shadowOf } from "./tree";

/** What has to be there for the things of a day to stand on or hang from. */
const STAGES: Partial<Record<OccasionNow["custom"], Stage>> = {
  party: "roofs",
  tree: "square",
};
export const stageFor = ({ custom }: OccasionNow): Stage | null =>
  STAGES[custom] ?? null;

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
  occasion: { custom, isDay, isEve },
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
  const isFoggy = weather?.isFoggy ?? false;
  const falling = weather?.falling ?? null;
  const hour = minute / 60;
  const { seed, landmark } = spots;
  // Nothing is ever put higher than this, so what is up there does not matter.
  const top = 0.52 * height;
  const low = {
    ...taken,
    stars: taken.stars.filter(({ y }) => y > top),
    lines: taken.lines.filter(([a, b]) => a.y > top || b.y > top),
  };
  const sky = { taken: low, landmark, height, k, air, seed, uid };

  const isDry = !isFoggy && !falling;
  const isTown = spots.houses.length > 0;
  const isLivedIn = isTown || spots.square !== null;
  const day = { ...sky, sunX: sun.x, hour };
  const parts: { defs: string; sky?: string; land?: string }[] = [];
  const fly = (drawing: ReturnType<typeof drawKites>) => {
    if (drawing) parts.push({ defs: drawing.defs, sky: drawing.body });
  };
  const fireworks = (count: number) => {
    // A village beyond the fields has a few as well.
    const most = isTown ? count : Math.min(2, count);
    if (sun.altitude > -6 || !isDry || most === 0) return;
    if (isLivedIn) fly(drawFireworks({ ...sky, minute, count: most }));
  };

  const strength = ease(-0.5, -7, sun.altitude);
  const isDark = strength >= 0.03;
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
  const put = (land: string, defs = glowOf(evening)) => {
    if (land) parts.push({ defs, land });
  };

  if (custom === "kites" && sun.altitude >= 3 && isDry) fly(drawKites(day));
  if (custom === "lamps" && isDark) {
    put(drawLamps(evening));
    if (hour >= 12) fireworks(isEve ? 1 : 5);
    else if (hour < 1 && !isEve) fireworks(2);
  }
  if (custom === "lanterns" && isDark)
    put(
      drawStrands(evening, "lanterns", { most: 1 }),
      glowOf(evening, "#ff7a4a") + paperOf(evening),
    );
  const square = spots.places.find(({ kind }) => kind === "square");
  const roofs = spots.places.filter(({ kind }) => kind === "roof");
  if (custom === "tree" && (isDark || isDay)) {
    if (square)
      put(drawTownTree(evening, square), glowOf(evening) + poolOf(evening));
    else put(drawTree(evening), glowOf(evening) + shadowOf(evening));
  }
  if (custom === "colors") {
    if (isEve && isDark)
      put(drawBonfire(evening), glowOf(evening, "#ff9a4a") + blazeOf(evening));
    if (isDay && sun.altitude >= 3 && !falling) {
      const powder = drawPowder({ ...evening, taken });
      if (powder) parts.push({ defs: powder.defs, land: powder.body });
    }
  }
  if (custom === "party") {
    if (isDark) {
      if (roofs.length > 0)
        put(drawBulbs(evening, roofs), glowOf(evening) + poolOf(evening));
      else put(drawStrands(evening, "bulbs"));
      fireworks(partyFireworks(minute, isEve));
    } else {
      if (roofs.length > 0) put(drawFlags(evening, roofs), "");
      else put(drawStrands(evening, "flags"), "");
      if (sun.altitude >= 3 && isDry && isLivedIn) fly(drawBalloons(day));
    }
  }
  if (parts.length === 0) return null;
  const all = (of: "defs" | "sky" | "land") =>
    parts.map((part) => part[of] ?? "").join("");
  return { defs: all("defs"), sky: all("sky"), land: all("land") };
}

/** Most of them go up as the year begins, and some all evening on both days. */
function partyFireworks(minute: number, isEve: boolean): number {
  if (isEve && minute >= 23 * 60 + 50) return 6;
  if (minute < 60) return 6;
  if (minute < 120) return 2;
  return minute >= 12 * 60 ? 3 : 0;
}
