import type { Scene } from "@/lib/terrain/terrain";
import type { Lamp } from "./light";
import type { NearSpot } from "./near";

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

/** A place on the ground: across, and in units of the design below the horizon. */
export type Site = [x: number, down: number];

/**
 * Where people can stand in each kind of land: in the lanes between the trees of
 * a city, on fields and slopes, and on the sand of a beach.
 */
export const sitesOf = (scene: Scene, isCity: boolean): Site[] =>
  scene === "plains" && isCity
    ? LANES
    : {
        coast: SAND,
        plains: FIELDS,
        hills: SLOPES,
        mountains: SLOPES,
        desert: SLOPES,
      }[scene];
const LANES: Site[] = [
  [60, 44],
  [170, 58],
  [270, 66],
  [370, 76],
  [470, 70],
  [570, 78],
  [660, 66],
  [760, 62],
  [870, 52],
  [950, 44],
];
const FIELDS: Site[] = [
  [90, 40],
  [230, 24],
  [320, 52],
  [470, 34],
  [580, 48],
  [690, 26],
  [800, 44],
  [920, 30],
];
const SLOPES: Site[] = [
  [90, 52],
  [210, 60],
  [340, 70],
  [470, 64],
  [600, 72],
  [720, 60],
  [840, 56],
  [940, 50],
];
/** The sand is on the left, and the palms stand at its very end. */
const SAND: Site[] = [
  [84, 42],
  [160, 46],
  [232, 56],
  [296, 70],
];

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
  /** Open water in front of us, from side to side, clear of the beach. */
  sea: { from: number; to: number } | null;
  /** Where else people can stand out of doors. */
  sites: Site[];
  /** Whether people could have a house here at all. */
  isHome: boolean;
  /** The place close to us, on the days that something is put up there. */
  near: NearSpot | null;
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
