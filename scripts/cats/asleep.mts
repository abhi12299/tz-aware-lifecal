import { SHUT_FACE } from "./face.mts";
import { type Figure, headOf, tipped } from "./figure.mts";
import { type Model, smooth } from "./groom.mts";
import { along, BACK, BEHIND, LOAF, STREAKS as LOAF_STREAKS } from "./loaf.mts";
import {
  type Band,
  dice,
  page,
  type Spot,
  shape,
  streaks,
  stroke,
  through,
} from "./pencil.mts";
import { SEATED } from "./seated.mts";
import type { Vec } from "./solid.mts";
import { tabby } from "./tabby.mts";
import { type Build, type Dress, wear } from "./worn.mts";

type Parts = Figure["body"];

/** It has let itself sink: the back is low, and the shoulder drops to the head. */
const BODY: Parts = [
  {
    tag: "neck",
    from: [-8.8, 4, -3],
    to: [-5.4, 5.4, -4.6],
    r: [4, 4.5],
    melt: 3,
  },
  { tag: "chest", at: [-9.4, 2.6, -1.6], radii: [5.2, 3.8, 4], melt: 3 },
  { tag: "arm", at: [-4, 3.4, -2.6], radii: [4.2, 4.1, 4], melt: 3 },
  {
    tag: "body",
    from: [-5.4, 5.4, -5.5],
    to: [2.5, 6.2, -5],
    r: [4.5, 5],
    melt: 4,
  },
  { tag: "body", from: [2, 6.4, -5], to: [9, 6.6, -5], r: [5.1, 5.7], melt: 4 },
  {
    tag: "body",
    from: [9, 6.6, -5],
    to: [14.4, 5.6, -4.5],
    r: [5.6, 5],
    melt: 4,
  },
  { tag: "body", at: [4.5, 3.2, -3.4], radii: [7, 4, 4.4], melt: 3 },
  { tag: "thigh", at: [13, 4.9, -2.5], radii: [6.9, 4.5, 4.4], melt: 1.4 },
  // Its back runs out into the tail.
  {
    tag: "body",
    from: [14, 5.9, -5],
    to: [18.3, 5, -4.6],
    r: [4.8, 2.9],
    melt: 3.4,
  },
  {
    tag: "body",
    from: [18.3, 5, -4.6],
    to: [20.4, 3.7, -3.9],
    r: [2.8, 2.05],
    melt: 2.6,
  },
  {
    tag: "body",
    from: [20.4, 3.7, -3.9],
    to: [20.8, 2.7, -2.4],
    r: [2.05, 1.8],
    melt: 2,
  },
];

const line = (spots: Spot[], wide = 0.13, by = 0.85) =>
  stroke("#a99c8d", spots, wide, { soft: 0.02, by });
/** The edge of something white against the sill. */
const rim = (spots: Spot[]) =>
  `<path d="${through(spots, true)}" fill="none" stroke="#a39482" stroke-width=".09" stroke-linejoin="round" opacity=".5"/>`;
/** White fur, with less light under the head and where it lies on the sill. */
const white = (id: string, spots: Spot[], dark: Spot[], foot: Spot[] = []) =>
  `<clipPath id="${id}"><path d="${through(spots, true)}"/></clipPath>${shape("#f6eee2", spots)}<g clip-path="url(#${id})">${shape("#cbbfaf", dark, { soft: 0.3, by: 0.8 })}${foot.length ? stroke("#7d7062", foot, 0.5, { soft: 0.2, by: 0.7 }) : ""}</g>`;

/** Fur of the chest on both sides of the head. */
const RUFF: Spot[] = [
  [-13.9, 4],
  [-13.8, 1.8],
  [-13.4, 0.6],
  [-13, -0.6],
  [-12, -1.45],
  [-7.6, -1.5],
  [-6.3, -0.9],
  [-5.7, -0.1],
  [-5.2, -0.3, 1],
  [-5.1, 0.7],
  [-4.6, 0.6, 1],
  [-4.7, 1.6],
  [-4.3, 1.7, 1],
  [-4.6, 3],
  [-5, 4.6],
  [-6, 6],
  [-13, 6],
];
const UNDER_HEAD: Spot[] = [
  [-14.6, 4],
  [-13.6, 0.6],
  [-12, -0.9],
  [-9.6, -1.4],
  [-7.2, -0.9],
  [-5, 0.8],
  [-3.8, 3.4],
  [-6, 6],
  [-13, 6],
];

/** One paw, round and small, with its toes toward us. */
const ROUND: Spot[] = [
  [-16.8, -0.6],
  [-16.65, 0.15],
  [-16.2, 0.75],
  [-15.5, 1.1],
  [-14.7, 1.15],
  [-13.9, 0.9],
  [-13.3, 0.35],
  [-13.05, -0.4],
  [-13.15, -1.1],
  [-13.5, -1.6],
  [-13.95, -1.75],
  [-14.3, -1.68],
  [-14.75, -1.88],
  [-15.2, -1.8],
  [-15.4, -1.72],
  [-15.85, -1.8],
  [-16.3, -1.55],
  [-16.65, -1.15],
];
/** A leg that lies flat across the front, its paw to the left. */
const ACROSS: Spot[] = [
  [-16.2, -0.95],
  [-16, -0.15],
  [-15.3, 0.35],
  [-14.3, 0.5],
  [-13.2, 0.3],
  [-12, 0.15],
  [-10, 0.3],
  [-8, 0.8],
  [-6.6, 1.8],
  [-5.6, 3.4],
  [-4.7, 3.4],
  [-4.4, 2.6],
  [-3.95, 1.9, 1],
  [-4.35, 1.6],
  [-4, 0.9, 1],
  [-4.6, 0.7],
  [-4.4, 0, 1],
  [-5.1, 0],
  [-5.1, -0.7, 1],
  [-5.9, -0.75],
  [-7.4, -1.15],
  [-9.6, -1.5],
  [-11.8, -1.8],
  [-13.2, -2.1],
  [-14.6, -2.2],
  [-15.6, -2],
  [-16.1, -1.55],
];
/** The part of its edge that lies on the sill. */
const SOLE: Spot[] = [
  [-14.3, 0.5],
  [-15.3, 0.35],
  [-16, -0.15],
  [-16.2, -0.95],
  [-16.1, -1.55],
  [-15.6, -2],
  [-14.6, -2.2],
  [-13.2, -2.1],
  [-11.8, -1.8],
  [-9.6, -1.5],
  [-7.4, -1.15],
];
const ACROSS_WHITE: Spot[] = [
  [-16.6, -1],
  [-16.2, 0.6],
  [-14, 0.9],
  [-12.7, 0.6],
  [-11.7, 0.25, 1],
  [-12.5, 0.02],
  [-12.1, -0.3, 1],
  [-12.9, -0.55],
  [-11.2, -0.85, 1],
  [-12.2, -1.15],
  [-11.9, -1.4, 1],
  [-12.6, -1.65],
  [-12.4, -2.1],
  [-13, -2.6],
  [-16.4, -2.6],
];
const bandAcross = (u: number, w: number): Spot[] => {
  // The leg comes forward, so its middle goes down toward the paw.
  const m = -0.6 + (u + 9.6) * 0.17;
  return [
    [u + 0.35 - 0.7 * w, m + 1.3],
    [u - 0.05 - w, m + 0.5],
    [u - 0.25 - 1.3 * w, m + 0.1, 1],
    [u - 0.12 - w, m - 0.15],
    [u - 0.05 - 1.2 * w, m - 0.5, 1],
    [u + 0.02 - 0.9 * w, m - 0.6],
    [u + 0.25 - 0.6 * w, m - 1.3],
    [u + 0.25 + 0.7 * w, m - 1.3],
    [u + 0.02 + w, m - 0.5],
    [u - 0.1 + w, m],
    [u + 0.05 + 1.25 * w, m + 0.2, 1],
    [u - 0.02 + w, m + 0.4],
    [u + 0.35 + 0.8 * w, m + 1.3],
  ];
};
/** Single hairs on the leg, that lie toward the paw. */
const next = dice(41);
const HAIRS = Array.from({ length: 130 }, () => {
  const u = -15.6 + 11.2 * next();
  const v = -0.6 + (Math.max(u, -13) + 9.6) * 0.17 + 2.2 * (next() - 0.5);
  const long = 0.45 + 0.4 * next();
  const isWhite = u < -12.4;
  const color =
    next() > 0.5
      ? isWhite
        ? "#fffaf0"
        : "#e3b985"
      : isWhite
        ? "#d2c6b6"
        : "#ad7a4b";
  return stroke(
    color,
    [
      [u, v],
      [u - 0.5 * long, v - 0.05],
      [u - long, v - 0.2],
    ],
    0.07,
    { by: 0.6 },
  );
}).join("");
export const PAWS = {
  /** The chin on the sill, and a paw beside the cheek. */
  cheek: {
    head: 4.15,
    parts: [
      {
        tag: "arm",
        from: [-13.4, 0, 2.4],
        to: [-14.9, -0.45, 4.6],
        r: [1.1, 1.25],
        melt: 0.6,
      },
    ],
    drawing: `${white("ruff", RUFF, UNDER_HEAD, [
      [-13, -0.9],
      [-12, -1.5],
      [-9.8, -1.6],
      [-7.6, -1.55],
      [-6.2, -0.95],
    ])}${white(
      "round",
      ROUND,
      [
        [-13.6, 1.6],
        [-12.6, 1.4],
        [-12.6, -1],
        [-13.4, -0.6],
        [-14, 0.5],
        [-15.2, 1.1],
        [-15, 1.6],
      ],
      [
        [-16.8, -1.1],
        [-16.2, -1.75],
        [-14.8, -2],
        [-13.6, -1.8],
        [-13, -1.1],
      ],
    )}${rim(ROUND)}${line(
      [
        [-15.5, -0.95],
        [-15.6, -1.3],
        [-15.45, -1.68],
      ],
      0.1,
      0.7,
    )}${line(
      [
        [-14.35, -0.95],
        [-14.22, -1.3],
        [-14.3, -1.64],
      ],
      0.1,
      0.7,
    )}`,
  },
  /** The chin on a leg that lies flat before it. */
  across: {
    head: 5.1,
    parts: [
      // Fur between the cheek and the paw, so that no light comes through.
      { tag: "neck", at: [-13.5, 1.5, -0.4], radii: [1.8, 1.7, 2], melt: 2 },
      {
        tag: "arm",
        from: [-5, 0.5, 1.6],
        to: [-10, -0.6, 4.4],
        r: [0.95, 0.8],
        melt: 0.8,
      },
      {
        tag: "arm",
        from: [-10, -0.6, 4.4],
        to: [-14.4, -0.85, 5.6],
        r: [0.8, 1],
        melt: 0.6,
      },
    ],
    drawing: `${white(
      "ruff",
      RUFF.map(
        ([u, v, ...corner]) => [u, Math.max(v, -0.7), ...corner] as Spot,
      ),
      UNDER_HEAD,
    )}<clipPath id="leg"><path d="${through(ACROSS, true)}"/></clipPath>${shape("#d2a16b", ACROSS)}<g clip-path="url(#leg)">${[
      [-10.9, 0.24],
      [-9.5, 0.27],
      [-8.1, 0.27],
      [-6.8, 0.27],
      [-5.5, 0.25],
    ]
      .map(([u, w]) => shape("#b5814f", bandAcross(u, w)))
      .join("")}${shape("#f6eee2", ACROSS_WHITE)}${HAIRS}${shape(
      "#6f4a2c",
      [
        [-13, 1],
        [-3, 2.4],
        [-4, 1.2],
        [-6, 0.3],
        [-8, -0.35],
        [-9.8, -0.6],
        [-11.4, -0.3],
      ],
      { soft: 0.2, by: 0.5 },
    )}${shape(
      "#6f4a2c",
      [
        [-5.2, 2],
        [-3, 2],
        [-3, -1.2],
        [-4.6, -1],
        [-4.7, 0.4],
      ],
      { soft: 0.2, by: 0.45 },
    )}${stroke(
      "#6f4a2c",
      [
        [-12, -1.95],
        [-9.6, -1.65],
        [-7.4, -1.3],
        [-5, -0.8],
      ],
      0.4,
      { soft: 0.12, by: 0.45 },
    )}${stroke(
      "#7d7062",
      [
        [-16.2, -1.7],
        [-14.8, -2.3],
        [-13.2, -2.2],
        [-12, -1.95],
      ],
      0.4,
      { soft: 0.12, by: 0.5 },
    )}</g>${stroke("#a39482", SOLE, 0.09, { by: 0.5 })}${line(
      [
        [-14.7, -0.35],
        [-15.15, -0.65],
        [-15.3, -1.15],
        [-15.15, -1.65],
      ],
      0.1,
      0.7,
    )}${line(
      [
        [-13.8, -0.5],
        [-14.25, -0.8],
        [-14.35, -1.3],
        [-14.2, -1.8],
      ],
      0.1,
      0.7,
    )}`,
  },
} satisfies Record<string, { head: number; parts: Parts; drawing: string }>;

/** Marks of the loaf, brought down with the back. */
const sunk = (v: number) => (v > 2.6 ? 2.6 + (v - 2.6) * 0.78 : v);
const lower = (band: Band): Band =>
  band.isRing
    ? band
    : { ...band, way: band.way.map(([u, v, half]) => [u, sunk(v), half]) };
const SUNK: Band[] = LOAF_STREAKS.map(lower);
const isTip = ({ isRing, way }: Band) => isRing === true && way[0][0] < 0;
/** Where the tail lies on the flank it has streaks of its own. */
const cut = (inside: (u: number, v: number) => boolean, band: Band): Band[] => {
  if (band.isRing) return [band];
  const end = band.way.findIndex(([u, v]) => inside(u, v));
  if (end < 0) return [band];
  if (end < 3) return [];
  const [u, v] = band.way[end - 1];
  return [{ ...band, way: [...band.way.slice(0, end - 1), [u, v, 0.04]] }];
};
const shade = (way: Band["way"], by = 0.75, soft = 0.2): Band => ({
  way,
  isShade: true,
  soft,
  by,
});
const ALONG: Band["way"] = [
  [7, 2.7, 0.32],
  [12, 2.8, 0.32],
  [15.5, 3.05, 0.32],
  [17.2, 3.4, 0.15],
];
const STREAKS_DRAWN = {
  cheek: await streaks([...SUNK, lower(BEHIND)], [-18, -4, 24, 17.5]),
  across: await streaks(
    [
      ...SUNK.filter((band) => !isTip(band)).flatMap((band) =>
        cut((u, v) => u < 0 && v < 2.6, band),
      ),
      shade(
        [
          [-3.1, -1.4, 0.5],
          [-3.1, 1.2, 0.6],
          [-2.2, 2.7, 0.4],
        ],
        0.4,
        0.4,
      ),
      shade([
        [-2.1, -1.4, 0.25],
        [-2.3, 0.4, 0.32],
        [-1.6, 1.7, 0.34],
        [-0.4, 2.4, 0.33],
        [1, 2.65, 0.32],
        ...ALONG,
      ]),
    ],
    [-18, -4, 24, 17.5],
  ),
};

const DRAWN = {
  cheek: await page(PAWS.cheek.drawing, [-18, -4, -2, 9], 40),
  across: await page(PAWS.across.drawing, [-18, -4, -2, 9], 40),
};

const TAIL: Figure["tail"] = LOAF.tail.map(([u, v, r]) => [
  u,
  v > 3 ? 3 + (v - 3) * 0.72 : v,
  r,
]);
const TAILS: Record<keyof typeof PAWS, Figure["tail"]> = {
  cheek: TAIL,
  // It ends before the leg, so that the two are not taken for one.
  across: [...TAIL.filter(([u]) => u > 2), [1, 0.3, 1.65], [-0.4, 0.45, 1.2]],
};
const figure = (paws: keyof typeof PAWS): Figure => ({
  body: [...BODY, ...(PAWS[paws].parts as Parts)],
  tail: TAILS[paws],
  paws: [],
  head: tipped(SEATED.head, 7, [-9.75, PAWS[paws].head, 2.4]),
  skull: SEATED.skull,
  ears: SEATED.ears,
});

/** Asleep like a loaf that has sunk, with its chin down. */
const BUILD: Build = {
  turn: -10,
  neck: [-8, 5, -2],
  wrist: [
    [-11, -0.4, 4.6],
    [-12.4, -0.7, 5],
  ],
  paw: [-14.6, -0.7, 5],
};

export function asleep(
  paws: keyof typeof PAWS = "cheek",
  dress: Dress = {},
): Model {
  const own = figure(paws);
  const cat = tabby(
    own,
    {
      stripes: [],
      streaks: STREAKS_DRAWN[paws],
      white: (u, v, tag) => {
        if (tag === "arm" && u < -11.7) return 2;
        // Under the leg that it lies on nothing white shows.
        if (tag === "arm" && paws !== "cheek") return -2;
        return tag === "chest" || tag === "neck" || (tag === "arm" && u < -5.5)
          ? Math.min(u + 13.4, -5 - u, 4 - v)
          : -2;
      },
      ground: (u, v, tag) => {
        if (tag === "tail") return 0.49 + 0.06 * smooth(16.5, 20.5, u);
        const down = sunk(along(BACK, u)) - v;
        return 0.565 - 0.07 * smooth(0, 9, down) - 0.05 * smooth(4, 1, v);
      },
    },
    {
      frame: [-21, -5, 24.5, 24.5],
      drawnFor: headOf(SEATED),
      bib: {
        drawn: DRAWN[paws],
        on: new Set(["chest", "neck", "body", "arm"]),
      },
      calm: SHUT_FACE,
      flow: (u, v, tag): Vec => {
        if (tag === "arm") return [0.1 * (u + 10), -1, 0.2];
        if (tag === "thigh") return [0.5, -0.9, 0.2];
        if (tag === "chest" || tag === "neck")
          return [0.06 * (u + 10), -1, 0.2];
        return [1, -0.5 - 0.03 * (14 - v), 0.1];
      },
    },
  );
  return wear(cat, own, BUILD, dress);
}
