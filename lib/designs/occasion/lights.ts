import type { House, Spots } from "../land/spots";
import { mix, n } from "../svg";
import type { Point, Taken } from "./room";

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
  /** How far the lights are up, from 0 to 1. */
  strength: number;
  /** Colour of the ground at our feet. */
  near: string;
  isRaining: boolean;
  isEve: boolean;
  /** Hours since midnight. */
  hour: number;
  seed: number;
  uid: string;
}

/** Clay lamps, electric bulbs, and the few that are red. */
export const FLAME = "#ffc36b";
export const BULB = "#ffedd2";
export const RED = "#ef6a55";

/** One light: a small heart, and a soft glow that grows in haze. */
export function light(
  { uid, haze, strength, air }: Evening,
  { x, y }: Point,
  {
    color = FLAME,
    wide = 1.1,
    tall = wide,
    glow = 5.5,
    far = 0,
    dim = 1,
  }: {
    color?: string;
    /** Half its size across and up. */
    wide?: number;
    tall?: number;
    glow?: number;
    /** Share of air in front of it. */
    far?: number;
    dim?: number;
  },
): string {
  const seen = strength * dim * (1 - 0.35 * far);
  const [cx, cy] = [n(x), n(y)];
  return `<circle cx="${cx}" cy="${cy}" r="${n(glow * (1 + 0.7 * haze))}" fill="url(#${uid}glow)" fill-opacity="${n(seen * (0.62 + 0.3 * haze))}"/><ellipse cx="${cx}" cy="${cy}" rx="${n(wide)}" ry="${n(tall)}" fill="${mix(color, air, 0.45 * far)}" fill-opacity="${n(seen * (1 - 0.55 * haze))}"/>`;
}

export const glowOf = ({ uid }: Evening, color = FLAME) =>
  `<radialGradient id="${uid}glow"><stop offset="0" stop-color="${color}" stop-opacity=".6"/><stop offset=".35" stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

/** Whether nothing that was drawn later stands in front of a house there. */
export const isSeen = (houses: House[], own: number, { x, y }: Point) =>
  houses
    .slice(own + 1)
    .every(({ left, right, top }) => x < left - 1 || x > right + 1 || y < top);
