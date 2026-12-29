/** Hats, each made round the middle of its rim, in centimetres. */

import { noise3, smooth, type Thing } from "./groom.mts";
import {
  add,
  bone,
  curveChain,
  dot,
  egg,
  lathe,
  NONE,
  type Shape,
  scale,
  sub,
  unit,
  type Vec,
} from "./solid.mts";

/** A colour between two others. */
export function blend(from: string, to: string, by: number): string {
  const t = Math.min(1, Math.max(0, by));
  const part = (hex: string, i: number) =>
    Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(part(from, i) + (part(to, i) - part(from, i)) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

type Spot = [x: number, y: number];
type Joint = [x: number, y: number, z: number, r: number];

/** What is left of a whole number, also below 0. */
const rest = (v: number) => v - Math.floor(v);

/** More points on a line, so that no corner shows where it bends. */
function rounded(line: Spot[], steps = 5): Spot[] {
  const at = (i: number) => line[Math.min(line.length - 1, Math.max(0, i))];
  const fine: Spot[] = [];
  for (let i = 0; i < line.length - 1; i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const go = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      fine.push([go(0), go(1)]);
    }
  fine.push(line[line.length - 1]);
  return fine;
}

const WOOL = { flow: [0, 1, 0] as Vec, long: 0.75, lift: 0.85 };

/** How the tip of the knitted hat lies when the cat sits up. */
const FLOPPED: Joint[] = [
  [0, -0.2, 0, 2.62],
  [0.1, 1.5, -0.1, 2.35],
  [0.5, 3.1, -0.2, 1.9],
  [1.5, 4.5, -0.2, 1.4],
  [3, 5, 0.1, 0.95],
  [4.3, 4.1, 0.5, 0.62],
];
/** And when it sleeps with its head to the other side. */
export const FALLEN: Joint[] = [
  [0, -0.2, 0, 2.62],
  [-0.15, 1.4, 0.1, 2.35],
  [-0.75, 2.9, 0.4, 1.9],
  [-1.95, 3.9, 0.9, 1.4],
  [-3.3, 3.75, 1.5, 0.95],
  [-4.15, 2.6, 2, 0.62],
];

/** A little knitted hat with a fluffy rim, whose tip has flopped over. */
export function woolHat(line = FLOPPED): Thing {
  const rim = Array.from({ length: 13 }, (_, i): Joint => {
    const a = (i / 12) * 2 * Math.PI;
    return [2.62 * Math.cos(a), 0.05, 2.62 * Math.sin(a), 0.62];
  });
  const [last, tip] = line.slice(-2).map(([x, y, z]): Vec => [x, y, z]);
  // Stitches run round it in rows.
  const stitch = ([x, y, z]: Vec) => {
    const round = Math.atan2(z, x - 0.12 * y * y * 0.3) * 13;
    const row = y * 2.5 + 0.16 * Math.abs(Math.sin(round));
    return (
      Math.abs(Math.sin(round)) * 0.6 + Math.abs(Math.sin(row * Math.PI)) * 0.4
    );
  };
  return {
    shapes: [
      ...curveChain("wool", line, NONE, { melt: 0.9, steps: 4 }),
      ...curveChain("fluff", rim, WOOL, { melt: 0.3, steps: 2 }),
      egg(
        "fluff",
        add(tip, scale(unit(sub(tip, last)), 1.15)),
        [0.95, 0.95, 0.95],
        { ...WOOL, long: 0.7 },
        { melt: 0.1 },
      ),
    ],
    furry: ["fluff"],
    hairs: 42_000,
    paint: (p, tag) =>
      tag === "fluff"
        ? { color: "#f6f1e8" }
        : {
            color: blend("#7d1420", "#c62a34", 0.25 + 0.75 * stitch(p)),
            gloss: 0.02,
          },
    bump: (p, tag) => (tag === "wool" ? 0.07 * stitch(p) : 0),
  };
}

/** A paper cone with stripes, tinsel round its foot and a tuft on its tip. */
export function partyHat(): Thing {
  const wide = 2.5;
  const tall = 6;
  const rim = Array.from({ length: 13 }, (_, i): Joint => {
    const a = (i / 12) * 2 * Math.PI;
    return [wide * Math.cos(a), 0.12, wide * Math.sin(a), 0.24];
  });
  /** Where the sheet laps over itself, seen from above. */
  const lap = -2.4;
  const turnOf = (x: number, z: number) =>
    rest((Math.atan2(z, x) - lap) / (2 * Math.PI));
  return {
    shapes: [
      // It goes on down into the fur, so that no light shows under it.
      lathe(
        "paper",
        [
          [wide + 0.12, -0.3],
          [0.06, tall],
        ],
        0.1,
      ),
      ...curveChain(
        "tinsel",
        rim,
        { ...WOOL, long: 0.55 },
        { melt: 0.1, steps: 2 },
      ),
      egg(
        "tinsel",
        [0, tall + 0.1, 0],
        [0.42, 0.42, 0.42],
        { ...WOOL, long: 0.85 },
        { melt: 0.1 },
      ),
    ],
    furry: ["tinsel"],
    hairs: 18_000,
    paint: ([x, y, z], tag) => {
      if (tag === "tinsel") return { color: "#e8bd52", gloss: 0.6 };
      // Stripes wind up round the cone.
      const share = Math.abs(rest(turnOf(x, z) * 4 + y * 0.42) - 0.5);
      const isSeam = turnOf(x, z) * (tall - y) < 0.03;
      return {
        color: isSeam
          ? "#c9bfa9"
          : blend("#f4ead6", "#12848a", smooth(0.235, 0.265, share)),
        gloss: 0.28,
      };
    },
  };
}

/** Rows of stitches, each a small V: 1 on the yarn and 0 between. */
function knit(round: number, row: number): number {
  const off = Math.abs(rest(round) - 0.5) * 2;
  const yarn = Math.sin(Math.PI * rest(row - 0.55 * off));
  return yarn ** 0.6 * Math.sin(Math.PI * (0.08 + 0.84 * off)) ** 0.5;
}

/**
 * A knitted hat in the shape of a pomelo peel, cut into petals and put on
 * upside down. Children in Taiwan wear the real peel, but it is bad for cats.
 */
export function pomeloHat(): Thing {
  const cuts = 6;
  const turn = 0.5;
  // A pomelo draws in toward its stem, like a pear.
  const line = rounded([
    [0, 4.05],
    [0.6, 4],
    [1.3, 3.7],
    [2.1, 3.1],
    [2.8, 2.2],
    [3.2, 1.15],
    [3.4, 0.2],
    [3.85, -0.5],
    [4.5, -0.72],
  ]);
  const [from, to] = [2.9, -0.85];
  /** How far to the side of the nearest cut, along the rim. */
  const beside = (x: number, z: number) => {
    const a = (Math.atan2(z, x) / (2 * Math.PI)) * cuts + turn;
    return ((Math.abs(rest(a) - 0.5) * 2 * Math.PI) / cuts) * Math.hypot(x, z);
  };
  /** Each petal draws in to a round tip, as a cut peel does. */
  const gape = (x: number, y: number, z: number) => {
    const down = Math.min(1, Math.max(0, (from - y) / (from - to)));
    const half = (Math.PI / cuts) * Math.hypot(x, z);
    return down <= 0 ? -9 : half * (1 - Math.sqrt(1 - down ** 2.4)) + 0.05;
  };
  /** How far a place is from the edge of its petal. */
  const inside = ([x, y, z]: Vec) => beside(x, z) - gape(x, y, z);
  const stitch = ([x, y, z]: Vec) =>
    knit((Math.atan2(z, x) / (2 * Math.PI)) * 36, y * 1.9);
  const rind = lathe("rind", line, 0.56, { melt: 0.05 });
  const leaf = {
    at: [1.5, 4.4, 0.35] as Vec,
    axes: [
      unit([1, 0.02, 0.18]),
      unit([-0.05, 1, 0.5]),
      unit([-0.17, -0.5, 1]),
    ] as [Vec, Vec, Vec],
  };
  return {
    shapes: [
      {
        ...rind,
        gap: (x, y, z) => {
          const wall = rind.gap(x, y, z);
          const cut = -inside([x, y, z]) * 0.8;
          // Its edges are round, as those of anything knitted.
          const k = 0.3;
          const h = Math.max(0, k - Math.abs(wall - cut)) / k;
          return Math.max(wall, cut) + h * h * h * k * (1 / 6);
        },
      },
      bone("stem", [0, 3.95, 0], [0.16, 4.7, 0.05], 0.27, 0.21, NONE, {
        melt: 0.2,
      }),
      egg("leaf", leaf.at, [1.55, 0.12, 0.78], NONE, {
        melt: 0.05,
        axes: leaf.axes,
      }),
    ],
    paint: (p, tag) => {
      if (tag === "stem") return { color: "#7a6438" };
      if (tag === "leaf") {
        const d = sub(p, leaf.at);
        const isRib = Math.abs(dot(d, leaf.axes[2])) < 0.07;
        return { color: isRib ? "#7fae62" : "#3f7a35", gloss: 0.04 };
      }
      const [x, y, z] = p;
      const light = 0.15 + 0.85 * stitch(p);
      // The edge of each petal and its inside are white, as the pith is.
      const edge = y < from + 0.25 && inside(p) < 0.5;
      const under = Math.hypot(x, z) > 4.25;
      const ripe = smooth(4.2, 0, y);
      return {
        color:
          edge || under
            ? blend("#cdc5a6", "#fdf8e6", light)
            : blend(
                blend("#84932a", "#ab9d2c", ripe),
                blend("#ccd552", "#eddf62", ripe),
                light,
              ),
        gloss: 0.02,
      };
    },
    bump: (p, tag) => (tag === "rind" ? 0.13 * stitch(p) : 0),
  };
}

/** A small witch's hat of soft dark felt, whose tip has bent over. */
export function witchHat(): Thing {
  const wide = 3.7;
  const cone: Joint[] = [
    [0, -0.1, 0, 2.15],
    [0.02, 1.2, 0, 1.82],
    [0.12, 2.9, -0.05, 1.4],
    [0.02, 4.5, -0.1, 1.02],
    [-0.5, 5.9, -0.05, 0.7],
    [-1.5, 6.85, 0.15, 0.44],
    [-2.65, 6.75, 0.4, 0.26],
    [-3.3, 6, 0.55, 0.15],
  ];
  /** The brim is limp: up where the ears push it, and a little uneven. */
  const wave = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const by = smooth(1.8, wide, r);
    return by * (0.25 + 0.4 * Math.cos(2 * a) + 0.12 * Math.sin(3 * a + 0.8));
  };
  const disc = lathe(
    "felt",
    rounded([
      [1.7, 0.2],
      [2.4, 0.06],
      [3.1, 0.04],
      [wide, 0.12],
    ]),
    0.24,
    { melt: 0.5 },
  );
  // Where the tip bends, the felt lies in folds.
  const fold = ([x, y, z]: Vec) =>
    0.09 *
    smooth(2.6, 4.6, y) *
    Math.sin(y * 4.2 + 1.6 * x + 2 * noise3(x, y, z, 93));
  return {
    shapes: [
      ...curveChain("felt", cone, NONE, { melt: 0.5, steps: 4 }).map(
        (s): Shape => ({
          ...s,
          gap: (x, y, z) => (s.gap(x, y, z) - fold([x, y, z])) * 0.85,
        }),
      ),
      {
        ...disc,
        reach: disc.reach + 0.6,
        gap: (x, y, z) => disc.gap(x, y - wave(x, z), z) * 0.85,
      },
      lathe(
        "band",
        [
          [2.1, 0.45],
          [1.88, 1.33],
        ],
        0.16,
        { melt: 0.03 },
      ),
    ],
    paint: ([x, y, z], tag) => {
      if (tag === "band") return { color: "#ee7d1c", gloss: 0.12 };
      // The edge of the brim is bound with the same orange.
      const isEdge = y < 1.2 && Math.hypot(x, z) > wide - 0.07;
      return { color: isEdge ? "#ee7d1c" : "#3b3346", gloss: 0.03 };
    },
    bump: (p, tag) =>
      tag === "band" ? 0 : 0.03 * noise3(p[0] * 7, p[1] * 7, p[2] * 7, 92),
  };
}
