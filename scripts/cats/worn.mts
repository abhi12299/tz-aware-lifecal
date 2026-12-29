import { type Figure, headOf, place } from "./figure.mts";
import type { Model, Thing } from "./groom.mts";
import {
  type Axes,
  add,
  type Patch,
  type Solid,
  scale,
  sub,
  unit,
  type Vec,
} from "./solid.mts";

/** The directions that light comes from, for all that is on the sill. */
export const LIGHTS: Model["lights"] = {
  left: { from: [-0.86, 0.3, -0.42] },
  top: { from: [0, 0.86, -0.5] },
  right: { from: [0.86, 0.3, -0.42] },
  lamp: { from: [-0.42, 0.62, 0.68] },
  // Small flames that stand on the sill beside it.
  low: { from: [0.8, 0.02, 0.62], soft: 0.6 },
};

/** Where on the cat something can be worn. */
export interface Fit {
  /** Its head: right, up to the crown, forward, and how big it is. */
  face: {
    axes: Axes;
    at: (p: Vec) => Vec;
    local: (p: Vec) => Vec;
    size: number;
  };
  solid: Solid;
  /** From the measure of the cat (its right, up, its front) into the world. */
  at: (r: number, u: number, f: number) => Vec;
  neck: { middle: Vec; front: Vec; side: Vec };
  /** The wrist that shows best: along the leg, and out of it toward us. */
  wrist: { middle: Vec; along: Vec; out: Vec };
  /** The paw that has been in or on something. */
  paw: Vec;
}

export interface Dress {
  things?: (fit: Fit) => Thing[];
  dye?: (
    p: Vec,
    patch: Patch,
    fit: Fit,
  ) => { color: string; by: number } | null;
}

/** Where the neck, a wrist and a paw of some pose are, as they are seen. */
export interface Build {
  /** The way that its chest faces: 0 is toward us, more is to our right. */
  turn: number;
  neck: Vec;
  /** From above the wrist to below it. */
  wrist: [Vec, Vec];
  /** The paw that it touches things with. */
  paw: Vec;
}

function fitOf(
  figure: Figure,
  solid: Solid,
  { turn, neck, wrist, paw }: Build,
): Fit {
  const a = (turn * Math.PI) / 180;
  const side: Vec = [Math.cos(a), 0, -Math.sin(a)];
  const front: Vec = [Math.sin(a), 0, Math.cos(a)];
  const middle = place(neck);
  const [above, below] = wrist.map(place);
  return {
    face: { ...headOf(figure), size: 1.12 },
    solid,
    at: (r, u, f) =>
      add(
        add(middle, [0, u - 30.6, 0]),
        add(scale(side, r), scale(front, f - 3)),
      ),
    neck: { middle, front, side },
    wrist: {
      middle: scale(add(above, below), 0.5),
      along: unit(sub(above, below)),
      out: [0, 0, 1],
    },
    paw: place(paw),
  };
}

/** What stands for the hair that the drawing of its head replaces. */
const ON_HEAD: Patch = {
  flow: [0, -1, 0],
  long: 0,
  lift: 0,
  dense: 0,
  tag: "head",
};

/** A cat with something on. */
export function wear(
  cat: Model,
  figure: Figure,
  build: Build,
  { things, dye }: Dress = {},
): Model {
  if (!things && !dye) return cat;
  const fit = fitOf(figure, cat.solid, build);
  return {
    ...cat,
    things: things?.(fit),
    ...(dye && {
      dye: (p, patch) => dye(p, patch, fit),
      over: cat.over && { ...cat.over, dye: (p) => dye(p, ON_HEAD, fit) },
    }),
  };
}
