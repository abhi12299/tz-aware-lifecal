import { ease } from "../noise";
import { clamp } from "../svg";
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
   * What speaks against one side for this place alone, next to what counts for
   * all of them: 1 for a trifle, 3 for as much as the Sun behind it.
   */
  minds?: (side: Side) => number;
  draw: (view: View, words: Words | null) => T;
}

/** One of the two sides, as a place looks at it before it is drawn. */
export interface Side {
  spots: Spots;
  sun: Source;
  view: Pick<View, "horizon" | "k">;
  /** Where something is there that is at `x` on the right side. */
  at: (x: number) => number;
}

/** Such a place as it is in the picture. */
export interface NearSpot {
  place: NearPlace;
  near: Near;
  /** Whether it is on the left. What it says about itself is for the right. */
  isFlipped: boolean;
}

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
  view: Side["view"],
): boolean {
  const { landmark, trees } = spots;
  const cost = (left: number, right: number) => {
    const meets = (a: number, b: number) => (b > left && a < right ? 1 : 0);
    let sum = landmark ? 4 * meets(landmark.from, landmark.to) : 0;
    for (const { kind, x } of trees)
      if (kind === "palm") sum += 2 * meets(x - 40, x + 40);
    for (const disc of [sun, moon])
      if (disc && disc.up > -0.1 && disc.up < 0.3)
        sum += 3 * meets(disc.x - 75, disc.x + 75);
    return sum;
  };
  const own = (at: Side["at"]) => minds?.({ spots, sun, view, at }) ?? 0;
  return (
    cost(1000 - to, 1000 - from) + own((x) => 1000 - x) <
    cost(from, to) + own((x) => x)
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
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < last; y++) {
    const cover = new Map<number, number>();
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
      for (let x = Math.max(0, Math.floor(a)); x < Math.min(width, b); x++) {
        const share = (Math.min(x + 1, b) - Math.max(x, a)) / 4;
        cover.set(x, (cover.get(x) ?? 0) + share);
      }
    }
    for (const [x, share] of cover)
      canvas.dot(x, y, r, g, b, clamp(share, 0, 1), veil[y]);
  }
}
