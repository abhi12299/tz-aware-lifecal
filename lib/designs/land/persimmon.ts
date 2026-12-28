import { hash } from "./canvas";
import type { Outline } from "./near";

type Corner = [x: number, y: number];

/** A leaf from its stalk on: which way it points in degrees, and how long. */
export interface Leaf {
  x: number;
  y: number;
  turn: number;
  long: number;
  /** From 0 to 1, for its colour. */
  kind: number;
}

/** A branch with all that is on it. */
export interface Bough {
  sides: Corner[];
  /** The line along its upper side, where snow lies. */
  top: Corner[];
  leaves: Leaf[];
  /** Where a fruit is tied to it, and the middle of that fruit. */
  fruit: { x: number; y: number; middle: number }[];
}

export interface Persimmon {
  boughs: Bough[];
  /** Half of a fruit, and units for one metre. */
  radius: number;
  metre: number;
  /** Where the branch over the wall is at some places across. */
  holds: Corner[];
  /** Whether its stem goes down beside the wall, and is seen there. */
  isBeside: boolean;
}

/**
 * The two ways it grows. The upright one stands behind the far end of the wall,
 * with a branch over all of it. The leaning one stands beside the near end and
 * leans over the wall from there, so that the sky over the far end is free.
 */
export type Habit = "upright" | "leaning";

/** Sizes in metres, and units for one of them there. */
const SIZE = { fruit: 0.1, stalk: 0.05, leaf: 0.13 };
const METRE = 172;

interface Twig {
  /** On which one it begins, counted from the stem, and where, as a share. */
  on: number;
  from: number;
  /** What bends it, and its end: across, and up from the horizon. */
  bow: [across: number, up: number][];
  thick: [from: number, to: number];
  leaves: number;
  /** How much of it has no leaves, as a share. */
  bare?: number;
  /** How many of the leaves stand up instead of hanging. */
  rising: number;
  /** Where along it fruit hangs, as shares. */
  fruit: number[];
}

/** The stem comes first, and each of the others begins on one before it. */
interface Shape {
  /** Where the stem comes up: from behind the wall, or beside it from below. */
  foot: number;
  root?: number;
  twigs: Twig[];
  /** What the lanterns hang from: which twig, and where across. */
  holds: [twig: number, across: number][];
}

const SHAPES: Record<Habit, Shape> = {
  upright: {
    foot: 962,
    holds: [
      [0, 744],
      [0, 820],
    ],
    twigs: [
      {
        on: 0,
        from: 0,
        bow: [
          [956, 96],
          [880, 98],
          [716, 74],
        ],
        thick: [13, 2.4],
        leaves: 30,
        rising: 0.45,
        fruit: [0.36, 0.47, 0.58, 0.76, 0.98],
      },
      {
        on: 0,
        from: 0.1,
        bow: [
          [975, 100],
          [985, 120],
          [1012, 142],
        ],
        thick: [8, 3],
        leaves: 10,
        rising: 0.25,
        fruit: [0.45, 0.8],
      },
      {
        on: 0,
        from: 0.17,
        bow: [
          [945, 118],
          [925, 140],
          [892, 152],
        ],
        thick: [7, 2],
        leaves: 13,
        rising: 0.25,
        fruit: [0.45, 0.7, 0.95],
      },
      {
        on: 0,
        from: 0.36,
        bow: [
          [880, 104],
          [860, 118],
          [832, 120],
        ],
        thick: [5, 1.6],
        leaves: 10,
        rising: 0.25,
        fruit: [0.5, 0.9],
      },
    ],
  },
  leaning: {
    foot: 664,
    root: -160,
    holds: [
      [0, 732],
      [0, 802],
    ],
    twigs: [
      {
        on: 0,
        from: 0,
        bow: [
          [662, 104],
          [738, 108],
          [814, 58],
        ],
        thick: [18, 2.4],
        bare: 0.5,
        leaves: 16,
        rising: 0.25,
        fruit: [0.6, 0.775, 0.98],
      },
      {
        on: 0,
        from: 0.36,
        bow: [
          [684, 82],
          [682, 102],
          [671, 118],
        ],
        thick: [8, 2],
        leaves: 13,
        rising: 0.3,
        fruit: [0.55, 0.97],
      },
      {
        on: 0,
        from: 0.44,
        bow: [
          [704, 96],
          [708, 120],
          [722, 146],
        ],
        thick: [9, 2],
        leaves: 14,
        rising: 0.3,
        fruit: [0.45, 0.72, 0.97],
      },
      {
        on: 0,
        from: 0.58,
        bow: [
          [734, 98],
          [742, 114],
          [756, 118],
        ],
        thick: [6, 1.8],
        leaves: 10,
        rising: 0.25,
        fruit: [0.6, 0.97],
      },
    ],
  },
};

const along = (bow: Corner[], t: number): Corner => {
  const s = 1 - t;
  const parts = [s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3];
  return [0, 1].map((axis) =>
    parts.reduce((sum, part, i) => sum + part * bow[i][axis], 0),
  ) as Corner;
};

/** Where the lanterns hang on it, across. */
export const holdsOf = (habit: Habit) =>
  SHAPES[habit].holds.map(([, across]) => across);

/**
 * A persimmon tree in autumn that stands behind a wall. Each of the two is the
 * same in every picture, so that a place can tell how much sky it needs.
 */
export function growPersimmon(
  { horizon, k, ridge }: { horizon: number; k: number; ridge: number },
  habit: Habit,
): Persimmon {
  const metre = METRE * k;
  const radius = (SIZE.fruit / 2) * metre;
  const { foot, root, twigs, holds } = SHAPES[habit];
  const height = (up: number) => Math.min(ridge - 5 * k, horizon - up * k);
  const start = root === undefined ? ridge : horizon - root * k;
  const bows: Corner[][] = [];
  for (const { on, from, bow } of twigs)
    bows.push([
      bows.length ? along(bows[on], from) : [foot, start],
      ...bow.map(([x, up]): Corner => [x, height(up)]),
    ]);
  /** No fruit hangs before another one. Those on the branch come first. */
  const hung: Corner[] = [];
  const isAlone = ([x, y]: Corner) =>
    hung.every((one) => Math.hypot(x - one[0], y - one[1]) > 2.3 * radius);

  const grow = (twig: Twig, bow: Corner[], i: number): Bough => {
    const own = (i + 3) % 4;
    const [from, to] = twig.thick;
    const steps = Array.from({ length: 13 }, (_, i) => i / 12);
    const [left, right] = [-1, 1].map((way) =>
      steps.map((t): Corner => {
        const [[ax, ay], [bx, by]] = [
          along(bow, t - 0.01),
          along(bow, t + 0.01),
        ];
        const long = Math.hypot(bx - ax, by - ay) || 1;
        const half = (way * k * (from + (to - from) * t)) / 2;
        const [x, y] = along(bow, t);
        return [x - (half * (by - ay)) / long, y + (half * (bx - ax)) / long];
      }),
    );
    const { bare = 0.24 } = twig;
    const leaves = Array.from({ length: twig.leaves }, (_, j): Leaf => {
      const [x, y] = along(bow, bare + ((1 - bare) * (j + 0.5)) / twig.leaves);
      const side = j % 2 ? 1 : -1;
      const isUp = hash(j, own, 34) < twig.rising;
      return {
        x,
        y,
        turn: Math.round(
          (isUp ? -90 : 90) + side * (30 + 50 * hash(j, own, 32)),
        ),
        long: SIZE.leaf * metre * (0.8 + 0.4 * hash(j, own, 31)),
        kind: hash(j, own, 33),
      };
    });
    const fruit = twig.fruit.flatMap((t) => {
      const [x, y] = along(bow, t);
      const middle = y + SIZE.stalk * metre + radius;
      if (!isAlone([x, middle])) return [];
      hung.push([x, middle]);
      return [{ x, y, middle }];
    });
    // To the left its right side is the upper one, and to the right the left.
    return {
      sides: [...left, ...[...right].reverse()],
      top: (bow[3][0] > bow[0][0] ? left : right).slice(
        Math.round(12 * (twig.bare ?? 0)),
      ),
      leaves,
      fruit,
    };
  };
  const [stem, ...rest] = twigs.map((twig, i) => grow(twig, bows[i], i));
  return {
    // The stem is in front of the rest.
    boughs: [...rest, stem],
    radius,
    metre,
    isBeside: root !== undefined,
    holds: holds.map(([twig, x]) => {
      const near = Array.from({ length: 61 }, (_, i) =>
        along(bows[twig], i / 60),
      );
      return near.reduce((best, one) =>
        Math.abs(one[0] - x) < Math.abs(best[0] - x) ? one : best,
      );
    }),
  };
}

/**
 * The top edge of a wall with this tree behind it and its lanterns before it, in
 * steps from left to right. The crown may begin a little before the wall.
 */
export function edgeOf(
  { boughs, holds, metre }: Persimmon,
  from: number,
  wallAt: (x: number) => number,
): Outline {
  const step = 12;
  const early = 4;
  const count = Math.ceil((1012 - from) / step) + early;
  const tops = Array.from({ length: count }, (_, i) =>
    i < early ? Number.POSITIVE_INFINITY : wallAt(from + (i - early) * step),
  );
  const reach = (x: number, y: number) => {
    const i = Math.floor((x - from) / step) + early;
    if (i >= 0 && i < count) tops[i] = Math.min(tops[i], y);
  };
  for (const { sides, leaves } of boughs) {
    for (const [x, y] of sides) reach(x, y);
    for (const { x, y, turn, long } of leaves) {
      const angle = (turn * Math.PI) / 180;
      for (const share of [0, 0.5, 1])
        reach(
          x + Math.cos(angle) * long * share,
          y + Math.sin(angle) * long * share,
        );
    }
  }
  for (const [x, y] of holds)
    for (const aside of [-0.14, 0, 0.14])
      reach(x + aside * metre, y + 0.06 * metre);
  return tops.flatMap((y, i): Outline => {
    const x = from + (i - early) * step;
    return y === Number.POSITIVE_INFINITY
      ? []
      : [
          [x, y],
          [x + step - 0.01, y],
        ];
  });
}
