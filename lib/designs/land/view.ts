import { ease } from "../noise";
import type { Canvas, Veil } from "./canvas";
import type { Look } from "./country";
import type { Lamp } from "./light";
import type { Spots } from "./spots";

/** Everything that the parts of a scene share. */
export interface View {
  canvas: Canvas;
  lamp: Lamp;
  look: Look;
  /** Where the flat horizon is, in units from the top. */
  horizon: number;
  /** Units of height for one unit of the design, less on a short screen. */
  k: number;
  /** How far lamps show: 0 on a clear day, 1 at night. */
  darkness: number;
  /** Share of windows with a light on. */
  awake: number;
  /** Where houses and trees came to stand, if somebody wants to know. */
  spots?: Spots;
  /** Whether a place close to us has open water behind it. */
  hasSea?: boolean;
  /** Whether it stands in that water itself, and not on the beach beside it. */
  isInSea?: boolean;
  /** Where the trees behind it stand, in units below the horizon, if any do. */
  woodAt?: (x: number) => number;
}

/**
 * The air in front of something `away` from 0, at our feet, to 1, the far
 * distance. It is thickest low down, where `foot` is units below the horizon,
 * so that in fog the tops of things float clear.
 */
export function veilFor(
  { canvas, look: { haze }, horizon, k }: View,
  away: number,
  foot: number,
): Veil {
  const plain = 1 - Math.exp(-away * (1.25 + 2.9 * haze));
  const thick = Math.min(1, away * 1.7) * (0.22 + 0.72 * haze);
  const bottom = horizon + foot * k;
  const reach = (46 + 84 * haze) * k;
  return Float32Array.from({ length: canvas.rows }, (_, row) => {
    const low = ease(bottom - reach, bottom, canvas.y(row));
    return plain + (1 - plain) * thick * low;
  });
}
