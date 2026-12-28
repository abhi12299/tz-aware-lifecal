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
}

/**
 * How far its three twigs go up from the branch, from the right to the left: 1
 * is all the way, and at 0 they lie along it.
 */
export interface Crown {
  full: readonly [right: number, middle: number, left: number];
  /** How much lower the branch over the wall is, in units. */
  drop: number;
}

/** Sizes in metres, and units for one of them there. */
const SIZE = { fruit: 0.1, stalk: 0.05, leaf: 0.13 };
const METRE = 172;

interface Twig {
  /** Where on the branch it begins, as a share. */
  from: number;
  /** What bends it, and its end: across, and up from the horizon. */
  bow: [across: number, up: number][];
  thick: [from: number, to: number];
  leaves: number;
  /** How many of the leaves stand up instead of hanging. */
  rising: number;
  /** Where along it fruit hangs, as shares. */
  fruit: number[];
}

/** The branch over the wall, with its own beginning behind that. */
const BRANCH: Twig = {
  from: 0,
  bow: [
    [962, 30],
    [956, 96],
    [880, 98],
    [716, 74],
  ],
  thick: [13, 2.4],
  leaves: 30,
  rising: 0.45,
  fruit: [0.36, 0.47, 0.58, 0.76, 0.98],
};

/** From behind to the front. */
const TWIGS: Twig[] = [
  {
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
];

const along = (bow: Corner[], t: number): Corner => {
  const s = 1 - t;
  const parts = [s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3];
  return [0, 1].map((axis) =>
    parts.reduce((sum, part, i) => sum + part * bow[i][axis], 0),
  ) as Corner;
};

/**
 * A persimmon tree in autumn that stands behind a wall. It is the same tree in
 * every picture, so that a place can tell how much of the sky it needs.
 */
export function growPersimmon(
  { horizon, k, ridge }: { horizon: number; k: number; ridge: number },
  { full, drop }: Crown,
  holds: number[],
): Persimmon {
  const metre = METRE * k;
  const radius = (SIZE.fruit / 2) * metre;
  const height = (up: number) =>
    Math.min(ridge - 5 * k, horizon - (up - drop) * k);
  // The branch comes up from behind the wall, and nothing begins below it.
  const branch = BRANCH.bow.map(
    ([x, up], i): Corner => [x, i ? height(up) : ridge],
  );
  const bows = TWIGS.map((twig, own): Corner[] => {
    const start = along(branch, twig.from);
    const ends = twig.bow.map(
      ([x, up]): Corner => [x, start[1] + (height(up) - start[1]) * full[own]],
    );
    return [start, ...ends];
  });
  // Close to the top of the wall fewer leaves stand up, and at last none.
  const rising = drop < 12 ? 1 : drop < 32 ? 0.4 : 0;
  /** No fruit hangs before another one. Those on the branch come first. */
  const hung: Corner[] = [];
  const isAlone = ([x, y]: Corner) =>
    hung.every((one) => Math.hypot(x - one[0], y - one[1]) > 2.3 * radius);

  const grow = (twig: Twig, bow: Corner[], own: number): Bough => {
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
    const leaves = Array.from({ length: twig.leaves }, (_, i): Leaf => {
      const [x, y] = along(bow, 0.24 + (0.76 * (i + 0.5)) / twig.leaves);
      const side = i % 2 ? 1 : -1;
      const isUp = hash(i, own, 34) < twig.rising * rising;
      return {
        x,
        y,
        turn: Math.round(
          (isUp ? -90 : 90) + side * (30 + 50 * hash(i, own, 32)),
        ),
        long: SIZE.leaf * metre * (0.8 + 0.4 * hash(i, own, 31)),
        kind: hash(i, own, 33),
      };
    });
    const fruit = twig.fruit.flatMap((t) => {
      const [x, y] = along(bow, t);
      const middle = y + SIZE.stalk * metre + radius;
      if (!isAlone([x, middle])) return [];
      hung.push([x, middle]);
      return [{ x, y, middle }];
    });
    // It goes to the left, so its right side is the upper one.
    return {
      sides: [...left, ...[...right].reverse()],
      top: own === 0 ? left : right,
      leaves,
      fruit,
    };
  };
  const front = grow(BRANCH, branch, 3);
  return {
    boughs: [...TWIGS.map((twig, own) => grow(twig, bows[own], own)), front],
    radius,
    metre,
    holds: holds.map((x) => {
      const near = Array.from({ length: 61 }, (_, i) => along(branch, i / 60));
      return near.reduce((best, one) =>
        Math.abs(one[0] - x) < Math.abs(best[0] - x) ? one : best,
      );
    }),
  };
}

/** The top edge of a wall with this tree behind it, in steps from left to right. */
export function edgeOf(
  { boughs }: Persimmon,
  from: number,
  ridge: number,
): Outline {
  const step = 12;
  const count = Math.ceil((1012 - from) / step);
  const tops = new Array<number>(count).fill(ridge);
  const reach = (x: number, y: number) => {
    const i = Math.floor((x - from) / step);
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
  return tops.flatMap((y, i): Outline => {
    const x = from + i * step;
    return [
      [x, y],
      [x + step - 0.01, y],
    ];
  });
}
