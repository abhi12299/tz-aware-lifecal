import { clamp } from "../svg";
import type { Rgb, Veil } from "./canvas";
import { blend, under } from "./light";
import {
  fill,
  LENS,
  NEAR_AIR,
  type Near,
  type NearPlace,
  type Outline,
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
 * mirror in the lower left, where no planet and no name is. If both sides have
 * one, the houses are a little lower.
 */
export interface Lane extends Near {
  /** The piers on both sides of the lane. */
  piers: [left: Pier, right: Pier];
  /** Where a thing hangs over the lane, before the plain part of the front. */
  hook: { x: number; y: number; metre: number };
  /** The front across the lane, from its top down, with the units of a metre. */
  front: Part & { metre: number };
  /** The side of the house close to us, from the far end of its upper edge on. */
  side: Corner[];
  /** The glass of the windows across the lane. */
  panes: Part[];
}

/** How far off things are in metres: the front, the pier close to us, a hook. */
const AWAY = { front: 5.8, close: 4, hook: 4.68 };
/** How much lower the houses can be in metres, the best one first. */
const DROPS = [0, 0.15, 0.3, 0.44];
/** Heights in metres above our eyes. */
const HIGH = {
  front: 0.37,
  frontPier: 0.59,
  side: 0.25,
  sidePier: 0.42,
  /** So low that the rope passes before the edge of the wall behind it. */
  hook: 0.265,
  /** The slab over a window that keeps the rain off, and the window below. */
  slab: -0.55,
  window: -0.66,
};
/** A window, in metres. Everybody knows how large one is. */
const WINDOW = { wide: 0.68, tall: 1.2, gap: 0.62 };
const PIER = { front: 0.2, side: 0.16 };
const COPING = 0.055;
/** How far to our right the side of the close house is, and where a hook is. */
const SIDE = 2.03;
const HOOK = 856;
/** How far back the house across the lane goes. */
const DEEP = 2.2;

const SNOW: Rgb = [238, 243, 250];
const CREAM: Rgb = [250, 233, 200];
const TEAL: Rgb = [62, 160, 166];
const TRIM: Rgb = [214, 120, 84];
const FRAME: Rgb = [62, 128, 168];
const GLASS: Rgb = [70, 78, 88];

/** Where the front begins, which is after the words below. */
const startAt = (words: Words | null) =>
  clamp((words?.right ?? 0) + 34, 702, 716);

/** A place on the screen: metres to our right, above our eyes, and away. */
const placesOf =
  ({ horizon, k }: Pick<View, "horizon" | "k">, drop: number) =>
  (across: number, up: number, away: number): Corner => [
    500 + (across * LENS) / away,
    horizon - (((up - drop) * LENS) / away) * k,
  ];

export const lane: NearPlace<Lane> = {
  busy: [648, 1000],
  draw: (view, words) => drawLane(view, words, DROPS[0]),
  heights: DROPS.map((drop) => ({
    outline(view, words): Outline {
      const at = placesOf(view, drop);
      const start = startAt(words);
      const across = ((start - 500) * AWAY.front) / LENS;
      const pier = at(0, HIGH.frontPier, AWAY.front)[1];
      const [end, close] = at(SIDE, HIGH.sidePier, AWAY.close - PIER.side);
      return [
        at(across, HIGH.front, AWAY.front + DEEP),
        [start - 8, at(0, HIGH.front, AWAY.front)[1]],
        [start - 7, pier],
        [start + 36, pier],
        // Flowers on the rope, which sinks toward its middle.
        [start + 37, pier + 8 * view.k],
        [HOOK, at(0, HIGH.hook, AWAY.hook)[1] - 9 * view.k],
        [end - 30, close + 12 * view.k],
        [end - 29, close],
        [1000, close],
      ];
    },
    draw: (view, words) => drawLane(view, words, drop),
  })),
};

/** Draws it on the right side. */
function drawLane(view: View, words: Words | null, drop: number): Lane {
  const { horizon, k } = view;
  const veil = veilFor(view, NEAR_AIR, 170);
  const at = placesOf(view, drop);
  const { front, pier, panes } = drawFront(view, veil, at, startAt(words));
  const { side, pier: close } = drawSide(view, veil, at);
  return {
    from: front.from,
    to: front.to,
    foot: horizon + 60 * k,
    metre: front.metre,
    down: 0.5,
    high: { from: front.from - 54, to: front.to, top: pier.top },
    words,
    piers: [pier, close],
    hook: {
      x: HOOK,
      y: at(0, HIGH.hook, AWAY.hook)[1],
      metre: (LENS / AWAY.hook) * k,
    },
    front,
    side,
    panes,
  };
}

type At = ReturnType<typeof placesOf>;

/** The house across the lane: its front, its left side, and its roof wall. */
function drawFront(view: View, veil: Veil, at: At, start: number) {
  const { canvas, lamp, look, horizon, k } = view;
  const wide = LENS / AWAY.front;
  const metre = wide * k;
  const left = Math.max(0, -lamp.right);
  const toUs = 0.3 + 0.3 * lamp.up;
  const trim = blend(TRIM, SNOW, 0.92 * look.white);
  const box = (
    from: number,
    top: number,
    to: number,
    foot: number,
    color: Rgb,
    [lit, open]: [number, number],
  ) => canvas.box(from, top, to, foot, under(color, lamp, lit, open), veil);

  const across = (start - 500) / wide;
  const top = at(0, HIGH.front, AWAY.front)[1];
  const end = horizon + 200 * k;
  const [back, backTop] = at(across, HIGH.front, AWAY.front + DEEP);
  fill(
    canvas,
    [
      [back, backTop],
      [start, top],
      [start, end],
      [back, end],
    ],
    under(CREAM, lamp, 0.06 + 0.7 * left, 0.6),
    veil,
  );
  const front = { from: start, to: 1010, top, foot: end, metre };
  box(start, top, front.to, end, CREAM, [toUs, 1]);
  const panes = drawWindows(view, veil, at, front);

  // The slab on the wall around its roof throws a thin shadow.
  const thick = COPING * metre;
  box(start, top + thick, front.to, top + 1.8 * thick, CREAM, [0.02, 0.68]);
  box(start - 5, top, front.to, top + thick, trim, [toUs + 0.1, 0.95]);
  const pier: Pier = {
    from: start,
    to: start + PIER.front * wide,
    top: at(0, HIGH.frontPier, AWAY.front)[1],
    foot: top,
    metre,
  };
  box(pier.from, pier.top, pier.to, top, CREAM, [toUs, 0.98]);
  // The side of the pier that is away from the Sun.
  const dark = lamp.right < 0 ? pier.to - 6 : pier.from;
  box(dark, pier.top, dark + 6, top, CREAM, [0.05, 0.74]);
  box(pier.from - 5, pier.top, pier.to + 5, pier.top + 0.9 * thick, trim, [
    toUs + 0.1,
    0.95,
  ]);
  return { front, pier, panes };
}

/** The house close to us. Its side comes toward us, up to the picture's edge. */
function drawSide({ canvas, lamp, look, k }: View, veil: Veil, at: At) {
  const left = Math.max(0, -lamp.right);
  const toUs = 0.3 + 0.3 * lamp.up;
  const cream = blend(CREAM, SNOW, 0.92 * look.white);
  const { close } = AWAY;
  const near = close - 0.6;
  const low = -2;
  const teal = under(TEAL, lamp, 0.12 + 0.7 * left, 0.9);
  /** A part of its side, from one height to another. */
  const strip = (
    out: number,
    [up, down]: [number, number],
    [from, to]: [number, number],
    color: Rgb,
  ): Corner[] => {
    const corners = [
      at(SIDE - out, up, from),
      at(SIDE - out, up, to),
      at(SIDE - out, down, to),
      at(SIDE - out, down, from),
    ];
    fill(canvas, corners, color, veil);
    return corners;
  };
  const side = strip(0, [HIGH.side, low], [close, near], teal);
  const slab = HIGH.side - COPING;
  strip(0, [slab, slab - 0.05], [close, near], under(TEAL, lamp, 0.02, 0.56));
  strip(
    0.02,
    [HIGH.side, slab],
    [close + 0.02, near],
    under(cream, lamp, 0.2 + 0.6 * left, 0.95),
  );
  // The pier on its corner: the side toward the lane, and the one toward us.
  const nearer = close - PIER.side;
  const block = (out: number, [up, down]: [number, number], colors: Rgb[]) => {
    strip(out, [up, down], [close + out, nearer - out], colors[0]);
    const [x, top] = at(SIDE - out, up, nearer - out);
    const [to, foot] = at(SIDE + PIER.side + out, down, nearer - out);
    canvas.box(x, top, to, foot, colors[1], veil);
  };
  block(0, [HIGH.sidePier, HIGH.side], [teal, under(TEAL, lamp, toUs, 1)]);
  block(
    0.02,
    [HIGH.sidePier, HIGH.sidePier - 0.04],
    [
      under(cream, lamp, 0.2 + 0.6 * left, 0.84),
      under(cream, lamp, toUs, 0.98),
    ],
  );
  const [from, top] = at(SIDE, HIGH.sidePier, close);
  const pier: Pier = {
    from,
    to: at(SIDE + PIER.side, 0, nearer)[0],
    top,
    foot: side[0][1],
    metre: (LENS / close) * k,
  };
  return { side, pier };
}

/** Windows with a slab over each, and plain wall between. Returns their glass. */
function drawWindows(
  { canvas, lamp }: View,
  veil: Veil,
  at: At,
  { from: start, metre }: Lane["front"],
): Part[] {
  const wide = LENS / AWAY.front;
  const toUs = 0.3 + 0.3 * lamp.up;
  const [slab, top] = [HIGH.slab, HIGH.window].map(
    (up) => at(0, up, AWAY.front)[1],
  );
  const foot = top + WINDOW.tall * metre;
  const first = start + 0.09 * wide;
  return [first, first + (WINDOW.wide + WINDOW.gap) * wide].flatMap((from) => {
    const to = from + WINDOW.wide * wide;
    const box = (
      [x0, y0, x1, y1]: [number, number, number, number],
      color: Rgb,
      lit: number,
      open: number,
    ) => canvas.box(x0, y0, x1, y1, under(color, lamp, lit, open), veil);
    const frame = 0.05 * wide;
    // Under the slab the wall is in the shade.
    const thick = 0.055 * metre;
    box([from - 6, slab, to + 6, slab + 2.1 * thick], CREAM, 0.02, 0.66);
    box([from - 9, slab, to + 9, slab + thick], CREAM, toUs + 0.2, 1.1);
    box([from, top, to, foot], FRAME, toUs, 0.95);
    // Two leaves, each with a bar across below the upper pane.
    const half = (to - from - 3 * frame) / 2;
    const bar = top + 0.36 * metre;
    return [from + frame, from + 2 * frame + half].flatMap((x) =>
      [
        { from: x, to: x + half, top: top + 0.05 * metre, foot: bar },
        { from: x, to: x + half, top: bar + 0.035 * metre, foot },
      ].map((pane) => {
        box([pane.from, pane.top, pane.to, pane.foot], GLASS, 0.06, 0.62);
        return pane;
      }),
    );
  });
}
