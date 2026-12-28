import { clamp } from "../svg";
import { type Canvas, hash, type Rgb, type Veil } from "./canvas";
import { blend, type Source, under } from "./light";
import type { Spots } from "./spots";
import { bush, LEAF, stroke } from "./trees";
import { type View, veilFor } from "./view";

/**
 * The flat roof of the house next to ours. On a holiday the things that people
 * put out stand on it, close enough to be seen at their real size. It is in the
 * lower right of the picture, or as in a mirror in the lower left.
 */
export interface Roof {
  /** From side to side, and where the edge on our side is. */
  from: number;
  to: number;
  foot: number;
  /** Units for one metre at that edge, across and up. */
  metre: number;
  /** How many metres that edge is below our eyes. */
  down: number;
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
  isFlipped: boolean;
  /** Words that come out from the middle below it. Nothing may hang into them. */
  words: Words | null;
}

/** The end of a line of words on either side of the middle, and its top. */
export interface Words {
  right: number;
  top: number;
}

/** What its size follows from. */
type Base = Pick<Roof, "from" | "foot" | "metre" | "down">;

/** Units that a metre has when it is one metre off. */
const LENS = 866;
/** How many units a metre has at the edge of the roof. It is 16 metres off. */
const METRE = 54;
/** How far that edge is below our eyes at most, and the kerb above the floor. */
const DOWN = 1.63;
const KERB = 0.34;
/** How far the roof reaches back. */
const DEEP = 8.3;

/** The air in front of it, which is next to none. */
export const NEXT_DOOR = 0.008;
/** Where its walls sink into the shade below, as shares of the height. */
export const ROOF_SHADE: readonly [from: number, to: number] = [0.712, 0.75];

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

/** The part of the view that the things on it fill, on the right side. */
const BUSY = [664, 930] as const;

/**
 * Which side it is on: the one where it stands before no landmark, no palm, and
 * neither the Sun nor the Moon as they come up or go down.
 */
export function isRoofLeft(
  { landmark, trees }: Spots,
  sun: Source,
  moon: Source | null,
): boolean {
  const cost = (from: number, to: number) => {
    const meets = (a: number, b: number) => (b > from && a < to ? 1 : 0);
    let sum = landmark ? 4 * meets(landmark.from, landmark.to) : 0;
    for (const { kind, x } of trees)
      if (kind === "palm") sum += 2 * meets(x - 40, x + 40);
    for (const disc of [sun, moon])
      if (disc && disc.up > -0.1 && disc.up < 0.3)
        sum += 3 * meets(disc.x - 75, disc.x + 75);
    return sum;
  };
  const [from, to] = BUSY;
  return cost(1000 - to, 1000 - from) < cost(from, to);
}

/** Fills a shape with straight sides. */
function fill(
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

/** Draws it on the right side. We look down on it a little, and onto its wall. */
export function drawRoof(
  view: View,
  words: Words | null,
): Omit<Roof, "isFlipped"> {
  const { canvas, lamp, look, horizon, k } = view;
  const veil = veilFor(view, NEXT_DOOR, 150);
  const metre = METRE * k;
  const [from, to] = [628, 1090];
  // On a short screen long words reach below it, so there we are not as high.
  const isOver = words !== null && words.right + 12 > from;
  const most = isOver ? (words.top - 10 - horizon) / metre : DOWN;
  const down = clamp(most, 0.8, DOWN);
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
  drawCreeper(view, veil, base);
  return { ...base, room, floor, words };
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
