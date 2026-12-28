import type { Rgb, Veil } from "./canvas";
import { blend, under } from "./light";
import {
  fill,
  LENS,
  NEAR_AIR,
  type Near,
  type NearPlace,
  type Words,
} from "./near";
import type { Part } from "./porch";
import { type View, veilFor } from "./view";

type Corner = [x: number, y: number];

/** Something upright on a roof wall that a rope can go around. */
export interface Pier extends Part {
  /** Units of a metre there. */
  metre: number;
}

/**
 * A narrow lane between two houses that are as high as we are. Across it is the
 * pale front of one, and close to us on the right the side of the other. Both
 * have a wall around the roof with a pier at the corner, so that a rope can go
 * from house to house. It is in the lower right of the picture, or as in a
 * mirror in the lower left.
 */
export interface Lane extends Near {
  /** The piers on both sides of the lane. */
  piers: [left: Pier, right: Pier];
  /** The front across the lane, from its top down, with the units of a metre. */
  front: { from: number; to: number; top: number; metre: number };
  /** The side of the house close to us, and the way of its upper edge. */
  side: Corner[];
  /** The glass of the windows across the lane. */
  panes: Part[];
  /** From which row on all of it is in the shade below. */
  end: number;
}

/** Distances in metres: the front across the lane, and the corner close to us. */
const ACROSS = 7.5;
const CLOSE = 5.5;
/** Heights in metres next to our eyes. */
const HIGH = {
  front: 0.47,
  frontPier: 0.75,
  side: 0.33,
  sidePier: 0.56,
  /** Slabs over the windows keep the rain off. */
  slab: -0.52,
  window: -0.64,
  sill: -1.7,
};
const PIER = 0.2;
const COPING = 0.065;

const SNOW: Rgb = [238, 243, 250];
const CREAM: Rgb = [250, 233, 200];
const TEAL: Rgb = [70, 164, 168];
const TRIM: Rgb = [214, 120, 84];
const SHUTTER: Rgb = [62, 128, 168];
const GLASS: Rgb = [70, 78, 88];

export const lane: NearPlace<Lane> = { busy: [650, 1000], draw: drawLane };

/** Draws it on the right side. */
function drawLane(view: View, words: Words | null): Lane {
  const { canvas, lamp, look, horizon, k } = view;
  const veil = veilFor(view, NEAR_AIR, 170);
  /** A place on the screen: metres to the right of us, up, and away. */
  const at = (across: number, up: number, away: number): Corner => [
    500 + (across * LENS) / away,
    horizon - ((up * LENS) / away) * k,
  ];
  const left = Math.max(0, -lamp.right);
  const toUs = 0.3 + 0.3 * lamp.up;
  const snowy = (color: Rgb) => blend(color, SNOW, 0.92 * look.white);
  const end = horizon + 200 * k;
  const low = -4;

  // The house across the lane begins where the words below end.
  const start = Math.min(716, Math.max(702, (words?.right ?? 0) + 34));
  const corner = ((start - 500) * ACROSS) / LENS;
  const far = 3;
  fill(
    canvas,
    [
      at(corner, HIGH.front, ACROSS + far),
      at(corner, HIGH.front, ACROSS),
      at(corner, low, ACROSS),
      at(corner, low, ACROSS + far),
    ],
    under(CREAM, lamp, 0.06 + 0.7 * left, 0.6),
    veil,
  );
  const wide = LENS / ACROSS;
  const front = {
    from: start,
    to: 1010,
    top: at(0, HIGH.front, ACROSS)[1],
    metre: wide * k,
  };
  canvas.box(
    front.from,
    front.top,
    front.to,
    end,
    under(CREAM, lamp, toUs, 0.98),
    veil,
  );
  const panes = drawWindows(view, veil, front);

  // The wall around its roof has a slab on top, which throws a thin shadow.
  const thick = COPING * front.metre;
  canvas.box(
    front.from,
    front.top + thick,
    front.to,
    front.top + 1.7 * thick,
    under(CREAM, lamp, 0.02, 0.6),
    veil,
    0.8,
  );
  canvas.box(
    front.from - 0.04 * wide,
    front.top,
    front.to,
    front.top + thick,
    under(snowy(TRIM), lamp, toUs + 0.1, 0.95),
    veil,
  );
  const first: Pier = {
    from: start,
    to: start + PIER * wide,
    top: at(0, HIGH.frontPier, ACROSS)[1],
    foot: front.top,
    metre: wide * k,
  };
  canvas.box(
    first.from,
    first.top,
    first.to,
    first.foot,
    under(CREAM, lamp, toUs, 0.98),
    veil,
  );
  const isLeft = lamp.right < 0;
  canvas.box(
    isLeft ? first.to - 0.05 * wide : first.from,
    first.top,
    isLeft ? first.to : first.from + 0.05 * wide,
    first.foot,
    under(CREAM, lamp, 0.05, 0.7),
    veil,
    0.6,
  );
  canvas.box(
    first.from - 0.035 * wide,
    first.top,
    first.to + 0.035 * wide,
    first.top + 0.06 * front.metre,
    under(snowy(TRIM), lamp, toUs + 0.1, 0.95),
    veil,
  );

  // Of the house close to us we see the side, which comes toward us.
  const reach = 2.8;
  const near = CLOSE - 0.95;
  const teal = under(TEAL, lamp, 0.1 + 0.7 * left, 0.86);
  const side = [
    at(reach, HIGH.side, CLOSE),
    at(reach, HIGH.side, near),
    at(reach, low, near),
    at(reach, low, CLOSE),
  ];
  fill(canvas, side, teal, veil);
  // Its slab reaches out a little over the lane.
  const slab = (out: number, up: number, down: number, color: Rgb) =>
    fill(
      canvas,
      [
        at(reach - out, up, CLOSE + out),
        at(reach - out, up, near),
        at(reach - out, down, near),
        at(reach - out, down, CLOSE + out),
      ],
      color,
      veil,
    );
  slab(
    0,
    HIGH.side - COPING,
    HIGH.side - 2.1 * COPING,
    under(TEAL, lamp, 0, 0.5),
  );
  slab(
    0.03,
    HIGH.side,
    HIGH.side - COPING,
    under(snowy(CREAM), lamp, 0.2 + 0.6 * left, 0.95),
  );
  const close = LENS / CLOSE;
  const nearer = CLOSE - PIER;
  // The pier on its corner: the side toward the lane, and the one toward us.
  const box = (out: number, up: number, down: number, a: Rgb, b: Rgb) => {
    fill(
      canvas,
      [
        at(reach - out, up, CLOSE + out),
        at(reach - out, up, nearer - out),
        at(reach - out, down, nearer - out),
        at(reach - out, down, CLOSE + out),
      ],
      a,
      veil,
    );
    const [x, y] = at(reach - out, up, nearer - out);
    const [to, foot] = at(reach + PIER + out, down, nearer - out);
    canvas.box(x, y, to, foot, b, veil);
  };
  box(0, HIGH.sidePier, HIGH.side, teal, under(TEAL, lamp, toUs, 0.98));
  box(
    0.03,
    HIGH.sidePier,
    HIGH.sidePier - 0.05,
    under(snowy(CREAM), lamp, 0.2 + 0.6 * left, 0.84),
    under(snowy(CREAM), lamp, toUs, 0.98),
  );
  const second: Pier = {
    from: at(reach, 0, CLOSE)[0],
    to: at(reach + PIER, 0, nearer)[0],
    top: at(0, HIGH.sidePier, CLOSE)[1],
    foot: at(0, HIGH.side, CLOSE)[1],
    metre: close * k,
  };

  return {
    from: start,
    to: 1010,
    foot: horizon + 60 * k,
    metre: front.metre,
    down: 0.5,
    high: { from: start - 40, to: 1010, top: first.top },
    words,
    piers: [first, second],
    front,
    side,
    panes,
    end,
  };
}

/** Two windows with a slab over each and blue shutters. Returns their glass. */
function drawWindows(
  { canvas, lamp, horizon }: View,
  veil: Veil,
  { metre }: Lane["front"],
): Part[] {
  const y = (up: number) => horizon - up * metre;
  const toUs = 0.3 + 0.3 * lamp.up;
  return [752, 884].flatMap((from) => {
    const to = from + 44;
    const [top, foot] = [y(HIGH.window), y(HIGH.sill)];
    const box = (
      [x0, y0, x1, y1]: [number, number, number, number],
      color: Rgb,
      lit: number,
      open: number,
    ) => canvas.box(x0, y0, x1, y1, under(color, lamp, lit, open), veil);
    box([from - 4, top - 3, to + 4, foot], CREAM, toUs, 1.1);
    box([from, top, to, foot], GLASS, 0.06, 0.6);
    for (const x of [from - 17, to + 4]) {
      box([x, top - 2, x + 13, foot], SHUTTER, toUs, 0.9);
      for (let i = 0; i < 9; i++)
        box(
          [x + 2, top + 3 + i * 7, x + 11, top + 5 + i * 7],
          SHUTTER,
          0.04,
          0.6,
        );
    }
    const middle = (from + to) / 2;
    box([middle - 1.5, top, middle + 1.5, foot], SHUTTER, toUs, 0.9);
    // Under the slab the wall is in the shade.
    const slab = y(HIGH.slab);
    box([from - 20, slab + 6, to + 20, slab + 11], CREAM, 0.02, 0.62);
    box([from - 23, slab, to + 23, slab + 6], CREAM, toUs + 0.2, 1.08);
    return [
      [from, middle - 1.5],
      [middle + 1.5, to],
    ].map(([a, b]) => ({ from: a, to: b, top, foot }));
  });
}
