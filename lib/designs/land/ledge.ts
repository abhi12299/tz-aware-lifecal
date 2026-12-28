import type { Rgb } from "./canvas";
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
import { type View, veilFor } from "./view";

/**
 * The top of a terrace wall, four metres from us, with a post at its end. Things
 * as small as a clay lamp or a bowl can be seen on it.
 */
export interface Ledge extends Near {
  /** The post at its left end, which is a little higher. */
  post: { from: number; to: number; top: number };
  /** How far the top of the wall reaches back, in units of height. */
  deep: number;
  /** How much snow lies on it, from 0 to 1. */
  white: number;
}

const METRE = 200;
const DOWN = 0.42;
/**
 * The same for a wall that is a little higher. What is 40 centimetres tall on it
 * ends about at the horizon, so it hardly stands before anything in the sky.
 */
const HIGH = 0.37;
/** How deep the wall is, and how thick the slab that lies on it, in metres. */
const DEEP = 0.32;
const SLAB = 0.07;

const SNOW: Rgb = [238, 243, 250];
const PLASTER: Rgb = [222, 190, 152];
const STONE: Rgb = [206, 194, 176];

export const ledge: NearPlace<Ledge> = {
  busy: [680, 1000],
  draw: (view, words) => drawLedge(view, words, DOWN),
};
export const highLedge: NearPlace<Ledge> = {
  busy: [680, 1000],
  draw: (view, words) => drawLedge(view, words, HIGH),
};

/** Things on it stand at `foot`, or up to `deep` higher if they are farther back. */
function drawLedge(view: View, words: Words | null, most: number): Ledge {
  const { canvas, lamp, look, horizon, k } = view;
  const veil = veilFor(view, NEAR_AIR, 150);
  const metre = METRE * k;
  const [from, to] = [694, 1010];
  const down = downFor(view, words, { from, metre: METRE, down: most });
  const foot = horizon + down * metre;
  const share = 1 / (1 + (DEEP * METRE) / LENS);
  const deep = foot - (horizon + down * metre * share);
  const back = (x: number) => 500 + (x - 500) * share;
  const snowy = (color: Rgb) => blend(color, SNOW, look.white * 0.9);
  const box = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: Rgb,
    cover = 1,
  ) => canvas.box(x0, y0, x1, y1, color, veil, cover);
  const left = Math.max(0, -lamp.right);
  const front = 0.16 + 0.16 * lamp.up;
  const thick = SLAB * metre;
  const bottom = foot + 1.2 * metre;

  // The wall, and the shadow that the slab throws on it.
  box(from, foot, to, bottom, under(PLASTER, lamp, front, 0.62));
  const shadow = under(PLASTER, lamp, 0, 0.34);
  box(from, foot + thick, to, foot + 1.9 * thick, shadow, 0.6);

  /** A slab as we see it: its top, its front and its left end. */
  const slab = (a: number, b: number, y: number) => {
    const rise = deep;
    fill(
      canvas,
      [
        [back(a), y - rise],
        [back(b), y - rise],
        [b, y],
        [a, y],
      ],
      under(snowy(STONE), lamp, 0.2 + 0.7 * lamp.up, 1.05),
      veil,
    );
    const end = under(STONE, lamp, 0.12 + 0.8 * left, 0.6);
    fill(
      canvas,
      [
        [back(a), y - rise],
        [a, y],
        [a, y + thick],
        [back(a), y - rise + thick * share],
      ],
      end,
      veil,
    );
    box(a, y, b, y + thick, under(STONE, lamp, front + 0.08, 0.86));
    box(a, y, b, y + 0.12 * thick, under(snowy(STONE), lamp, 0.5, 1.05), 0.7);
  };
  slab(from, to, foot);

  // The post. We see its front, and its side toward the middle.
  const post = { from: from - 6, to: from + 0.3 * METRE, top: 0 };
  post.top = foot - 0.13 * metre;
  const side = under(PLASTER, lamp, 0.08 + 0.8 * left, 0.5);
  fill(
    canvas,
    [
      [back(post.from), post.top - deep],
      [post.from, post.top],
      [post.from, bottom],
      [back(post.from), bottom],
    ],
    side,
    veil,
  );
  box(
    post.from,
    post.top,
    post.to,
    bottom,
    under(PLASTER, lamp, front + 0.03, 0.72),
  );
  box(post.to, foot, post.to + 5, bottom, shadow, 0.4);
  slab(post.from - 7, post.to + 7, post.top);
  box(
    post.from,
    post.top + thick,
    post.to,
    post.top + 1.7 * thick,
    shadow,
    0.5,
  );

  const high = { from: post.from, to: post.to, top: post.top - deep };
  const { white } = look;
  return { from, to, foot, metre, down, high, words, post, deep, white };
}
