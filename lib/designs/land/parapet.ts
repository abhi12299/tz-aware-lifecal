import { clamp } from "../svg";
import type { Canvas, Rgb, Veil } from "./canvas";
import { blend, under } from "./light";
import {
  fill,
  LENS,
  NEAR_AIR,
  NEAR_SHADE,
  type Near,
  type NearPlace,
  type Words,
} from "./near";
import { type View, veilFor } from "./view";

/**
 * The wall of the terrace that we sit on. It runs away from us on our right and
 * ends at a post, so small things that stand in a row on it lead into the view.
 */
export interface Parapet extends Near {
  horizon: number;
  k: number;
  /** The columns of words begin below this, so nothing goes down farther. */
  low: number;
  /** The nearest and the farthest place on it, in metres from us. */
  near: number;
  far: number;
}

/** A place on it, and how many units a metre has there. */
export interface Spot {
  x: number;
  y: number;
  metre: number;
}

/** How far it is to our right, how thick it is, and how far below our eyes. */
const RIGHT = 0.9;
const THICK = 0.22;
const DOWN = 0.17;
/** The slab on it is a little wider than the wall. */
const SLAB = { out: 0.025, tall: 0.05 };
/** From where to where it goes, and the post at its end. */
const NEAR = 1.5;
const FAR = 4.5;
const POST = { out: 0.05, long: 0.34, tall: 0.06 };
const CAP = 0.035;

const SNOW: Rgb = [238, 243, 250];
const PLASTER: Rgb = [252, 218, 160];
const STONE: Rgb = [226, 208, 182];

export const parapet: NearPlace<Parapet> = {
  busy: [650, 1000],
  draw: drawParapet,
};

type Corner = [x: number, y: number];
type Base = Pick<Parapet, "horizon" | "k">;

/** A point so many metres to our right, below our eyes and away from us. */
const project = (
  { horizon, k }: Base,
  right: number,
  down: number,
  away: number,
): Corner => [500 + (LENS * right) / away, horizon + (LENS * k * down) / away];

/** A place on top of it: 0 is the edge on our side and 1 the other one. */
export function onTop(wall: Base, away: number, across = 0.5): Spot {
  const [x, y] = project(wall, RIGHT + THICK * across, DOWN, away);
  return { x, y, metre: (LENS * wall.k) / away };
}

/** A place on its side toward us, so many metres below its top. */
export function onSide(wall: Base, away: number, down: number): Spot {
  const [x, y] = project(wall, RIGHT - SLAB.out, DOWN + down, away);
  return { x, y, metre: (LENS * wall.k) / away };
}

/** The middle of the top of the post at its end. */
export function onPost(wall: Base & Pick<Parapet, "far">): Spot {
  const away = wall.far + POST.long / 2;
  const right = RIGHT + THICK / 2;
  const [x, y] = project(wall, right, DOWN - POST.tall - CAP, away);
  return { x, y, metre: (LENS * wall.k) / away };
}

/** The corners of its top, and of the side of its slab. */
export function facesOf(
  wall: Parapet,
): Record<"top" | "slab" | "side" | "post" | "cap", Corner[]> {
  const { near, far } = wall;
  const up = DOWN - POST.tall;
  const [a, b] = [RIGHT - SLAB.out, RIGHT + THICK + SLAB.out];
  return {
    top: [
      project(wall, a, DOWN, far),
      project(wall, b, DOWN, far),
      project(wall, b, DOWN, near),
      project(wall, a, DOWN, near),
    ],
    slab: [
      project(wall, a, DOWN, far),
      project(wall, a, DOWN, near),
      project(wall, a, DOWN + SLAB.tall, near),
      project(wall, a, DOWN + SLAB.tall, far),
    ],
    // It begins where the slab stops hiding it.
    side: [
      project(wall, a, DOWN + SLAB.tall, far),
      project(wall, a, DOWN + SLAB.tall, near),
      project(wall, RIGHT, DOWN + 0.5, near),
      project(wall, RIGHT, DOWN + 0.5, far),
    ],
    post: [
      project(wall, RIGHT - POST.out, up, far),
      project(wall, RIGHT + THICK + POST.out, up, far),
      // The wall hides the rest of its front.
      project(wall, RIGHT + THICK + POST.out, DOWN, far),
      project(wall, RIGHT - SLAB.out, DOWN, far),
      project(wall, RIGHT - SLAB.out, DOWN + 0.9, far),
      project(wall, RIGHT - POST.out, DOWN + 0.9, far),
    ],
    cap: [
      project(wall, a - 0.05, up - CAP, far - 0.03),
      project(wall, b + 0.05, up - CAP, far - 0.03),
      project(wall, b + 0.05, up, far - 0.03),
      project(wall, a - 0.05, up, far - 0.03),
    ],
  };
}

/**
 * Fills a side whose ends are upright, from its top edge down to the heights at
 * its two ends. That is much quicker than `fill` for a large one.
 */
function upright(
  canvas: Canvas,
  [[x0, y0], [x1, y1]]: [Corner, Corner],
  [low0, low1]: [number, number],
  [r, g, b]: Rgb,
  veil: Veil,
) {
  const { scale, width, rows } = canvas;
  const [from, to] = [x0 * scale, x1 * scale];
  const last = Math.min(width, Math.ceil(to));
  for (let x = Math.max(0, Math.floor(from)); x < last; x++) {
    const wide = Math.min(x + 1, to) - Math.max(x, from);
    const share = clamp((x + 0.5 - from) / (to - from), 0, 1);
    const top = canvas.row(y0 + (y1 - y0) * share);
    const low = Math.min(rows, canvas.row(low0 + (low1 - low0) * share));
    for (let y = Math.max(0, Math.floor(top)); y < low; y++) {
      const tall = Math.min(y + 1, low) - Math.max(y, top);
      canvas.dot(x, y, r, g, b, wide * tall, veil[y]);
    }
  }
}

function drawParapet(view: View, words: Words | null): Parapet {
  const { canvas, lamp, look, horizon, k } = view;
  const veil = veilFor(view, NEAR_AIR, 150);
  const base = { horizon, k };
  const end = FAR + POST.long;
  const [from] = project(base, RIGHT - POST.out, DOWN, end);
  const [, foot] = project(base, RIGHT, DOWN, NEAR);
  const metre = (LENS * k) / NEAR;
  const wall: Parapet = {
    ...base,
    near: NEAR,
    far: FAR,
    // Without a forecast there is no line of weather, and they begin higher up.
    low: horizon + (words ? 172 : 142) * k,
    from,
    to: 1010,
    foot,
    metre,
    down: DOWN,
    high: {
      from,
      to: from + 30,
      top: project(base, 0, DOWN - POST.tall, FAR)[1],
    },
    words,
  };
  const snowy = (color: Rgb) => blend(color, SNOW, look.white * 0.9);
  const bottom = (horizon / 0.665) * NEAR_SHADE[1] + 4;
  const left = Math.max(0, -lamp.right);
  /** A side toward the middle of the view goes down until it is in the shade. */
  const side = (
    right: number,
    [a, b]: [far: number, near: number],
    down: number,
    color: Rgb,
  ) => {
    const [p, q] = [
      project(base, right, down, a),
      project(base, right, down, b),
    ];
    upright(canvas, [p, q], [bottom, bottom], color, veil);
  };
  const plaster = under(PLASTER, lamp, 0.24 + 0.7 * left, 0.86);
  const bright = under(snowy(STONE), lamp, 0.2 + 0.7 * lamp.up, 1.05);
  const { top, slab } = facesOf(wall);

  // The post is behind the end of the wall, so it comes first.
  const above = DOWN - POST.tall;
  const [a, b] = [RIGHT - POST.out, RIGHT + THICK + POST.out];
  side(a, [end, FAR], above, plaster);
  const [p, q] = [project(base, a, above, FAR), project(base, b, above, FAR)];
  const face = under(PLASTER, lamp, 0.3 + 0.16 * lamp.up, 0.9);
  upright(canvas, [p, q], [bottom, bottom], face, veil);
  const [c, d] = [a - 0.03, b + 0.03];
  fill(
    canvas,
    [
      project(base, c, above - CAP, end + 0.03),
      project(base, d, above - CAP, end + 0.03),
      project(base, d, above - CAP, FAR - 0.03),
      project(base, d, above, FAR - 0.03),
      project(base, c, above, FAR - 0.03),
      project(base, c, above, end + 0.03),
    ],
    bright,
    veil,
  );

  side(RIGHT, [FAR, NEAR], DOWN, plaster);
  // What the slab throws on the side below it.
  const dark = under(PLASTER, lamp, 0, 0.6);
  const edge = DOWN + SLAB.tall;
  const shade = edge + 0.02 + 0.02 * lamp.up;
  upright(
    canvas,
    [project(base, RIGHT, edge, FAR), project(base, RIGHT, edge, NEAR)],
    [project(base, RIGHT, shade, FAR)[1], project(base, RIGHT, shade, NEAR)[1]],
    dark,
    veil,
  );
  upright(
    canvas,
    [slab[0], slab[1]],
    [slab[3][1], slab[2][1]],
    under(STONE, lamp, 0.22 + 0.7 * left, 0.94),
    veil,
  );
  fill(canvas, top, bright, veil);
  return wall;
}
