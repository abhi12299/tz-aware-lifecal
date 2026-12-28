import { mix, n, valueAt } from "../svg";
import type { Evening } from "./lights";
import type { Point } from "./room";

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

/** So many strips that no step from one to the next can be seen. */
const STRIPS = 32;

/**
 * Something that fades in from one point to another, as a mask with a gradient
 * would show it. It is cut into thin strips across that way, each with an
 * opacity of its own, and what lies beyond them is there in full. `start` and
 * `end` are where it is seen at all from left to right: each strip takes a
 * little time, so there are none beyond that.
 *
 * The fill and the edges come from the group around it. The outline of those
 * edges needs one line that slants, best where nothing is seen: inside straight
 * corners alone, the sharp sides of the strips would make the edges sharp too.
 */
export function fadeIn(
  [from, to]: [Point, Point],
  { top, low, start, end }: Record<"top" | "low" | "start" | "end", number>,
  share = 1,
): string {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  /** Where the line goes that is so far along the way, at a height. */
  const at = (t: number, y: number) =>
    from.x + (t * (dx * dx + dy * dy) - dy * (y - from.y)) / dx;
  const piece = (left: number[], right: number[], open: number) =>
    Math.max(...right) <= start || Math.min(...left) >= end
      ? ""
      : `<path d="M${n(left[0])} ${n(top)}H${n(right[0])}L${n(right[1])} ${n(low)}H${n(left[1])}Z" fill-opacity="${(open * share).toFixed(3)}"/>`;
  const line = (t: number) => [at(t, top), at(t, low)];
  const strips = Array.from({ length: STRIPS }, (_, i) =>
    piece(line(i / STRIPS), line((i + 1) / STRIPS), (i + 0.5) / STRIPS),
  );
  // Sharp sides, or a thin line would show between two of them.
  return `<g shape-rendering="crispEdges">${strips.join("")}${piece(line(1), [end, end], 1)}</g>`;
}
