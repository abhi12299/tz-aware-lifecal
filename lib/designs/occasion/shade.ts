import { mix, valueAt } from "../svg";
import type { Evening } from "./lights";

/**
 * The shade that the words stand on also lies over the lower part of a wall
 * close to us, as `SCRIM` in `live.ts` has it. What has to shine there is drawn
 * above it, in colours that have a part of the shade in them. A group that is
 * see-through or has a mask would do the same, but each one takes the time of a
 * whole picture.
 */
const SHADE: [height: number, share: number][] = [
  [0.64, 0],
  [0.6616, 0.07],
  [0.6832, 0.24],
  [0.7048, 0.48],
  [0.7264, 0.68],
  [0.748, 0.8],
  [0.784, 0.86],
];
/** How much of the shade is left on the lamps, and on the garland. */
export const LEFT = 0.4;
export const FAINT = 0.16;
/** What is pale by day is there below the shade, and so much of it above. */
export const AGAIN = 1 - LEFT;

/** How dark the shade is at a height, from 0 to 1. */
export const shadeOn = ({ horizon }: Pick<Evening, "horizon">, y: number) =>
  valueAt(SHADE, (y * 0.665) / horizon);

/** A colour with a part of the shade over it. */
export const shaded = (
  evening: Evening,
  color: string,
  y: number,
  left = LEFT,
) => mix(color, evening.near, left * shadeOn(evening, y));

/**
 * How bright a light has to be above the shade, to look as if it fell on the
 * wall below it and a part of the shade was over both.
 */
export function lightOver(evening: Evening, share: number, y: number): number {
  const below = (1 - shadeOn(evening, y)) * share;
  return below + (1 - below) * AGAIN * share;
}
