import type { Rgb } from "./canvas";
import { blend, under } from "./light";
import {
  fill,
  LENS,
  NEAR_AIR,
  NEAR_SHADE,
  type Near,
  type NearPlace,
  type Outline,
  type Words,
} from "./near";
import { type View, veilFor } from "./view";

/**
 * A round table on our balcony, so close that a cup on it can be seen. Behind it
 * is the low wall of the balcony, which takes the light of what is on the table.
 */
export interface Balcony extends Near {
  /** The top of the table: its middle, and half its size across and up. */
  table: { x: number; y: number; rx: number; ry: number; thick: number };
  /** The wall behind it: its left end, its top, and units for one metre there. */
  wall: { from: number; top: number; coping: number; metre: number };
  /** Which of its setups there was room for, counted from the best one. */
  setup: number;
  /** How high up a rod over the wall is, if there is one, and its two canes. */
  rod: number | null;
  canes: readonly [left: number, right: number];
}

/**
 * Something tall on the table: from where to where, in metres from the middle of
 * the table, and how high it is.
 */
export type Thing = readonly [from: number, to: number, tall: number];

/** What stands there, and how far above the horizon a rod over the wall is. */
export interface Setup {
  things: Thing[];
  rod?: number;
}

/** The table is 2.7 metres from us, and the wall a metre behind it. */
const AWAY = { table: 2.7, wall: 3.7 };
const TABLE = { x: 853, down: 0.26, half: 0.455, thick: 0.034, apron: 0.075 };
/** The wall ends just below our eyes. Its slab reaches out a little. */
const WALL = { from: 712, down: 0.035, thick: 0.2, slab: 0.055, out: 0.03 };
const CANES = [832, 993] as const;
const BRICK = { long: 0.24, tall: 0.068, joint: 0.009 };

const SNOW: Rgb = [238, 243, 250];
const GREY: Rgb = [126, 140, 152];
const JOINT: Rgb = [186, 192, 194];
const STONE: Rgb = [220, 210, 192];
const WOOD: Rgb = [138, 68, 46];

type Corner = [x: number, y: number];

/**
 * The balcony with what is put out on it, the best setup first. It takes the
 * first one that leaves all planets and names free on one of the two sides.
 */
export function balconyFor(setups: Setup[]): NearPlace<Balcony> {
  const heights = setups.map(({ things, rod }, setup) => {
    const places = (view: Level) => ({ ...placesIn(view, rod), setup });
    return {
      outline: (view: Level) => outlineOf(places(view), things),
      draw(view: View, words: Words | null): Balcony {
        const own = places(view);
        drawWall(view, own.wall);
        drawTable(view, own.table, own.metre);
        return { ...own, words };
      },
    };
  });
  return { busy: [700, 1000], draw: heights[0].draw, heights };
}

type Level = Pick<View, "horizon" | "k">;

/** Where everything is, with a rod so many units above the horizon. */
function placesIn(
  { horizon, k }: Level,
  up?: number,
): Omit<Balcony, "words" | "setup"> {
  const metre = (LENS / AWAY.table) * k;
  /** How far below the horizon the table is at a distance. */
  const low = (away: number) => (TABLE.down * LENS * k) / away;
  const [far, near] = [
    low(AWAY.table + TABLE.half),
    low(AWAY.table - TABLE.half),
  ];
  const table = {
    x: TABLE.x,
    y: horizon + (far + near) / 2,
    rx: TABLE.half * metre,
    ry: (near - far) / 2,
    thick: TABLE.thick * metre,
  };
  const there = (LENS / AWAY.wall) * k;
  const top = horizon + WALL.down * there;
  const wall = {
    from: WALL.from,
    top,
    coping: top + WALL.slab * there,
    metre: there,
  };
  const from = WALL.from - 8;
  return {
    from,
    to: 1010,
    foot: table.y + table.ry,
    metre,
    down: TABLE.down,
    high: { from, to: 1010, top },
    table,
    wall,
    rod: up === undefined ? null : horizon - up * k,
    canes: CANES,
  };
}

/** What stands up before the sky: the wall, the rod, and what is on the table. */
function outlineOf(
  { from, metre, table, wall, rod, canes }: Omit<Balcony, "words">,
  things: Thing[],
): Outline {
  const steps = 60;
  return Array.from({ length: steps + 1 }, (_, i): Corner => {
    const x = from + ((1000 - from) * i) / steps;
    const tops = things
      .filter(([a, b]) => x > table.x + a * metre && x < table.x + b * metre)
      .map(([, , tall]) => table.y - tall * metre);
    if (rod !== null && x > canes[0] - 12) tops.push(rod - 6);
    return [x, Math.min(wall.top, ...tops)];
  });
}

/** Grey bricks, as old houses in the south of China have them. */
function drawWall(view: View, { from, top, coping, metre }: Balcony["wall"]) {
  const { canvas, lamp, look, horizon } = view;
  const veil = veilFor(view, NEAR_AIR, 150);
  const bottom = (horizon / 0.665) * NEAR_SHADE[1] + 4;
  const left = Math.max(0, -lamp.right);
  const lit = 0.24 + 0.2 * lamp.up;
  const box = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: Rgb,
    cover = 1,
  ) => canvas.box(x0, y0, x1, y1, color, veil, cover);
  const back = (x: number) => {
    const share = AWAY.wall / (AWAY.wall + WALL.thick);
    return 500 + (x - 500) * share;
  };

  // Its end toward the middle of the view, then its front.
  const end: Corner[] = [
    [back(from), coping],
    [from, coping],
    [from, bottom],
    [back(from), bottom],
  ];
  fill(canvas, end, under(GREY, lamp, 0.06 + 0.7 * left, 0.56), veil);
  box(from, coping, 1010, bottom, under(JOINT, lamp, lit, 0.8));
  const [long, tall, joint] = [BRICK.long, BRICK.tall, BRICK.joint].map(
    (size) => size * metre,
  );
  for (let row = 0; coping + row * tall < bottom; row++) {
    const y = coping + row * tall;
    for (let x = from - (row % 2) * 0.5 * long, i = 0; x < 1010; x += long) {
      // Each brick has been in the fire for itself.
      const tone = 0.92 + 0.05 * ((row * 5 + i++ * 3) % 4);
      const color = under(GREY, lamp, lit * tone, 0.8 * tone);
      box(Math.max(from, x), y, x + long - joint, y + tall - joint, color);
    }
  }
  box(
    from,
    coping,
    1010,
    coping + 0.045 * metre,
    under(GREY, lamp, 0, 0.4),
    0.65,
  );

  // The slab on it. We look along its top, so only a thin line of that shows.
  const out = WALL.out * metre;
  const snowy = blend(STONE, SNOW, 0.9 * look.white);
  const cap: Corner[] = [
    [back(from - out), top],
    [from - out, top],
    [from - out, coping],
    [back(from - out), coping],
  ];
  fill(canvas, cap, under(STONE, lamp, 0.1 + 0.8 * left, 0.6), veil);
  box(from - out, top, 1010, coping, under(STONE, lamp, lit + 0.06, 0.88));
  box(
    from - out,
    top - 0.4,
    1010,
    top + 0.16 * (coping - top),
    under(snowy, lamp, 0.3 + 0.6 * lamp.up, 1.05),
  );
}

/** Half of the edge of a round top, on our side, from left to right. */
const frontOf = (x: number, y: number, rx: number, ry: number): Corner[] =>
  Array.from({ length: 33 }, (_, i) => {
    const angle = (i / 32) * Math.PI;
    return [x - rx * Math.cos(angle), y + ry * Math.sin(angle)];
  });

function drawTable(
  view: View,
  { x, y, rx, ry, thick }: Balcony["table"],
  metre: number,
) {
  const { canvas, lamp, look, horizon } = view;
  const veil = veilFor(view, NEAR_AIR, 150);
  const bottom = (horizon / 0.665) * NEAR_SHADE[1] + 4;
  /** What is seen of it down to so many units below its top, all filled. */
  const band = (share: number, to: number, color: Rgb) => {
    const edge = frontOf(x, y, rx * share, ry * share);
    const corners: Corner[] = [
      [x - rx * share, y],
      ...edge.map(([a, b]): Corner => [a, b + to]),
      [x + rx * share, y],
    ];
    fill(canvas, corners, color, veil);
  };
  const front = 0.2 + 0.16 * lamp.up;
  const leg = 0.026 * metre;
  for (const way of [-1, 1]) {
    const middle = x + way * 0.6 * rx;
    const color = under(WOOD, lamp, front * 0.8, 0.6);
    canvas.box(middle - leg, y, middle + leg, bottom, color, veil, 1);
  }
  // From the lowest to the top, each hides a part of the one before.
  const apron = thick + TABLE.apron * metre;
  band(0.84, apron, under(WOOD, lamp, front * 0.6, 0.6));
  band(0.84, thick + 0.018 * metre, under(WOOD, lamp, 0, 0.32));
  band(1, thick, under(WOOD, lamp, front + 0.06, 0.84));
  const top = blend(blend(WOOD, [206, 112, 68], 0.6), SNOW, 0.85 * look.white);
  const round = [...frontOf(x, y, rx, ry), ...frontOf(x, y, rx, -ry).reverse()];
  fill(canvas, round, under(top, lamp, 0.18 + 0.6 * lamp.up, 0.98), veil);
}
