import type { Rgb } from "./canvas";
import { hash } from "./canvas";
import { blend, under } from "./light";
import {
  downFor,
  fill,
  LENS,
  NEAR_AIR,
  NEAR_SHADE,
  type Near,
  type NearPlace,
  type Outline,
  type Words,
} from "./near";
import { type Crown, edgeOf, growPersimmon, type Persimmon } from "./persimmon";
import { type View, veilFor } from "./view";

type Corner = [x: number, y: number];

/**
 * A corner of a Korean yard, close to us: a low white wall under a small roof of
 * tiles, and before it a wide wooden bench that people sit on. A persimmon tree
 * stands behind the wall, and one branch of it reaches over to our side.
 *
 * The tree goes far up into the sky, so the yard stands where no planet and no
 * name is. If both sides have one, the tree has a lower crown, and at last the
 * whole yard is lower. No leaf is ever left out.
 */
export interface Court extends Near {
  /** A point so many metres to our right, above our eyes and away from us. */
  at: (right: number, up: number, away: number) => Corner;
  /** Shapes that light can fall on. */
  plaster: Corner[];
  tiles: Corner[];
  bench: Corner[];
  tree: Persimmon;
  /** How much snow lies, from 0 to 1. */
  white: number;
}

/** How the yard can stand, the best way first, and how much lower in metres. */
const STANDS: (Crown & { low: number })[] = [
  { full: [1, 1, 1], drop: 0, low: 0 },
  { full: [0.6, 0.6, 0.6], drop: 0, low: 0 },
  { full: [1, 0.6, 0], drop: 4, low: 0 },
  { full: [0, 0.6, 1], drop: 4, low: 0 },
  { full: [1, 0, 0], drop: 24, low: 0 },
  { full: [0.2, 0.2, 0.2], drop: 8, low: 0 },
  { full: [0, 0, 0], drop: 24, low: 0 },
  { full: [0, 0, 0], drop: 40, low: 0 },
  { full: [0, 0, 0], drop: 40, low: 0.12 },
  { full: [0, 0, 0], drop: 40, low: 0.24 },
];
type Stand = (typeof STANDS)[number];
/** Where the two lanterns hang, how far off, and the end of their tassels. */
export const HANG = { across: [744, 820], away: 4.6, end: -68 };

/** The wall, in metres: its left end, how far it is, and its heights. */
const WALL = { right: 1.44, away: 6, deep: 0.3 };
const HIGH = { ridge: 0.3, eave: 0.12, stones: -0.44 };
const EAVE = { out: 0.2, side: 0.1 };
const TILE = { gap: 0.17, round: 0.047 };
/** The bench: its left side, its two long edges, and how thick its boards are. */
export const BENCH = {
  right: 1.05,
  near: 2.95,
  far: 4.3,
  up: -0.42,
  thick: 0.09,
};

const SNOW: Rgb = [238, 243, 250];
const PLASTER: Rgb = [246, 236, 216];
const STONE: Rgb = [178, 164, 146];
const CLAY: Rgb = [98, 102, 110];
const WOOD: Rgb = [178, 126, 80];

/** Its left end below the tiles, and that of its tiles. */
const FROM = { wall: 697, tiles: 677 };

export const court: NearPlace<Court> = {
  busy: [690, 1000],
  draw: (view, words) => drawCourt(view, words, STANDS[0]),
  heights: STANDS.map((stand) => ({
    outline(view, words): Outline {
      const { tree, ridge } = placesFor(view, words, stand);
      return edgeOf(tree, FROM.tiles, ridge - 10 * view.k);
    },
    draw: (view, words) => drawCourt(view, words, stand),
  })),
};

/** Where all of it is, if it stands like that. */
function placesFor(
  view: Pick<View, "horizon" | "k">,
  words: Words | null,
  stand: Stand,
) {
  const { horizon, k } = view;
  const metre = (LENS * k) / HANG.away;
  // Lanterns may not hang into long words, so there is only so much room.
  const isLong = words !== null && words.right + 14 > HANG.across[0] - 32;
  const room = isLong
    ? Math.max(0, (words.top - 10 - horizon) / k + HANG.end)
    : Number.POSITIVE_INFINITY;
  const drop = Math.min(stand.drop, room);
  const low = Math.min(stand.low, ((room - drop) * k) / metre);
  // Under long words on a short screen the bench is a little higher.
  const down = downFor(view, words, {
    from: FROM.wall,
    metre: LENS / BENCH.far,
    down: low - BENCH.up,
  });
  const lift = low - BENCH.up - down;
  const at: Court["at"] = (right, up, away) => [
    500 + (LENS * right) / away,
    horizon - (LENS * k * (up - low + (up < 0 ? lift : 0))) / away,
  ];
  const ridge = at(0, HIGH.ridge, WALL.away + WALL.deep / 2)[1];
  const sunk = { horizon: horizon + low * metre, k, ridge };
  const tree = growPersimmon(sunk, { ...stand, drop }, HANG.across);
  return { at, down, ridge, tree };
}

function drawCourt(view: View, words: Words | null, stand: Stand): Court {
  const { canvas, lamp, look, horizon, k } = view;
  const veil = veilFor(view, NEAR_AIR, 150);
  const { at, down, ridge, tree } = placesFor(view, words, stand);
  const to = 1010;
  const bottom = (horizon / 0.665) * NEAR_SHADE[1] + 4;
  const left = Math.max(0, -lamp.right);
  const front = 0.3 + 0.3 * lamp.up;
  const snowy = (color: Rgb) => blend(color, SNOW, look.white * 0.92);
  const shape = (corners: Corner[], color: Rgb) =>
    fill(canvas, corners, color, veil);
  /** The same place across, but at the right edge of the picture. */
  const edge = (up: number, away: number): Corner => [to, at(0, up, away)[1]];

  const { right, away, deep } = WALL;
  const face = (up: number) => at(right, up, away);
  // Its end, which is in the shade unless the light comes from the middle.
  shape(
    [
      at(right, HIGH.eave, away + deep),
      face(HIGH.eave),
      [face(0)[0], bottom],
      [at(right, 0, away + deep)[0], bottom],
    ],
    under(PLASTER, lamp, 0.08 + 0.7 * left, 0.62),
  );
  const plaster: Corner[] = [
    face(HIGH.eave),
    edge(HIGH.eave, away),
    [to, bottom],
    [face(0)[0], bottom],
  ];
  shape(plaster, under(PLASTER, lamp, front, 0.95));
  drawStones(view, at, (corners, color, lit, open) =>
    shape(corners, under(color, lamp, lit * front, open)),
  );

  // The eave keeps the light from the top of the wall.
  const shade = 0.05 * Math.max(0, lamp.up);
  shape(
    [
      face(HIGH.eave),
      edge(HIGH.eave, away),
      edge(HIGH.eave - 0.06 - shade, away),
      face(HIGH.eave - 0.06 - shade),
    ],
    under(PLASTER, lamp, 0.08, 0.7),
  );
  const tiles = drawTiles(view, at, to);
  const bench = drawBench(view, at, to, bottom);
  return {
    from: FROM.wall,
    to,
    foot: bench[2][1],
    metre: (LENS * k) / BENCH.near,
    down,
    high: { from: FROM.tiles, to, top: ridge },
    words,
    at,
    plaster,
    tiles,
    bench,
    tree,
    white: look.white,
  };

  /** Its small roof. We see the slope toward us, and its end. */
  function drawTiles(view: View, at: Court["at"], to: number): Corner[] {
    const { canvas, lamp } = view;
    const left = right - EAVE.side;
    const [low, high] = [away - EAVE.out, away + deep / 2];
    const clay = snowy(CLAY);
    const lit = 0.18 + 0.7 * lamp.up;
    const slope: Corner[] = [
      at(left, HIGH.eave, low),
      edge(HIGH.eave, low),
      edge(HIGH.ridge, high),
      at(left, HIGH.ridge, high),
    ];
    shape(
      [slope[0], at(left, HIGH.eave, away + deep + EAVE.out), slope[3]],
      under(CLAY, lamp, 0.06 + 0.6 * Math.max(0, -lamp.right), 0.6),
    );
    shape(slope, under(clay, lamp, 0.35 * lit, 0.46 + 0.4 * look.white));
    // Under the edge there is the end of the flat tiles.
    const lip = under(CLAY, lamp, 0.1, 0.5);
    shape(
      [
        slope[0],
        slope[1],
        edge(HIGH.eave - 0.035, low),
        at(left, HIGH.eave - 0.035, low),
      ],
      lip,
    );
    const rows = Math.ceil((((to - 500) / LENS) * high - left) / TILE.gap) + 1;
    const half = TILE.round * 0.92;
    for (let i = 0; i < rows; i++) {
      const across = left + 0.05 + i * TILE.gap;
      const [a, b] = [at(across, HIGH.eave, low), at(across, HIGH.ridge, high)];
      const [wide, thin] = [(half * LENS) / low, (half * LENS) / high];
      const row = (from: number, to: number, color: Rgb) =>
        shape(
          [
            [a[0] + from * wide, a[1]],
            [a[0] + to * wide, a[1]],
            [b[0] + to * thin, b[1]],
            [b[0] + from * thin, b[1]],
          ],
          color,
        );
      // Round tiles have a bright side toward the light.
      const way = lamp.right < 0 ? -1 : 1;
      row(-1, 1, under(clay, lamp, 0.55 * lit, 0.84));
      row(Math.min(0, way), Math.max(0, way), under(clay, lamp, lit, 1.02));
      disc(a, wide * 1.12, under(CLAY, lamp, 0.12, 0.7));
      disc(a, wide * 0.8, under(blend(CLAY, SNOW, 0.32), lamp, 0.4, 0.98));
    }
    // The ridge, which rises a little at its end.
    const [x, y] = slope[3];
    const tall = 0.085 * ((LENS * k) / high);
    const top = under(clay, lamp, 0.4 + 0.6 * lamp.up, 1.05);
    canvas.box(x, y - 0.4 * tall, to, y + 0.6 * tall, lip, veil);
    canvas.box(x, y - 0.4 * tall, to, y - 0.08 * tall, top, veil);
    canvas.box(x, y + 0.16 * tall, to, y + 0.3 * tall, top, veil, 0.45);
    shape(
      [
        [x - 1, y - 0.75 * tall],
        [x + 13, y - 0.4 * tall],
        [x + 13, y + 0.6 * tall],
        [x, y + 0.6 * tall],
      ],
      under(clay, lamp, 0.3 + 0.4 * lamp.up, 0.92),
    );
    return slope;
  }

  function disc([x, y]: Corner, radius: number, color: Rgb) {
    shape(
      Array.from({ length: 12 }, (_, i): Corner => {
        const angle = ((i + 0.5) / 12) * 2 * Math.PI;
        return [x + radius * Math.cos(angle), y + radius * k * Math.sin(angle)];
      }),
      color,
    );
  }

  /** Boards on short legs. Its long edge on our side is in the shade already. */
  function drawBench(
    { lamp }: View,
    at: Court["at"],
    to: number,
    bottom: number,
  ): Corner[] {
    const { right, near, far, up, thick } = BENCH;
    const bright = 0.2 + 0.7 * lamp.up;
    const wood = snowy(WOOD);
    const [a, b] = [at(right, up - thick, far), at(right, up - thick, near)];
    // It keeps the light from the wall and the ground behind and below it.
    shape(
      [a, b, [b[0], bottom], [a[0] + 8, bottom]],
      under(STONE, lamp, 0, 0.4),
    );
    shape(
      [[b[0], b[1]], edge(up - thick, near), [to, bottom], [b[0], bottom]],
      under(STONE, lamp, 0, 0.36),
    );
    const top: Corner[] = [
      at(right, up, far),
      edge(up, far),
      edge(up, near),
      at(right, up, near),
    ];
    shape(top, under(wood, lamp, bright, 1.02));
    const boards = 7;
    for (let i = 1; i < boards; i++) {
      const away = far + ((near - far) * i) / boards;
      const [x, y] = at(right, up, away);
      const color = under(WOOD, lamp, 0.1, 0.55);
      canvas.box(x, y - 0.5 * k, to, y + 0.6 * k, color, veil, 0.7);
    }
    // Its legs at the two corners that we see.
    for (const away of [far - 0.04, near + 0.04]) {
      const [x, y] = at(right + 0.03, up - thick, away);
      const wide = (0.08 * LENS) / away;
      canvas.box(x, y, x + wide, bottom, under(WOOD, lamp, 0.12, 0.6), veil);
    }
    const side = under(WOOD, lamp, 0.1 + 0.8 * left, 0.62);
    shape([top[0], top[3], b, a], side);
    shape(
      [top[3], top[2], edge(up - thick, near), b],
      under(WOOD, lamp, front, 0.8),
    );
    return top;
  }

  /** Field stones in rows are the foot of the wall. */
  function drawStones(
    { k }: View,
    at: Court["at"],
    lay: (corners: Corner[], color: Rgb, lit: number, open: number) => void,
  ) {
    const units = LENS / away;
    const [x0, y0] = at(right, HIGH.stones, away);
    lay(
      [
        [x0, y0],
        [to, y0],
        [to, bottom],
        [x0, bottom],
      ],
      STONE,
      0.7,
      0.74,
    );
    const tall = 0.15 * units * k;
    for (let row = 0; y0 + row * tall < bottom; row++)
      for (let x = x0 - (row % 2) * 14, i = 0; x < to; i++) {
        const wide = (0.2 + 0.14 * hash(i, row, 61)) * units;
        const [a, b] = [Math.max(x0, x + 1), x + wide - 1];
        const [c, d] = [y0 + row * tall + 1.2, y0 + (row + 1) * tall - 1.2];
        const tone = 0.8 * hash(i, row, 62);
        const middle = [(a + b) / 2, (c + d) / 2];
        if (b - a > 6)
          lay(
            Array.from({ length: 16 }, (_, j): Corner => {
              const angle = ((j + 0.5) / 16) * 2 * Math.PI;
              // Rounder than a brick, and fuller than an egg.
              const [u, v] = [Math.cos(angle), Math.sin(angle)].map(
                (one) => Math.sign(one) * Math.abs(one) ** 0.62,
              );
              return [
                middle[0] + (u * (b - a)) / 2,
                middle[1] + (v * (d - c) * (0.9 + 0.1 * tone)) / 2,
              ];
            }),
            blend([206, 192, 170], [170, 160, 150], tone),
            1,
            0.9,
          );
        x += wide;
      }
  }
}
