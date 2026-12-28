import type { Rgb } from "./canvas";
import { blend, under } from "./light";
import {
  downFor,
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
 * The tiled counter on our terrace, a little more than three metres from us. It
 * is as deep as a table, so we see its top, and what is wet on it shines.
 */
export interface Counter extends Near {
  horizon: number;
  k: number;
}

/** From us to its front and its back, and how far right its left end is. */
export const FRONT = 3.3;
export const BACK = 4.15;
const END = 0.86;
const DOWN = 0.385;
/** The pale edge of its top. */
export const LIP = 0.042;

const SNOW: Rgb = [238, 243, 250];
const TILE: Rgb = [38, 158, 164];
const STONE: Rgb = [236, 228, 212];

export const counter: NearPlace<Counter> = {
  busy: [640, 1000],
  draw: drawCounter,
};

type Corner = [x: number, y: number];

/** A point so many metres right of its left end, above its top and from us. */
export const project = (
  { horizon, k, down }: Pick<Counter, "horizon" | "k" | "down">,
  right: number,
  up: number,
  away: number,
): Corner => [
  500 + (LENS * (END + right)) / away,
  horizon + (LENS * k * (down - up)) / away,
];

function drawCounter(view: View, words: Words | null): Counter {
  const { canvas, lamp, look, horizon, k } = view;
  const veil = veilFor(view, NEAR_AIR, 150);
  const metre = LENS / FRONT;
  const from = 500 + (LENS * END) / BACK;
  const down = downFor(view, words, { from, metre, down: DOWN });
  const base = { horizon, k, down };
  const at = (right: number, up: number, away: number) =>
    project(base, right, up, away);
  const bottom = (horizon / 0.665) * NEAR_SHADE[1] + 4;
  const left = Math.max(0, -lamp.right);
  const [a, foot] = at(0, 0, FRONT);
  const [b, back] = at(0, 0, BACK);
  const [, lip] = at(0, -LIP, FRONT);
  const front = 0.18 + 0.16 * lamp.up;
  const top = blend(TILE, SNOW, look.white * 0.9);
  fill(
    canvas,
    [
      [b, back],
      [a, foot],
      [a, bottom],
      [b, bottom],
    ],
    under(TILE, lamp, 0.1 + 0.8 * left, 0.55),
    veil,
  );
  canvas.box(a, foot, 1010, bottom, under(TILE, lamp, front, 0.72), veil, 1);
  fill(
    canvas,
    [
      [b, back],
      [1010, back],
      [1010, foot],
      [a, foot],
    ],
    under(top, lamp, 0.2 + 0.7 * lamp.up, 1.05),
    veil,
  );
  canvas.box(a, foot, 1010, lip, under(STONE, lamp, front, 0.9), veil, 1);
  return {
    ...{ from, to: 1010, foot, metre: metre * k, down, words, horizon, k },
    high: { from, to: from + 40, top: back },
  };
}
