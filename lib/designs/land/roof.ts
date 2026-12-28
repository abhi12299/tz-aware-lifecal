import { hash, type Rgb, type Veil } from "./canvas";
import { blend, under } from "./light";
import {
  downFor,
  fill,
  LENS,
  NEAR_AIR,
  type Near,
  type NearPlace,
  type Words,
} from "./near";
import { bush, LEAF, stroke } from "./trees";
import { type View, veilFor } from "./view";

/**
 * The flat roof of the house next to ours. On a holiday the things that people
 * put out stand on it, close enough to be seen at their real size. It is in the
 * lower right of the picture, or as in a mirror in the lower left.
 */
export interface Roof extends Near {
  /** The wall of the room that the stairs come up in, plain and in one light. */
  room: {
    from: number;
    to: number;
    top: number;
    foot: number;
    metre: number;
    /** Where the wall on its left goes back to. */
    side: number;
    door: { from: number; to: number; top: number };
  };
  /** The corners of its floor, from the far left one and clockwise. */
  floor: [x: number, y: number][];
}

/** What its size follows from. */
type Base = Pick<Near, "from" | "foot" | "metre" | "down">;

/** How many units a metre has at the edge of the roof. It is 16 metres off. */
const METRE = 54;
/** How far that edge is below our eyes at most, and the kerb above the floor. */
const DOWN = 1.63;
const KERB = 0.34;
/** How far the roof reaches back. */
const DEEP = 8.3;

const SNOW: Rgb = [238, 243, 250];
const PLASTER: Rgb = [236, 212, 178];
const TILE: Rgb = [186, 170, 150];
const WOOD: Rgb = [104, 78, 58];

/** A spot on the floor, so many metres from its left end and behind its edge. */
export function spotOn(
  { from, foot, metre, down }: Base,
  across: number,
  back: number,
): { x: number; foot: number; metre: number } {
  const share = 1 / (1 + (back * METRE) / LENS);
  return {
    x: 500 + (from + across * METRE - 500) * share,
    foot: foot - down * metre + (down + KERB) * metre * share,
    metre: metre * share,
  };
}

const BUSY = [664, 930] as const;

/** The roof next to ours. */
export const roof: NearPlace<Roof> = { busy: BUSY, draw: drawRoof };

/** The same on New Year, with a plant that grows up the corner of the house. */
export const greenRoof: NearPlace<Roof> = {
  busy: BUSY,
  isBehindWords: true,
  draw: (view, words) => drawRoof(view, words, true),
};

/** Draws it on the right side. We look down on it a little, and onto its wall. */
function drawRoof(view: View, words: Words | null, isGreen = false): Roof {
  const { canvas, lamp, look, horizon, k } = view;
  const veil = veilFor(view, NEAR_AIR, 150);
  const metre = METRE * k;
  const [from, to] = [628, 1090];
  const down = downFor(view, words, { from, metre: METRE, down: DOWN });
  const foot = horizon + down * metre;
  const base = { from, to, foot, metre, down };
  const wide = (to - from) / METRE;
  const snowy = (color: Rgb) => blend(color, SNOW, look.white * 0.9);
  const [a, b] = [spotOn(base, 0, DEEP), spotOn(base, wide, DEEP)];
  const far = a.foot - KERB * a.metre;
  const box = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: Rgb,
    cover = 1,
  ) => canvas.box(x0, y0, x1, y1, color, veil, cover);

  const lit = 0.12 + 0.5 * lamp.up;
  const floor: Roof["floor"] = [
    [a.x, far],
    [b.x, far],
    [to, foot],
    [from, foot],
  ];
  fill(canvas, floor, under(snowy(TILE), lamp, lit, 0.76), veil);
  // Joints between its slabs, which run away from us.
  const joint = under(TILE, lamp, lit * 0.7, 0.6);
  for (let at = 2.4; at < wide; at += 2.4) {
    const [near, end] = [spotOn(base, at, 0), spotOn(base, at, DEEP)];
    const line = 0.03 * metre;
    stroke(
      canvas,
      [near.x, near.foot, end.x, end.foot],
      [line, line],
      joint,
      veil,
    );
  }
  const kerb = under(PLASTER, lamp, 0.16 + 0.1 * lamp.up, 0.74);
  box(a.x, far, b.x, a.foot, kerb);

  // The walls below are in the shade, as dark as the trees around the house, so
  // that it stands among them and the words stay easy to read.
  const wall = (open: number) =>
    under(PLASTER, lamp, 0.05 + 0.06 * lamp.up, open);
  const bottom = foot + 9 * metre;
  fill(
    canvas,
    [
      [a.x, far],
      [from, foot],
      [from, bottom],
      [a.x, bottom],
    ],
    under(PLASTER, lamp, 0.4 * Math.max(0, -lamp.right), 0.34),
    veil,
  );
  box(from, foot, to, bottom, wall(0.52));
  const slab = foot + 1.02 * metre;
  box(from, foot, to, slab, wall(0.6));
  box(from - 0.06 * metre, slab, to, slab + 0.09 * metre, wall(0.74));
  box(from, slab + 0.09 * metre, to, slab + 0.24 * metre, wall(0.36));

  const thin = 0.13 * metre;
  const rim = under(snowy(PLASTER), lamp, 0.25 + 0.6 * lamp.up, 1.05);
  box(a.x, far - thin / 2, b.x, far + thin / 2, rim);
  stroke(canvas, [from, foot, a.x, far], [thin, 0.7 * thin], rim, veil);
  const room = drawStairs(view, veil, base);
  box(from - 0.06 * metre, foot - 0.6 * thin, to, foot + 0.7 * thin, rim);
  box(from, foot + 0.7 * thin, to, foot + 1.6 * thin, wall(0.16), 0.6);
  if (isGreen) drawCreeper(view, veil, base);
  return { ...base, room, floor, high: room, words };
}

/** The room that the stairs come up in, with its door. */
function drawStairs(
  { canvas, lamp, look, horizon }: View,
  veil: Veil,
  base: Base,
): Roof["room"] {
  const { x: from, foot, metre } = spotOn(base, 2.1, 5.2);
  const to = from + (3.9 * METRE * metre) / base.metre;
  const top = foot - 2.45 * metre;
  const face = blend(PLASTER, SNOW, 0.35);
  const lit = 0.3 + 0.3 * lamp.up;
  // One side goes back toward the middle of the view.
  const back = spotOn(base, 2.1, 7.6);
  const share = back.metre / metre;
  const left = Math.max(0, -lamp.right);
  fill(
    canvas,
    [
      [back.x, horizon + (top - horizon) * share],
      [from, top],
      [from, foot],
      [back.x, back.foot],
    ],
    under(face, lamp, 0.05 + 0.8 * left, 0.66),
    veil,
  );
  const box = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: Rgb,
    cover = 1,
  ) => canvas.box(x0, y0, x1, y1, color, veil, cover);
  box(from, top, to, foot, under(face, lamp, lit, 0.94));
  const door = to - 1.35 * metre;
  const lintel = foot - 1.98 * metre;
  const frame = 0.07 * metre;
  const pale = under(blend(PLASTER, SNOW, 0.6), lamp, lit, 0.95);
  const end = door + 0.9 * metre;
  box(door - frame, lintel - frame, end + frame, foot, pale);
  box(door, lintel, end, foot, under(WOOD, lamp, lit * 0.8, 0.8));
  const middle = (door + end) / 2;
  const gap = under(WOOD, lamp, 0.05, 0.4);
  box(middle - 0.01 * metre, lintel, middle + 0.01 * metre, foot, gap);
  // The slab that keeps the rain off it, and its shadow.
  const cover = blend(PLASTER, SNOW, 0.3 + 0.6 * look.white);
  const out = 0.14 * metre;
  const bright = under(cover, lamp, 0.3 + 0.6 * lamp.up, 1.05);
  box(from - out, top - 0.15 * metre, to + out, top, bright);
  const dark = under(PLASTER, lamp, 0.05, 0.5);
  box(from, top, to, top + 0.09 * metre, dark, 0.55);
  box(from, foot - 0.05 * metre, to, foot + 0.02 * metre, dark, 0.5);
  return {
    from,
    to,
    top,
    foot,
    metre,
    side: back.x,
    door: { from: door, to: end, top: lintel },
  };
}

/** A plant that grows up the corner of the house and over the edge of its roof. */
function drawCreeper(view: View, veil: Veil, { from, foot, metre }: Base) {
  const { seed } = view.look;
  const tufts = 34;
  for (let i = 0; i < tufts; i++) {
    const [a, b, c] = [1, 2, 3].map((salt) => hash(i, salt, seed + 87));
    // From below, so that the ones on the edge come last.
    const up = i / (tufts - 1);
    const size = (0.25 + 0.15 * a) * metre;
    const x = from + (-0.5 + (1.05 + 0.35 * up) * b) * metre;
    const y = foot + (2.1 * (1 - up) - 0.12 + 0.3 * c) * metre;
    const tint = 0.78 + 0.35 * c;
    const bare = LEAF.map((v) => v * tint) as Rgb;
    bush(view, veil, x, y, size, bare, seed + i * 7);
  }
}
