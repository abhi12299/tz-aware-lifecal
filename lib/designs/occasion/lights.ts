import type { House, Spots } from "../land/spots";
import { mix, n } from "../svg";
import { isFree, type Point, type Taken } from "./room";

/** Everything that a light needs to know about the evening. */
export interface Evening {
  spots: Spots;
  taken: Taken;
  /** The flat horizon, and units of height for one unit of the design. */
  horizon: number;
  k: number;
  /** The colour of the air, and how thick it is: 0 clear, 1 fog. */
  air: string;
  haze: number;
  /** How far the lights are up, from 0 by day to 1. */
  strength: number;
  /** Colour of the ground at our feet. */
  near: string;
  isRaining: boolean;
  /** Rain, snow or anything else. No paper and no flame is out in it. */
  isFalling: boolean;
  /** Whether there is thunder too. */
  isStormy: boolean;
  isEve: boolean;
  /** Hours since midnight. */
  hour: number;
  seed: number;
  uid: string;
}

/** The same evening as in a mirror, to draw what stands on the left side. */
export function mirrored(evening: Evening): Evening {
  const { spots, taken } = evening;
  const { discs, boxes, stars, lines } = taken;
  const turn = <T extends Point>(p: T): T => ({ ...p, x: 1000 - p.x });
  return {
    ...evening,
    spots: {
      ...spots,
      isSolid: (x, y, reach) => spots.isSolid(1000 - x, y, reach),
      lamp: { ...spots.lamp, right: -spots.lamp.right },
    },
    taken: {
      ...taken,
      discs: discs.map(turn),
      boxes: boxes.map(([a, b, c, d]) => [1000 - c, b, 1000 - a, d]),
      stars: stars.map(turn),
      lines: lines.map(([a, b]) => [turn(a), turn(b)]),
    },
  };
}

/** Clay lamps, electric bulbs, and the few that are red. */
export const FLAME = "#ffc36b";
export const BULB = "#ffedd2";
export const RED = "#ef6a55";
/** Bulbs of many colours, as they come on one string. */
const STRING = [BULB, RED, "#ffd27a", "#86d694", BULB, "#7fb4f0"];
export const stringColor = (i: number) => STRING[i % STRING.length];

export interface Look {
  color?: string;
  /** Half its size across and up. */
  wide: number;
  tall?: number;
  glow: number;
  /** Share of air in front of it. */
  far?: number;
  dim?: number;
}

const glowWidth = ({ haze }: Evening, glow: number) => glow * (1 + 0.7 * haze);

/**
 * Whether a light there leaves all in the sky as it is. It may stand before the
 * land anywhere, but leaves have gaps, and roofs end.
 */
export function isClear(
  evening: Evening,
  p: Point,
  { wide, glow }: Pick<Look, "wide" | "glow">,
): boolean {
  const { spots, taken } = evening;
  const reach = glowWidth(evening, glow);
  return spots.isSolid(p.x, p.y, reach) || isFree(taken, p, wide, reach);
}

/** One light: a small heart, and a soft glow that grows in haze. */
export function light(evening: Evening, p: Point, look: Look): string {
  const { uid, haze, strength, air } = evening;
  const { color = FLAME, wide, tall = wide, glow, far = 0, dim = 1 } = look;
  if (!isClear(evening, p, look)) return "";
  const seen = strength * dim * (1 - 0.35 * far);
  const at = `cx="${n(p.x)}" cy="${n(p.y)}"`;
  return `<circle ${at} r="${n(glowWidth(evening, glow))}" fill="url(#${uid}glow)" fill-opacity="${n(seen * (0.62 + 0.3 * haze))}"/><ellipse ${at} rx="${n(wide)}" ry="${n(tall)}" fill="${mix(color, air, 0.45 * far)}" fill-opacity="${n(seen * (1 - 0.55 * haze))}"/>`;
}

/** Lights that make one shape together. Null if too few of them have room. */
export function cluster(
  evening: Evening,
  lights: [Point, Look][],
  least = 0.85,
): string | null {
  const drawn = lights.map(([p, look]) => light(evening, p, look));
  const seen = drawn.filter((one) => one !== "").length;
  return seen >= least * lights.length ? drawn.join("") : null;
}

export const glowOf = ({ uid }: Evening, color = FLAME) =>
  `<radialGradient id="${uid}glow"><stop offset="0" stop-color="${color}" stop-opacity=".6"/><stop offset=".35" stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

/** Whether nothing that was drawn later stands in front of a house there. */
export const isSeen = (houses: House[], own: number, { x, y }: Point) =>
  houses
    .slice(own + 1)
    .every(({ left, right, top }) => x < left - 1 || x > right + 1 || y < top);
