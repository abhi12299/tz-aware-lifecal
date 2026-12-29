import { ease } from "../noise";
import { clamp } from "../svg";
import type { Box } from "../weather";
import type { Canvas, Rgb, Veil } from "./canvas";
import type { Source } from "./light";
import type { Spots } from "./spots";
import type { View } from "./view";

/**
 * A place close to us that people put things on, such as the roof next to ours.
 * It is in the lower right of the picture, or as in a mirror in the lower left,
 * and only there on the days that something is put up on it.
 */
export interface Near {
  /** From side to side, and where the edge on our side is. */
  from: number;
  to: number;
  foot: number;
  /** Units for one metre at that edge, across and up. */
  metre: number;
  /** How many metres that edge is below our eyes. */
  down: number;
  /** What stands up on it, and hides the land behind. */
  high: { from: number; to: number; top: number };
  /** Words that come out from the middle below it. Nothing may hang into them. */
  words: Words | null;
}

/** The end of a line of words on either side of the middle, and its top. */
export interface Words {
  right: number;
  top: number;
}

/** A kind of such a place. It draws itself on the right side of a canvas. */
export interface NearPlace<T extends Near = Near> {
  /** From where to where the things on it are, on the right side. */
  busy: readonly [from: number, to: number];
  /** Whether its walls may go on behind long words. */
  isBehindWords?: boolean;
  /**
   * Whether it only says here where it is, and is drawn as a picture later, over
   * the shade that the words stand on.
   */
  isLater?: boolean;
  /**
   * For one that is a part of the land behind it: how much of the land is to be
   * seen in a row, from 0 in the shade that the words stand on to 1, for each
   * point of the right side. It is told how much that is without the place.
   */
  seen?: (view: View, words: Words | null) => SeenIn;
  /**
   * What speaks against one side for this place alone, next to what counts for
   * all of them: 1 for a trifle, 3 for as much as the Sun behind it.
   */
  minds?: (side: Side) => number;
  /**
   * For hours in which it should not go to and fro: it keeps to its side as long
   * as one of its heights has room there, and this is the first that it takes.
   * Null in all other hours.
   */
  steady?: (sun: Source) => number | null;
  draw: (view: View, words: Words | null) => T;
  /**
   * For a high one that keeps clear of planets and names: the heights that it
   * can stand at, the best one first. It waits until everything in the sky has
   * its place, and then takes the side and the height with room.
   */
  heights?: {
    outline: (view: Level, words: Words | null) => Outline;
    draw: (view: View, words: Words | null) => T;
  }[];
}

type Level = Pick<View, "horizon" | "k">;
export type SeenIn = (y: number, plain: number) => (x: number) => number;

/** One of the two sides, as a place looks at it before it is drawn. */
export interface Side {
  spots: Spots;
  sun: Source;
  view: Level;
  /** Where something is there that is at `x` on the right side. */
  at: (x: number) => number;
}

/** Corners of a top edge from left to right, on the right side. */
export type Outline = [x: number, y: number][];

/** Such a place as it is in the picture. */
export interface NearSpot {
  place: NearPlace;
  near: Near;
  /** Whether it is on the left. What it says about itself is for the right. */
  isFlipped: boolean;
}

/** From side to side, the part of the picture that such a place has. */
export const spanOf = ({
  place: { busy },
  isFlipped,
}: Pick<NearSpot, "place" | "isFlipped">) =>
  isFlipped ? { from: 0, to: 1000 - busy[0] } : { from: busy[0], to: 1000 };

/** Units that a metre has when it is one metre off. */
export const LENS = 866;
/** The air in front of it, which is next to none. */
export const NEAR_AIR = 0.008;
/** Where walls so close to us sink into the shade below, as shares of the height. */
export const NEAR_SHADE: readonly [from: number, to: number] = [0.712, 0.75];

/** How far a wall has gone into the shade beside words, from 0 to 1. */
export function shadeAt({ right, top }: Words, x: number, y: number): number {
  return ease(right + 74, right + 18, x) * ease(top - 44, top - 6, y);
}

/** How far below our eyes an edge can be, in metres, so that it is above words. */
export function downFor(
  { horizon, k }: Pick<View, "horizon" | "k">,
  words: Words | null,
  { from, metre, down }: { from: number; metre: number; down: number },
): number {
  if (!words || words.right + 12 <= from) return down;
  const most = (words.top - 10 - horizon) / (metre * k);
  return clamp(most, 0.5 * down, down);
}

/**
 * Which side it is on: the one where it stands before no landmark, no palm, and
 * neither the Sun nor the Moon as they come up or go down.
 */
export function isNearLeft(
  spots: Spots,
  sun: Source,
  moon: Source | null,
  { busy: [from, to], minds }: Pick<NearPlace, "busy" | "minds">,
  view: Level,
): boolean {
  const { landmark, trees } = spots;
  const cost = (left: number, right: number) => {
    const meets = (a: number, b: number) => (b > left && a < right ? 1 : 0);
    let sum = landmark ? 4 * meets(landmark.from, landmark.to) : 0;
    for (const { kind, x } of trees)
      if (kind === "palm") sum += 2 * meets(x - 40, x + 40);
    // When a full Moon comes up the Sun goes down on the other side of the sky.
    // It is the brighter one, so it stays free then.
    for (const [disc, weight] of [[sun, 3.5] as const, [moon, 3] as const])
      if (disc && disc.up > -0.1 && disc.up < 0.3)
        sum += weight * meets(disc.x - 75, disc.x + 75);
    return sum;
  };
  const own = (at: Side["at"]) => minds?.({ spots, sun, view, at }) ?? 0;
  return (
    cost(1000 - to, 1000 - from) + own((x) => 1000 - x) <
    cost(from, to) + own((x) => x)
  );
}

/** Room between such a place and a planet or a name. */
export const GAP = 8;

/** The highest that an edge is between two places across. */
function topOf(outline: Outline, from: number, to: number): number {
  let top = Number.POSITIVE_INFINITY;
  outline.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = outline[i];
    if (to < x0 || from > x1) return;
    for (const x of [Math.max(from, x0), Math.min(to, x1)])
      top = Math.min(top, y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
  });
  return top;
}

/**
 * The best height, and the side, where it stands before nothing that is in the
 * sky. It never goes before a landmark if the other side has none.
 */
export function findRoom(
  outlines: Outline[],
  taken: Box[],
  landmark: Spots["landmark"],
  isLeft: boolean,
  steady: number | null = null,
): { isFlipped: boolean; height: number } {
  const start = outlines[0][0][0];
  const isBefore = (isFlipped: boolean) =>
    landmark !== null &&
    (isFlipped ? landmark.from < 1000 - start : landmark.to > start);
  const sides = [isLeft, !isLeft].sort(
    (a, b) => Number(isBefore(a)) - Number(isBefore(b)),
  );
  const isOneFree = isBefore(sides[0]) !== isBefore(sides[1]);
  const ways = outlines.flatMap((outline, height) => {
    // Only one that reaches farther to the middle can meet a landmark there.
    const all: Box[] =
      landmark && outline[0][0] < start
        ? [...taken, [landmark.from, 0, landmark.to, landmark.foot]]
        : taken;
    return (isOneFree ? sides.slice(0, 1) : sides).map((isFlipped) => {
      const hits = all.filter(([left, , right, bottom]) => {
        const [a, b] = isFlipped ? [1000 - right, 1000 - left] : [left, right];
        return bottom + GAP > topOf(outline, a, b);
      });
      return { isFlipped, height, hits: hits.length };
    });
  });
  const spots =
    steady === null
      ? ways
      : sides.flatMap((side) =>
          ways.filter(
            ({ isFlipped, height }) => isFlipped === side && height >= steady,
          ),
        );
  // Without any room it is the lowest of those that hide the least.
  return spots.reduce((best, one) =>
    one.hits < best.hits ||
    (one.hits === best.hits && best.hits > 0 && one.height > best.height)
      ? one
      : best,
  );
}

/** Fills a shape with straight sides. */
export function fill(
  canvas: Canvas,
  corners: [x: number, y: number][],
  [r, g, b]: Rgb,
  veil: Veil,
) {
  const { scale, width, rows } = canvas;
  const at = corners.map(([x, y]) => [x * scale, canvas.row(y)]);
  const ys = at.map(([, y]) => y);
  const last = Math.min(rows, Math.ceil(Math.max(...ys)));
  const cover = new Float64Array(width);
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < last; y++) {
    let [first, end] = [width, 0];
    // Four lines to a dot keep slanting edges smooth.
    for (let part = 0; part < 4; part++) {
      const line = y + (part + 0.5) / 4;
      const cuts: number[] = [];
      at.forEach(([x0, y0], i) => {
        const [x1, y1] = at[(i + 1) % at.length];
        if (y0 > line === y1 > line) return;
        cuts.push(x0 + ((line - y0) / (y1 - y0)) * (x1 - x0));
      });
      const [a, b] = cuts.sort((p, q) => p - q);
      if (b === undefined) continue;
      const from = Math.max(0, Math.floor(a));
      const to = Math.min(width, Math.ceil(b));
      for (let x = from; x < to; x++)
        cover[x] += (Math.min(x + 1, b) - Math.max(x, a)) / 4;
      first = Math.min(first, from);
      end = Math.max(end, to);
    }
    for (let x = first; x < end; x++) {
      canvas.dot(x, y, r, g, b, clamp(cover[x], 0, 1), veil[y]);
      cover[x] = 0;
    }
  }
}
