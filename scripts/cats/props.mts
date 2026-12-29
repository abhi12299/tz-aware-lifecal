/** Small things that stand on the sill or are worn, in centimetres. */

import { noise3, smooth, type Thing } from "./groom.mts";
import { blend } from "./hats.mts";
import {
  type Axes,
  add,
  bone,
  box,
  cross,
  curveChain,
  dot,
  egg,
  lathe,
  length,
  moved,
  type Shape,
  Solid,
  scale,
  sheet,
  sub,
  unit,
  type Vec,
} from "./solid.mts";

const bare = { flow: [0, 1, 0] as Vec, long: 0 };
const seam = { melt: 0.065 };
const ball = (tag: string, at: Vec, r: Vec, axes?: Axes, melt = 0.08) =>
  egg(tag, at, r, bare, { ...(axes ? { axes } : {}), melt });
const rod = (tag: string, a: Vec, b: Vec, r: number, end = r) =>
  bone(tag, a, b, r, end, bare, seam);
const loop = (
  tag: string,
  r: number,
  y: number,
  t: number,
  middle: Vec = [0, 0, 0],
) =>
  lathe(
    tag,
    [
      [r, y - 0.025],
      [r, y + 0.025],
    ],
    2 * t,
    { middle, melt: 0.06 },
  );
const grit = ([x, y, z]: Vec, k: number) =>
  noise3(x * k, y * k, z * k, 42) - 0.5;
const tau = 2 * Math.PI;

/** A smooth way through some points [radius, height], for what was turned. */
function curved(line: [number, number][], steps = 4): [number, number][] {
  const at = (i: number) => line[Math.min(line.length - 1, Math.max(0, i))];
  const out: [number, number][] = [];
  for (let i = 0; i < line.length - 1; i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const on = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([on(0), on(1)]);
    }
  out.push(line[line.length - 1]);
  return out;
}

/** Lumps that show at the edge of a shape too, which `bump` does not do. */
const rough = (s: Shape, by: number, k: number): Shape => ({
  ...s,
  reach: s.reach + by,
  gap: (x, y, z) => (s.gap(x, y, z) - by * grit([x, y, z], k)) * 0.85,
});
/** Cut off flat where it lies on the wood. */
const lying = (s: Shape): Shape => ({
  ...s,
  gap: (x, y, z) => Math.max(s.gap(x, y, z), -y),
});
/** The larger of two, with a soft edge between them. */
const softly = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.max(a, b) + h * h * h * k * (1 / 6);
};
/** How far a place is from an outline, less than 0 inside. */
function within(outline: [number, number][]) {
  const flat = sheet("", outline, () => 0, 99);
  return (x: number, y: number) => flat.gap(x, y, 0);
}
/** Which way a shape faces at a place. */
function facing(s: Shape, [x, y, z]: Vec): Vec {
  const e = 0.02;
  const d = s.gap(x, y, z);
  return unit([
    s.gap(x + e, y, z) - d,
    s.gap(x, y + e, z) - d,
    s.gap(x, y, z + e) - d,
  ]);
}
/** Axes of something that is turned about its height and then leans back. */
function leaning(turn: number, back = 0, side = 0): Axes {
  const [a, b, c] = [turn, back, side].map((v) => (v * Math.PI) / 180);
  const right: Vec = [Math.cos(a), 0, -Math.sin(a)];
  const front: Vec = [Math.sin(a), 0, Math.cos(a)];
  const up = sub(scale([0, 1, 0], Math.cos(b)), scale(front, Math.sin(b)));
  const r = add(scale(right, Math.cos(c)), scale(up, Math.sin(c)));
  const u = sub(scale(up, Math.cos(c)), scale(right, Math.sin(c)));
  return [r, u, cross(r, u)];
}
/** The lights of the model, as worn.mts gives them, but for the flames. */
const LIGHTS: Vec[] = [
  [-0.86, 0.3, -0.42],
  [0.86, 0.3, -0.42],
  [0, 0.86, -0.5],
  [-0.42, 0.62, 0.68],
].map((l) => unit(l as Vec));
/**
 * What has a glow of its own takes next to no light from outside. This, as its
 * `bright`, gives it that light back by the way it faces.
 */
const fromOutside = (n: Vec) =>
  36 * Math.max(0, ...LIGHTS.map((l) => dot(n, l)));
/** A place as something that is turned sees it. */
const inAxes = (axes: Axes, at: Vec, p: Vec): Vec => {
  const d = sub(p, at);
  return [dot(d, axes[0]), dot(d, axes[1]), dot(d, axes[2])];
};

const EYE = unit([0, 0.13, 1]);
/**
 * What polished metal shows of the room, from 0 to 1: the window at its sides,
 * a dark room with a pale door and a lamp in front, and the wood from below.
 */
function mirrored(n: Vec): number {
  const [x, y, z] = sub(scale(n, 2 * dot(n, EYE)), EYE);
  const pane = smooth(0.1, -0.45, z);
  const front = smooth(0, 0.35, z);
  const door = smooth(0.22, 0.1, Math.abs(x + 0.52)) * front;
  const shine = smooth(0.13, 0.03, Math.abs(x - 0.6)) * front;
  const wood = smooth(-0.1, -0.75, y);
  const room = 0.2 + 0.24 * wood + 0.62 * door + 0.4 * shine;
  return Math.min(1, room + (0.92 - room) * pane);
}
type Metal = [dark: string, plain: string, light: string];
const BRASS: Metal = ["#693a0a", "#d8942c", "#fcd878"];
function polished([dark, plain, light]: Metal, n: Vec): string {
  const by = mirrored(n);
  return by < 0.5
    ? blend(dark, plain, 2 * by)
    : blend(plain, light, 2 * by - 1);
}

// +x is the pinched lip. The app draws the flame at WICK in festive.ts.
export function diya(): Thing {
  const flame: Vec = [4.45, 2.84, 0];
  // Two fingers have drawn the lip out and up while the clay was soft.
  const pinch = (s: Shape): Shape => ({
    ...s,
    reach: s.reach + 1.4,
    gap(x, y, z) {
      const pull =
        Math.min(1, Math.max(0, (x - 1.2) / 2.6)) ** 2 *
        Math.exp((-z * z) / 0.9);
      return s.gap(x - 1.02 * pull, y - 0.42 * pull, z) * 0.55;
    },
  });
  const wall = curved([
    [1.5, 0.2],
    [2.35, 0.55],
    [2.92, 1.2],
    [3.12, 1.98],
  ]);
  return {
    shapes: [
      pinch(lathe("clay", [[0, 0.2], ...wall], 0.36, seam)),
      ball("oil", [0, 1.66, 0], [2.92, 0.07, 2.92], undefined, 0.04),
      ...curveChain(
        "wick",
        [
          [0.9, 1.72, 0.5, 0.13],
          [2.3, 1.86, 0.2, 0.15],
          [3.6, 2.52, 0, 0.15],
          [flame[0], flame[1] - 0.04, 0, 0.1],
        ],
        bare,
        { melt: 0.05, steps: 4 },
      ),
    ],
    paint: (p, tag) => {
      const [x, y, z] = p;
      const near = length(sub(p, flame));
      if (tag === "oil")
        return {
          color: "#b8691c",
          gloss: 0.8,
          glow: 0.9 / (1 + (near / 1.5) ** 2),
          bright: 6,
        };
      if (tag === "wick")
        return { color: blend("#2d211d", "#f0dfb8", smooth(0.35, 0.8, near)) };
      const earth = blend("#a4492c", "#c4704a", 0.5 + grit(p, 1.1) * 1.3);
      // Where it was held it is worn pale, and by the flame it is black.
      const lip = blend(earth, "#d99a72", 0.5 * smooth(1.8, 2.1, y));
      const soot = smooth(1.25, 0.25, near) * smooth(1.2, 1.9, y);
      // Dots of lime, put on with a stick.
      const k = (Math.atan2(z, x) / tau) * 20;
      const dot = Math.hypot((k - Math.round(k)) * 0.95, y - 1.42);
      const isDot = dot < 0.17 && x < 2.6 && Math.hypot(x, z) > 2.9;
      return {
        color: isDot ? "#f2e4cd" : blend(lip, "#33231d", 0.85 * soot),
        gloss: 0.03,
      };
    },
    bump: (p, tag) =>
      tag === "clay"
        ? 0.05 * grit(p, 5) + 0.05 * grit(p, 1.7) + 0.01 * Math.sin(p[1] * 15)
        : 0,
  };
}

export const powders = ["#cf245c", "#168b98", "#f3b52c"] as const;
/**
 * A brass bowl heaped with powder. `spills` are places on the wood where some
 * has landed. With `isTouched` the heap has a dent for the cat's paw.
 */
export function powderBowl(
  color: string,
  {
    spills = [],
    isTouched = false,
  }: { spills?: Vec[]; isTouched?: boolean } = {},
): Thing {
  const wall = lathe(
    "brass",
    [
      [0, 0.38],
      ...curved([
        [2, 0.38],
        [3, 0.85],
        [3.62, 1.75],
        [3.86, 2.75],
        [3.9, 3.2],
      ]),
    ],
    0.16,
    seam,
  );
  /** Where the paw goes in, seen from the middle of the bowl. */
  const paw = ball("", [-0.5, 4.85, 0.45], [2.4, 2.3, 2.5]);
  const heaped = (at: Vec, r: Vec, by: number, melt: number): Shape => {
    const heap = rough(ball("powder", at, r, undefined, melt), by, 1.6);
    if (!isTouched) return heap;
    return {
      ...heap,
      gap: (x, y, z) => softly(heap.gap(x, y, z), -paw.gap(x, y, z), 0.3) * 0.9,
    };
  };
  const shapes = [
    loop("foot", 2, 0.2, 0.17),
    wall,
    loop("rim", 3.9, 3.22, 0.15),
    heaped([0, 3, 0], [3.8, 0.4, 3.8], 0.04, 0.08),
    // The heap has slid to one side, or was pushed there by the paw.
    ...(isTouched
      ? [
          heaped([1.5, 3.3, -0.3], [2.3, 1.75, 2.7], 0.24, 0.6),
          heaped([-0.6, 3.2, -1.6], [2.9, 1.5, 2.1], 0.24, 0.6),
        ]
      : [
          heaped([-0.2, 3.2, 0], [3.3, 1.05, 3.2], 0.2, 0.5),
          heaped([-0.55, 3.85, -0.2], [2, 1.15, 1.9], 0.24, 0.9),
        ]),
  ];
  for (const [x, , z] of spills)
    for (const [a, b, r] of [
      [0, 0, 1.25],
      [1.15, 0.5, 0.8],
      [-1.1, 0.75, 0.62],
      [2.05, 0.2, 0.3],
      [-1.75, 1.2, 0.2],
      [1.5, 1.7, 0.24],
      [0.2, 1.9, 0.17],
    ]) {
      const bit: Vec = [r, 0.1 + 0.26 * r, r];
      const at: Vec = [x + a, 0, z + b];
      shapes.push(
        lying(rough(ball("powder", at, bit, undefined, 0.4), 0.12, 2.6)),
      );
    }
  return {
    shapes,
    paint: (p, tag) => {
      const dust = blend(color, "#ffffff", 0.08 + 0.2 * (grit(p, 2.2) + 0.2));
      if (tag === "powder") return { color: dust, gloss: 0 };
      const metal = polished(BRASS, facing(wall, p));
      // Some has run over the rim.
      const by =
        smooth(-0.05, 0.3, grit(p, 2.4) + 0.5 * grit(p, 0.8)) *
        smooth(2.2, 3.35, p[1]);
      return {
        color: blend(
          tag === "rim" ? blend(metal, "#ffeeb4", 0.45) : metal,
          color,
          (spills.length ? 0.8 : 0.5) * by,
        ),
        gloss: 0.8 * (1 - by),
      };
    },
    bump: (p, tag) =>
      tag === "powder" ? 0.09 * grit(p, 4) + 0.04 * grit(p, 9) : 0,
  };
}

/** A flat band along a way, as wide as `wide`. `side` points across it. */
function band(
  tag: string,
  way: { p: Vec; side: Vec }[],
  wide: number,
  thick = 0.07,
): Shape[] {
  // At each joint both parts have the same edge, so that no gap opens there.
  const sides = way.map(({ side }, i) => {
    const before = way[Math.max(0, i - 1)].p;
    const along = unit(sub(way[Math.min(way.length - 1, i + 1)].p, before));
    return unit(sub(side, scale(along, dot(side, along))));
  });
  return way.slice(1).map((to, i) => {
    const from = way[i];
    const step = sub(to.p, from.p);
    const twist = sub(sides[i + 1], sides[i]);
    return {
      ...bare,
      tag,
      middle: add(from.p, scale(step, 0.5)),
      reach: length(step) / 2 + wide / 2 + thick,
      melt: 0.02,
      gap: (x, y, z) => {
        const d = sub([x, y, z], from.p);
        // How far along it is depends a little on how far across, and back.
        let [t, s] = [0, 0];
        for (let k = 0; k < 3; k++) {
          const edge = add(step, scale(twist, s));
          t = dot(sub(d, scale(sides[i], s)), edge) / (dot(edge, edge) || 1);
          t = Math.min(1, Math.max(0, t));
          const side = add(sides[i], scale(twist, t));
          s = dot(sub(d, scale(step, t)), side) / (dot(side, side) || 1);
          s = Math.min(wide / 2, Math.max(-wide / 2, s));
        }
        const side = add(sides[i], scale(twist, t));
        const near = add(scale(step, t), scale(side, s));
        return length(sub(d, near)) - thick / 2;
      },
    };
  });
}

/**
 * A silvered glass ball, 7 cm across. It has rolled until its hook touched the
 * wood, so its cap points to the side, a little down and toward us.
 */
export function bauble(color = "#0f7f7c"): Thing {
  const r = 3.5;
  const middle: Vec = [0, r, 0];
  const out = unit([0.8, -0.4, 0.5]);
  const side = unit(cross([0, 1, 0], out));
  const axes: Axes = [side, out, cross(side, out)];
  const at = (u: number, v: number): Vec =>
    add(middle, add(scale(side, u), scale(out, v)));
  const see = unit([0, 0.13, 1]);
  return {
    shapes: [
      ball("glass", middle, [r, r, r]),
      lathe(
        "cap",
        [
          [0.84, r - 0.12],
          [0.8, r + 0.55],
          [0, r + 0.62],
        ],
        0.1,
        { ...seam, middle, axes },
      ),
      ...curveChain(
        "wire",
        [
          [...at(-0.3, r + 0.55), 0.055],
          [...at(-0.34, r + 1), 0.055],
          [...at(0, r + 1.34), 0.055],
          [...at(0.34, r + 1), 0.055],
          [...at(0.3, r + 0.55), 0.055],
        ],
        bare,
        { steps: 4, melt: 0.04 },
      ),
      ...band("ribbon", bow(at(0, r + 1.25)), 0.42),
    ],
    paint: (p, tag) => {
      if (tag === "ribbon") return { color: "#b8303f", gloss: 0.3 };
      if (tag !== "glass") return { color: "#e3c27c", gloss: 0.8 };
      // It is a mirror: the room in its middle, and round its rim the window.
      const n = scale(sub(p, middle), 1 / r);
      const back = sub(scale(n, 2 * dot(n, see)), see);
      const isOut = 0.5 - 0.5 * Math.tanh((back[2] + 0.42) * 7);
      const isSky = 0.5 + 0.5 * Math.tanh(back[1] * 9);
      const wood = Math.max(0, -back[1]) * (1 - isOut);
      const sky = isOut * isSky;
      // Something pale in the room gives it one small clear light.
      const glint = Math.exp(
        -(((n[0] + 0.36) / 0.1) ** 4) - ((n[1] - 0.52) / 0.075) ** 4,
      );
      return {
        color: blend(
          blend(color, "#062f3a", 0.5 * Math.max(0, back[2]) * (1 - wood)),
          "#c9f1ea",
          Math.max(0.72 * sky + 0.2 * wood, 0.9 * glint),
        ),
        gloss: 0.98,
        bright: 0.05 + 0.8 * Math.max(sky, glint),
      };
    },
    bump: (p, tag) => {
      if (tag !== "cap") return 0;
      const d = sub(p, middle);
      return 0.035 * Math.cos(16 * Math.atan2(dot(d, axes[2]), dot(d, side)));
    },
  };
}

/** The loop of ribbon it hung from, fallen on the wood beside it. */
function bow(from: Vec): { p: Vec; side: Vec }[] {
  const [x, y, z] = from;
  const joints: [x: number, y: number, z: number, tilt: number][] = [
    [x, y, z, 0.2],
    [x + 1.1, 1.75, z + 0.9, 0.3],
    [x + 2.9, 2.05, z + 1.5, 0.4],
    [x + 4.5, 1.2, z + 1.3, 0.5],
    [x + 4.6, 0.36, z + 0.2, 0.7],
    [x + 3, 0.26, z - 0.8, 0.6],
    [x + 1.2, 0.4, z - 0.6, 0.4],
    [x, y, z, 0.2],
  ];
  return through(joints).map(([a, b, c, tilt]) => ({
    p: [a, b, c],
    side: [0, 1, tilt],
  }));
}

/** A smooth way through some points, each with some numbers. */
function through<T extends number[]>(joints: T[], steps = 8): T[] {
  const at = (i: number) => joints[Math.min(joints.length - 1, Math.max(0, i))];
  const list: T[] = [];
  for (let i = 0; i < joints.length - 1; i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      list.push(
        b.map(
          (_, j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ) as T,
      );
    }
  list.push(joints[joints.length - 1]);
  return list;
}

/**
 * A leaf from its root on: folded along the middle, and bent down. One that
 * lies on something bends both ways from its middle.
 */
function foliage(
  tag: string,
  root: Vec,
  along: Vec,
  up: Vec,
  {
    long,
    wide,
    bend = 0.1,
    fold = 0.22,
    lies = false,
  }: {
    long: number;
    wide: number;
    bend?: number;
    fold?: number;
    lies?: boolean;
  },
): Shape[] {
  const a = unit(along);
  const c = unit(sub(up, scale(a, dot(up, a))));
  const b = cross(c, a);
  const droop = (s: number) =>
    (-bend * (s - (lies ? long / 2 : 0)) ** 2) / long;
  const blade: Shape = {
    ...bare,
    tag,
    middle: add(root, scale(a, long / 2)),
    melt: 0.04,
    reach: long * 0.62,
    gap: (x, y, z) => {
      const d = sub([x, y, z], root);
      const [s, t, h] = [dot(d, a), Math.abs(dot(d, b)), dot(d, c)];
      const q = Math.min(1, Math.max(0, s / long));
      const half = (wide / 2) * Math.sin(Math.PI * q ** 0.8) ** 0.75;
      const side = t - half;
      const flat = Math.abs(h - droop(s) - fold * t) - 0.05;
      const ends = Math.max(-s, s - long);
      const [e, f, g] = [side, flat, ends].map((v) => Math.max(0, v));
      return (
        (Math.hypot(e, f, g) + Math.min(0, Math.max(side, flat, ends))) * 0.75
      );
    },
  };
  const rib = [0, 0.3, 0.6, 0.94].map((q): [number, number, number, number] => {
    const s = q * long;
    const p = add(root, add(scale(a, s), scale(c, droop(s) + 0.03)));
    return [...p, 0.075 - 0.045 * q];
  });
  return [
    blade,
    ...curveChain(`${tag}-rib`, rib, bare, { steps: 2, melt: 0.05 }),
  ];
}

// Two fruits in front and one behind, leaning on each other.
export function mandarins(): Thing {
  const shapes: Shape[] = [];
  const fruits: { at: Vec; axes: Axes; r: number }[] = [];
  const fruit = (x: number, z: number, r: number, axes: Axes) => {
    const radii: Vec = [r, r * 0.84, r];
    const y = Math.hypot(...axes.map((a, i) => a[1] * radii[i]));
    const at: Vec = [x, y, z];
    const round = ball(`fruit${fruits.length}`, at, radii, axes);
    shapes.push({
      ...round,
      gap: (x, y, z) => {
        const [u, v, w] = inAxes(axes, at, [x, y, z]);
        const off = Math.hypot(u, w);
        // Drawn in round the stem, where the skin is puckered.
        const pucker = 0.05 * Math.cos(9 * Math.atan2(u, w));
        const dent =
          v > 0 ? Math.exp(-((off / 0.95) ** 2)) * (0.42 + pucker) : 0;
        return (round.gap(x, y, z) + dent) * 0.85;
      },
    });
    fruits.push({ at, axes, r });
    const top = add(at, scale(axes[1], r * 0.84 - 0.4));
    shapes.push(ball("calyx", top, [0.5, 0.14, 0.5], axes));
    return { top, up: axes[1] };
  };
  const twig = (from: Vec, to: Vec) =>
    shapes.push(rod("stem", from, to, 0.13, 0.11));
  const a = fruit(-3.22, 1.3, 3.3, leaning(20, 14, 12));
  const b = fruit(3.16, 1.5, 3.1, leaning(-25, -26, -16));
  const c = fruit(0.35, -4.1, 3.4, leaning(0, 6, -8));
  const up: Vec = [0, 1, 0];
  const ends = [a, c].map(({ top, up }) => add(top, scale(up, 0.75)));
  twig(a.top, ends[0]);
  twig(c.top, ends[1]);
  twig(b.top, add(b.top, scale(b.up, 0.35)));
  shapes.push(
    ...foliage("leaf", ends[0], [-0.95, 0.12, 0.5], [0, 1, 0.5], {
      long: 4,
      wide: 1.9,
      bend: 0.22,
    }),
    ...foliage("leaf", ends[1], [0.9, 0.42, 0.45], [-0.3, 1, 0.75], {
      long: 4.6,
      wide: 2.1,
      bend: 0.2,
    }),
    ...foliage("leaf", ends[1], [-0.75, 0.6, 0.1], add(up, [0, 0, 0.9]), {
      long: 3.4,
      wide: 1.6,
      bend: 0.1,
    }),
  );
  return {
    shapes,
    paint: (p, tag) => {
      if (tag.startsWith("fruit")) {
        const i = Number(tag.slice(-1));
        const { at, axes, r } = fruits[i];
        const [u, v, w] = inAxes(axes, at, p);
        const skin = blend("#ee7a10", "#fb9c26", 0.5 + 1.2 * grit(p, 0.7));
        // Still a little green round the stem.
        const green = smooth(1.5, 0.4, Math.hypot(u, w)) * smooth(0, r / 2, v);
        return { color: blend(skin, "#c39a2c", 0.6 * green), gloss: 0.22 };
      }
      if (tag === "leaf")
        return {
          color: blend("#245434", "#3f7d46", 0.5 + grit(p, 1.3)),
          gloss: 0.3,
        };
      return {
        color:
          tag === "leaf-rib"
            ? "#86a65a"
            : tag === "stem"
              ? "#6a5a35"
              : "#6f8a3c",
      };
    },
    // The pores of the skin.
    bump: (p, tag) =>
      tag.startsWith("fruit") ? 0.05 * grit(p, 6) + 0.05 * grit(p, 1.2) : 0,
  };
}

/**
 * The face of a cat, cut with a knife: round eyes with a slit of flesh left in
 * each, a small nose, the two bows of its mouth, and whiskers.
 */
const FACE = (() => {
  type Hole = (x: number, y: number) => number;
  const eye: Hole = (x, y) => {
    const [u, v] = [Math.abs(x) - 3, y - 9];
    // Their tops lean together a little, or it would look cross.
    const [a, b] = [0.995 * u + 0.1 * v, 0.995 * v - 0.1 * u];
    const round = (Math.hypot(a / 1.7, b / 1.8) - 1) * 1.7;
    const slit = 0.3 * (1 - (b / 2.1) ** 2) - Math.abs(a);
    return Math.max(round, slit);
  };
  const nose = within([
    [-0.95, 7.05],
    [-0.6, 7.3],
    [0.6, 7.3],
    [0.95, 7.05],
    [0.2, 6.2],
    [-0.2, 6.2],
  ]);
  const mouth: Hole = (x, y) => {
    const u = Math.abs(x);
    // A bow from under the nose, out and up to the corner of the mouth.
    const low = 4.35 + 0.42 * (u - 1.75) ** 2;
    const thick = 0.62 * smooth(4.1, 2.4, u) + 0.12;
    return Math.max((Math.abs(y - low) - thick) * 0.62, u - 3.95);
  };
  const whisker = (from: number, to: number): Hole => {
    const [dx, dy] = [2.9, to - from];
    return (x, y) => {
      const [u, v] = [Math.abs(x) - 5.1, y - from];
      const t = Math.min(
        1,
        Math.max(0, (u * dx + v * dy) / (dx * dx + dy * dy)),
      );
      return Math.hypot(u - dx * t, v - dy * t) - 0.24 + 0.1 * t;
    };
  };
  return [eye, nose, mouth, whisker(6.5, 7.3), whisker(5.5, 5.5)];
})();

/** How far a place is from the nearest hole of the face, less than 0 in it. */
function isCut([x, y, z]: Vec): number {
  if (z < 1 || y < 2 || y > 12 || Math.abs(x) > 9) return 1;
  return Math.min(...FACE.map((hole) => hole(x, y)));
}

/** Hollow, with thick flesh, and lit by a candle that stands on its floor. */
export function pumpkin(): Thing {
  const flame: Vec = [0, 4.4, 0.6];
  const step = tau / 11;
  const rib = ball("", [5.15, 0, 0], [4.5, 7, 3.05]);
  const core = ball("", [0, 6.7, 0], [6, 6.1, 6]);
  const round = (x: number, y: number, z: number) => {
    const a = Math.atan2(z, x) + 0.31;
    const b = a - step * Math.round(a / step);
    const r = Math.hypot(x, z);
    // No two ribs are alike, and it sags to one side.
    const swell = 1 + 0.022 * Math.sin(3 * a) + 0.016 * Math.sin(5 * a + 1);
    const high = 7 + 0.25 * Math.sin(a + 2);
    const d = rib.gap(
      (r * Math.cos(b)) / swell,
      ((y - high) * 7) / high,
      r * Math.sin(b),
    );
    return Math.min(d, core.gap(x, y, z));
  };
  const hollow = ball("", [0, 7.1, 0], [7.2, 5.5, 7.2]);
  // The lid has been cut round the stem.
  const lid = (x: number, y: number, z: number) =>
    y < 9
      ? 1
      : Math.abs(
          Math.hypot(x, z) - 4.6 - 0.18 * Math.sin(5 * Math.atan2(z, x)),
        ) - 0.11;
  const flesh: Shape = {
    ...bare,
    tag: "flesh",
    middle: [0, 7, 0],
    melt: 0.05,
    reach: 10.6,
    gap: (x, y, z) => {
      const d = round(x, y, z);
      if (d > 1.2) return d * 0.8;
      const inside = -hollow.gap(x, y, z);
      const cut = Math.min(isCut([x, y, z]), lid(x, y, z));
      return Math.max(softly(d, -cut, 0.16), inside) * 0.8;
    },
  };
  const shapes: Shape[] = [
    lying(flesh),
    ...curveChain(
      "stem",
      [
        [0, 12.3, 0, 1.75],
        [0.05, 13.4, 0, 1.05],
        [0.3, 14.9, 0.1, 0.85],
        [1.1, 16.1, 0.3, 0.8],
        [2.1, 16.6, 0.5, 0.86],
      ],
      bare,
      { melt: 0.3, steps: 4 },
    ),
  ];
  const whole = new Solid(shapes);
  return {
    shapes,
    paint: (p, tag) => {
      const [x, y, z] = p;
      if (tag === "stem") {
        const end = smooth(1.9, 2.4, x) * smooth(15.8, 16.2, y);
        const cork = blend("#5f5a34", "#8d8450", 0.5 + 1.1 * grit(p, 2));
        const color = blend(cork, "#c9b98a", end);
        return { color, glow: 0.01, bright: fromOutside(whole.normal(...p)) };
      }
      const deep = -round(x, y, z);
      if (deep < 0.07 && isCut(p) > -0.05 && lid(x, y, z) > 0) {
        const a = Math.atan2(z, x) + 0.31;
        const off = Math.abs(a / step - Math.round(a / step)) * 2;
        const skin = blend("#e0701f", "#c4510f", smooth(0.35, 1, off));
        const spots = smooth(0.18, 0.4, grit(p, 1.6));
        // Round the holes a little of the light comes through the flesh.
        const thin = smooth(1.3, 0.05, isCut(p)) ** 2;
        return {
          color: blend(skin, "#f0923a", 0.35 * spots),
          glow: 0.012 + 0.2 * thin,
          bright: fromOutside(facing(flesh, p)),
        };
      }
      // The flesh is bright near the candle and deep orange far above it.
      const far = length(sub(p, flame));
      const lit = 1 / (1 + (far / 6.2) ** 2);
      const edge = -hollow.gap(x, y, z) < -0.08 && isCut(p) < 0.4;
      if (edge)
        return {
          color: "#ff9f42",
          glow: Math.min(1, 2.3 * lit * (0.3 + 0.7 * smooth(0, 1.9, deep))),
          bright: 0.75 * fromOutside(facing(flesh, p)),
        };
      return {
        color: blend("#d9601a", "#ff9e36", smooth(0.16, 0.36, lit)),
        glow: Math.min(1, 3 * lit),
      };
    },
    bump: (p, tag) =>
      tag === "stem"
        ? 0.12 * Math.cos(6 * Math.atan2(p[2], p[0] - 0.12 * (p[1] - 12))) +
          0.1 * grit(p, 3)
        : 0.05 * grit(p, 1.5) + 0.025 * grit(p, 5),
  };
}

/** Of clay, as for a dairy, with white butter over its rim. */
export function butterPot(): Thing {
  const wall = lathe(
    "pot",
    [
      [0, 0.2],
      ...curved([
        [3, 0.2],
        [5.3, 1.5],
        [6.55, 3.7],
        [6.7, 5.9],
        [5.9, 8],
        [4.55, 9.35],
        [4.1, 10.3],
        [4.4, 11.15],
        [5.1, 11.8],
      ]),
    ],
    0.38,
    seam,
  );
  // It has run down over the rim and hugs the neck.
  const run: Shape = {
    ...bare,
    tag: "butter",
    middle: [2.1, 10.3, 5],
    melt: 0.3,
    reach: 3.6,
    gap: (x, y, z) => {
      if (z < 0) return 2;
      const t = Math.min(1, Math.max(0, (12.4 - y) / 3.9));
      const half = 1.25 - 0.62 * t + 0.2 * smooth(0.72, 1, t);
      const side = Math.hypot(
        x - 1.9 - 0.35 * t,
        y > 12.4 ? y - 12.4 : y < 8.5 ? y - 8.5 : 0,
      );
      const thick = 0.42 + 0.3 * smooth(0.6, 1, t);
      return softly(wall.gap(x, y, z) - thick, side - half, 0.55) * 0.8;
    },
  };
  const blob = (at: Vec, r: Vec, by = 0.16) =>
    rough(ball("butter", at, r, undefined, 0.7), by, 1.1);
  /** Where the cat has its paw, and leaves the butter pressed in. */
  const paw = ball("", [-2.9, 16.1, 0.4], [2.4, 2.25, 2.6]);
  const pressed = (s: Shape): Shape => ({
    ...s,
    gap: (x, y, z) => softly(s.gap(x, y, z), -paw.gap(x, y, z), 0.5) * 0.9,
  });
  return {
    shapes: [
      wall,
      loop("rim", 5.12, 11.82, 0.34),
      run,
      ...[
        blob([0, 11.7, 0], [4.9, 0.8, 4.9]),
        blob([-0.6, 12.2, 0], [4.3, 1.75, 3.9], 0.3),
        blob([1.5, 12.2, 2.6], [1.9, 0.8, 2.3]),
        blob([-1.6, 12.9, 0], [3, 1.6, 2.8], 0.3),
        blob([0.5, 13.5, -0.3], [1.2, 1, 1.3], 0.25),
      ].map(pressed),
      // A lump that fell while somebody was at it.
      lying(blob([8.3, 0.2, 3], [1.1, 0.66, 0.95], 0.75)),
      lying(blob([9.75, 0.05, 4], [0.36, 0.26, 0.34], 0.1)),
    ],
    paint: (p, tag) => {
      const [x, y, z] = p;
      if (tag === "butter")
        return {
          color: blend("#f2d99c", "#fff2cf", 0.55 + grit(p, 0.9)),
          gloss: 0.16,
        };
      // The fire has left it darker in some places than in others.
      const fired = blend("#8f3f26", "#c06a44", 0.55 + 1.25 * grit(p, 0.42));
      const earth = blend(fired, "#d08a62", 0.3 + 0.7 * grit(p, 2.4));
      const a = Math.atan2(x, z);
      const by = 0.07 * Math.sin(3 * a) + 0.12 * grit(p, 0.8);
      const k = (a / tau) * 26;
      const isDot =
        Math.hypot((k - Math.round(k)) * 1.6, y + by - 7.35) <
        0.27 + 0.04 * grit(p, 1);
      const isLine =
        Math.abs(y + by - 8.15) < 0.16 || Math.abs(y + by - 6.5) < 0.12;
      const worn = 0.92 - 0.9 * smooth(0.12, 0.42, grit(p, 3.1));
      return {
        color: blend(earth, "#f1e3cc", isDot ? 0.9 : isLine ? worn : 0),
        gloss: 0.02,
      };
    },
    // Rings from the wheel, and the grain of the clay.
    bump: (p, tag) =>
      tag === "butter"
        ? 0.1 * grit(p, 1.6)
        : 0.02 * Math.sin(p[1] * 9 + grit(p, 0.5) * 3) +
          0.07 * grit(p, 1.4) +
          0.04 * grit(p, 5),
  };
}

/** Cotton line, dyed as kite flyers like it. */
const LINE = "#d23f6c";
const line = (joints: Vec[], steps = 4, r = 0.085) =>
  curveChain(
    "line",
    joints.map(([x, y, z]) => [x, y, z, r]),
    bare,
    { melt: 0.04, steps },
  );

/**
 * A kite of thin paper, 38 cm along its spine and 40 across. It stands on its
 * tail in the corner of the window, and its top and one wing lean on the side
 * of it, 21 cm to the right, so that we see it half from the side.
 */
export function kite({
  one = "#e2527f",
  two = "#14909a",
  bow = "#f2b63c",
} = {}): Thing {
  const [tall, half] = [38, 20];
  const up = unit([0.55, 0.827, -0.12]);
  const face = unit(cross([0.523, -0.228, 0.822], up));
  const wing = cross(up, face);
  const axes: Axes = [wing, up, face];
  // The end of the spine is under the paper, and stands on the wood.
  const foot: Vec = [0, 1.5, 0];
  const on = (u: number, v: number, d = 0): Vec =>
    add(
      foot,
      add(add(scale(wing, u), scale(up, v)), scale(face, d + depth(u, v))),
    );
  /** The cross stick is bent, and pulls the wings back a little. */
  const depth = (u: number, v: number) =>
    -0.0028 * u * u + 0.1 * Math.sin(0.5 * u + 0.36 * v);
  const paper = moved(
    [
      sheet(
        "paper",
        [
          [0, 0],
          [half, tall / 2],
          [0, tall],
          [-half, tall / 2],
        ],
        depth,
        0.05,
      ),
      sheet(
        "tail",
        [
          [0, 5.4],
          [-2.7, -1.2],
          [2.7, -1.2],
        ],
        (u, v) => depth(u, v) + 0.09,
        0.05,
      ),
    ],
    foot,
    axes,
  );
  const stick = (joints: [u: number, v: number][], r: number) =>
    curveChain(
      "stick",
      joints.map(([u, v]) => [...on(u, v, 0.1), r]),
      bare,
      { melt: 0.04, steps: 4 },
    );
  return {
    shapes: [
      ...paper,
      ...stick(
        [
          [0, -1.3],
          [0, tall / 2],
          [0, tall - 0.2],
        ],
        0.2,
      ),
      ...stick(
        [
          [-half + 0.2, tall / 2],
          [-half * 0.72, tall * 0.61],
          [-half * 0.36, tall * 0.672],
          [0, tall * 0.69],
          [half * 0.36, tall * 0.672],
          [half * 0.72, tall * 0.61],
          [half - 0.2, tall / 2],
        ],
        0.13,
      ),
      // Tied to the spine at two places. It slides down the paper to the wood.
      ...line([
        on(0.2, tall * 0.68, 0.3),
        on(-1.7, tall * 0.52, 0.2),
        on(-3.4, tall * 0.36, 0.2),
        on(-4.6, tall * 0.22, 0.2),
        on(-5.6, 5.5, 0.3),
        [-1.1, 2.2, -4.6],
        [-2.4, 0.1, -3.2],
        [-5.2, 0.1, -0.4],
        [-8.4, 0.1, 2.6],
        [-11.6, 0.1, 5.6],
        [-13.4, 0.1, 9.4],
      ]),
      ...line([
        on(0.2, tall * 0.16, 0.3),
        on(-1.6, tall * 0.2, 0.2),
        on(-3.4, tall * 0.36, 0.25),
      ]),
    ],
    paint: (p, tag) => {
      if (tag === "stick") return { color: "#e6c78f", gloss: 0.12 };
      if (tag === "line") return { color: LINE };
      const d = sub(p, foot);
      const [u, v] = [dot(d, wing), dot(d, up)];
      const own = tag === "tail" ? bow : v < tall / 2 ? two : one;
      // Folded over a thread at its edges, and glued where the colours meet.
      const edge =
        (1 - Math.abs(u) / half - Math.abs(v / (tall / 2) - 1)) * 13.8;
      const isDouble =
        tag === "paper" && (edge < 0.7 || Math.abs(v - tall / 2) < 0.4);
      return {
        color: isDouble ? blend(own, "#30203a", 0.16) : own,
        gloss: 0.05,
        // So thin that the light of the window comes through.
        bright: isDouble ? 0.26 : 0.4,
      };
    },
    bump: (p, tag) => {
      if (tag !== "paper" && tag !== "tail") return 0;
      const fold = (k: number, seed: number) =>
        Math.abs(noise3(p[0] * k, p[1] * k, p[2] * k, seed) - 0.5);
      return 0.16 * fold(0.3, 5) + 0.05 * fold(0.9, 6);
    },
  };
}

/** A wooden reel, 7 cm tall, with line that leads to the right. */
export function spool(): Thing {
  return {
    shapes: [
      lathe(
        "wood",
        [
          [0.16, 0.2],
          [2.66, 0.2],
          [2.66, 0.62],
          [1.02, 0.78],
          [1.02, 5.26],
          [2.66, 5.42],
          [2.66, 5.86],
          [0.16, 5.92],
        ],
        0.4,
        seam,
      ),
      lathe(
        "wound",
        [
          [1, 0.9],
          [2.12, 0.94],
          [2.3, 2.2],
          [2.34, 3.4],
          [2.2, 4.7],
          [2.05, 5.14],
          [1, 5.2],
        ],
        0.2,
        seam,
      ),
      rod("wood", [0, 0.4, 0], [0, 6.9, 0], 0.46),
      ...line([
        [0.4, 1.7, 2.36],
        [1.7, 1.35, 1.9],
        [2.7, 0.92, 1.5],
        [3.5, 0.1, 1.7],
        [5.4, 0.09, 3.2],
        [8.4, 0.09, 3.4],
        [11.2, 0.1, 0.4],
        [11.4, 0.26, -4.2],
        [9, 0.1, -5.6],
        [7.7, 0.1, -3],
        [9.8, 0.1, -0.6],
        [13.4, 0.1, -1.6],
        [16.4, 0.1, -4.2],
        [19, 0.09, -5.4],
      ]),
    ],
    paint: ([x, y, z], tag) => {
      if (tag !== "wood") return { color: LINE, gloss: 0.04 };
      const grain = noise3(x * 1.4, y * 0.5, z * 5, 12);
      return { color: blend("#a9683f", "#cf935f", grain), gloss: 0.2 };
    },
    // Wound to and fro, so that the turns cross.
    bump: ([x, y, z], tag) => {
      if (tag !== "wound") return 0;
      const a = 1.3 * Math.sin(2 * Math.atan2(z, x));
      return 0.02 * Math.max(Math.sin(34 * y + a), Math.sin(34 * y - a));
    },
  };
}

/** An open flower: flat petals in a ring, that rise a little to their tips. */
interface Bloom {
  kind: "daisy" | "corn" | "butter";
  at: Vec;
  /** Two ways in its plane, and the way it faces. */
  axes: Axes;
  size: number;
  turn: number;
}
const BLOOMS = {
  daisy: { petals: 15, wide: 0.125, cup: 0.1, thick: 0.045, button: 0.3 },
  corn: { petals: 9, wide: 0.2, cup: 0.42, thick: 0.05, button: 0.3 },
  butter: { petals: 5, wide: 0.46, cup: 0.5, thick: 0.05, button: 0.2 },
};
const inBloom = ({ at, axes, size }: Bloom, p: Vec): Vec => {
  const d = scale(sub(p, at), 1 / size);
  return [dot(d, axes[0]), dot(d, axes[1]), dot(d, axes[2])];
};
/** The two petals closest to a place: how far along and across each it is. */
const petalsAt = ({ kind, turn }: Bloom, u: number, v: number) => {
  const { petals } = BLOOMS[kind];
  const t = (Math.atan2(v, u) / tau + 1) * petals + turn;
  const r = Math.hypot(u, v);
  return [Math.floor(t), Math.floor(t) + 1].map((k) => {
    const a = ((t - k) / petals) * tau;
    const wild = noise3((k % petals) * 7.3, turn * 5, 0, 44);
    return { along: r * Math.cos(a), across: r * Math.sin(a), wild };
  });
};
function petals(bloom: Bloom): Shape {
  const { kind, at, size } = bloom;
  const { wide, cup, thick } = BLOOMS[kind];
  return {
    ...bare,
    tag: kind,
    middle: at,
    melt: 0.03,
    reach: size * 1.2,
    gap: (x, y, z) => {
      const [u, v, w] = inBloom(bloom, [x, y, z]);
      let best = 1e9;
      for (const { along, across, wild } of petalsAt(bloom, u, v)) {
        const long = 0.88 + 0.2 * wild;
        const t = along / long;
        // Narrow at the foot, widest near the end, and round there.
        const end = Math.max(0, (t - 0.66) / 0.34);
        let half =
          wide *
          (0.45 + 0.55 * Math.min(1, Math.max(0, t) / 0.6)) *
          Math.sqrt(Math.max(0, 1 - end * end));
        // The tips of a cornflower are cut into teeth.
        let over = Math.max(0, t - 1);
        if (kind === "corn") {
          half = wide * (0.25 + 0.95 * Math.max(0, t) ** 1.6);
          over = Math.max(
            0,
            t - 0.78 - 0.22 * Math.abs(Math.cos((across / wide) * 4.2)),
          );
        }
        const lift =
          cup * Math.max(0, t) ** 2 * (1 - 0.35 * t) +
          0.13 * (wild - 0.5) -
          0.9 * across * across;
        const side = Math.max(0, Math.abs(across) - half, over);
        const flat = Math.max(0, Math.abs(w - lift) - thick);
        best = Math.min(best, Math.hypot(side, flat, Math.max(0, -along)));
      }
      return (best - 0.012) * size * 0.72;
    },
  };
}

/**
 * A crown tied from what grows by the road in June. The way goes round the
 * head on the fur, from the brow, and tells which way is out of the fur.
 */
export function flowerCrown(
  way: (t: number) => { at: Vec; out: Vec },
  size: number,
): Thing {
  const many = 72;
  const raw = Array.from({ length: many }, (_, i) => way(i / many));
  // The band is stiff, so it does not follow every hollow.
  const band = raw.map((_, i) => {
    let [at, out]: [Vec, Vec] = [
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (let k = -3; k <= 3; k++) {
      const q = raw[(i + k + many) % many];
      at = add(at, scale(q.at, 1 / 7));
      out = add(out, q.out);
    }
    return { at, out: unit(out) };
  });
  const spot = (t: number) => {
    const f = ((t % 1) + 1) % 1;
    const i = Math.floor(f * many);
    const [a, b] = [band[i], band[(i + 1) % many]];
    const by = f * many - i;
    const along = unit(sub(b.at, a.at));
    const at = add(a.at, scale(sub(b.at, a.at), by));
    const lean = add(a.out, scale(sub(b.out, a.out), by));
    const out = unit(sub(lean, scale(along, dot(lean, along))));
    return { at, along, out, up: cross(along, out) };
  };
  const shapes: Shape[] = [];
  // Two stems twisted round each other.
  for (const turn of [0, Math.PI])
    for (let i = 0; i < many; i++) {
      const [a, b] = [i, i + 1].map((k): Vec => {
        const { at, out, up } = spot(k / many);
        const q = (k / many) * tau * 13 + turn;
        const ray = add(scale(out, Math.cos(q)), scale(up, Math.sin(q)));
        return add(at, scale(ray, 0.13 * size));
      });
      shapes.push(rod("stem", a, b, 0.11 * size));
    }
  // Leaves close together, now above the band and now below, tips in the fur.
  const leaves = Array.from({ length: 58 }, (_, i) => {
    const wild = noise3(i * 3.7, 2, 0, 45);
    const { at, along, out, up } = spot((i + 0.6 * wild) / 58);
    const side = i % 2 ? 1 : -1;
    const long = (1.05 + 0.32 * wild) * size;
    const tip = unit(
      add(
        add(along, scale(up, side * (0.62 + 0.5 * wild))),
        scale(out, 0.12 - 0.3 * wild),
      ),
    );
    const across = unit(cross(out, tip));
    const face = cross(tip, across);
    return {
      at: add(add(at, scale(tip, long * 0.85)), scale(out, 0.16 * size)),
      axes: [tip, across, face] as Axes,
      long,
      wild,
    };
  });
  for (const { at, axes, long } of leaves)
    shapes.push(ball("leaf", at, [long, long * 0.36, 0.075 * size], axes));
  // Where each flower is, going round from the middle of the brow.
  const row: [t: number, kind: Bloom["kind"], size: number][] = [
    [0.012, "daisy", 1.42],
    [0.09, "corn", 1.12],
    [0.155, "daisy", 1.2],
    [0.215, "butter", 0.86],
    [0.3, "daisy", 1.2],
    [0.4, "corn", 1.15],
    [0.47, "daisy", 1.3],
    [0.545, "butter", 0.9],
    [0.61, "daisy", 1.25],
    [0.71, "corn", 1.1],
    [0.79, "butter", 0.86],
    [0.852, "daisy", 1.22],
    [0.925, "corn", 1.15],
    [0.966, "butter", 0.8],
  ];
  const blooms = row.map(([t, kind, wide], i): Bloom => {
    const { at, out, along } = spot(t);
    // They look out, and up to the light.
    const face = unit(
      add(add(out, [0, 0.35, 0.15]), scale(along, 0.3 * Math.sin(i * 2.4))),
    );
    const side = unit(cross(face, [0.2, 1, 0]));
    return {
      kind,
      at: add(at, scale(out, 0.36 * size)),
      axes: [side, cross(face, side), face],
      size: 1.08 * wide * size,
      turn: i * 0.37,
    };
  });
  for (const bloom of blooms) {
    const { kind, at, axes, size: wide } = bloom;
    const { button } = BLOOMS[kind];
    shapes.push(
      petals(bloom),
      ball(
        `${kind}-eye`,
        add(at, scale(axes[2], 0.06 * wide)),
        [button * wide, button * wide, button * 0.62 * wide],
        axes,
        0.03,
      ),
    );
  }
  const nearest = (p: Vec) =>
    blooms.reduce((a, b) =>
      length(sub(p, a.at)) < length(sub(p, b.at)) ? a : b,
    );
  const mix = (from: string, to: string, by: number) => {
    const t = Math.min(1, Math.max(0, by));
    return `#${[1, 3, 5]
      .map((i) => {
        const [a, b] = [from, to].map((c) =>
          Number.parseInt(c.slice(i, i + 2), 16),
        );
        return Math.round(a + (b - a) * t)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")}`;
  };
  return {
    shapes,
    paint: (p, tag) => {
      if (tag === "stem") return { color: "#5d7a3a" };
      if (tag === "leaf") {
        let [rib, wild, best] = [1, 0, 1e9];
        for (const leaf of leaves) {
          const d = sub(p, leaf.at);
          const far = length(d) - leaf.long;
          if (far > best) continue;
          const off = Math.abs(dot(d, leaf.axes[2]));
          if (off < 0.16 * size && Math.abs(dot(d, leaf.axes[1])) < leaf.long)
            [rib, wild, best] = [
              Math.abs(dot(d, leaf.axes[1])) / leaf.long,
              leaf.wild,
              far,
            ];
        }
        return {
          color:
            rib < 0.035 ? "#9dbd74" : mix("#3f7a3a", "#6f9c45", wild * 1.2),
          gloss: 0.12,
        };
      }
      const bloom = nearest(p);
      const [u, v] = inBloom(bloom, p);
      const [{ across }] = petalsAt(bloom, u, v).sort(
        (a, b) => Math.abs(a.across) - Math.abs(b.across),
      );
      const r = Math.hypot(u, v);
      const vein = 0.12 * Math.abs(Math.sin(across * 45));
      switch (tag) {
        case "daisy":
          return {
            color: mix("#d8d6c4", "#fffdf6", 1.4 * r - vein),
            gloss: 0.06,
          };
        case "corn":
          return { color: mix("#2f3fa8", "#6f8df2", r - vein), gloss: 0.06 };
        case "butter":
          return { color: mix("#e2a30f", "#ffdc3c", 1.3 * r), gloss: 0.4 };
        case "daisy-eye":
          return { color: mix("#f7c62c", "#d98a10", 2.6 * r) };
        case "corn-eye":
          return { color: mix("#6b3f9c", "#33276e", 2.4 * r) };
        default:
          return { color: "#c99a1a" };
      }
    },
    bump: (p, tag) => {
      if (tag.endsWith("-eye")) return 0.12 * grit(p, 6);
      if (tag === "leaf") return 0.03 * grit(p, 4);
      return 0;
    },
  };
}

/**
 * A flower of beads on three threads round a wrist. `way` goes once round the
 * leg and starts under the flower, `along` is the way the leg goes, and `ends`
 * are the ends of the knot, which lie loose.
 */
export function rakhi(
  way: (turn: number) => { at: Vec; out: Vec },
  along: Vec,
  ends: Vec[][],
): Thing {
  const { at, out: n } = way(0);
  const b = unit(sub(along, scale(n, dot(along, n))));
  const t = cross(b, n);
  const count = 40;
  const shapes = [-0.26, 0, 0.26].flatMap((off, k) =>
    Array.from({ length: count }, (_, i) => {
      const [from, to] = [i, i + 1].map((j) =>
        add(way(j / count).at, scale(along, off)),
      );
      return rod(k === 1 ? "gold" : "red", from, to, 0.15);
    }),
  );
  // Beads are threaded on both sides of the flower.
  for (const [turn, r] of [
    [0.155, 0.3],
    [0.205, 0.22],
  ])
    for (const s of [-1, 1]) {
      const spot = way(s * turn);
      shapes.push(ball("gold", add(spot.at, scale(spot.out, 0.14)), [r, r, r]));
    }
  for (const line of ends) {
    shapes.push(
      ...curveChain(
        "red",
        line.map(([x, y, z]) => [x, y, z, 0.11]),
        bare,
        { steps: 4, melt: 0.05 },
      ),
    );
    const [last, tip] = line.slice(-2);
    const on = unit(sub(tip, last));
    shapes.push(
      ball("gold", tip, [0.2, 0.2, 0.2]),
      rod(
        "red",
        add(tip, scale(on, 0.15)),
        add(tip, scale(on, 0.8)),
        0.13,
        0.2,
      ),
    );
  }
  const place = (r: number, a: number, h: number) =>
    add(
      add(at, scale(n, h)),
      add(scale(t, r * Math.cos(a)), scale(b, r * Math.sin(a))),
    );
  const around = (many: number, put: (a: number) => Shape) => {
    for (let i = 0; i < many; i++) shapes.push(put((tau * i) / many));
  };
  shapes.push(ball("red", place(0, 0, 0.2), [0.95, 0.95, 0.2], [t, b, n]));
  around(10, (a) => {
    const d = unit(add(place(1, a, -0.12), scale(at, -1)));
    const side = unit(cross(n, d));
    return ball(
      "petal",
      place(1.02, a, 0.22),
      [0.5, 0.33, 0.13],
      [d, side, cross(d, side)],
      0.04,
    );
  });
  around(10, (a) =>
    ball("gold", place(0.72, a + tau / 20, 0.42), [0.19, 0.19, 0.19]),
  );
  shapes.push(ball("stone", place(0, 0, 0.42), [0.46, 0.46, 0.34], [t, b, n]));
  return {
    shapes,
    paint: (p, tag) => {
      if (tag === "stone") return { color: "#0c8a84", gloss: 0.7 };
      if (tag === "gold") return { color: "#f0bb4b", gloss: 0.6 };
      if (tag === "red") return { color: "#c51f45", gloss: 0.2 };
      // The petals are edged with gold thread.
      const far = length(sub(p, place(0, 0, 0.22)));
      return far > 1.36
        ? { color: "#f0bb4b", gloss: 0.5 }
        : { color: "#d8234e", gloss: 0.25 };
    },
  };
}

/**
 * Paper streamers that somebody threw. They still have the curl of the roll, so
 * they lie in loops that no two are alike. One hangs over the edge of the sill,
 * which is `edge` nearer to us than where they lie.
 */
export function streamer(edge = 13.9): Thing {
  /**
   * One loop for each step: where it touches the wood, how wide it is, which
   * way it looks in degrees from us, and how far it has fallen over.
   */
  type Loop = [x: number, z: number, r: number, looks: number, falls: number];
  const curl = (loops: Loop[], ends = false) => {
    const way = through(loops, 30).map(([x, z, r, looks, falls], i) => {
      const [a, b] = [(looks * Math.PI) / 180, (falls * Math.PI) / 180];
      const turn = (i / 30) * tau;
      const along: Vec = [Math.cos(a), 0, Math.sin(a)];
      const axis: Vec = [-Math.sin(a), 0, Math.cos(a)];
      const up = add(scale([0, 1, 0], Math.cos(b)), scale(axis, -Math.sin(b)));
      const side = cross(along, up);
      const p = add(
        [x, 0.08 + 0.4 * Math.abs(side[1]), z],
        add(
          scale(along, r * Math.sin(turn)),
          scale(up, r * (1 - Math.cos(turn))),
        ),
      );
      return { p, side };
    });
    if (!ends) return way;
    // Over the rounded edge, and then down in a slack curl.
    const [x, , z] = way[way.length - 1].p;
    const over = through<[number, number, number, number, number]>(
      [
        [x, 0.08, z, 0, 0],
        [x + 1.2, 0.08, (z + edge) / 2, 0, 0],
        [x + 1.7, 0.06, edge - 0.6, 0, 0],
        [x + 1.9, -0.7, edge + 0.35, 0.1, 0],
        [x + 2, -2.6, edge + 0.7, 0.5, 0.15],
        [x + 1.8, -4.4, edge + 1.1, 1, 0.55],
        [x + 1.3, -6.6, edge + 1.6, 1, 1.15],
        [x + 1.6, -9.4, edge + 1.6, 1, 1.75],
      ],
      16,
    ).map(([px, y, pz, isDown, round]) => {
      const a = round * tau;
      const r = 1.5 * isDown * Math.min(1, round * 1.4);
      return {
        p: [px + r * Math.sin(a), y, pz + r * (1 - Math.cos(a))] as Vec,
        side: [1 - isDown, isDown, 0.25 * (1 - isDown)] as Vec,
      };
    });
    return [...way, ...over.slice(1)];
  };
  return {
    shapes: [
      ...band(
        "rose",
        curl(
          [
            [-10.4, -2.6, 0.9, 10, 72],
            [-8.2, -3.4, 1.9, 24, 62],
            [-6.2, 0.4, 2.1, 40, 20],
            [-1.6, 1, 1.5, 16, -58],
            [0.6, 0.2, 2.2, 44, 66],
            [2.6, 4.4, 0.8, 62, 0],
          ],
          true,
        ),
        0.8,
      ),
      ...band(
        "gold",
        curl([
          [-4.8, 5, 0.6, -6, 80],
          [-2.4, 4.6, 1.8, -20, -70],
          [2.8, 1.8, 1.9, -46, 24],
          [4.6, -0.4, 2.8, -28, 64],
          [9.6, -1.6, 1.3, -14, 40],
          [11.6, -3.4, 0.4, -24, 76],
        ]),
        0.8,
      ),
    ],
    paint: (_, tag) => ({
      color: tag === "rose" ? "#e0508c" : "#f2bf45",
      gloss: 0.12,
      bright: 0.2,
    }),
  };
}

/** Bits of coloured paper, thrown with the streamers and come down with them. */
export function confetti(): Thing {
  const colors = ["#e0508c", "#f2bf45", "#2aa7a4", "#f0704e", "#7a6fd0"];
  let count = 0;
  const any = (from = 0, to = 1) =>
    from + (to - from) * noise3(count++, 7, 1, 23);
  const shapes: Shape[] = [];
  /** `lean` is how far it stands up from the wood, in degrees. */
  const bit = (x: number, z: number, looks: number, lean: number) => {
    const isRound = any() < 0.5;
    const r = isRound ? any(0.4, 0.5) : any(0.34, 0.45);
    const [a, b] = [looks, (lean * Math.PI) / 180];
    const along: Vec = [Math.cos(a), 0, Math.sin(a)];
    const back: Vec = [Math.sin(a), 0, -Math.cos(a)];
    const up = add(scale(back, Math.cos(b)), [0, Math.sin(b), 0]);
    const out = cross(along, up);
    const bend = any(0.25, 0.7);
    const at: Vec = [x, 0.03 + r * Math.sin(b), z];
    shapes.push({
      ...bare,
      tag: `${shapes.length % colors.length}`,
      middle: at,
      reach: r * 1.5,
      melt: 0.01,
      gap: (px, py, pz) => {
        const d: Vec = [px - at[0], py - at[1], pz - at[2]];
        const [u, v] = [dot(d, along), dot(d, up)];
        const edge = isRound
          ? Math.hypot(u, v) - r
          : Math.max(Math.abs(u), Math.abs(v)) - r;
        // No bit of paper is quite flat.
        const off = Math.abs(dot(d, out) - bend * u * u) * 0.8 - 0.02;
        return (
          Math.hypot(Math.max(0, edge), Math.max(0, off)) +
          Math.min(0, Math.max(edge, off))
        );
      },
    });
    return r;
  };
  const [flat, standing] = [26, 21];
  // Most of it near the middle, where it was thrown, and more toward us.
  const spot = (share: number): [x: number, z: number] => {
    const off = 2 * share - 1;
    const x = 21 * Math.sign(off) * Math.abs(off) ** 1.25;
    return [x + any(-1.2, 1.2), any(-6, 11)];
  };
  for (let i = 0; i < flat; i++)
    bit(...spot((i + 0.5) / flat), any(0, tau), any(0, 9));
  // Some have come down on another, and stand up against it.
  for (let i = 0; i < standing; i++) {
    const [x, z] = spot((i + 0.5) / standing);
    const looks = any(-0.7, 0.7);
    const lean = any(48, 70);
    const r = bit(x, z, looks, lean);
    const deep = 2 * r * Math.cos((lean * Math.PI) / 180);
    bit(
      x + deep * Math.sin(looks),
      z - deep * Math.cos(looks),
      looks + Math.PI,
      lean,
    );
  }
  return {
    shapes,
    paint: (_, tag) => ({ color: colors[+tag], gloss: 0.1, bright: 0.25 }),
  };
}

/**
 * A pinwheel, 14 cm across. Its paper is a square, cut from the corners toward
 * the middle, with every second point bent over to the pin. Its stick stands in
 * a jar of sweets, which keep it up. In all it is 28 cm tall.
 */
export function pinwheel(): Thing {
  const arm = 7;
  const flaps = ["#f0567a", "#fbc33d", "#f0567a", "#fbc33d"];
  const [foot, hub]: Vec[] = [
    [1.1, 0.7, 0.2],
    [-1.3, 21, 0.2],
  ];
  const face = unit([-0.22, 0.05, 1]);
  const right = unit(cross([0, 1, 0], face));
  const up = cross(face, right);
  const middle = add(hub, scale(face, 1.35));
  /** The bent paper, cut across: away from the middle, and back over it. */
  const bend = Array.from({ length: 19 }, (_, i): [a: number, b: number] => {
    const t = (i / 18) * tau;
    return [1.5 * (1 - Math.cos(t)), -0.66 * Math.sin(t) + 0.04 * i];
  });
  const vane = (k: number): Shape => {
    const turn = (k * tau) / 4 + 0.12;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    // It reaches along `way`, and is bent across it.
    const way = add(scale(right, c), scale(up, s));
    const side = add(scale(right, s), scale(up, -c));
    return {
      ...bare,
      tag: `vane${k}`,
      middle: add(middle, scale(way, arm / 2)),
      reach: arm / 2 + 1.6,
      melt: 0.03,
      gap: (x, y, z) => {
        const d = sub([x, y, z], middle);
        const [a, b, v] = [dot(d, side), dot(d, face), dot(d, way)];
        let best = 1e9;
        for (let i = 1; i < bend.length; i++) {
          const [a0, b0] = bend[i - 1];
          const [da, db] = [bend[i][0] - a0, bend[i][1] - b0];
          const t = Math.min(
            1,
            Math.max(0, ((a - a0) * da + (b - b0) * db) / (da * da + db * db)),
          );
          const off = Math.hypot(a - a0 - da * t, b - b0 - db * t);
          // The further round it is bent, the shorter it is cut.
          const long = arm * (1 - (i - 1 + t) / (bend.length - 1));
          best = Math.min(best, Math.hypot(off, Math.max(0, -v, v - long)));
        }
        return (best - 0.035) * 0.75;
      },
    };
  };
  const sweets: { at: Vec; color: string }[] = [];
  const jar = 3;
  const kinds = ["#f0567a", "#fbc33d", "#35b3a8", "#fff3e2", "#f58a4b"];
  for (const [y, count, r, from] of [
    [1.25, 7, 1.98, 0],
    [2.75, 7, 1.98, 0.45],
    [4.25, 7, 1.96, 0.1],
    [2, 1, 0, 0],
    [3.6, 1, 0, 0],
    [5.2, 3, 1.05, 0.7],
  ])
    for (let i = 0; i < count; i++) {
      const a = (i / count) * tau + from;
      sweets.push({
        at: [r * Math.cos(a), y + 0.12 * Math.sin(5 * a), r * Math.sin(a)],
        color: kinds[(i * 2 + sweets.length) % kinds.length],
      });
    }
  const ring = (r: number, y: number, thick: number) =>
    loop("glass", r, y, thick);
  return {
    shapes: [
      ...[0, 1, 2, 3].map(vane),
      ball("pin", add(middle, scale(face, 0.95)), [0.52, 0.52, 0.52]),
      rod("stick", hub, add(middle, scale(face, 0.7)), 0.1),
      rod("straw", foot, add(hub, [-0.07, 0.6, 0]), 0.27),
      ...sweets.map(({ at }, i) => ball(`sweet${i}`, at, [0.88, 0.88, 0.88])),
      // Clear glass shows only at its foot, its rim and its two sides.
      ring(jar - 0.12, 0.16, 0.16),
      ring(jar - 0.3, 6.6, 0.15),
      ring(jar - 0.02, 5.9, 0.05),
      ...[-1, 1].flatMap((s) => [
        rod("glass", [s * jar, 0.4, 0], [s * jar, 5.8, 0], 0.06),
        rod("glass", [s * jar, 5.8, 0], [s * (jar - 0.28), 6.5, 0], 0.07),
      ]),
      rod("glass", [-1.9, 1.4, 2.32], [-1.9, 5.2, 2.32], 0.09),
    ],
    paint: (p, tag) => {
      if (tag === "glass")
        return { color: "#cfe6e8", gloss: 0.9, bright: 0.25 };
      if (tag === "pin") return { color: "#fff3e2", gloss: 0.5 };
      if (tag === "stick") return { color: "#c9a06a" };
      if (tag === "straw") {
        // A paper straw, striped round and round.
        const a = Math.atan2(p[2] - 0.2, p[0] - foot[0]) / tau;
        const isRed = (((p[1] / 1.7 + a) % 1) + 1) % 1 < 0.45;
        return { color: isRed ? "#e9506f" : "#fdf4e6", gloss: 0.1 };
      }
      if (tag.startsWith("sweet"))
        return { color: sweets[+tag.slice(5)].color, gloss: 0.55, bright: 0.1 };
      const k = +tag.slice(4);
      const turn = (k * tau) / 4 + 0.12;
      const d = sub(p, middle);
      const [x, y] = [dot(d, right), dot(d, up)];
      const a = x * Math.sin(turn) - y * Math.cos(turn);
      const b = dot(d, face);
      // The paper has another colour on its back.
      const isIn = ((a - 1.5) / 1.5) ** 2 + ((b - 0.36) / 0.66) ** 2 < 1;
      return {
        color: isIn ? "#2fb0b4" : flaps[k],
        gloss: 0.12,
        bright: 0.42,
      };
    },
    bump: (p, tag) => (tag.startsWith("vane") ? 0.03 * grit(p, 1.1) : 0),
  };
}

// Local axes for an object whose long edge is tilted in the picture plane.
function sillTurn(a: number): Axes {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [
    [c, s, 0],
    [-s, c, 0],
    [0, 0, 1],
  ];
}
/**
 * A round lantern of red paper over fine ribs, with a gold cap at each end. It
 * stands on the lower one, and its tassel has come to lie beside it.
 */
export function redLantern(): Thing {
  const flame: Vec = [0.5, 6.2, 3];
  const ribs = 28;
  const round = ball("", [0, 8.55, 0], [8.5, 7.75, 8.5]);
  /** How far it is to the nearest rib, as a share of the way between two. */
  const between = (x: number, z: number) => {
    const k = (Math.atan2(x, z) / tau) * ribs;
    return Math.abs(k - Math.round(k)) * 2;
  };
  const paper: Shape = {
    ...round,
    tag: "paper",
    gap: (x, y, z) => {
      // The paper sinks in a little between the ribs.
      const sag = 1 - 0.03 * Math.sqrt(between(x, z));
      const d = round.gap(x / sag, y, z / sag) * 0.8;
      return Math.max(d, 1 - y, y - 16.1);
    },
  };
  const cap = (low: number, high: number) =>
    lathe(
      "gold",
      [
        [0, low],
        [3.25, low],
        [3.05, (low + high) / 2],
        [3.25, high],
        [0, high],
      ],
      0.3,
      { melt: 0.12 },
    );
  const shapes: Shape[] = [
    paper,
    cap(0.15, 1.25),
    cap(15.85, 16.85),
    ...curveChain(
      "cord",
      [
        [-1.9, 16.9, 0, 0.13],
        [-1.7, 18, 0.2, 0.13],
        [0.1, 18.5, 0.5, 0.13],
        [1.8, 17.9, 0.4, 0.13],
        [1.9, 16.9, 0, 0.13],
      ],
      bare,
      { steps: 5, melt: 0.05 },
    ),
    ...curveChain(
      "cord",
      [
        [2.2, 0.14, 2.4, 0.13],
        [3.6, 0.14, 5.2, 0.13],
        [5.4, 0.14, 5.4, 0.13],
        [6.6, 0.3, 6.3, 0.13],
      ],
      bare,
      { steps: 5, melt: 0.05 },
    ),
    ball("knot", [6.9, 0.52, 6.45], [0.62, 0.52, 0.52]),
    rod("cord", [7.45, 0.45, 6.6], [7.8, 0.42, 6.7], 0.42),
  ];
  // Threads that fan out on the wood.
  for (let i = 0; i < 15; i++) {
    const s = (i - 7) / 7;
    const far = 4 - 0.5 * s * s + 0.3 * Math.sin(i * 4.1);
    shapes.push(
      ...curveChain(
        "tassel",
        [
          [7.7, 0.42 + 0.12 * Math.cos(i * 2.6), 6.7 + 0.22 * s, 0.15],
          [9.1, 0.36 + 0.14 * Math.cos(i * 1.7), 6.95 + 0.7 * s, 0.14],
          [7.7 + far, 0.12, 7.2 + 1.25 * s, 0.1],
        ],
        bare,
        { steps: 3, melt: 0.05 },
      ),
    );
  }
  const whole = new Solid(shapes);
  return {
    shapes,
    paint: (p, tag) => {
      const n = whole.normal(...p);
      const bright = fromOutside(n);
      if (tag !== "paper") {
        const color =
          tag === "gold"
            ? polished(BRASS, n)
            : blend("#c98a24", "#f7d27a", 0.5 + grit(p, 3));
        return { color, glow: 0.01, bright };
      }
      const d = sub(p, flame);
      const far = length(d);
      const straight = Math.max(0, dot(n, d) / far);
      const lit = (0.4 + 0.6 * straight) / (1 + (far / 5) ** 2);
      const rib = smooth(0.16, 0.06, between(p[0], p[2]));
      const red = blend("#b3121c", "#ee4326", smooth(0.1, 0.5, lit));
      const creased = 0.95 + 0.25 * grit(p, 0.8);
      return {
        color: blend(red, "#7c0d14", 0.6 * rib),
        glow: Math.min(1, 1.9 * lit * creased * (1 - 0.5 * rib)),
        bright: 0.8 * bright + 2,
      };
    },
    bump: (p, tag) => (tag === "paper" ? 0.03 * grit(p, 1.6) : 0),
  };
}

/** How high the inside of a dish is, on which things lie. */
const DISH = 0.47;
function sillDish(r: number) {
  return [
    loop("foot", r * 0.6, 0.16, 0.14),
    lathe(
      "dish",
      [
        [0, 0.36],
        ...curved([
          [r * 0.8, 0.36],
          [r * 0.92, 0.55],
          [r, 0.95],
        ]),
      ],
      0.22,
      seam,
    ),
    loop("rim", r, 0.97, 0.12),
  ];
}

/**
 * Three carps of cloth on a pole, 25 cm tall, as people put on a shelf. With
 * no wind indoors they hang down a little.
 */
export function carpStand(): Thing {
  // They swim to the left, where the cat is.
  const pole = 5;
  const cloth = ["#2b3350", "#d8433f", "#2f7fb8"];
  const fishes = [
    { up: 18.9, size: 1, turn: 0.24 },
    { up: 13.2, size: 0.84, turn: 0.3 },
    { up: 8.4, size: 0.68, turn: 0.2 },
  ].map(({ up, size, turn }) => {
    const along = unit([-Math.cos(turn), -0.2, -Math.sin(turn)]);
    const face = unit(cross([0, 1, 0], along));
    const axes: Axes = [along, cross(along, face), face];
    return { size, axes, at: [pole - 1.5, up, 0.7] as Vec };
  });
  const long = 10.6;
  /** How far its middle hangs down, along its length. */
  const low = (x: number) => 0.034 * Math.max(0, x) ** 2;
  const fat = (x: number) => {
    const t = Math.min(1, Math.max(0, x / long));
    return 1.42 + 0.95 * t - 1.75 * t * t;
  };
  const hung = (s: Shape): Shape => ({
    ...s,
    middle: sub(s.middle, [0, low(s.middle[0]), 0]),
    reach: s.reach + 2.4,
    gap: (x, y, z) => s.gap(x, y + low(x), z) * 0.8,
  });
  /** Its body, round at the mouth and flat where the tail begins. */
  const body: Shape = {
    ...bare,
    lift: 0,
    tag: "fish",
    middle: [long / 2, 0, 0],
    reach: long / 2 + 1.7,
    melt: 0.05,
    gap: (x, y, z) => {
      const h = fat(x);
      const d = h * (0.92 - 0.62 * Math.min(1, Math.max(0, x / long)));
      const k0 = Math.hypot(y / h, z / d);
      const k1 = Math.hypot(y / (h * h), z / (d * d));
      const round = k1 < 1e-6 ? -d : (k0 * (k0 - 1)) / k1;
      return Math.max(round, -x, x - long);
    },
  };
  const sway = (x: number, y: number) => 0.16 * Math.sin(1.5 * x + 0.9 * y);
  const fish: Shape[] = [
    body,
    sheet(
      "tail",
      [
        [long - 0.5, 0.56],
        [long + 0.9, 0.9],
        [long + 3.6, 2.35],
        [long + 2.9, 0.1],
        [long + 3.3, -2.2],
        [long + 0.9, -0.85],
        [long - 0.5, -0.56],
      ],
      sway,
      0.16,
    ),
    sheet(
      "fin",
      [
        [3.6, -0.3],
        [5.6, -0.75],
        [6.1, -1.9],
        [4.5, -1.35],
      ],
      (x, y) => fat(x) * 0.8 - 0.1 * (y + 0.3) + 0.12 * (x - 3.6),
      0.12,
    ),
  ].map(hung);
  const ring = lathe(
    "ring",
    [
      [1.42, -0.04],
      [1.42, 0.04],
    ],
    0.2,
    {
      axes: [
        [0, 1, 0],
        [1, 0, 0],
        [0, 0, 1],
      ],
      melt: 0.05,
    },
  );
  const hub: Vec = [pole, 23.3, 0.42];
  const shapes: Shape[] = [
    lathe(
      "wood",
      [
        [0, 0.3],
        [3.7, 0.3],
        [3.75, 0.75],
        [3.1, 1.05],
        [0, 1.15],
      ],
      0.5,
      { ...seam, middle: [pole, 0, 0] },
    ),
    ball("wood", [pole, 1.35, 0], [0.85, 0.6, 0.85], undefined, 0.3),
    rod("pole", [pole, 0.6, 0], [pole, 24.6, 0], 0.24, 0.19),
    ball("gold", [pole, 25.1, 0], [0.55, 0.55, 0.55]),
    ball("gold", hub, [0.42, 0.42, 0.24]),
  ];
  for (let i = 0; i < 8; i++) {
    const axes = sillTurn((i * tau) / 8 + 0.2);
    shapes.push(
      rod("gold", hub, add(hub, scale(axes[0], 1.2)), 0.07),
      box("vane", add(hub, scale(axes[0], 1.3)), [0.5, 0.24, 0.05], 0.04, {
        axes,
      }),
    );
  }
  fishes.forEach(({ at, axes, size }, i) => {
    shapes.push(
      ...moved(
        [...fish, ring].map((s) => ({ ...s, tag: `${s.tag}${i}` })),
        at,
        axes,
        size,
      ),
    );
    // Its mouth hangs from the pole by two threads.
    const knot: Vec = [pole, at[1] + 2.1 * size, 0];
    for (const s of [-1, 1])
      shapes.push(
        rod(
          "cord",
          knot,
          add(
            at,
            add(scale(axes[1], 0.7 * size), scale(axes[2], s * 1.24 * size)),
          ),
          0.05,
        ),
      );
  });
  const skin = (p: Vec, tag: string): string => {
    const i = Number(tag.slice(-1));
    const { at, axes, size } = fishes[i];
    const d = scale(sub(p, at), 1 / size);
    const x = dot(d, axes[0]);
    const y = dot(d, axes[1]) + low(x);
    const own = cloth[i];
    const pale = "#f6ead0";
    if (tag.startsWith("tail"))
      return Math.abs((((y / (0.4 + 0.16 * (x - long))) % 1) + 1) % 1) < 0.2
        ? blend(own, pale, 0.55)
        : own;
    if (tag.startsWith("fin")) return blend(own, pale, 0.45);
    if (x < 0.05) return "#5a1f28";
    const h = y / fat(x);
    const eye = Math.hypot(x - 1.75, y - 0.32);
    if (eye < 0.46) return "#1b1c26";
    if (eye < 0.92) return "#fbf6e8";
    // The gill, the belly, and then scales, each lying over the next.
    const gill = x - 3.3 - 0.35 * h * h;
    if (gill < 0) return h < -0.62 ? pale : own;
    if (gill < 0.3 || h < -0.72) return pale;
    const around = Math.asin(Math.min(1, Math.max(-1, h))) * 1.5;
    for (let k = 0; k < 11; k++) {
      const row = around / 1.16 + (k % 2) / 2;
      const off = (row - Math.round(row)) * 1.16;
      const away = Math.hypot(x - 3.3 - k * 0.76, off);
      if (away < 0.7) return away > 0.54 ? pale : blend(own, pale, 0.03 * k);
    }
    return own;
  };
  return {
    shapes,
    paint: (p, tag) => {
      if (tag === "gold" || tag === "vane")
        return { color: tag === "gold" ? "#e9b64e" : "#f0c96a", gloss: 0.6 };
      if (tag === "pole" || tag === "wood")
        return { color: "#a4673f", gloss: 0.2 };
      if (tag === "cord") return { color: "#f3e6c8" };
      if (tag.startsWith("ring")) return { color: "#f3e6c8", gloss: 0.1 };
      return { color: skin(p, tag), gloss: 0.06, bright: 0.1 };
    },
    bump: (p, tag) =>
      /^(fish|tail|fin)/.test(tag)
        ? 0.09 * grit(p, 0.9) + 0.01 * grit(p, 7)
        : 0,
  };
}

/**
 * A rabbit of paper over hoops and ribs of wire, flat between them, that looks
 * at the cat. A candle burns low in its body.
 */
export function rabbitLantern(): Thing {
  const axes = leaning(-27);
  // It stands well forward, so that the paper before it is the brightest.
  const flame: Vec = [1, 3.7, 2.4];
  const papered = (
    tag: string,
    line: [number, number][],
    /** How high each hoop is. */
    hoops: number[],
    [cx, cz]: [number, number] = [0, 0],
  ) => {
    const [low, high] = [line[0][1], line[line.length - 1][1]];
    const outline = within([[-1, low], ...line, [-1, high]]);
    const step = tau / 10;
    const wide = Math.max(...line.map(([r]) => r));
    /** Where it is across one strip of paper: a half at the wire. */
    const across = (x: number, z: number) => {
      const a = Math.atan2(x - cx, z - cz) / step;
      return Math.abs(a - Math.round(a));
    };
    const shape: Shape = {
      ...bare,
      tag,
      middle: [cx, (low + high) / 2, cz],
      melt: 0.12,
      reach: Math.hypot(wide, (high - low) / 2) + 0.2,
      gap: (x, y, z) => {
        const r = Math.hypot(x - cx, z - cz);
        const flat = Math.cos(across(x, z) * step) / Math.cos(step / 2);
        return (outline(r * flat, y) - 0.1) * 0.9;
      },
    };
    /** How near a wire is: 1 on it. */
    const wire = ([x, y, z]: Vec) => {
      const rib = Math.hypot(x - cx, z - cz) * (0.5 - across(x, z)) * step;
      const hoop = Math.min(...hoops.map((at) => Math.abs(y - at)));
      return smooth(0.17, 0.05, Math.min(rib, hoop));
    };
    return { shape, wire };
  };
  const body = papered(
    "body",
    [
      [4.7, 0.5],
      [6, 2.7],
      [6.1, 5.2],
      [4.9, 7.8],
      [3, 9.3],
    ],
    [2.7, 5.2, 7.8],
  );
  const head = papered(
    "head",
    curved(
      [
        [2.6, 8.7],
        [4.5, 10],
        [5.05, 11.9],
        [4.4, 13.8],
        [2.6, 15.1],
        [0.4, 15.6],
      ],
      2,
    ),
    [10, 13.8],
    [0, 1.1],
  );
  const ears = [-1, 1].map((side) => {
    const lean = leaning(side * 12, 6, side * -(side < 0 ? 9 : 20));
    const root: Vec = [side * 1.8, 14.2, 0.8];
    const middle = add(root, scale(lean[1], 3.35));
    return { lean, middle };
  });
  const parts: Shape[] = [
    lathe(
      "band",
      [
        [4.75, 0.14],
        [4.85, 0.75],
      ],
      0.24,
      seam,
    ),
    body.shape,
    head.shape,
    // A pleated ruff hides where the head was put on.
    {
      ...bare,
      tag: "ruff",
      middle: [0, 9.1, 0.4],
      melt: 0.04,
      reach: 5.4,
      gap: (x, y, z) => {
        const [r, a] = [Math.hypot(x, z - 0.4), Math.atan2(x, z - 0.4)];
        const fold = 0.24 * Math.sin(26 * a) * smooth(2.4, 4.6, r);
        const flat = Math.abs(y - 9.35 + 0.16 * (r - 2.6) + fold) - 0.07;
        const out = Math.max(r - 4.9, 2.2 - r);
        return (
          (Math.hypot(Math.max(0, flat), Math.max(0, out)) +
            Math.min(0, Math.max(flat, out))) *
          0.55
        );
      },
    },
    ...ears.map(({ lean, middle }) =>
      ball("ear", middle, [1.35, 3.5, 0.5], lean),
    ),
    ...[-1, 1].map((side) =>
      lying(ball("paw", [side * 2.35, 0.5, 5.5], [1.45, 1.15, 1.75])),
    ),
    ball("snout", [0, 11, 5.75], [1.5, 1, 0.75], undefined, 0.25),
  ];
  const ink = (p: Vec): string | null => {
    const [x, y, z] = p;
    if (z < 2) return null;
    if (Math.hypot(Math.abs(x) - 2.15, (y - 12.3) * 0.88) < 0.62)
      return Math.hypot(Math.abs(x) - 2.05 + 0.1, y - 12.6) < 0.2
        ? "#f4e6cf"
        : "#33202a";
    if (y < 11.75 && y > 11.05 && Math.abs(x) < (y - 11) * 0.72)
      return "#d9566a";
    return null;
  };
  const whole = new Solid(parts);
  const turned = ([x, y, z]: Vec) =>
    add(add(scale(axes[0], x), scale(axes[1], y)), scale(axes[2], z));
  return {
    shapes: moved(parts, [0, 0, 0], axes),
    paint: (at, tag) => {
      const p = inAxes(axes, [0, 0, 0], at);
      const n = whole.normal(...p);
      const d = sub(p, flame);
      const far = length(d);
      const straight = Math.max(0, dot(n, d) / far);
      const lit = (0.45 + 0.55 * straight) / (1 + (far / 3.6) ** 2);
      // By day light comes through the paper from every side as well.
      const bright = 0.55 * fromOutside(turned(n)) + 5;
      if (tag === "band" || tag === "ruff")
        return {
          color: tag === "band" ? "#b8242f" : "#d8323a",
          glow: tag === "band" ? 0.16 : 0.75 * lit,
          bright,
        };
      const mark = ink(p);
      if (mark && (tag === "head" || tag === "snout"))
        return { color: mark, glow: 0.03, bright };
      let wire = 0;
      let color = blend("#f6e4c0", "#fff6e2", 0.5 + grit(p, 1.4));
      if (tag === "body") wire = body.wire(p);
      if (tag === "head") {
        wire = head.wire(p);
        const cheek = Math.hypot(Math.abs(p[0]) - 3.15, p[1] - 10.95);
        color = blend(color, "#f2a08c", 0.75 * smooth(1, 0.35, cheek));
      }
      if (tag === "ear") {
        const { lean, middle } = ears[p[0] < 0 ? 0 : 1];
        const [u, v] = inAxes(lean, middle, p);
        const edge = Math.hypot(u / 1.35, v / 3.5);
        wire = smooth(0.86, 0.95, edge);
        color = blend(color, "#f3a596", 0.8 * smooth(0.72, 0.55, edge));
      }
      const creased = 0.94 + 0.3 * grit(p, 0.9);
      return {
        color: blend(color, "#a5744a", 0.62 * wire),
        glow: Math.min(
          1,
          (tag === "paw" ? 0.9 : 2) * lit * creased * (1 - 0.6 * wire),
        ),
        bright: bright * (1 - 0.3 * wire),
      };
    },
    bump: (p) => 0.05 * grit(p, 1.8) + 0.02 * grit(p, 5),
  };
}

/**
 * One cake lies on the dish, one leans on it and shows the flower that its
 * mould pressed in, and one has been cut.
 */
export function mooncakes(): Thing {
  const [wide, high] = [3.1, 1.4];
  /** The raised pattern of the top, from 0 to 1. */
  const relief = (u: number, w: number) => {
    const r = Math.hypot(u, w);
    const a = Math.atan2(w, u);
    const k = a - (tau / 8) * Math.round((a * 8) / tau);
    const petal = Math.hypot((r - 1.4) / 0.78, (k * r) / 0.44);
    const ring = Math.abs(r - 2.62);
    return Math.max(
      smooth(1.05, 0.8, petal),
      smooth(0.24, 0.12, ring),
      smooth(0.42, 0.3, r),
    );
  };
  const cake = (tag: string, at: Vec, axes: Axes, isCut = false) => {
    const shape: Shape = {
      ...bare,
      tag,
      middle: at,
      melt: 0.05,
      reach: 3.7,
      gap: (x, y, z) => {
        const [u, v, w] = inAxes(axes, at, [x, y, z]);
        const r = Math.hypot(u, w);
        const lobe = Math.abs(Math.cos(6 * Math.atan2(w, u))) ** 0.6;
        const side = r - wide - 0.24 * lobe + 0.24;
        const top = Math.abs(v) - high - (v > 0 ? 0.14 * relief(u, w) : 0);
        const [a, b] = [side + 0.24, top + 0.24];
        const d =
          Math.hypot(Math.max(0, a), Math.max(0, b)) +
          Math.min(0, Math.max(a, b)) -
          0.24;
        return (isCut ? softly(d, w, 0.08) : d) * 0.8;
      },
    };
    return { shape, at, axes };
  };
  const flat = DISH + high;
  const cakes = [
    cake("cake0", [1.1, flat, -3], leaning(12)),
    cake("cake1", [-3, DISH + 3.34, 1.05], leaning(-8, -52)),
    cake("cake2", [3.15, flat, 3.1], leaning(-9), true),
  ];
  return {
    shapes: [...sillDish(7.4), ...cakes.map(({ shape }) => shape)],
    paint: (p, tag) => {
      if (!tag.startsWith("cake"))
        return {
          color:
            tag === "rim"
              ? "#a8c8bd"
              : blend("#2c7378", "#4f9a98", 0.5 + grit(p, 0.8)),
          gloss: 0.6,
        };
      const i = Number(tag.slice(-1));
      const { at, axes } = cakes[i];
      const [u, v, w] = inAxes(axes, at, p);
      const r = Math.hypot(u, w);
      if (i === 2 && w > -0.07) {
        // Crust, sweet paste, and the yolk in the middle.
        const crust = Math.min(wide - Math.abs(u), high - Math.abs(v));
        const yolk = Math.hypot(u + 0.1, v * 1.05);
        if (yolk < 1.02)
          return {
            color: blend("#f08a1c", "#ffb63e", smooth(1, 0.4, yolk)),
            gloss: 0.1,
          };
        return {
          color:
            crust < 0.27
              ? "#d39a55"
              : blend("#5a2620", "#7c3a2c", 0.5 + grit(p, 2.5)),
          gloss: 0.12,
        };
      }
      const raised = v > high - 0.12 ? relief(u, w) : 0;
      const baked = blend("#c47a34", "#dc9a4c", 0.5 + 1.1 * grit(p, 0.9));
      const rim = smooth(2.5, 3, r) * smooth(0.5, 1.2, v);
      return {
        color: blend(baked, "#8f441b", Math.max(0.72 * raised, 0.5 * rim)),
        gloss: 0.24,
      };
    },
    bump: (p, tag) => (tag.startsWith("cake") ? 0.03 * grit(p, 3) : 0),
  };
}

/** Grains of rice that stick together: 1 on the back of one, 0 between them. */
function grains(p: Vec): number {
  const size = 0.46;
  const q = scale(p, 1 / size);
  const cell = q.map((v) => Math.floor(v - 0.5));
  let best = 9;
  for (let i = 0; i < 8; i++) {
    const [a, b, c] = [i & 1, (i >> 1) & 1, i >> 2].map((v, k) => v + cell[k]);
    const any = (k: number) => {
      const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + k * 53.3) * 43758.5;
      return v - Math.floor(v);
    };
    const d = sub(q, [
      a + 0.3 + 0.4 * any(1),
      b + 0.3 + 0.4 * any(2),
      c + 0.3 + 0.4 * any(3),
    ]);
    const long = unit([any(4) - 0.5, any(5) - 0.5, any(6) - 0.5]);
    const by = dot(d, long);
    best = Math.min(best, dot(d, d) - 0.72 * by * by);
  }
  return smooth(0.55, 0.12, Math.sqrt(best));
}

/**
 * Sticky rice in bamboo leaves: one parcel still tied, and one that somebody
 * has opened, on its own leaves.
 */
export function leafParcels(): Thing {
  /** A pyramid with three sides and round corners. */
  const pyramid = (at: Vec, s: number, turn: number) => {
    const axes = leaning(turn);
    const corner = (x: number, y: number, z: number) =>
      [x * s, y * s, z * s] as Vec;
    const [a, b, c, d] = [
      corner(-2.65, 0, 1.55),
      corner(2.65, 0, 1.55),
      corner(0, 0, -2.6),
      corner(0.3, 4.6, 0.1),
    ];
    const middle = scale(add(add(a, b), add(c, d)), 0.25);
    const planes = [
      [a, b, c],
      [a, b, d],
      [a, c, d],
      [b, c, d],
    ].map(([p, q, r]) => {
      const n = unit(cross(sub(q, p), sub(r, p)));
      const out = dot(sub(middle, p), n) > 0 ? scale(n, -1) : n;
      return { out, off: dot(out, p) };
    });
    const foot: Vec = [at[0], at[1] + 0.42, at[2]];
    const gap = (x: number, y: number, z: number) => {
      const p = inAxes(axes, foot, [x, y, z]);
      let h = -9;
      for (const { out, off } of planes) h = softly(h, dot(p, out) - off, 1.1);
      return h - 0.42;
    };
    const centre = add(foot, [0, 1.6 * s, 0]);
    return { gap, axes, foot, centre, reach: 3.9 * s + 0.6 };
  };
  const tied = pyramid([-3.9, 0, 0.4], 1.36, 14);
  const open = pyramid([4.3, 0.16, -0.6], 1.2, -8);
  const [right, up, front] = tied.axes;
  // Twine lies on the leaves wherever it goes.
  const twine = (n: Vec, off: number): Shape => {
    const [a, b, c] = unit(n);
    const [ox, oy, oz] = tied.foot;
    return {
      ...bare,
      tag: "twine",
      middle: tied.centre,
      melt: 0.05,
      reach: tied.reach + 0.3,
      gap: (x, y, z) => {
        const flat = (x - ox) * a + (y - oy) * b + (z - oz) * c - off;
        return (Math.hypot(tied.gap(x, y, z) - 0.03, flat) - 0.13) * 0.85;
      },
    };
  };
  const on = (u: number, v: number, w: number): Vec =>
    add(tied.foot, add(add(scale(right, u), scale(up, v)), scale(front, w)));
  const knot = on(0.1, 2.75, 1.72);
  const string = (points: [number, number, number][]) =>
    curveChain(
      "twine",
      points.map(([u, v, w]): [number, number, number, number] => [
        ...on(u, v, w),
        0.11,
      ]),
      bare,
      { steps: 4, melt: 0.05 },
    );
  const shapes: Shape[] = [
    {
      ...bare,
      tag: "leaf",
      middle: tied.centre,
      melt: 0.05,
      reach: tied.reach,
      gap: (x, y, z) => tied.gap(x, y, z) * 0.9,
    },
    {
      ...bare,
      tag: "rice",
      middle: open.centre,
      melt: 0.1,
      reach: open.reach,
      gap: (x, y, z) => (open.gap(x, y, z) - 0.12 * grit([x, y, z], 1.7)) * 0.8,
    },
    twine([0.05, 1, 0.08], 2.65),
    twine([-0.1, 1, 0.05], 3.35),
    twine([1, 0.06, 0.25], 0.2),
    ball("twine", knot, [0.3, 0.26, 0.26]),
    ...string([
      [0.1, 2.75, 1.75],
      [-0.8, 3.35, 2.05],
      [-1.25, 2.85, 2.2],
      [0.1, 2.72, 1.8],
    ]),
    ...string([
      [0.1, 2.75, 1.75],
      [1.05, 3.3, 2],
      [1.4, 2.7, 2.2],
      [0.1, 2.72, 1.8],
    ]),
    ...string([
      [0.1, 2.75, 1.8],
      [0.45, 2, 2.35],
      [0.3, 1.1, 2.72],
    ]),
    // The tip of the last leaf sticks out of the top.
    ...foliage(
      "wrap",
      on(0.1, 5.4, -0.1),
      [-0.55, 0.75, 0.2],
      [0.6, 0.4, 0.6],
      {
        long: 2.5,
        wide: 1.5,
        bend: 0.3,
      },
    ),
    // Its own leaves have opened under the other one, and curl up again.
    ...foliage("wrap", [-1.1, 0.1, 1.3], [1, 0, 0.03], [0, 1, 0], {
      long: 11.6,
      wide: 5,
      bend: -0.16,
      fold: 0.42,
      lies: true,
    }).map(lying),
    ...foliage("wrap", [10.1, 0.08, 1.2], [-0.95, 0, -0.34], [0, 1, 0], {
      long: 10,
      wide: 4,
      bend: -0.12,
      fold: 0.3,
      lies: true,
    }).map(lying),
    ...curveChain(
      "twine",
      [
        [6.2, 0.12, 5.6, 0.11],
        [7.4, 0.12, 6.4, 0.11],
        [8.7, 0.12, 5.5, 0.11],
        [9.7, 0.12, 6.1, 0.1],
      ],
      bare,
      { steps: 5, melt: 0.05 },
    ),
  ];
  return {
    shapes,
    paint: (p, tag) => {
      if (tag === "rice")
        return {
          color: blend("#e6d6b2", "#fffcf4", 0.3 + 0.8 * grains(p)),
          gloss: 0.25,
        };
      if (tag === "twine")
        return { color: blend("#c9a568", "#efdcae", 0.5 + grit(p, 5)) };
      if (tag !== "leaf")
        return {
          color:
            tag === "wrap-rib"
              ? "#a9ab62"
              : blend("#5f7434", "#84924a", 0.5 + grit(p, 1.1)),
          gloss: 0.2,
        };
      // Leaf over leaf, each a little darker where the next one lies on it.
      const [u, v, w] = inAxes(tied.axes, tied.foot, p);
      const strip = (0.62 * v + (w > u * 0.6 ? 0.5 : -0.5) * u) / 1.7 + 0.35;
      const k = strip - Math.floor(strip);
      const tone = 0.45 + 0.35 * Math.sin(Math.floor(strip) * 2.4);
      const color = blend("#46602c", "#7f9148", tone + 0.8 * grit(p, 1.2));
      return {
        color: blend(color, "#2c3f1d", 0.75 * smooth(0.14, 0, k)),
        gloss: 0.2,
      };
    },
    // Veins run along the leaf.
    bump: (p, tag) => {
      if (tag === "leaf") {
        const [u, v, w] = inAxes(tied.axes, tied.foot, p);
        return (
          0.012 * Math.sin((0.62 * v + (w > u * 0.6 ? 0.5 : -0.5) * u) * 24)
        );
      }
      return tag === "rice" ? 0.065 * grains(p) : 0;
    },
  };
}

/** A bowl of small puffed cushions of fried dough, one of which rolled off. */
export function doughBowl(): Thing {
  const buns: { at: Vec; axes: Axes }[] = [
    // Round the edge of the bowl, then two layers on top.
    [-5, 6.2, 1.2, 30, 20, 25],
    [-3, 6.3, 4.2, -20, -15, -12],
    [0.3, 6.1, 5.2, 14, -28, 10],
    [3.4, 6.3, 3.9, 40, -20, -18],
    [5.2, 6.4, 0.6, 80, 10, 14],
    [3.6, 6.5, -3.4, 20, 0, -20],
    [0, 6.6, -4.6, -35, 12, 8],
    [-3.6, 6.5, -3, 15, 0, 22],
    [-2.6, 8.1, 1, 50, -24, -20],
    [0.5, 8.3, 2.6, -28, -30, 16],
    [2.9, 8.2, 0, 10, -10, -26],
    [0.2, 8.5, -1.8, 65, 14, 10],
    [0.2, 10.2, 0.5, 24, -22, 14],
    [9.6, 1.6, 2.4, 38, 78, 4],
  ].map(([x, y, z, turn, back, side]) => ({
    at: [x, y, z],
    axes: leaning(turn, back, side),
  }));
  const wall = lathe(
    "bowl",
    [
      [0, 0.6],
      ...curved([
        [3.1, 0.6],
        [5, 1.35],
        [6.45, 2.9],
        [7.15, 4.7],
        [7.32, 6.3],
      ]),
    ],
    0.34,
    seam,
  );
  return {
    shapes: [
      loop("foot", 3.4, 0.34, 0.32),
      wall,
      ball("bun0", [0, 5.6, 0], [6.6, 1, 6.6]),
      ...buns.map(({ at, axes }, i) =>
        rough(
          box(`bun${i}`, at, [1.95, 1.3, 1.65], 1.2, { axes, melt: 0.05 }),
          0.3,
          0.8,
        ),
      ),
    ],
    paint: (p, tag) => {
      if (tag.startsWith("bun")) {
        const { at, axes } = buns[Number(tag.slice(3))];
        const [, v] = inAxes(axes, at, p);
        const fried = blend(
          "#b4631f",
          "#e8a548",
          0.55 + 1.1 * grit(p, 0.75) + 0.3 * grit(p, 2.6),
        );
        // It swims in the oil, so its waist stays pale.
        const waist = smooth(
          0.42,
          0.08,
          Math.abs(v - 0.1 + 0.6 * grit(p, 0.8)),
        );
        return { color: blend(fried, "#f6d28c", 0.62 * waist), gloss: 0.14 };
      }
      const [x, y, z] = p;
      const a = (Math.atan2(x, z) / tau) * 22;
      const k = Math.abs(a - Math.round(a)) * 2;
      const tooth = Math.abs(y - 4.85 - 0.75 * (k - 0.5)) < 0.2;
      const line = Math.abs(y - 5.75) < 0.13 || Math.abs(y - 3.95) < 0.13;
      const isBlue = tag === "bowl" && (tooth || line);
      return {
        color: isBlue
          ? "#1d5a9c"
          : tag === "bowl" && y > 6.2
            ? "#d8a83e"
            : "#f6f1e4",
        gloss: 0.5,
      };
    },
    bump: (p, tag) =>
      tag.startsWith("bun") ? 0.1 * grit(p, 2) + 0.04 * grit(p, 6) : 0,
  };
}

/** A ring about a line that runs from left to right. */
const hoop = (tag: string, middle: Vec, r: number, thick: number) =>
  lathe(
    tag,
    [
      [r, -0.02],
      [r, 0.02],
    ],
    thick,
    {
      middle,
      axes: [
        [0, 1, 0],
        [1, 0, 0],
        [0, 0, 1],
      ],
      melt: 0.06,
    },
  );

/**
 * A round water toy of bright plastic, 17 cm long. It has been put down on its
 * fat tank, which has a flat foot, with its handle on the wood behind it.
 */
export function waterPistol(): Thing {
  const turn = 0.36;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const axes: Axes = [
    [c, 0, s],
    [0, 1, 0],
    [-s, 0, c],
  ];
  const level = 3.9;
  return {
    shapes: moved(
      [
        egg("body", [-1, 7.9, 0], [5.3, 2.35, 2.2], bare, { melt: 0.6 }),
        rod("body", [1, 8, 0], [5.4, 8, 0], 1.7, 1.45),
        hoop("ring", [5.6, 8, 0], 1.42, 0.8),
        rod("nose", [5.6, 8, 0], [7.4, 8, 0], 1.2, 0.95),
        hoop("nose", [8, 8, 0], 0.85, 0.9),
        // Where the water goes in.
        rod("ring", [-1.6, 9.6, 0], [-1.6, 10.5, 0], 1.15),
        bone("grip", [-4.2, 7, 0], [-5.6, 1.55, 0], 1.5, 1.55, bare, {
          melt: 0.7,
        }),
        rod("nose", [-1.9, 6, 0], [-2.2, 4.5, 0], 0.6, 0.66),
        rod("ring", [1.7, 5.2, 0], [1.7, 6.4, 0], 1.9),
        ball("tank", [1.7, 3.35, 0], [3.4, 2.75, 3.3], undefined, 0.1),
        lathe(
          "ring",
          [
            [0, 0.3],
            [2.5, 0.3],
            [2.7, 0.75],
          ],
          0.6,
          { ...seam, middle: [1.7, 0, 0] },
        ),
      ],
      [0, 0, 0],
      axes,
    ),
    paint: ([, y], tag) => {
      if (tag === "tank") {
        const isLine = Math.abs(y - level) < 0.1;
        return {
          color: isLine ? "#f2fdff" : y < level ? "#2aa9dc" : "#c3eaf3",
          gloss: 0.85,
          bright: 0.3,
        };
      }
      const colors: Record<string, string> = {
        body: "#ffcf33",
        ring: "#ee4f43",
        nose: "#ff7d38",
        grip: "#ff7d38",
      };
      return { color: colors[tag], gloss: 0.5 };
    },
  };
}

/** Half-moons of rice dough, pinched shut along the curve, on pine needles. */
export function ricePlate(): Thing {
  const shapes: Shape[] = sillDish(7.8);
  const cake = (tag: string, at: Vec, axes: Axes) => {
    const belly = ball("", [0, 0, 0], [2.62, 2.72, 1.32]);
    shapes.push({
      ...bare,
      tag,
      middle: add(at, scale(axes[1], 1.2)),
      melt: 0.05,
      reach: 3.3,
      gap: (x, y, z) => {
        const [u, v, w] = inAxes(axes, at, [x, y, z]);
        const body = softly(belly.gap(u, v, w), -v - 0.2, 1.3);
        const a = Math.atan2(v, u);
        const off = (Math.hypot(u / 2.66, v / 2.76) - 1) * 2.7;
        const seam = softly(
          Math.hypot(off, w * 1.1) - 0.24 - 0.04 * Math.cos(15 * a),
          -v - 0.1,
          0.3,
        );
        // The seam runs into the dough on both sides of it.
        const k = Math.max(0, 0.55 - Math.abs(body - seam)) / 0.55;
        return (Math.min(body, seam) - (k * k * k * 0.55) / 6) * 0.8;
      },
    });
  };
  const y = DISH;
  // Three stand in front, leaning on those behind, and the rest lie on top.
  cake("cream", [-4.4, y + 0.55, -0.6], leaning(28, 24, 6));
  cake("rose", [4.4, y + 0.55, -0.9], leaning(-24, 26, -5));
  cake("jade", [0, y + 0.5, -2.2], leaning(4, 18, 0));
  cake("jade", [-2.9, y + 0.5, 3], leaning(16, 38, 4));
  cake("cream", [2.75, y + 0.5, 3.2], leaning(-10, 36, -4));
  cake("rose", [-0.3, y + 3, 1.3], leaning(8, 48, 7));
  // Needles in pairs, from under the cakes.
  for (let i = 0; i < 26; i++) {
    const a = (tau * i) / 26 + 0.3 * Math.sin(i * 3.7);
    const r = 6.3 + 0.9 * Math.sin(i * 2.3);
    const from: Vec = [2.6 * Math.cos(a), DISH + 0.12, 2.6 * Math.sin(a)];
    const b = a + 0.22 * Math.sin(i * 5.1);
    const to: Vec = [
      r * Math.cos(b),
      DISH + 0.3 + 0.45 * Math.abs(Math.sin(i * 1.9)),
      r * Math.sin(b),
    ];
    shapes.push(rod("pine", from, to, 0.08, 0.045));
  }
  const tones: Record<string, [string, string]> = {
    rose: ["#eb9aa9", "#f9c3c8"],
    cream: ["#efe4cb", "#fffaf0"],
    jade: ["#7f9f58", "#aac07e"],
    pine: ["#24502f", "#47793f"],
  };
  return {
    shapes,
    paint: (p, tag) => {
      const tone = tones[tag];
      if (tone)
        return {
          color: blend(...tone, 0.55 + 0.9 * grit(p, 1.1)),
          gloss: tag === "pine" ? 0.1 : 0.32,
        };
      // Dark lacquered wood, red on the rim.
      return { color: tag === "rim" ? "#a83a2a" : "#4d2519", gloss: 0.55 };
    },
    bump: (p, tag) => (tones[tag] && tag !== "pine" ? 0.05 * grit(p, 1.8) : 0),
  };
}

/** The first tulips of the year, picked and put in a jar. */
export function tulips(): Thing {
  const jar = 2.7;
  const glass = "#cfe6e8";
  const red = ["#c9202f", "#ee5a4e"];
  const gold = ["#e59a1b", "#ffd35a"];
  const picked: { at: Vec; turn: number; side: number; color: string[] }[] = [
    { at: [-4.6, 17.6, 0.8], turn: 20, side: 22, color: red },
    { at: [-1.5, 21.4, -0.8], turn: 70, side: 7, color: gold },
    { at: [1.3, 18.6, 2], turn: 130, side: -5, color: red },
    { at: [3.4, 21.8, -0.4], turn: 10, side: -12, color: red },
    { at: [5.8, 16.4, 0.6], turn: 50, side: -28, color: gold },
  ];
  const cups = picked.map(({ at, turn, side, color }) => {
    const [x, y, z] = leaning(0, 6, side);
    const petal = (i: number, out: number, tall: number) => {
      const a = ((turn + i * 60) * Math.PI) / 180;
      const way = add(scale(x, Math.cos(a)), scale(z, Math.sin(a)));
      const across = add(scale(x, -Math.sin(a)), scale(z, Math.cos(a)));
      return { way, across, at: add(at, scale(way, out)), tall };
    };
    return {
      at,
      up: y,
      color,
      petals: Array.from({ length: 6 }, (_, i) =>
        petal(i, i % 2 ? 0.78 : 0.52, i % 2 ? 1.95 : 2.15),
      ),
    };
  });
  const leaves: { at: Vec; side: number; back: number; long: number }[] = [
    { at: [-3.1, 11, 1.4], side: 24, back: 4, long: 6 },
    { at: [2.9, 11.6, 1.6], side: -20, back: -3, long: 6.6 },
    { at: [0.2, 12, -1.6], side: 4, back: 8, long: 6.8 },
  ];
  return {
    shapes: [
      ...cups.flatMap(({ at, up, petals: own }, k) => [
        ...own.map((o) =>
          ball(
            `cup${k}`,
            o.at,
            [0.98, o.tall, 0.5],
            [o.across, up, o.way],
            0.06,
          ),
        ),
        ...curveChain(
          "stem",
          [
            [at[0] * 0.12, 1, at[2] * 0.2, 0.24],
            [at[0] * 0.3, 7, at[2] * 0.4, 0.24],
            [at[0] * 0.72, 12.4, at[2] * 0.8, 0.23],
            [...sub(at, scale(up, 1.8)), 0.22],
          ],
          bare,
          { melt: 0.03 },
        ),
      ]),
      ...leaves.map(({ at, side, back, long }) =>
        ball("leaf", at, [1.05, long, 0.16], leaning(0, back, side), 0.03),
      ),
      loop("glass", jar - 0.12, 0.16, 0.16),
      loop("glass", jar - 0.3, 7.6, 0.15),
      loop("glass", jar - 0.02, 6.9, 0.05),
      loop("water", jar - 0.1, 4.6, 0.05),
      ...[-1, 1].flatMap((s) => [
        rod("glass", [s * jar, 0.4, 0], [s * jar, 6.8, 0], 0.06),
        rod("glass", [s * jar, 6.8, 0], [s * (jar - 0.28), 7.5, 0], 0.07),
      ]),
      rod("glass", [-1.7, 1.4, 2.1], [-1.7, 6, 2.1], 0.09),
    ],
    paint: (p, tag) => {
      if (tag === "glass") return { color: glass, gloss: 0.9, bright: 0.25 };
      if (tag === "water") return { color: "#a9cdd6", gloss: 0.8 };
      if (tag === "stem") return { color: "#7fa650" };
      if (tag === "leaf")
        return { color: blend("#4f8a4c", "#86b56a", 0.5 + 0.5 * grit(p, 0.6)) };
      const { at, up, color } = cups[+tag.slice(3)];
      // Paler toward the tips, and yellow at the foot.
      const high = dot(sub(p, at), up);
      const tint = blend(color[0], color[1], smooth(-1.2, 2, high));
      return {
        color: blend("#f0d27a", tint, smooth(-2.2, -1.2, high)),
        gloss: 0.25,
        bright: 0.12,
      };
    },
    bump: (p, tag) => (tag.startsWith("cup") ? 0.03 * grit(p, 1.6) : 0),
  };
}

/** A wooden top with painted rings, at rest on its rim as after a spin. */
export function spinningTop(): Thing {
  const wide = 3.3;
  // It leans over until its rim is on the sill.
  const lean = (24 * Math.PI) / 180;
  const up = unit([
    -Math.sin(lean) * 0.75,
    Math.cos(lean),
    Math.sin(lean) * 0.66,
  ]);
  const across = unit(cross(up, [0, 0, 1]));
  const axes: Axes = [across, up, cross(across, up)];
  const middle: Vec = [0, 2.3, 0];
  const at = (y: number) => add(middle, scale(up, y));
  const RINGS: [until: number, color: string][] = [
    [0.55, "#e9d3a4"],
    [1.05, "#c8322b"],
    [1.45, "#f2ead8"],
    [1.95, "#2f7f55"],
    [2.3, "#f0b43a"],
    [2.62, "#f2ead8"],
    [9, "#c8322b"],
  ];
  return {
    shapes: [
      ball("body", at(0), [wide, 1.02, wide], axes, 0.05),
      ball("foot", at(-0.75), [1.5, 1.1, 1.5], axes, 0.5),
      rod("pin", at(-1.4), at(-2.35), 0.24, 0.12),
      rod("stem", at(0.7), at(3.5), 0.33, 0.27),
    ],
    paint: (p, tag) => {
      const d = sub(p, middle);
      const high = dot(d, up);
      const out = length(sub(d, scale(up, high)));
      if (tag === "pin") return { color: "#8d9096", gloss: 0.6 };
      if (tag !== "body")
        return { color: blend("#c99a5c", "#e3bd83", grit(p, 0.9)), gloss: 0.2 };
      const ring = RINGS.find(([until]) => out < until);
      return {
        color: high < -0.15 ? "#d9b27a" : (ring?.[1] ?? "#c8322b"),
        gloss: 0.5,
      };
    },
    bump: (p) => 0.02 * grit(p, 1.4),
  };
}
