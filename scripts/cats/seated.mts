import { THROAT } from "./face.mts";
import { type Figure, headOf, tipped } from "./figure.mts";
import { type Model, smooth } from "./groom.mts";
import { type Band, streaks } from "./pencil.mts";
import type { Vec } from "./solid.mts";
import { tabby } from "./tabby.mts";
import { type Build, type Dress, wear } from "./worn.mts";

/** Upright on its haunches, turned to our right, with its face to us. */
export const SEATED: Figure = {
  body: [
    {
      tag: "neck",
      from: [5.1, 34.2, -10.4],
      to: [3.58, 29.91, -9.66],
      r: [3.9, 4.4],
      melt: 3,
    },
    {
      tag: "body",
      from: [3.02, 29.02, -11.36],
      to: [1.49, 25.43, -13.23],
      r: [3.67, 5.73],
      melt: 4,
    },
    {
      tag: "body",
      from: [0.49, 25.89, -16.57],
      to: [-2.2, 20.59, -15.28],
      r: [5.06, 7.4],
      melt: 4,
    },
    {
      tag: "body",
      from: [-2.42, 21.66, -15.63],
      to: [-4.22, 13.98, -13.46],
      r: [7.17, 7.15],
      melt: 4,
    },
    {
      tag: "body",
      from: [-3.93, 16.28, -14.19],
      to: [-5.63, 5.99, -12.52],
      r: [7.65, 7.6],
      melt: 4,
    },
    {
      tag: "chest",
      from: [7, 31.2, -9],
      to: [6.46, 25.58, -8.3],
      r: [3.1, 3.5],
      melt: 3,
    },
    {
      tag: "chest",
      from: [7.17, 27.84, -7.93],
      to: [6.1, 20.34, -8.34],
      r: [3.23, 2.76],
      melt: 3,
    },
    {
      tag: "chest",
      at: [3.62, 23.08, -9.78],
      radii: [5.06, 7.79, 5.35],
      melt: 3,
    },
    {
      tag: "body",
      at: [2.6, 11.75, -14.2],
      radii: [4.4, 5.03, 4.6],
      melt: 3,
    },
    {
      tag: "arm",
      at: [0.87, 20.99, -9.53],
      radii: [2.88, 5.49, 3.74],
      melt: 3,
      turn: [0, 0, -11.25],
    },
    {
      tag: "arm",
      from: [2.57, 20.32, -7.35],
      to: [1.09, 15.69, -7.64],
      r: [3, 2.5],
      melt: 2.2,
    },
    {
      tag: "arm",
      from: [1.45, 17.21, -7.42],
      to: [2.95, 9.79, -5.33],
      r: [2.94, 1.7],
      melt: 1.4,
    },
    {
      tag: "arm",
      from: [2.92, 10.61, -5.71],
      to: [4.02, 5.23, -4.74],
      r: [1.95, 1.84],
      melt: 1,
    },
    {
      tag: "arm",
      from: [6.33, 18.14, -8.26],
      to: [6.17, 9.74, -8.88],
      r: [2, 1.38],
      melt: 1.4,
    },
    {
      tag: "arm",
      from: [6.18, 10.52, -8.69],
      to: [6.58, 2.85, -9.01],
      r: [1.32, 1.4],
      melt: 1,
    },
    {
      tag: "thigh",
      at: [-4.09, 9.46, -8.88],
      radii: [7.85, 8.03, 5.56],
      melt: 0.9,
      turn: [0, 0, 6.11],
    },
    {
      tag: "thigh",
      from: [-4.92, 13.44, -8.33],
      to: [2.05, 7.79, -8.36],
      r: [4.76, 3.39],
      melt: 0.9,
    },
    {
      tag: "hock",
      from: [-4.5, 2.5, -4.3],
      to: [-0.4, 2.75, -3.4],
      r: [1.45, 1.6],
      melt: 0.9,
    },
    {
      tag: "thigh",
      at: [-3.2, 13.39, -7.41],
      radii: [4.28, 4.62, 2.65],
      turn: [0, 0, -20],
      melt: 0.9,
    },
    { tag: "body", at: [-0.83, 12.99, -11.5], radii: [3, 4.5, 3], melt: 1.5 },
    {
      tag: "arm",
      at: [2.3, 18.27, -7],
      radii: [3.43, 2.99, 1.53],
      turn: [0, 0, -15],
      melt: 1.6,
    },
    { tag: "thigh", at: [-5, 5.6, -8.4], radii: [5.6, 3, 4], melt: 1.4 },
    // Between the hind paw and the tail, so that no sill is seen through it.
    {
      tag: "hock",
      from: [-2.8, 1.6, -2.6],
      to: [1.1, 1.5, -2.5],
      r: [0.8, 0.8],
      melt: 0.4,
    },
    {
      tag: "thigh",
      from: [-7.2, 2, -3],
      to: [-4.6, 1.9, -3],
      r: [0.8, 0.8],
      melt: 0.5,
    },
    // Its back runs out into the tail.
    {
      tag: "body",
      from: [-7.6, 8.6, -12.4],
      to: [-10.8, 6.2, -10.8],
      r: [5, 2.8],
      melt: 3,
    },
    {
      tag: "body",
      from: [-10.8, 6.2, -10.8],
      to: [-12.7, 4.2, -8],
      r: [2.7, 1.5],
      melt: 2.2,
    },
  ],
  tail: [
    [-12.95, 3.7, 1.72],
    [-12.3, 2.2, 1.76],
    [-10.04, 1.0, 1.65],
    [-7.55, 0.29, 1.6],
    [-4.52, -0.32, 1.46],
    [-0.95, -0.54, 1.25],
    [2.4, -0.31, 0.98],
    [3.35, -0.31, 0.62],
  ],
  paws: [
    { at: [5.3, 3.26], r: 1.86, way: [0.2, 1] },
    { at: [8.18, 3.69], r: 1.54, way: [1.24, 1] },
    { at: [0.25, 3.13], r: 1.82, way: [1.23, 0.42] },
  ],
  head: {
    at: [5.87, 38.27, -5.5],
    nose: [0.05, 0.24, 1],
    crown: [-0.06, 1, 0],
  },
  skull: [
    // Two halves of the braincase, so that the crown is flat between the ears.
    {
      tag: "head",
      at: [1.5, 1.2, -1.4],
      radii: [2.95, 3.2, 4.7],
      melt: 2.2,
      isPair: true,
    },
    { tag: "head", at: [0, 1.35, 1.3], radii: [3.1, 2.2, 2.4], melt: 1.8 },
    {
      tag: "head",
      at: [3.55, 1.2, -1.3],
      radii: [1.4, 2.1, 2],
      melt: 1.6,
      isPair: true,
    },
    // Widest at the cheekbones, and from there a wedge down to the chin.
    {
      tag: "cheek",
      at: [2.95, -0.65, 0.1],
      radii: [2.25, 1.95, 2.9],
      melt: 1.7,
      isPair: true,
    },
    {
      tag: "cheek",
      from: [2.35, -2.1, -0.2],
      to: [0.95, -4.25, 3.7],
      r: [1.75, 1.05],
      melt: 1.4,
      isPair: true,
    },
    {
      tag: "bridge",
      from: [0, 0.6, 3.45],
      to: [0, -2.05, 5.5],
      r: [1.02, 0.74],
      melt: 0.8,
    },
    {
      tag: "eye",
      at: [2.36, -0.14, 2.95],
      radii: [1.35, 1.12, 1.05],
      melt: 0.9,
      isPair: true,
    },
    { tag: "muzzle", at: [0, -2.95, 4], radii: [1.65, 1.4, 2.05], melt: 1.3 },
    {
      tag: "muzzle",
      at: [0.84, -3.4, 4.95],
      radii: [1.03, 0.78, 1.1],
      melt: 0.5,
      isPair: true,
    },
    {
      tag: "muzzle",
      from: [1.3, -3.05, 4.2],
      to: [2.6, -1.9, 2.2],
      r: [0.9, 1.35],
      melt: 1.4,
      isPair: true,
    },
    { tag: "nose", at: [0, -2.72, 5.8], radii: [0.7, 0.36, 0.46], melt: 0.3 },
    { tag: "nose", at: [0, -3.05, 5.78], radii: [0.36, 0.38, 0.38], melt: 0.3 },
    { tag: "chin", at: [0, -4.4, 4.2], radii: [1.5, 0.75, 1.1], melt: 1 },
    // Fur hides where the ears come out of the head.
    {
      tag: "tuft",
      at: [2.95, 3.15, -0.35],
      radii: [1.25, 0.8, 0.9],
      melt: 0.9,
      isPair: true,
    },
  ],
  ears: [
    {
      root: [-3.5, 2.7, -1.3],
      up: [-0.38, 1, -0.1],
      open: [-0.4, 0.1, 1],
      tall: 6.2,
      wide: 4.7,
    },
    {
      root: [3.35, 2.75, -1.3],
      up: [0.34, 1, -0.1],
      open: [0.4, 0.1, 1],
      tall: 6.2,
      wide: 4.7,
    },
  ],
};

/** Its streaks, as they are seen: right, up and half as wide, in centimetres. */
const STREAKS: Band[] = [
  {
    way: [
      [-1.5, 30.8, 0.45],
      [-2.2, 29, 1.15],
      [-2.35, 27, 1.05],
      [-2.6, 24.5, 0.95],
      [-2.4, 22, 0.75],
      [-1.95, 20, 0.55],
      [-1.7, 18, 0.4],
      [-1.3, 16.2, 0.32],
      [-0.5, 14.4, 0.25],
      [0.2, 12.6, 0.05],
    ],
    tone: 0.69,
  },
  {
    way: [
      [-1.9, 30.3, 0.5],
      [-3.1, 28.9, 0.85],
      [-3.9, 27.8, 0.5],
      [-4.45, 26.5, 0.04],
    ],
  },
  {
    way: [
      [-5.2, 28.1, 0.05],
      [-6.4, 26.9, 0.72],
      [-6.9, 25.2, 0.9],
      [-6.5, 23.4, 0.72],
      [-5.4, 21.8, 0.55],
      [-4.3, 20.8, 0.32],
      [-3.6, 20.2, 0.04],
    ],
  },
  {
    way: [
      [-8.6, 26.4, 0.1],
      [-10.1, 24.4, 0.55],
      [-11.2, 22.4, 1.05],
      [-10.2, 21.3, 1.2],
      [-8, 20.95, 0.92],
      [-5.8, 20.1, 0.8],
      [-4, 18.8, 0.66],
      [-2.8, 17.4, 0.44],
      [-2, 16, 0.05],
    ],
  },
  {
    way: [
      [-13.2, 16.3, 0.8],
      [-11.6, 17.2, 0.72],
      [-9.5, 17.9, 0.52],
      [-7.4, 17.8, 0.58],
      [-5.2, 17.2, 0.48],
      [-3.4, 16.3, 0.28],
      [-2.1, 15.7, 0.04],
    ],
  },
  {
    way: [
      [-13.4, 13.2, 0.8],
      [-12.4, 14.9, 0.8],
      [-10.8, 15.5, 0.42],
      [-9.2, 15.5, 0.04],
    ],
  },
  {
    way: [
      [-10.1, 12.9, 0.04],
      [-8.3, 13.6, 0.46],
      [-6.2, 13.5, 0.6],
      [-4.2, 12.9, 0.6],
      [-2.6, 12, 0.54],
      [-1.2, 10.8, 0.46],
      [-0.1, 9.6, 0.3],
      [0.5, 8.7, 0.04],
    ],
  },
  {
    way: [
      [-13.4, 8.6, 0.9],
      [-12.2, 10.5, 0.8],
      [-10.6, 11.2, 0.52],
      [-9, 11.4, 0.34],
      [-7.1, 11.2, 0.04],
    ],
  },
  {
    way: [
      [-12.5, 5.8, 0.9],
      [-11.2, 7.4, 0.95],
      [-9.3, 8.3, 0.68],
      [-7.2, 8.8, 0.58],
      [-5.5, 8.9, 0.42],
      [-4.4, 9.1, 0.04],
    ],
    tone: 0.68,
  },
  {
    way: [
      [-10.9, 3.7, 0.3],
      [-9.6, 4.2, 0.58],
      [-8, 5, 0.66],
      [-6.4, 5.9, 0.55],
      [-5.2, 6.7, 0.3],
      [-4.7, 6.95, 0.04],
    ],
    tone: 0.7,
  },
  {
    way: [
      [-0.5, 30.5, 0.08],
      [0.3, 29.4, 0.42],
      [1.6, 28.6, 0.5],
      [3, 27.9, 0.54],
      [4.6, 27.1, 0.3],
    ],
  },
  {
    way: [
      [-0.9, 27, 0.7],
      [0.3, 26.5, 0.42],
      [1.4, 26.5, 0.04],
    ],
    tone: 0.63,
    by: 0.8,
  },
  {
    way: [
      [1, 24.95, 0.04],
      [2.3, 24.4, 0.42],
      [3.6, 24.2, 0.44],
      [5, 24.3, 0.34],
      [5.45, 24.7, 0.04],
    ],
  },
  {
    way: [
      [-1.65, 19.8, 0.2],
      [-0.9, 21.5, 0.52],
      [0.4, 22.3, 0.52],
      [2.2, 22.3, 0.44],
      [4, 22, 0.4],
      [4.8, 21.5, 0.28],
      [5.15, 20.85, 0.04],
    ],
  },
  {
    way: [
      [-1.7, 17.9, 0.05],
      [-0.7, 18.7, 0.34],
      [0.8, 19, 0.48],
      [2.3, 19.3, 0.56],
      [3.3, 19, 0.44],
      [4, 18.3, 0.28],
      [4.25, 17.5, 0.04],
    ],
  },
  {
    way: [
      [-1.15, 16.1, 0.08],
      [0, 15.9, 0.48],
      [1.2, 15.7, 0.6],
      [2.2, 15.6, 0.48],
      [2.8, 15.5, 0.06],
    ],
  },
  {
    way: [
      [-0.3, 13, 0.4],
      [1, 12.7, 0.58],
      [2.3, 12.8, 0.62],
      [3.4, 13.3, 0.56],
      [4.5, 13.6, 0.3],
    ],
  },
  {
    way: [
      [0.8, 9.4, 0.4],
      [2.2, 8.8, 0.52],
      [3.2, 9, 0.48],
      [3.9, 9.5, 0.34],
      [4.35, 10.1, 0.04],
    ],
  },
  {
    way: [
      [2, 6, 0.15],
      [3.6, 5.8, 0.32],
      [4.6, 6.2, 0.32],
      [5.3, 6.8, 0.05],
    ],
    tone: 0.64,
    by: 0.9,
  },
  {
    way: [
      [6.4, 17.4, 0.2],
      [7.4, 18.4, 0.46],
      [8.9, 19.6, 0.4],
    ],
  },
  {
    way: [
      [4.4, 13.1, 0.4],
      [5.8, 13.7, 0.6],
      [7, 14.4, 0.56],
      [8.4, 14.7, 0.4],
    ],
  },
  {
    way: [
      [5, 9.5, 0.3],
      [6.4, 9.9, 0.42],
      [7.2, 9.5, 0.38],
      [7.9, 9, 0.15],
    ],
  },
  {
    way: [
      [6.9, 11.5, 0.1],
      [7.5, 11.2, 0.22],
      [8.2, 10.8, 0.1],
    ],
    tone: 0.62,
    by: 0.8,
  },
  {
    way: [
      [-15.2, 5, 0.2],
      [-13.6, 5.3, 0.42],
      [-12.2, 5.1, 0.05],
    ],
  },
  {
    way: [
      [-15.6, 1.9, 0.5],
      [-14, 3.2, 0.6],
      [-12.4, 3.7, 0.42],
      [-10.8, 3.4, 0.05],
    ],
  },
  {
    way: [
      [-14.6, 0.6, 0.3],
      [-13.6, -0.2, 0.4],
      [-13, -1.4, 0.3],
    ],
  },
  {
    way: [
      [-9.6, 2.9, 0.75],
      [-10.9, 1.2, 0.9],
      [-11.5, -0.4, 0.85],
      [-11, -2.2, 0.7],
    ],
    isRing: true,
  },
  {
    way: [
      [-6.6, 2.3, 0.7],
      [-7.4, 0.8, 0.85],
      [-7.7, -0.8, 0.85],
      [-7.2, -2.6, 0.75],
    ],
    isRing: true,
  },
  {
    way: [
      [-2.6, 1.8, 0.7],
      [-3.4, 0.4, 0.85],
      [-3.7, -1, 0.85],
      [-3.2, -2.8, 0.75],
    ],
    isRing: true,
  },
  {
    way: [
      [0.7, 1.4, 0.6],
      [0.2, 0.2, 0.72],
      [0, -1, 0.72],
      [0.4, -2.6, 0.6],
    ],
    isRing: true,
  },
  {
    way: [
      [3.1, 0.9, 0.3],
      [3.4, -0.3, 0.5],
      [3.6, -1.5, 0.3],
    ],
    tone: 0.62,
    by: 0.8,
  },
  // Between the toes of its hind paw.
  {
    way: [
      [-0.6, 3.4, 0.04],
      [0.2, 2.9, 0.1],
      [0.5, 2.2, 0.12],
      [0.2, 1.7, 0.05],
    ],
    isShade: true,
  },
  {
    way: [
      [0.9, 4, 0.04],
      [1.6, 3.4, 0.1],
      [1.9, 2.6, 0.12],
      [1.7, 2, 0.05],
    ],
    isShade: true,
  },
];

const STREAKS_DRAWN = await streaks(STREAKS, [-18, -4, 14, 34]);

export const along = (line: [number, number][], v: number) => {
  let i = 1;
  while (i < line.length - 1 && line[i][1] > v) i++;
  const [[a, p], [b, q]] = [line[i - 1], line[i]];
  return a + (b - a) * Math.min(1, Math.max(0, (v - p) / (q - p)));
};
/** The line of the back, from the nape to the rump. */
export const BACK: [number, number][] = [
  [0, 33],
  [-1.8, 30.6],
  [-5.6, 28.5],
  [-8.4, 25.8],
  [-10.6, 22.4],
  [-12, 18.6],
  [-12.6, 14],
  [-12.7, 8],
];
/** The edges of the white from the throat down to between the legs. */
export const LEFT: [number, number][] = [
  [2.2, 33],
  [3.6, 30.5],
  [5.2, 27.6],
  [6.2, 24.6],
  [6.3, 21.5],
  [5.7, 18.5],
  [5.6, 16],
];
export const RIGHT: [number, number][] = [
  [12.4, 33],
  [11.9, 28],
  [10.4, 24.4],
  [8.5, 21.4],
  [7.2, 18.4],
  [6.4, 16],
];

const BUILD: Build = {
  turn: 32,
  neck: [4.7, 32, -10],
  wrist: [
    [3.7, 7.4, -5.1],
    [4.1, 5, -4.7],
  ],
  paw: [8.4, 3.7, -5],
};

/** The parts that its bib is drawn on, when the head leans and it does not. */
const CHEST: ReadonlySet<string> = new Set([
  "chest",
  "neck",
  "body",
  "arm",
  "thigh",
]);

/** `tilt` in degrees: how far it holds its head to our left. */
export function seated(dress: Dress = {}, tilt = 0): Model {
  // The head leans on the neck, with its face still to us.
  const [u, v, z] = SEATED.head.at;
  const [x, y] = [u - 4.6, v - 32.5];
  const a = (-tilt * Math.PI) / 180;
  const figure: Figure = tilt
    ? {
        ...SEATED,
        head: tipped(SEATED.head, -tilt, [
          4.6 + x * Math.cos(a) - y * Math.sin(a),
          32.5 + x * Math.sin(a) + y * Math.cos(a),
          z,
        ]),
      }
    : SEATED;
  const cat = tabby(
    figure,
    {
      stripes: [],
      streaks: STREAKS_DRAWN,
      ground: (u, v, tag) => {
        // Where it begins it is as dark as the back.
        if (tag === "tail")
          return 0.49 + 0.06 * smooth(-10.5, -12.8, u) * smooth(1.4, 3.4, v);
        const from = u - along(BACK, v);
        if (tag === "arm") return 0.51 - 0.04 * smooth(12, 4, v);
        // Dark down the back, and paler toward the chest and the belly.
        const back = 0.565 - 0.07 * smooth(0, 10.5, from);
        return back - 0.07 * smooth(9, 4, v) * smooth(3, 8, from);
      },
      white: (u, v, tag) => {
        if (tag === "hock" || tag === "paw" || tag === "toe") return 2;
        if (tag === "tail") return -2;
        if (tag === "arm" && v < 8) return u > 6.2 ? 5.7 - v : 4.9 - v;
        // The belly shows pale between the legs.
        if (tag === "thigh" || (tag === "body" && v < 12))
          return Math.min(u - 0.2 + (v - 6) * 0.35, 9.4 - v);
        // A little inside the bib that is drawn over it.
        return Math.min(u - along(LEFT, v), along(RIGHT, v) - u, v - 16) - 0.9;
      },
    },
    {
      frame: [-19, -4, 19, 60],
      flow: (u, v, tag): Vec => {
        if (tag === "arm") return [0.12, -1, 0.1];
        if (tag === "hock") return [1, -0.1, 0.3];
        if (tag === "thigh") return [0.35 + 0.05 * (12 - v), -0.75, 0.3];
        if (tag === "chest" || tag === "neck")
          return [0.04 * (u - 6), -1, 0.15];
        // Down the back and a little toward the belly.
        return [-0.25 + 0.05 * (u + 4), -1, 0.1];
      },
      ...(tilt && {
        drawnFor: headOf(SEATED),
        bib: { drawn: THROAT, on: CHEST },
      }),
    },
  );
  return wear(cat, figure, BUILD, dress);
}
