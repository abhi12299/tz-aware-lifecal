import { type Figure, headOf, LOOK, place, shapesOf } from "./figure.mts";
import { type Model, smooth } from "./groom.mts";
import { type Band, dice, streaks } from "./pencil.mts";
import { SEATED } from "./seated.mts";
import {
  add,
  cross,
  dot,
  Solid,
  scale,
  sub,
  unit,
  type Vec,
} from "./solid.mts";
import { tabby } from "./tabby.mts";

const TURN = Math.hypot(1, LOOK);
const [COS, SIN] = [1 / TURN, LOOK / TURN];
/** From a place in the room to the one where it is seen. */
const spot = (x: number, y: number, z: number): Vec => [
  x,
  y * COS - z * SIN,
  y * SIN + z * COS,
];
/** A place on the tail, which lies on the sill: as it is seen, and its half. */
const seenAt = (x: number, z: number, r: number): [number, number, number] => [
  x,
  spot(x, r, z)[1],
  r,
];
const HEAD = new Set([
  "head",
  "cheek",
  "bridge",
  "eye",
  "muzzle",
  "nose",
  "chin",
  "tuft",
]);
const pair = (make: (side: number) => Figure["body"][number]) =>
  [-1, 1].map(make);

/** Upright with its back to us. Its head turns to our right by some degrees. */
const figure = (degrees: number): Figure => {
  const a = (degrees * Math.PI) / 180;
  const aside = Math.sin(a);
  return {
    body: [
      { tag: "body", at: spot(0, 7.2, -10), radii: [7.6, 8.2, 7.4], melt: 4 },
      {
        tag: "body",
        at: spot(0, 14, -12.2),
        radii: [7.9, 9.6, 6.7],
        turn: [-14, 0, 0],
        melt: 4,
      },
      {
        tag: "body",
        at: spot(0.1, 20.4, -15.6),
        radii: [6, 8.6, 5.5],
        turn: [-22, 0, 0],
        melt: 4,
      },
      {
        tag: "body",
        at: spot(0.2, 24.6, -17.8),
        radii: [4.7, 5.2, 4.4],
        turn: [-24, 0, 0],
        melt: 4,
      },
      // The shoulder blades stand up a little under the fur.
      ...pair((s) => ({
        tag: "body",
        at: spot(3 * s, 23.4, -13.4),
        radii: [1.7, 4.4, 1.5],
        turn: [-24, 0, 10 * s],
        melt: 1.8,
      })),
      {
        tag: "neck",
        from: spot(0.7 * aside, 31, -20),
        to: spot(0.2, 25.4, -18.4),
        r: [3.2, 4.5],
        melt: 4,
      },
      // The nape runs from the head into the neck without a fold.
      {
        tag: "neck",
        from: spot(0.7 * aside, 33.6, -18.9),
        to: spot(0.3, 27.4, -18),
        r: [3.3, 4.2],
        melt: 4,
      },
      // Its haunches are round, one on each side.
      ...pair((s) => ({
        tag: "thigh",
        at: spot(4.9 * s, 6.4, -9.8),
        radii: [4.9, 8, 7.8],
        turn: [0, 0, -10 * s],
        melt: 3.4,
      })),
      { tag: "body", at: spot(0, 2.4, -8.8), radii: [9, 3.8, 6.8], melt: 3.5 },
      // The back goes down between the haunches and on, along the sill, as the
      // tail. Nothing of it stands out, or a low Sun would light it alone.
      {
        tag: "body",
        from: spot(0, 8.4, -5.8),
        to: spot(0.7, 3.4, -4.6),
        r: [2.9, 2.6],
        melt: 4,
      },
      {
        tag: "body",
        from: spot(0.7, 3.4, -4.6),
        to: spot(3.4, 2.1, -3.1),
        r: [2.6, 2.1],
        melt: 3.4,
      },
      {
        tag: "body",
        from: spot(3.4, 2.1, -3.1),
        to: spot(6.2, 1.85, -2.1),
        r: [2.1, 1.85],
        melt: 2.2,
      },
    ],
    tail: [
      seenAt(5.4, -2.35, 1.88),
      seenAt(7.6, -1.6, 1.82),
      seenAt(10, -0.8, 1.72),
      seenAt(12.2, -0.4, 1.58),
      seenAt(14, -0.9, 1.4),
      seenAt(15.3, -2.2, 1.18),
      seenAt(15.8, -3.4, 0.85),
    ],
    paws: [],
    head: {
      at: spot(1.2 * aside, 32.9, -21),
      nose: [aside, 0.2, -Math.cos(a)],
      crown: [0.06 * aside, 1, 0.05],
    },
    skull: [
      ...SEATED.skull,
      // Full cheeks, so that its neck looks slim below them, and a round back
      // of the head between them.
      {
        tag: "cheek",
        at: [3.3, -1.7, -0.9],
        radii: [degrees > 30 ? 1.2 : 1.6, 2, 2.2],
        melt: 1.6,
        isPair: true,
      },
      { tag: "head", at: [0, -2.1, -2.5], radii: [3.6, 2.8, 2.8], melt: 2.6 },
      // Its nose shows past the near side of its muzzle.
      { tag: "nose", at: [0, -2.45, 6.2], radii: [0.8, 0.45, 0.45], melt: 0.3 },
    ],
    // Turned aside, it listens to us with both, so that we see their backs.
    ears: SEATED.ears.map((ear, i) =>
      degrees > 30
        ? { ...ear, open: (i === 0 ? [0.5, 0.1, 1] : [0.95, 0.1, 1]) as Vec }
        : ear,
    ),
  };
};

type Way = [u: number, v: number][];
/** The bands on each side, off the edge of the body at their ends. */
const LEFT: [Way, number][] = [
  [
    [
      [-2.6, 28.4],
      [-4, 27.6],
      [-5.4, 26.2],
      [-6.8, 24.2],
    ],
    0.32,
  ],
  [
    [
      [-2.4, 26],
      [-4, 25.3],
      [-5.8, 23.8],
      [-7.6, 21.4],
    ],
    0.44,
  ],
  [
    [
      [-2.3, 21.4],
      [-4.2, 20.6],
      [-6.6, 18.5],
      [-9.2, 15.6],
    ],
    0.48,
  ],
  [
    [
      [-2.2, 16.8],
      [-4, 16.2],
      [-6.4, 14.4],
      [-8.6, 12],
      [-10.9, 9],
    ],
    0.46,
  ],
  [
    [
      [-2.6, 11.6],
      [-4.4, 11],
      [-6.2, 9.5],
      [-7.9, 7.1],
      [-9.5, 3.6],
    ],
    0.42,
  ],
  [
    [
      [-3.2, 6],
      [-4.4, 5.3],
      [-5.4, 4],
      [-6, 2],
    ],
    0.26,
  ],
];
const RIGHT: [Way, number][] = [
  [
    [
      [2.9, 27.6],
      [4.3, 26.7],
      [5.6, 25.3],
      [6.9, 23.2],
    ],
    0.4,
  ],
  [
    [
      [2.3, 22.6],
      [4.3, 21.7],
      [6.6, 19.6],
      [9, 16.6],
    ],
    0.48,
  ],
  [
    [
      [2.2, 18.2],
      [3.6, 17.5],
      [4.8, 16.6],
    ],
    0.34,
  ],
  [
    [
      [5.4, 15.8],
      [6.9, 14.4],
      [8.6, 12.4],
      [10.8, 9.8],
    ],
    0.42,
  ],
  [
    [
      [2.4, 12.8],
      [4.2, 12.2],
      [6.3, 10.6],
      [8.2, 8.2],
      [10.2, 5],
    ],
    0.46,
  ],
  [
    [
      [4, 7],
      [5.4, 6.2],
      [6.6, 4.9],
      [7.4, 3.4],
    ],
    0.28,
  ],
];
/** No two bands are as wide or as dark, and each narrows at both ends. */
function varied(bands: [Way, number][], seed: number): Band[] {
  const next = dice(seed);
  return bands.map(([way, wide]): Band => {
    const at = (t: number): [number, number] => {
      const s = Math.min(way.length - 1.001, t * (way.length - 1));
      const i = Math.floor(s);
      const [[a, b], [c, d]] = [way[i], way[i + 1]];
      return [a + (c - a) * (s - i), b + (d - b) * (s - i)];
    };
    const big = 0.3 + wide * (0.8 + 0.6 * next());
    const slip = 0.35 * (next() - 0.5);
    return {
      way: [0, 0.2, 0.42, 0.64, 0.84, 1].map((t, k) => {
        const [u, v] = at(t);
        return [u, v + slip, big * [0.05, 0.62, 1, 0.95, 0.75, 0.5][k]];
      }),
      tone: 0.635 + 0.035 * next(),
      by: 0.82 + 0.18 * next(),
      soft: 0.05,
    };
  });
}

/** Marks on the back of the head, that turn with it. */
function crown(cat: Figure): Band[] {
  const head = headOf(cat);
  const skull = new Solid(
    shapesOf(cat).filter(({ tag }) => HEAD.has(tag)),
    0,
  );
  const toward = unit([0, LOOK, 1]);
  const up = unit(place([0, 1, 0]));
  /** The place on the fur in some direction from the middle of the head. */
  const on = (way: Vec): [u: number, v: number, isSeen: boolean] => {
    const d = unit(way);
    const [from, to] = [head.at(scale(d, 11)), head.at([0, 0, 0])];
    const ray = unit(sub(to, from));
    let p = from;
    for (let i = 0; i < 60; i++) {
      const gap = skull.gap(...p);
      if (gap < 0.02) break;
      p = add(p, scale(ray, 0.8 * gap));
    }
    return [p[0], dot(p, up), dot(skull.normal(...p), toward) > 0.16];
  };
  /** The outlines of its ears, which stand before the marks. */
  const flaps = cat.ears.map(({ root, up: tall, open, tall: high, wide }) => {
    const y = unit(tall);
    const x = unit(cross(y, unit(open)));
    return [-1, 0, 1].map((side): [number, number] => {
      const p = head.at(
        add(root, side ? scale(x, 0.52 * side * wide) : scale(y, high)),
      );
      return [p[0], dot(p, up)];
    });
  });
  // Looking straight out, its marks run up between them.
  const isTurned = Math.abs(cat.head.nose[0]) > 0.5;
  const isBehindEar = (u: number, v: number) =>
    isTurned &&
    flaps.some((flap) => {
      const turns = flap.map(([a, b], i) => {
        const [c, d] = flap[(i + 1) % 3];
        return (c - a) * (v - b) - (d - b) * (u - a);
      });
      return turns.every((t) => t > 0) || turns.every((t) => t < 0);
    });
  const mark = (ways: Vec[], wide: number, by = 0.85): Band[] => {
    // Where an ear is before it, a mark stops, and may go on behind it.
    const runs: [number, number][][] = [[]];
    for (const [u, v, isSeen] of ways.map(on))
      if (isSeen && !isBehindEar(u, v)) runs[runs.length - 1].push([u, v]);
      else if (runs[runs.length - 1].length) runs.push([]);
    return runs
      .filter((run) => run.length > 3)
      .map((run) => ({
        way: run.map(([u, v], i) => [
          u,
          v,
          i === 0 || i === run.length - 1
            ? 0.04
            : wide * (1 - 0.35 * (i / run.length)) * Math.min(1, 0.5 * i + 0.1),
        ]),
        tone: 0.64,
        by,
        soft: 0.07,
      }));
  };
  const over = (x: number, from: number, to: number): Vec[] =>
    Array.from({ length: 13 }, (_, i) => {
      const a = ((from + ((to - from) * i) / 12) * Math.PI) / 180;
      return [x * (1 - 0.02 * i), Math.sin(a), Math.cos(a)];
    });
  /** From the corner of the eye round the cheek. */
  const cheek = (s: number, y: number, long: number): Vec[] =>
    Array.from({ length: 6 }, (_, i) => {
      const a = ((20 - (long * i) / 5) * Math.PI) / 180;
      return [s * Math.cos(a), y - 0.03 * i, Math.sin(a)];
    });
  /** Its ears: darker at the edge, pale at the foot, and a few hairs. */
  const ears = cat.ears.flatMap(
    ({ root, up: tall, open, tall: high, wide }) => {
      const y = unit(tall);
      const x = unit(cross(y, unit(open)));
      const at = (across: number, t: number): [number, number] => {
        const half = (wide / 2) * (1 - t) ** 0.8;
        const p = head.at(
          add(root, add(scale(y, high * t), scale(x, across * half))),
        );
        return [p[0], dot(p, up)];
      };
      const run = (
        across: [number, number],
        ts: number[],
        half: number,
        tone: number,
        by: number,
        soft: number,
      ): Band => ({
        way: ts.map((t, i): [number, number, number] => [
          ...at(across[0] + ((across[1] - across[0]) * i) / (ts.length - 1), t),
          i === 0 || i === ts.length - 1 ? 0.3 * half : half,
        ]),
        tone,
        by,
        soft,
      });
      return [
        run(
          [-0.9, -0.85],
          [0.12, 0.35, 0.6, 0.8, 0.96],
          0.16,
          0.63,
          0.35,
          0.16,
        ),
        run([0.9, 0.85], [0.12, 0.35, 0.6, 0.8, 0.96], 0.16, 0.63, 0.35, 0.16),
        run([0, 0], [-0.02, 0.08, 0.2, 0.34], 0.75, 0.42, 0.5, 0.45),
        run([-0.35, -0.2], [0.12, 0.26, 0.42, 0.56], 0.06, 0.62, 0.38, 0.04),
        run([0.05, 0.1], [0.16, 0.34, 0.5, 0.66], 0.06, 0.62, 0.38, 0.04),
        run([0.45, 0.3], [0.1, 0.24, 0.38, 0.5], 0.06, 0.62, 0.38, 0.04),
      ];
    },
  );
  return [
    ...ears,
    ...mark(over(0.02, 74, 172), 0.36),
    ...mark(over(-0.25, 70, 148), 0.27),
    ...mark(over(0.28, 70, 156), 0.3),
    ...mark(over(-0.56, 82, 166), 0.3),
    ...mark(over(0.6, 84, 150), 0.26),
    ...[-1, 1].flatMap((s) => [
      ...mark(cheek(s, -0.06, 74), 0.3, 0.8),
      ...mark(cheek(s, -0.42, 62), 0.26, 0.75),
    ]),
  ];
}

const shade = (way: Band["way"], by: number, soft: number): Band => ({
  way,
  isShade: true,
  by,
  soft,
});
const STREAKS: Band[] = [
  // One soft dark line from the nape down the back and on into the tail.
  {
    way: [
      [0.2, 32.4, 0.25],
      [0.2, 29.6, 0.6],
      [0.1, 25, 0.95],
      [0, 19, 1.15],
      [0, 13, 1.2],
      [0.1, 8.6, 1.15],
      [0.6, 5.6, 1.05],
      [2.2, 3.9, 0.95],
      [4.4, 3, 0.85],
      [6.8, 2.5, 0.6],
      [9, 2.1, 0.2],
    ],
    tone: 0.63,
    by: 0.62,
    soft: 0.4,
  },
  ...varied(LEFT, 311),
  ...varied(RIGHT, 733),
  // Round the tail, faint where it is still the back.
  ...(
    [
      [5.2, 2.55, -14, 0.4, 0.3],
      [7.4, 2.25, -12, 0.52, 0.55],
      [9.7, 1.9, -10, 0.6, 0.85],
      [11.9, 1.65, 0, 0.6, 1],
      [13.8, 1.62, 26, 0.55, 1],
    ] as const
  ).map(([u, v, degrees, wide, by]): Band => {
    const a = (degrees * Math.PI) / 180;
    const at = (across: number, along: number): [number, number, number] => [
      u - Math.sin(a) * across + Math.cos(a) * along,
      v + Math.cos(a) * across + Math.sin(a) * along,
      wide,
    ];
    return {
      way: [at(1.95, -0.25), at(0.9, 0.05), at(-0.9, 0.05), at(-1.95, -0.25)],
      isRing: true,
      by,
    };
  }),
  // The head keeps light from the neck.
  shade(
    [
      [-4, 32.6, 0.2],
      [-2.2, 31.9, 0.6],
      [0.3, 31.6, 0.75],
      [2.8, 31.9, 0.6],
      [4.6, 32.6, 0.2],
    ],
    0.2,
    0.9,
  ),
  // The spine lies a little deeper than the fur beside it.
  shade(
    [
      [0.2, 30, 0.2],
      [0.1, 25, 0.5],
      [0, 18, 0.55],
      [0, 12, 0.5],
      [0.1, 8, 0.2],
    ],
    0.4,
    0.5,
  ),
  // Below each shoulder blade, and where each haunch begins.
  ...[-1, 1].flatMap((s) => [
    shade(
      [
        [s * 1.6, 26.6, 0.1],
        [s * 1.7, 23.6, 0.35],
        [s * 2.4, 21, 0.45],
        [s * 3.8, 19.6, 0.35],
        [s * 5.2, 19.4, 0.1],
      ],
      0.5,
      0.45,
    ),
    shade(
      [
        [s * 9.2, 15.4, 0.1],
        [s * 7.2, 15.4, 0.4],
        [s * 5, 13.6, 0.5],
        [s * 3.6, 10.6, 0.5],
        [s * 3.2, 7, 0.45],
        [s * 3.6, 4, 0.2],
      ],
      0.5,
      0.55,
    ),
  ]),
  // The tail lies close along the foot of its body.
  shade(
    [
      [4.4, 4.7, 0.1],
      [6.2, 4.2, 0.25],
      [8.2, 3.9, 0.3],
      [10, 3.7, 0.1],
    ],
    0.4,
    0.3,
  ),
];
const WAYS = { ahead: 6, aside: 64 };
const DRAWN = {
  ahead: await streaks(
    [...STREAKS, ...crown(figure(WAYS.ahead))],
    [-18, -4, 18, 52],
  ),
  aside: await streaks(
    [...STREAKS, ...crown(figure(WAYS.aside))],
    [-18, -4, 18, 52],
  ),
};

/** It looks out, at whatever is up. */
export const looking = (way: keyof typeof WAYS = "aside"): Model => {
  const own = figure(WAYS[way]);
  const cat = tabby(
    own,
    {
      stripes: [],
      streaks: DRAWN[way],
      white: () => -2,
      ground: (u, v, tag) => {
        // Pale on the round of the haunches, and the same into the tail.
        const haunch = Math.exp(
          -(((Math.abs(u) - 6.4) / 2.6) ** 2) - ((v - 9) / 5) ** 2,
        );
        const back =
          0.56 -
          0.06 * smooth(3, 9, Math.abs(u)) -
          0.05 * haunch -
          0.04 * smooth(6, 1, v);
        return tag === "tail" ? 0.55 - 0.06 * smooth(5, 12, u) : back;
      },
    },
    {
      frame: [-18, -4, 18, 56],
      calm: { drawn: DRAWN[way], lids: null },
      flow: (u, v, tag): Vec => {
        if (tag === "thigh") return [0.05 * u, -1, 0.1];
        // Toward the root of the tail the fur runs together.
        return [0.05 * u * (v > 8 ? 1 : -1.4), -1, 0.2];
      },
    },
  );
  const head = headOf(own);
  return {
    ...cat,
    // No face is seen, so its head has fur like the rest of it.
    over: undefined,
    pink: (_, { tag }) => (tag === "nose" ? 0.9 : 0),
    bare: () => null,
    // Turned aside, it hides those of the far cheek.
    whiskers: (way === "aside" ? [-1] : [-1, 1]).flatMap((side) =>
      [0, 1, 2, 3].map((row) =>
        (
          [
            [1.9, -2.6 - 0.32 * row, 4.8],
            [4.8, -1.5 - 0.7 * row, 5.2],
            [7.8, -0.5 - 1.2 * row, 5.2],
            [10.6 - 0.3 * row, 0.4 - 1.8 * row, 4.8],
          ] as Vec[]
        ).map(([x, y, z]) => head.at([side * x, y, z])),
      ),
    ),
    tone: (p, patch) => {
      const [x, y, z] = head.local(p);
      if (patch.tag === "ear") return 0.5 - 0.03 * smooth(4, 8.5, y);
      if (HEAD.has(patch.tag)) {
        // The white of its muzzle and chin, as far as it is seen.
        const pale = Math.min(z - 2.7 - 0.25 * Math.abs(x), -1.3 - y);
        const own = 0.55 - 0.07 * smooth(-0.5, -3.5, y);
        return own + (0.04 - own) * smooth(-0.9, 0.7, pale);
      }
      return cat.tone(p, patch);
    },
  };
};
