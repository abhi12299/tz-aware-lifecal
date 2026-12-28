import type { Lamp } from "./light";
import type { Place } from "./places";

/** A building as it was drawn, in units of the drawing. */
export interface House {
  left: number;
  right: number;
  top: number;
  foot: number;
  /** The long side, without the end wall. */
  from: number;
  to: number;
  /** Height of one floor. */
  floor: number;
  /** Whether the roof is flat, with a level edge. */
  isFlat: boolean;
  /** Share of the air's colour in front of it, from 0 to 1. */
  air: number;
}

/** A tree as it was drawn. */
export interface Tree {
  kind: "fir" | "oak" | "palm";
  x: number;
  top: number;
  foot: number;
  wide: number;
  /** The way up the trunk of a palm. */
  trunk: [x: number, y: number][];
  air: number;
}

/** Open ground in front of the houses, where a place would meet. */
export interface Square {
  x: number;
  foot: number;
  /** How tall a tree there would look. */
  tall: number;
  /** Close to us, with a big city around it. */
  isStreet: boolean;
}

/**
 * The nearest place for something half as wide as that, where it would not be in
 * front of the landmark. What is as wide as the view, like a bridge, is behind
 * all the rest anyway.
 */
export function beside({ landmark }: Spots, x: number, half: number): number {
  if (!landmark) return x;
  const { from, to } = landmark;
  if (x + half <= from || x - half >= to) return x;
  const side = x < (from + to) / 2 ? from - half : to + half;
  return Math.abs(side - x) < 150 ? side : x;
}

/**
 * What there is in a view that people could hang a light on. Things are listed
 * in the order they were drawn in, so a later one may hide an earlier one. Only
 * filled in on the days that need it.
 */
export interface Spots {
  houses: House[];
  trees: Tree[];
  /** Where street lamps stand. */
  lamps: { x: number; y: number }[];
  /** Null where nobody lives in sight. */
  square: Square | null;
  /** What was built for this day, so that things have something to stand on. */
  places: Place[];
  /**
   * What stands nearer to us than those places, within a box, as a picture to
   * lay over what was put there.
   */
  front: (box: [x0: number, y0: number, x1: number, y1: number]) => string;
  /** The light that all of the land is seen in. */
  lamp: Lamp;
  /** What the place is known for, from side to side, and where it ends below. */
  landmark: { from: number; to: number; foot: number } | null;
  /** Above this line nothing nearer stands in front of the houses. */
  clear: number;
  /** Makes one place differ from the next, but a city is one place. */
  seed: number;
  /** Whether the land hides all of the sky within some units of a point. */
  isSolid: (x: number, y: number, reach: number) => boolean;
}
