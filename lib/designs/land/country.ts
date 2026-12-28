import type { Cover } from "@/lib/terrain/climate";
import type { Scene } from "@/lib/terrain/terrain";
import { ease } from "../noise";
import { clamp } from "../svg";
import { hash, noise2, type Rgb } from "./canvas";
import { growthOf, isWooded } from "./growth";
import type { Ground } from "./relief";

/** What a place and its weather do to the land. */
export interface Look {
  scene: Scene;
  /** Makes one place differ from the next. */
  seed: number;
  /** How thick the air is: 0 clear, 1 fog. */
  haze: number;
  /** How much snow lies about, from 0 to 1. */
  white: number;
  hasSnow: boolean;
  /** What grows there, and the kind of tree. */
  cover: Cover;
  trees: "broad" | "fir";
  isWarm: boolean;
  /** Left and right swapped, so that not every place has the same view. */
  isMirrored: boolean;
}

/** Layers of noise around 0, without what is too fine to see from here. */
function rough(
  x: number,
  z: number,
  seed: number,
  layers: number,
  fine: number,
) {
  let [sum, size, wave] = [0, 0.5, 1];
  for (let i = 0; i < layers; i++) {
    const seen = clamp(wave / (fine * 2.2) - 0.5, 0, 1);
    if (seen === 0) break;
    sum += (noise2(x / wave, z / wave, seed + i) - 0.5) * size * seen;
    size *= 0.5;
    wave *= 0.48;
  }
  return sum;
}

/** Sharp crests with valleys between them, as ice and water leave rock. */
function crags(
  x: number,
  z: number,
  seed: number,
  layers: number,
  fine: number,
) {
  let [sum, size, wave, weight] = [0, 0.56, 1, 1];
  for (let i = 0; i < layers; i++) {
    const seen = clamp(wave / (fine * 2.2) - 0.5, 0, 1);
    if (seen === 0) break;
    const bent = 1 - Math.abs(2 * noise2(x / wave, z / wave, seed + i * 7) - 1);
    const crest = bent * bent * weight;
    sum += crest * size * seen;
    weight = clamp(crest * 1.7, 0, 1);
    size *= 0.5;
    wave *= 0.47;
  }
  return sum;
}

const paint = (into: Rgb, color: Rgb, amount = 1) => {
  for (let i = 0; i < 3; i++) into[i] += (color[i] - into[i]) * amount;
};
const SNOW: Rgb = [246, 249, 255];

type Points = [x: number, up: number][];

/** A smooth line through points, looked up by its place across the screen. */
export function curve(
  points: Points,
  isMirrored = false,
): (x: number) => number {
  const all: Points = isMirrored
    ? points.map(([x, up]): [number, number] => [1000 - x, up]).reverse()
    : points;
  const at = (i: number) => all[clamp(i, 0, all.length - 1)];
  const values = Float32Array.from({ length: 401 }, (_, k) => {
    const x = k * 5 - 500;
    if (x <= all[0][0]) return all[0][1];
    if (x >= all[all.length - 1][0]) return all[all.length - 1][1];
    const next = all.findIndex(([place]) => place > x);
    const [[x0, a], [x1, b], [x2, c], [x3, d]] = [-2, -1, 0, 1].map((i) =>
      at(next + i),
    );
    const t = (x - x1) / (x2 - x1);
    const lean = (x2 - x1) * 0.9;
    const from = x2 > x0 ? ((c - a) / (x2 - x0)) * lean : 0;
    const to = x3 > x1 ? ((d - b) / (x3 - x1)) * lean : 0;
    const [t2, t3] = [t * t, t * t * t];
    return (
      (2 * t3 - 3 * t2 + 1) * b +
      (t3 - 2 * t2 + t) * from +
      (3 * t2 - 2 * t3) * c +
      (t3 - t2) * to
    );
  });
  return (x) => {
    const place = clamp((x + 500) / 5, 0, 399.99);
    const i = Math.floor(place);
    return values[i] + (values[i + 1] - values[i]) * (place - i);
  };
}

/** One long hill, given by the line its top makes on the screen. */
interface Fold {
  z: number;
  /** How far it reaches toward us and away. */
  front: number;
  back: number;
  /** Units above the horizon. */
  top: (x: number) => number;
}

function foldedHeight(
  folds: Fold[],
  { eye, zoom, wide }: Pick<Ground, "eye" | "zoom" | "wide">,
  x: number,
  z: number,
): number {
  let height = 0;
  for (const fold of folds) {
    const t = (z - fold.z) / (z < fold.z ? fold.front : fold.back);
    if (t <= -1 || t >= 1) continue;
    const top = eye + (fold.top(500 + (x / fold.z) * wide) * fold.z) / zoom;
    const round = 1 - t * t;
    height = Math.max(height, top * round * Math.sqrt(round));
  }
  return height;
}

/** One uneven massif, a low pass beside it, and a farther range beyond that. */
export function mountains(look: Look): Ground {
  const { seed, haze, white, hasSnow, isMirrored } = look;
  const growth = growthOf(look);
  const spin = hash(seed, 3, 1) * 40;
  const snowline = hasSnow ? 1.5 : 99;
  const eye = 0.42;
  const wide = 520;
  // How high the main range may reach across the screen: a pass, not a wall.
  const reach = curve(
    [
      [0, 0.62],
      [150, 0.8],
      [330, 1.22],
      [470, 0.86],
      [590, 0.42],
      [720, 0.7],
      [850, 0.8],
      [1000, 0.55],
    ],
    isMirrored,
  );
  return {
    near: 2.4,
    far: 44,
    eye,
    zoom: 640,
    wide,
    trees:
      // Dry mountains are bare: what rain there is runs off.
      growth.trees > 0.2
        ? {
            kind: look.trees,
            size: 0.075,
            grow: (x, z, h) =>
              ease(
                1.25,
                0.8,
                h + 0.7 * (noise2(x * 1.3, z * 1.3, seed + 90) - 0.5),
              ) *
              ease(
                0.24 + 0.5 * (1 - growth.trees),
                0.42 + 0.5 * (1 - growth.trees),
                noise2(x * 2.6 + spin, z * 2.2, seed + 91),
              ),
            until: 9.5,
            gap: 0.032,
          }
        : undefined,
    height(x, z, fine) {
      const main = ease(9, 16, z) * (1 - ease(20, 26, z));
      const beyond = ease(24, 32, z);
      const foot = 0.3 + 0.7 * ease(2.6, 7, z);
      let h =
        foot * (0.6 * crags(x / 5.2 + spin, z / 4.4, seed, 5, fine / 5) + 0.1) -
        0.08;
      const range = main * 4.5 * reach(500 + (x / z) * wide) + beyond * 3.6;
      if (range > 0)
        h +=
          range *
          crags(x / 10.5 + spin, z / 9.5 + 3.3, seed + 50, 6, fine / 10);
      return h;
    },
    color(x, z, h, slope, into) {
      const grain = noise2(x * 1.3, z * 1.3, seed + 90) - 0.5;
      paint(into, growth.rock);
      paint(into, growth.low, ease(1.4, 0.75, h + grain * 0.5));
      if (!isWooded(look.cover))
        paint(into, growth.dry, ease(0.05, 0.35, grain) * 0.4);
      const lies = ease(
        snowline - 0.35,
        snowline + 0.35,
        h + grain * 0.8 - slope * 0.34,
      );
      const snow = Math.max(lies, white * ease(1.7, 0.5, slope));
      paint(into, SNOW, snow);
    },
    haze: (z, h) =>
      1 -
      Math.exp(
        -(z / 44) * (0.72 + 5 * haze) * (1 - 0.08 * h) -
          haze * 1.3 * Math.exp(-Math.max(0, h) * 2.2) * ease(2, 9, z),
      ),
  };
}

/** Long wooded shoulders that cross each other, with a meadow in the light. */
export function hills(look: Look): Ground {
  const { seed, haze, white, isWarm, isMirrored } = look;
  const growth = growthOf(look);
  const isOpen = !isWooded(look.cover);
  // Without roots to hold it, the rain cuts the ground into gullies.
  const gullies = look.cover === "bare" ? 0.2 : 0.09;
  const shift = hash(seed, 4, 5) * 30;
  const frame = { eye: 0.2, zoom: 560, wide: 520 };
  const line = (i: number, ...points: Points) =>
    curve(
      points.map(([x, up]) => [x, up * (0.88 + 0.24 * hash(seed, 7 + i, 5))]),
      isMirrored,
    );
  const folds: Fold[] = [
    {
      z: 8,
      front: 3.4,
      back: 3,
      top: line(
        1,
        [0, 26],
        [180, 40],
        [400, 20],
        [630, 58],
        [800, 36],
        [1000, 30],
      ),
    },
    {
      z: 3.8,
      front: 1.7,
      back: 1.5,
      top: line(2, [0, 60], [300, 30], [560, 12], [760, 36], [1000, 60]),
    },
    {
      z: 1.75,
      front: 0.85,
      back: 0.9,
      top: line(
        3,
        [-60, 70],
        [100, 84],
        [235, 102],
        [350, 82],
        [470, 44],
        [600, 6],
        [720, -20],
        [1000, -60],
      ),
    },
    {
      z: 0.95,
      front: 0.42,
      back: 0.5,
      top: line(
        4,
        [0, -120],
        [390, -56],
        [560, -22],
        [720, 14],
        [880, 52],
        [1000, 70],
      ),
    },
  ];
  // One open slope on the shoulder, and small clearings everywhere else.
  const wood = (x: number, z: number) => {
    const at = 500 + (x / z) * frame.wide;
    const across = isMirrored ? 1000 - at : at;
    const isShoulder = z > 1.12 && z < 2.05;
    const wander =
      noise2(x * 5 + shift, z * 5, seed + 31) * 0.6 +
      noise2(x * 14 + shift, z * 12, seed + 34) * 0.4 -
      0.5;
    const open = isShoulder
      ? 1 -
        ((across + wander * 110 - 395) / 122) ** 2 -
        ((z + wander * 0.4 - 1.52) / 0.36) ** 2
      : 0;
    const grown = noise2(x * 1.9 + shift, z * 1.5, seed + 30) + wander * 0.22;
    // Single trees and small clumps stand out in the open.
    const rare = isOpen ? 0.2 * (0.55 - growth.trees) : 0;
    const clump = ease(
      0.79 + rare,
      0.82 + rare,
      noise2(x * 10 + shift, z * 8, seed + 32),
    );
    if (isOpen) return growth.trees && clump;
    return Math.max(
      Math.min(ease(0.36, 0.5, grown + 0.1), 1 - ease(-0.45, 0.2, open)),
      clump,
    );
  };
  return {
    near: 0.55,
    far: 13,
    trees: growth.trees
      ? {
          kind: look.trees,
          size: 0.036,
          grow: wood,
          until: 4.6,
          gap: 0.017,
        }
      : undefined,
    ...frame,
    height(x, z, fine) {
      return (
        foldedHeight(folds, frame, x, z) +
        gullies * z * rough(x / (0.55 * z) + shift, z / 0.8, seed, 3, fine / z)
      );
    },
    color(x, z, _h, slope, into) {
      const patch = noise2(x * 1.6 + shift, z * 2.4, seed + 60);
      const fine = noise2(x * 9 + shift, z * 7, seed + 61);
      paint(into, growth.grass);
      paint(into, growth.dry, ease(0.42, 0.62, patch) * 0.75);
      paint(into, growth.tint, fine * 0.4);
      if (isOpen) paint(into, growth.rock, ease(0.45, 1.1, slope) * 0.7);
      const trees = wood(x, z);
      paint(
        into,
        isWarm ? [54, 90, 46] : [56, 80, 52],
        trees * (isOpen ? 0.4 : 0.95),
      );
      const snow = white * (0.94 - 0.2 * trees) * ease(1.6, 0.3, slope);
      paint(into, SNOW, snow);
    },
    haze: (z, h) =>
      1 -
      Math.exp(
        -(z / 13) * (2 + 5.5 * haze) -
          haze * 1.1 * Math.exp(-h * 5) * ease(0.8, 3, z),
      ),
  };
}

/** One great dune whose edge winds down toward us, and an empty distance. */
export function desert({ seed, haze, white, isMirrored }: Look): Ground {
  const side = isMirrored ? -1 : 1;
  const shift = hash(seed, 1, 9) * 30;
  const frame = { eye: 0.15, zoom: 560, wide: 520 };
  const { eye, zoom, wide } = frame;
  // Its edge as it comes toward us: where it is across, and how high it looks.
  const crest: [z: number, x: number, up: number][] = [
    [3.2, 560, 4],
    [2.5, 486, 22],
    [2.0, 408, 62],
    [1.65, 346, 90],
    [1.35, 306, 72],
    [1.12, 300, 42],
    [0.93, 342, 14],
    [0.76, 428, -14],
    [0.62, 532, -44],
    [0.5, 640, -86],
    [0.4, 700, -130],
  ];
  const last = crest.length - 1;
  const point = (i: number) => crest[clamp(i, 0, last)];
  const edge = (z: number): [number, number] => {
    const next = clamp(
      crest.findIndex(([place]) => place < z),
      1,
      last,
    );
    const [a, b, c, d] = [-2, -1, 0, 1].map((i) => point(next + i));
    const t = clamp((b[0] - z) / (b[0] - c[0]), 0, 1);
    // Catmull and Rom's curve, which passes through every point.
    const at = (i: 1 | 2) =>
      0.5 *
      (2 * b[i] +
        (c[i] - a[i]) * t +
        (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t +
        (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t);
    return [at(1), at(2)];
  };
  const swell: Fold[] = [
    {
      z: 5.4,
      front: 2,
      back: 2.4,
      top: curve([
        [0, 9],
        [300, 4],
        [560, 6],
        [745, 40],
        [850, 20],
        [1000, 12],
      ]),
    },
    {
      z: 10,
      front: 3,
      back: 3,
      top: curve([
        [0, 14],
        [160, 18],
        [420, 9],
        [620, 12],
        [900, 20],
        [1000, 14],
      ]),
    },
    {
      z: 0.66,
      front: 0.26,
      back: 0.34,
      top: curve([
        [470, -150],
        [600, -92],
        [800, -50],
        [1000, -26],
        [1100, -18],
      ]),
    },
  ];
  return {
    near: 0.42,
    far: 16,
    steps: 172,
    ...frame,
    height(x0, z, fine) {
      const x = x0 * side;
      let h = foldedHeight(swell, frame, x, z);
      if (z < 3.2) {
        const [across, up] = edge(z);
        const off = x - ((across - 500) / wide) * z;
        const tall = Math.max(0, eye + (up * z) / zoom);
        // A long rounded climb on one side, a short steep fall on the other.
        const round = 0.014 * z;
        const t =
          off < 0
            ? -off / (0.66 * z + 0.2)
            : (Math.sqrt(off * off + round * round) - round) / (0.3 * z + 0.06);
        if (t < 1)
          h = Math.max(
            h,
            tall * (off < 0 ? 1 - ease(0, 1, t) ** 0.85 : (1 - t) ** 1.45),
          );
      }
      return (
        h + 0.012 * z * rough(x / (0.9 * z) + shift, z / 0.8, seed, 2, fine / z)
      );
    },
    color(x, z, _h, slope, into) {
      const patch = noise2(x * 1.4 + shift, z * 1.1, seed + 20);
      paint(into, [238, 188 + 8 * patch, 124 + 12 * patch]);
      paint(into, [206, 142, 90], ease(0.25, 0.8, slope) * 0.3);
      paint(into, SNOW, white * 0.9);
    },
    haze: (z) => 1 - Math.exp(-(z / 16) * (1.1 + 5 * haze)),
  };
}

/** Snow that never melts: long low drifts, and a few bare peaks far away. */
export function ice({ seed, haze, isMirrored }: Look): Ground {
  const shift = hash(seed, 2, 13) * 30;
  const frame = { eye: 0.16, zoom: 560, wide: 520 };
  const folds: Fold[] = [
    {
      z: 6,
      front: 2.6,
      back: 2.4,
      top: curve(
        [
          [0, 12],
          [260, 22],
          [520, 7],
          [760, 14],
          [1000, 28],
        ],
        isMirrored,
      ),
    },
    {
      z: 2.2,
      front: 1,
      back: 1,
      top: curve(
        [
          [0, -8],
          [220, 4],
          [480, -14],
          [760, -22],
          [1000, -10],
        ],
        isMirrored,
      ),
    },
    {
      z: 1.05,
      front: 0.42,
      back: 0.5,
      top: curve(
        [
          [0, -70],
          [360, -52],
          [640, -32],
          [860, -16],
          [1000, -12],
        ],
        isMirrored,
      ),
    },
  ];
  const peaks = curve(
    [
      [0, 0],
      [540, 0],
      [640, 0.8],
      [700, 0.35],
      [780, 1],
      [860, 0.3],
      [930, 0],
    ],
    isMirrored,
  );
  return {
    near: 0.5,
    far: 16,
    ...frame,
    height(x, z, fine) {
      let h = foldedHeight(folds, frame, x, z);
      // Wind cuts the drifts into long low steps.
      h += 0.05 * z * rough(x / (0.8 * z) + shift, z / 0.28, seed, 4, fine / z);
      const far = ease(9.5, 12, z) * (1 - ease(12.5, 15, z));
      if (far > 0)
        h +=
          far *
          2.6 *
          peaks(500 + (x / z) * frame.wide) *
          crags(x / 3.4 + shift, z / 4, seed + 9, 5, fine / 3.4);
      return h;
    },
    color(x, z, _h, slope, into) {
      paint(into, z > 9 ? [120, 122, 134] : SNOW);
      if (z > 9)
        paint(into, SNOW, ease(1.1, 0.45, slope + noise2(x, z, seed) * 0.4));
    },
    haze: (z) => 1 - Math.exp(-(z / 16) * (0.9 + 5 * haze)),
  };
}

/** Cliffs and rocks by the sea: the tops of folds, cut off steeply. */
export function shore(
  look: Look,
  {
    z,
    deep,
    top,
    turf,
  }: {
    /** How far off it is, and how far it reaches back. */
    z: number;
    deep: number;
    top: (x: number) => number;
    /** How much grass there is on top, from 0 to 1. */
    turf: number;
  },
): Ground {
  const { seed, haze, white } = look;
  const { rock: stone, grass: green } = growthOf(look);
  const isGreen = isWooded(look.cover);
  const frame = { eye: 0.07, zoom: 560, wide: 520 };
  const shift = hash(seed, 3, 17) * 30;
  const size = z * 0.075;
  const fold: Fold = { z, front: deep * 0.45, back: deep, top };
  return {
    near: z - deep * 0.45,
    far: z + deep,
    steps: 56,
    isShore: true,
    ...frame,
    height(x, at, fine) {
      const whole = foldedHeight([fold], frame, x, at);
      if (whole <= 0) return 0;
      // The sea has cut its foot away, so it stands up straight.
      const cut = Math.min(whole, whole * 2.6 - 0.02 * z);
      const rock = crags(x / size + shift, at / size, seed + 5, 5, fine / size);
      return cut <= 0 ? 0 : cut * (0.72 + 0.62 * rock);
    },
    color(x, at, _h, slope, into) {
      const bed = noise2(x / size + shift, at / size, seed + 8);
      const [r, g, b] = isGreen ? [164, 148, 134] : stone;
      paint(into, [r - 26 * bed, g - 24 * bed, b - 18 * bed]);
      const grass = turf * ease(1.5, 0.7, slope + bed * 0.5);
      paint(into, isGreen ? [124, 140, 82] : green, grass);
      paint(into, SNOW, white * ease(1.8, 0.5, slope));
    },
    haze: (at) => 1 - Math.exp(-(at / 12) * (0.8 + 5 * haze)),
  };
}
