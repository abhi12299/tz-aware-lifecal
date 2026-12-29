import { FLOOR, floorSize, SLOPE } from "../../lib/designs/cat/floor.ts";
import type { Drawn } from "./pencil.mts";
import {
  add,
  cross,
  dot,
  length,
  type Patch,
  type Shape,
  Solid,
  scale,
  sub,
  unit,
  type Vec,
} from "./solid.mts";

/** A smooth surface: its colour in plain daylight, and how it shines. */
export interface Paint {
  color: string;
  /** 0 is matt and 1 is glass. */
  gloss?: number;
  /** Shines by itself when small flames are lit: 0 to 1. */
  glow?: number;
  /** Keeps some of its colour in any light, as a glint does. */
  bright?: number;
}

/** Something it wears or has by it. */
export interface Thing {
  shapes: Shape[];
  paint: (p: Vec, tag: string) => Paint;
  /** Fine relief in centimetres, for how the light falls and nothing else. */
  bump?: (p: Vec, tag: string) => number;
  /** Parts with hair of their own, in the colour of their paint. */
  furry?: string[];
  /** How many hairs those get. */
  hairs?: number;
}

/** What to draw: a body, the colour of its coat, and from where it is seen. */
export interface Model {
  solid: Solid;
  /** How dark the coat is at a place: 0 white, .4 cream, .7 ginger, 1 a stripe. */
  tone: (p: Vec, patch: Patch) => number;
  /** How much bare pink skin shows: the nose, the inside of an ear. */
  pink?: (p: Vec, patch: Patch) => number;
  /** Changes the fur at a place, for a face or a belly. */
  trim?: (p: Vec, patch: Patch) => void;
  /** A place with paint on it and no hair, as an eye is. */
  bare?: (p: Vec, patch: Patch) => Paint | null;
  /** Dyes a hair: how much, from 0 to 1, and with what. */
  dye?: (p: Vec, patch: Patch) => { color: string; by: number } | null;
  things?: Thing[];
  /** Long stiff hairs, each through some points. */
  whiskers?: Vec[][];
  /** Which way we look at it: from this side. */
  toward: Vec;
  up: Vec;
  /** The part that is drawn, in centimetres from the middle of the view. */
  frame: [left: number, bottom: number, right: number, top: number];
  /** Where its light can come from. */
  lights: Record<string, { from: Vec; soft?: number }>;
  hairs: number;
  /** Where its open eyes are seen, and how big: pupils are painted later. */
  eyes?: [x: number, y: number, r: number, lid?: number][];
  /** Streaks in the coat as they are seen. Their red says how dark they are. */
  streaks?: Drawn;
  /** A drawing that takes the place of the hair on some of its parts. */
  over?: Over;
  /** Painted: broad strokes of this many times the width of a hair. */
  brush?: number;
  /** Things that it lies on, which shut out light: how far below the origin. */
  ground?: { at: Vec; normal: Vec };
  seed?: number;
  /** From how many sides to look for the light from all around. */
  looks?: number;
}

/** A drawing on the skin: which parts have it, and where a place is in it. */
export interface Over {
  drawn: Drawn;
  /** What is drawn on the body beneath it. */
  under?: Pick<Over, "drawn" | "middle" | "reach"> &
    Partial<Pick<Over, "where" | "on">>;
  /** The only parts on which it shows. Others are before it. */
  on?: ReadonlySet<string>;
  tags: ReadonlySet<string>;
  where: (p: Vec) => readonly [number, number];
  /** Colour that has got on it, as on the hair. */
  dye?: (p: Vec) => { color: string; by: number } | null;
  /** The middle of what is drawn, and how far it reaches. */
  middle: Vec;
  reach: number;
}

const POINTS = 7;
const SS = 3;

function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(x: number, y: number, z: number, seed: number): number {
  let h =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(z, 1103515245) ^
    Math.imul(seed, 974711);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const ease = (t: number) => t * t * (3 - 2 * t);
export function noise3(x: number, y: number, z: number, seed: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [a, b, c] = [ease(x - i), ease(y - j), ease(z - k)];
  const at = (p: number, q: number, r: number) =>
    hash3(i + p, j + q, k + r, seed);
  const mix = (u: number, v: number, t: number) => u + (v - u) * t;
  return mix(
    mix(mix(at(0, 0, 0), at(1, 0, 0), a), mix(at(0, 1, 0), at(1, 1, 0), a), b),
    mix(mix(at(0, 0, 1), at(1, 0, 1), a), mix(at(0, 1, 1), at(1, 1, 1), a), b),
    c,
  );
}

export const smooth = (from: number, to: number, value: number) =>
  ease(Math.min(1, Math.max(0, (value - from) / (to - from))));

const rgbOf = (hex: string): Vec => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];
const PINK: Vec = [222, 150, 138];

interface Hairs {
  count: number;
  /** The whiskers, from which to which. They are too fine for a shadow. */
  fine: [from: number, to: number];
  /** Red, green, blue and how much of it, for each hair. */
  dye: Float32Array;
  points: Float32Array;
  normal: Float32Array;
  tone: Float32Array;
  wide: Float32Array;
  /** Where along it the darker band is that many hairs have, or 9. */
  band: Float32Array;
}

/** What a thing touches keeps its hair, but for what would grow inside it. */
type Skin = Pick<
  Model,
  | "solid"
  | "tone"
  | "pink"
  | "dye"
  | "trim"
  | "whiskers"
  | "hairs"
  | "seed"
  | "brush"
> & { toward: Vec; worn?: Solid; cell?: number };

/** Spreads roots evenly over the skin and combs a hair out of each. */
function grow(model: Skin): Hairs {
  const { solid, seed = 1, worn, cell = 1.2, brush } = model;
  const zone = worn?.box(3);
  const random = dice(seed);
  const [low, high] = solid.box(0.6);
  const cells: Vec[] = [];
  for (let x = low[0]; x < high[0]; x += cell)
    for (let y = low[1]; y < high[1]; y += cell)
      for (let z = low[2]; z < high[2]; z += cell)
        if (
          Math.abs(solid.gap(x + cell / 2, y + cell / 2, z + cell / 2)) <
          cell * 0.95
        )
          cells.push([x, y, z]);
  const whiskers = model.whiskers ?? [];
  const max = model.hairs + whiskers.length;
  const points = new Float32Array(max * POINTS * 3);
  const normal = new Float32Array(max * 3);
  const tone = new Float32Array(max);
  const dye = new Float32Array(max * 4);
  const wide = new Float32Array(max);
  const band = new Float32Array(max).fill(9);
  let count = 0;
  const shell = 0.12;
  for (let tries = 0; count < model.hairs && tries < 1.5e8; tries++) {
    const c = cells[Math.floor(random() * cells.length)];
    let p: Vec = [
      c[0] + random() * cell,
      c[1] + random() * cell,
      c[2] + random() * cell,
    ];
    const d = solid.gap(...p);
    if (Math.abs(d) > shell) continue;
    const nrm = solid.normal(...p);
    // Hair on the far side is never seen.
    if (dot(nrm, model.toward) < -0.5) continue;
    p = sub(p, scale(nrm, d));
    const isNear = zone && p.every((v, i) => v > zone[0][i] && v < zone[1][i]);
    const off = worn && isNear ? worn.gap(...p) : 9;
    // Under what it wears the fur is pressed down, but goes on at the edge.
    if (off < -0.25) continue;
    const patch = solid.patch(p);
    model.trim?.(p, patch);
    if (off < 1) patch.lift *= 0.45 + 0.55 * Math.max(0, off);
    /** Some hairs lie over the edge of what is worn, others end under it. */
    const isOver = off < patch.long * 1.4 && random() < 0.42;
    if (random() * 2.4 > patch.dense) continue;
    let flow = sub(patch.flow, scale(nrm, dot(patch.flow, nrm)));
    if (length(flow) < 0.05) flow = cross(nrm, [0.3, 0.9, 0.2]);
    flow = unit(flow);
    // No two hairs lie quite alike, and neighbours lean together.
    const side = cross(nrm, flow);
    const sway =
      (noise3(p[0] * 0.8, p[1] * 0.8, p[2] * 0.8, 3) - 0.5) * 0.75 +
      (random() - 0.5) * (brush ? 0.2 : 0.42);
    flow = unit(add(flow, scale(side, sway)));
    // A few long hairs stand over the dense short ones.
    const isGuard = random() < 0.045 && patch.long > 0.7;
    const long = patch.long * (isGuard ? 1.36 : 0.6 + 0.58 * random());
    const lift = patch.lift * (0.7 + 0.6 * random()) * (isGuard ? 1.2 : 1);
    const tuft = patch.long < 0.8 ? 0.36 : 0.62 + 0.1 * patch.long;

    // It joins the nearest of some points strewn over the skin, as wisps do.
    let [bx, by, bz, best] = [p[0], p[1], p[2], 1e9];
    const [ci, cj, ck] = p.map((v) => Math.floor(v / tuft));
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const [x, y, z] = [ci + i, cj + j, ck + k];
          const q: Vec = [
            (x + hash3(x, y, z, 11)) * tuft,
            (y + hash3(x, y, z, 12)) * tuft,
            (z + hash3(x, y, z, 13)) * tuft,
          ];
          const away =
            (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2;
          if (away < best) [bx, by, bz, best] = [q[0], q[1], q[2], away];
        }
    const pull = isGuard ? 0.08 : 0.24 + 0.28 * random();
    let [x, y, z] = p;
    const step = long / (POINTS - 1);
    for (let i = 0; i < POINTS; i++) {
      const t = i / (POINTS - 1);
      const join = pull * t ** 1.4;
      const at = (count * POINTS + i) * 3;
      points[at] = x + (bx - p[0]) * join;
      points[at + 1] = y + (by - p[1]) * join;
      points[at + 2] = z + (bz - p[2]) * join;
      const rise = lift * (1.25 - 1.5 * t);
      const way = unit([
        flow[0] + nrm[0] * rise,
        flow[1] + nrm[1] * rise - 0.12 * t,
        flow[2] + nrm[2] * rise,
      ]);
      x += way[0] * step;
      y += way[1] * step;
      z += way[2] * step;
      if (isOver && worn) {
        const deep = 0.05 - worn.gap(x, y, z);
        if (deep > 0) {
          const out = worn.normal(x, y, z);
          x += out[0] * deep;
          y += out[1] * deep;
          z += out[2] * deep;
        }
      }
      // What the cat rests on turns the hair aside.
      if (patch.tag !== "tail" && y < solid.ground + 0.06) {
        const under = solid.ground + 0.06 - y;
        y += under;
        const out = Math.hypot(nrm[0], nrm[2]) || 1;
        x += (nrm[0] / out) * under * 0.8;
        z += (nrm[2] / out) * under * 0.8;
      }
    }
    normal.set(nrm, count * 3);
    // A stroke has the colour that it is painted over, not that of its root.
    const half = (count * POINTS + 3) * 3;
    const spot: Vec = brush
      ? [points[half], points[half + 1], points[half + 2]]
      : p;
    tone[count] = Math.min(
      1,
      Math.max(
        0,
        model.tone(spot, patch) + (random() - 0.5) * (brush ? 0.02 : 0.13),
      ),
    );
    const skin = model.pink?.(p, patch) ?? 0;
    if (skin > 0) dye.set([...PINK, skin], count * 4);
    const own = model.dye?.(p, patch);
    // Dust lies on some hairs more than on others.
    if (own && own.by > 0)
      dye.set(
        [...rgbOf(own.color), Math.min(1, own.by * (0.55 + 0.7 * random()))],
        count * 4,
      );
    wide[count] =
      (0.034 + 0.02 * random()) *
      (isGuard ? 1.15 : 1) *
      (brush ? brush * Math.min(1, 0.3 + 0.7 * patch.long) : 1);
    if (!brush && random() < 0.45) band[count] = 0.62 + 0.24 * random();
    count++;
  }
  const fine: Hairs["fine"] = [count, count + whiskers.length];
  for (const way of whiskers) {
    for (let i = 0; i < POINTS; i++) {
      const at = (i / (POINTS - 1)) * (way.length - 1);
      const k = Math.min(way.length - 2, Math.floor(at));
      const t = at - k;
      const [a, b, c, d] = [
        way[Math.max(0, k - 1)],
        way[k],
        way[k + 1],
        way[Math.min(way.length - 1, k + 2)],
      ];
      for (let j = 0; j < 3; j++)
        points[(count * POINTS + i) * 3 + j] =
          0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
    }
    normal.set(model.toward, count * 3);
    tone[count] = 0;
    wide[count] = 0.05;
    count++;
  }
  return { count, fine, points, normal, tone, dye, wide, band };
}

/** Several heads of hair as one. */
function together(all: Hairs[]): Hairs {
  const count = all.reduce((sum, h) => sum + h.count, 0);
  const sizes = {
    points: POINTS * 3,
    normal: 3,
    tone: 1,
    dye: 4,
    wide: 1,
    band: 1,
  };
  const join = (
    key: "points" | "normal" | "tone" | "dye" | "wide" | "band",
  ) => {
    const each = sizes[key];
    const out = new Float32Array(count * each);
    let at = 0;
    for (const h of all) {
      out.set(h[key].subarray(0, h.count * each), at);
      at += h.count * each;
    }
    return out;
  };
  return {
    count,
    // Only the cat has whiskers, and it comes first.
    fine: all[0]?.fine ?? [0, 0],
    points: join("points"),
    normal: join("normal"),
    tone: join("tone"),
    dye: join("dye"),
    wide: join("wide"),
    band: join("band"),
  };
}

/** Points all over some smooth things, for the shadows that they throw. */
function strew(solid: Solid, each: number): Float32Array {
  const random = dice(77);
  const [low, high] = solid.box(0.2);
  const cell = 0.7;
  const list: number[] = [];
  for (let x = low[0]; x < high[0]; x += cell)
    for (let y = low[1]; y < high[1]; y += cell)
      for (let z = low[2]; z < high[2]; z += cell) {
        if (
          Math.abs(solid.gap(x + cell / 2, y + cell / 2, z + cell / 2)) > cell
        )
          continue;
        for (let i = 0; i < each; i++) {
          const p: Vec = [
            x + random() * cell,
            y + random() * cell,
            z + random() * cell,
          ];
          const d = solid.gap(...p);
          if (Math.abs(d) > 0.3) continue;
          list.push(...sub(p, scale(solid.normal(...p), d)));
        }
      }
  return Float32Array.from(list);
}

export interface Baked {
  /** What it does to the light on the wood, light by light, row by row. */
  floor: Float32Array[];
  wide: number;
  tall: number;
  /** One number for each dot, from 0 to 1. */
  layers: Record<string, Float32Array>;
}

/**
 * Takes the small shadows between strokes out of the light, so that paint lies
 * calm. Neighbours count as far as they have the same colour, so the edges of
 * markings, eyes and limbs stay.
 */
function calm(
  layers: Record<string, Float32Array>,
  names: string[],
  wide: number,
  tall: number,
  perCm: number,
) {
  const { alpha, pink, tone } = layers;
  const radius = Math.max(1, Math.round(perCm * 0.4));
  const near: { to: number; by: number }[] = [];
  for (let y = -radius; y <= radius; y++)
    for (let x = -radius; x <= radius; x++) {
      const far = (x * x + y * y) / (radius * radius);
      if (far <= 1) near.push({ to: y * wide + x, by: Math.exp(-2 * far) });
    }
  const from = names.map((name) => layers[name].slice());
  for (let y = radius; y < tall - radius; y++)
    for (let x = radius; x < wide - radius; x++) {
      const at = y * wide + x;
      if (alpha[at] < 0.5 || pink[at] > 0.8) continue;
      let all = 0;
      const sums = names.map(() => 0);
      for (const { to, by } of near) {
        const b = at + to;
        const alike =
          smooth(0.2, 0.04, Math.abs(tone[at] - tone[b])) *
          smooth(0.4, 0.1, Math.abs(pink[at] - pink[b]));
        const w = by * alpha[b] * alike;
        all += w;
        for (let k = 0; k < sums.length; k++) sums[k] += w * from[k][b];
      }
      if (all < 0.01) continue;
      names.forEach((name, k) => {
        layers[name][at] = 0.93 * (sums[k] / all) + 0.07 * from[k][at];
      });
    }
}

/**
 * Lays a drawing over the skin. The form under it is only looked at coarsely,
 * since the drawing has the edges, and so that its light is calm.
 */
function layOver(
  { drawn, where, middle, reach, on, dye }: Over,
  solid: Solid,
  { right, up, toward }: { right: Vec; up: Vec; toward: Vec },
  names: string[],
) {
  const GRID = 9;
  const many = Math.ceil(reach * 2 * GRID);
  const [u0, v0] = [dot(middle, right) - reach, dot(middle, up) + reach];
  const front = dot(middle, toward) + reach;
  const depth = new Float32Array(many * many).fill(-1e9);
  const normal = new Float32Array(many * many * 3);
  const shows = new Float32Array(many * many).fill(1);
  const place = (u: number, v: number, z: number): Vec =>
    add(add(scale(right, u), scale(up, v)), scale(toward, z));
  const spot = (i: number, j: number, z: number) =>
    place(u0 + (i + 0.5) / GRID, v0 - (j + 0.5) / GRID, z);
  for (let j = 0; j < many; j++)
    for (let i = 0; i < many; i++)
      for (let z = front, k = 0; k < 90 && z > front - reach * 2.4; k++) {
        const p = spot(i, j, z);
        const d = solid.gap(...p);
        if (d < 0.02) {
          depth[j * many + i] = z;
          normal.set(solid.normal(...p), (j * many + i) * 3);
          if (on && !on.has(solid.patch(p).tag)) shows[j * many + i] = 0;
          break;
        }
        z -= Math.max(0.02, d * 0.9);
      }
  // Tufts and whiskers reach past the form: they go on from its nearest edge.
  const open = unit(add(toward, scale(up, 0.35)));
  for (let round = 0; round < many; round++) {
    const found: [number, number, Vec][] = [];
    for (let j = 0; j < many; j++)
      for (let i = 0; i < many; i++) {
        const at = j * many + i;
        if (depth[at] > -1e8) continue;
        let [sum, z] = [0, 0];
        let n: Vec = [0, 0, 0];
        for (const [a, b] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ]) {
          const [x, y] = [i + a, j + b];
          if (x < 0 || y < 0 || x >= many || y >= many) continue;
          const o = y * many + x;
          if (depth[o] < -1e8) continue;
          sum++;
          z += depth[o];
          n = add(n, [normal[o * 3], normal[o * 3 + 1], normal[o * 3 + 2]]);
        }
        if (sum === 0) continue;
        // Farther out, a whisker is lit from wherever the light comes.
        const own =
          round < GRID * 0.5 ? unit(n) : unit(add(unit(n), scale(open, 0.3)));
        found.push([at, z / sum, own]);
      }
    if (found.length === 0) break;
    for (const [at, z, n] of found) {
      depth[at] = z;
      normal.set(n, at * 3);
    }
  }
  /** The mean of the neighbours that are part of the same form. */
  const calmed = (from: Float32Array, size: number, wide: number) => {
    const to = new Float32Array(from.length);
    for (let j = 0; j < many; j++)
      for (let i = 0; i < many; i++) {
        const at = j * many + i;
        let all = 0;
        for (let b = -wide; b <= wide; b++)
          for (let a = -wide; a <= wide; a++) {
            const [x, y] = [i + a, j + b];
            if (x < 0 || y < 0 || x >= many || y >= many) continue;
            const o = y * many + x;
            const w =
              Math.exp((-2 * (a * a + b * b)) / (wide * wide + 0.1)) *
              smooth(3.2, 1.6, Math.abs(depth[o] - depth[at]));
            all += w;
            for (let k = 0; k < size; k++)
              to[at * size + k] += w * from[o * size + k];
          }
        for (let k = 0; k < size; k++) to[at * size + k] /= all;
      }
    return to;
  };
  const facing = calmed(normal, 3, 6);
  const layers: Record<string, Float32Array> = {};
  for (const name of ["ambient", ...names])
    layers[name] = new Float32Array(many * many);
  return {
    each(name: string, light: (p: Vec, nrm: Vec) => number) {
      const layer = layers[name];
      for (let j = 0; j < many; j++)
        for (let i = 0; i < many; i++) {
          const at = j * many + i;
          const down = facing[at * 3 + 1];
          // The pale chest below lights what looks down, as a chin does.
          const n = unit([
            facing[at * 3],
            down < 0 ? down * 0.4 : down,
            facing[at * 3 + 2],
          ]);
          // A little before the skin, so that it does not shade itself.
          layer[at] += light(add(spot(i, j, depth[at]), scale(n, 0.16)), n);
        }
    },
    lay(
      into: Record<string, Float32Array>,
      {
        frame,
        perCm,
        wide,
        tall,
        isBehind,
      }: {
        frame: Model["frame"];
        perCm: number;
        wide: number;
        tall: number;
        /** Whether something worn is before a place, given in dots. */
        isBehind: (x: number, y: number, z: number) => boolean;
      },
    ) {
      const own = Object.entries(layers).map(
        ([name, layer]) => [name, calmed(layer, 1, 3)] as const,
      );
      const FINE = 4;
      const dot4 = new Float32Array(4);
      for (let y = 0; y < tall; y++)
        for (let x = 0; x < wide; x++) {
          const at = y * wide + x;
          const color = [0, 0, 0];
          let cover = 0;
          let worn = 0;
          let [gx, gy] = [0, 0];
          const mix = (from: Float32Array) => {
            const [i, j] = [Math.floor(gx), Math.floor(gy)];
            const [a, b] = [gx - i, gy - j];
            const o = j * many + i;
            return (
              (from[o] * (1 - a) + from[o + 1] * a) * (1 - b) +
              (from[o + many] * (1 - a) + from[o + many + 1] * a) * b
            );
          };
          for (let k = 0; k < FINE * FINE; k++) {
            const u = frame[0] + (x + ((k % FINE) + 0.5) / FINE) / perCm;
            const v =
              frame[3] - (y + (Math.floor(k / FINE) + 0.5) / FINE) / perCm;
            gx = (u - u0) * GRID - 0.5;
            gy = (v0 - v) * GRID - 0.5;
            if (gx < 0 || gy < 0 || gx >= many - 1 || gy >= many - 1) continue;
            const z = mix(depth);
            const p = place(u, v, z);
            if (
              isBehind(
                x + ((k % FINE) + 0.5) / FINE,
                y + (Math.floor(k / FINE) + 0.5) / FINE,
                z,
              )
            ) {
              worn += 1 / (FINE * FINE);
              continue;
            }
            drawn.at(...where(p), dot4);
            const stain = dot4[3] > 0 ? dye?.(p) : null;
            if (stain) {
              // It takes the light and shade of what is drawn there.
              const to = rgbOf(stain.color);
              const pale = (dot4[0] + dot4[1] + dot4[2]) / 3 / 225;
              for (let c = 0; c < 3; c++)
                dot4[c] +=
                  (to[c] * Math.min(1.06, 0.45 + 0.6 * pale) - dot4[c]) *
                  Math.min(1, stain.by);
            }
            const free = on ? smooth(0.3, 0.7, mix(shows)) : 1;
            const a = (free * dot4[3]) / 255 / (FINE * FINE);
            cover += a;
            for (let c = 0; c < 3; c++) color[c] += a * dot4[c];
          }
          if (cover < 0.004) continue;
          // What is worn lies beside the drawing within a dot, not under it, so
          // no sky is seen between them.
          const full = into.alpha[at];
          const beside = full > 0 ? Math.min(worn, 1 - cover) : 0;
          const rest =
            beside < 1 ? Math.max(0, full - beside) / (1 - beside) : 0;
          const below = beside + (1 - beside - cover) * rest;
          const all = cover + below;
          const { pink } = into;
          const dyed = cover + below * pink[at];
          for (const [c, name] of (["red", "green", "blue"] as const).entries())
            into[name][at] =
              (color[c] / 255 + below * pink[at] * into[name][at]) / dyed;
          pink[at] = dyed / all;
          for (const [name, layer] of own)
            into[name][at] =
              (cover * mix(layer) + below * into[name][at]) / all;
          into.alpha[at] = all;
        }
    },
  };
}

/** Draws the model as maps: its colour, and how it looks in each light. */
export function bake(model: Model, perCm: number): Baked {
  const started = performance.now();
  const note = (what: string) =>
    console.log(
      `  ${((performance.now() - started) / 1000).toFixed(1)}s ${what}`,
    );
  const { solid: whole, frame, over } = model;
  // What is drawn grows no hair, and is laid over all the rest.
  const solid = over
    ? new Solid(
        whole.shapes.filter(({ tag }) => !over.tags.has(tag)),
        whole.ground,
      )
    : whole;
  const toward = unit(model.toward);
  const right = unit(cross(model.up, toward));
  const up = cross(toward, right);
  const { things = [] } = model;
  // Tags say which thing a part is of, so all smooth parts can be one solid.
  const marked = things.flatMap(({ shapes }, i) =>
    shapes.map((s) => ({ ...s, tag: `${i}:${s.tag}` })),
  );
  const thingOf = (tag: string): [Thing, string] => {
    const cut = tag.indexOf(":");
    return [things[+tag.slice(0, cut)], tag.slice(cut + 1)];
  };
  const isFurry = ({ tag }: Shape) => {
    const [thing, own] = thingOf(tag);
    return thing.furry?.includes(own) ?? false;
  };
  const worn = marked.length ? new Solid(marked) : undefined;
  const smoothParts = marked.filter((s) => !isFurry(s));
  const painted = smoothParts.length ? new Solid(smoothParts) : null;
  const isEmpty = solid.shapes.length === 0;
  const heads = isEmpty ? [] : [grow({ ...model, solid, toward, worn })];
  things.forEach((thing, i) => {
    const own = marked.filter((s) => s.tag.startsWith(`${i}:`) && isFurry(s));
    if (own.length === 0) return;
    heads.push(
      grow({
        solid: new Solid(own),
        toward,
        cell: 0.5,
        hairs: thing.hairs ?? 26_000,
        seed: 5 + i,
        tone: () => 0,
        dye: (p, { tag }) => ({
          color: thing.paint(p, thingOf(tag)[1]).color,
          by: 9,
        }),
      }),
    );
  });
  const hairs = together(heads);
  note(`${hairs.count} hairs`);

  const [wide, tall] = [
    Math.ceil((frame[2] - frame[0]) * perCm),
    Math.ceil((frame[3] - frame[1]) * perCm),
  ];
  const per = perCm * SS;
  const [w, h] = [wide * SS, tall * SS];
  const depth = new Float32Array(w * h).fill(-1e9);
  const who = new Int32Array(w * h).fill(-1);
  const along = new Float32Array(w * h);

  // The skin under the hair, looked at from the front.
  const [near0, far0] = (isEmpty ? (worn as Solid) : solid).box(0.5);
  const corner = (s: number) =>
    Math.max(near0[0] * toward[0] * s, far0[0] * toward[0] * s) +
    Math.max(near0[1] * toward[1] * s, far0[1] * toward[1] * s) +
    Math.max(near0[2] * toward[2] * s, far0[2] * toward[2] * s);
  const from = corner(1);
  const deep = from + corner(-1);
  const skin = new Float32Array(wide * tall).fill(-1e9);
  for (let sy = 0; sy < (isEmpty ? 0 : tall); sy++)
    for (let sx = 0; sx < wide; sx++) {
      const u = frame[0] + (sx + 0.5) / perCm;
      const v = frame[3] - (sy + 0.5) / perCm;
      const o = add(add(scale(right, u), scale(up, v)), scale(toward, from));
      let t = 0;
      for (let i = 0; i < 70 && t < deep; i++) {
        const d = solid.gap(
          o[0] - toward[0] * t,
          o[1] - toward[1] * t,
          o[2] - toward[2] * t,
        );
        if (d < 0.03) {
          skin[sy * wide + sx] = from - t;
          break;
        }
        t += Math.max(0.03, d * 0.92);
      }
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const z = skin[Math.floor(y / SS) * wide + Math.floor(x / SS)];
      if (z > -1e8) {
        depth[y * w + x] = z;
        who[y * w + x] = -2;
      }
    }
  note("skin");

  // Smooth things have edges, so they are looked at three times as closely.
  if (painted) {
    const [low, high] = painted.box(0.3);
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(
      (i): Vec => [
        i & 1 ? low[0] : high[0],
        i & 2 ? low[1] : high[1],
        i & 4 ? low[2] : high[2],
      ],
    );
    const spread = (along: Vec) => {
      const all = corners.map((c) => dot(c, along));
      return [Math.min(...all), Math.max(...all)];
    };
    const [u0, u1] = spread(right);
    const [v0, v1] = spread(up);
    const [w0, w1] = spread(toward);
    const [x0, x1] = [u0, u1].map((u) => Math.round((u - frame[0]) * per));
    const [y0, y1] = [v1, v0].map((v) => Math.round((frame[3] - v) * per));
    for (let y = Math.max(0, y0); y < Math.min(h, y1); y++)
      for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
        const u = frame[0] + (x + 0.5) / per;
        const v = frame[3] - (y + 0.5) / per;
        const o = add(add(scale(right, u), scale(up, v)), scale(toward, w1));
        const at = y * w + x;
        let t = 0;
        for (let i = 0; i < 90 && t < w1 - w0; i++) {
          const d = painted.gap(
            o[0] - toward[0] * t,
            o[1] - toward[1] * t,
            o[2] - toward[2] * t,
          );
          if (d < 0.012) {
            if (w1 - t > depth[at]) {
              depth[at] = w1 - t;
              who[at] = -3;
            }
            break;
          }
          t += Math.max(0.012, d * 0.85);
          if (w1 - t < depth[at]) break;
        }
      }
    note("things");
  }
  const drawnOn = over
    ? new Solid(whole.shapes.filter(({ tag }) => over.tags.has(tag)))
    : null;
  const beads = Float32Array.from([
    ...(painted ? strew(painted, 260) : []),
    ...(drawnOn ? strew(drawnOn, 160) : []),
  ]);
  /** Light comes through an ear. */
  const isThin = (p: Vec) => drawnOn?.patch(p).tag === "ear";
  const views = { right, up, toward };
  const lamps = Object.keys(model.lights);
  // Each lies on its own form, so that the light changes where the drawing ends.
  const cloths =
    over && drawnOn
      ? [
          ...(over.under
            ? [
                layOver(
                  {
                    ...over,
                    ...over.under,
                    where: over.under.where ?? over.where,
                  },
                  solid,
                  views,
                  lamps,
                ),
              ]
            : []),
          layOver(over, drawnOn, views, lamps),
        ]
      : [];

  /** Goes along each hair in small steps, as seen by an eye or by a light. */
  const run = (
    r: Vec,
    u: Vec,
    f: Vec,
    size: number,
    ox: number,
    oy: number,
    put: (
      x: number,
      y: number,
      z: number,
      i: number,
      t: number,
      isFlat: boolean,
    ) => void,
  ) => {
    const { points, count } = hairs;
    for (let i = 0; i < count; i++) {
      let [px, py, pz] = [0, 0, 0];
      for (let k = 0; k < POINTS; k++) {
        const at = (i * POINTS + k) * 3;
        const [a, b, c] = [points[at], points[at + 1], points[at + 2]];
        const x = (a * r[0] + b * r[1] + c * r[2]) * size + ox;
        const y = oy - (a * u[0] + b * u[1] + c * u[2]) * size;
        const z = a * f[0] + b * f[1] + c * f[2];
        if (k > 0) {
          const far = Math.max(Math.abs(x - px), Math.abs(y - py));
          const steps = Math.max(1, Math.ceil(far));
          const isFlat = Math.abs(x - px) > Math.abs(y - py);
          for (let s = 0; s < steps; s++) {
            const t = s / steps;
            put(
              px + (x - px) * t,
              py + (y - py) * t,
              pz + (z - pz) * t,
              i,
              (k - 1 + t) / (POINTS - 1),
              isFlat,
            );
          }
        }
        [px, py, pz] = [x, y, z];
      }
    }
  };
  const { fine } = hairs;
  run(
    right,
    up,
    toward,
    per,
    -frame[0] * per,
    frame[3] * per,
    (x, y, z, i, t, isFlat) => {
      // Thick at the root and fine at the tip.
      const isStroke = model.brush && i < fine[0];
      const across = Math.max(
        1,
        hairs.wide[i] *
          per *
          (isStroke ? 1.15 * (1 - t ** 2.4) : 1.2 - 0.85 * t),
      );
      const from = Math.round((isFlat ? y : x) - across / 2);
      const other = Math.round(isFlat ? x : y);
      const last = Math.max(from + 1, Math.round(from + across));
      for (let q = from; q < last; q++) {
        const [cx, cy] = isFlat ? [other, q] : [q, other];
        if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
        const at = cy * w + cx;
        if (z > depth[at]) {
          depth[at] = z;
          who[at] = i;
          along[at] = t;
        }
      }
    },
  );
  note("hair");

  // A look from each light: how far in the first thing is that it meets.
  const grid = 14;
  const boxes = [
    ...(isEmpty ? [] : [solid.box(3)]),
    ...(worn ? [worn.box(1)] : []),
    ...(drawnOn ? [drawnOn.box(1)] : []),
  ];
  const low = [0, 1, 2].map((i) => Math.min(...boxes.map((b) => b[0][i])));
  const high = [0, 1, 2].map((i) => Math.max(...boxes.map((b) => b[1][i])));
  const middle = scale(add(low as Vec, high as Vec), 0.5);
  const reach = length(sub(high as Vec, low as Vec)) / 2;
  const n = Math.ceil(reach * 2 * grid);
  const seenFrom = (l: Vec) => {
    const r = unit(cross(Math.abs(l[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], l));
    const u = cross(l, r);
    const map = new Float32Array(n * n).fill(-1e9);
    const [ox, oy] = [
      n / 2 - dot(middle, r) * grid,
      n / 2 + dot(middle, u) * grid,
    ];
    run(r, u, l, grid, ox, oy, (x, y, z, i) => {
      if (i >= hairs.fine[0] && i < hairs.fine[1]) return;
      const at = Math.round(y) * n + Math.round(x);
      if (z > map[at]) map[at] = z;
    });
    for (let i = 0; i < beads.length; i += 3) {
      const [a, b, c] = [beads[i], beads[i + 1], beads[i + 2]];
      const x = Math.round((a * r[0] + b * r[1] + c * r[2]) * grid + ox);
      const y = Math.round(oy - (a * u[0] + b * u[1] + c * u[2]) * grid);
      const z = a * l[0] + b * l[1] + c * l[2];
      const at = y * n + x;
      if (z > map[at]) map[at] = z;
    }
    return (p: Vec) => {
      const x = (p[0] * r[0] + p[1] * r[1] + p[2] * r[2]) * grid + ox;
      const y = oy - (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) * grid;
      const z = p[0] * l[0] + p[1] * l[1] + p[2] * l[2];
      // Looks at five spots, because no light is a point.
      let sum = 0;
      for (const [a, b] of [
        [0, 0],
        [3, 1],
        [-1, 3],
        [-3, -1],
        [1, -3],
      ]) {
        const [i, j] = [Math.round(x + a), Math.round(y + b)];
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        sum += Math.max(0, map[j * n + i] - z);
      }
      return sum / 5;
    };
  };

  const names = Object.keys(model.lights);
  const layers: Record<string, Float32Array> = {};
  for (const name of [
    "alpha",
    "tone",
    "pink",
    "red",
    "green",
    "blue",
    "ambient",
    ...names,
  ])
    layers[name] = new Float32Array(wide * tall);

  /** Calls back with everything about each dot that is part of the cat. */
  const each = (
    look: (
      out: number,
      p: Vec,
      nrm: Vec,
      hair: Vec | null,
      t: number,
      i: number,
    ) => void,
  ) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const at = y * w + x;
        const i = who[at];
        if (i === -1) continue;
        const u = frame[0] + (x + 0.5) / per;
        const v = frame[3] - (y + 0.5) / per;
        const z = depth[at];
        const p: Vec = [
          right[0] * u + up[0] * v + toward[0] * z,
          right[1] * u + up[1] * v + toward[1] * z,
          right[2] * u + up[2] * v + toward[2] * z,
        ];
        const out = Math.floor(y / SS) * wide + Math.floor(x / SS);
        if (i < 0) {
          look(out, p, i === -3 ? faces(p) : solid.normal(...p), null, 0, i);
          continue;
        }
        const k = Math.min(POINTS - 2, Math.floor(along[at] * (POINTS - 1)));
        const q = (i * POINTS + k) * 3;
        const { points, normal } = hairs;
        look(
          out,
          p,
          [normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]],
          unit([
            points[q + 3] - points[q],
            points[q + 4] - points[q + 1],
            points[q + 5] - points[q + 2],
          ]),
          along[at],
          i,
        );
      }
  };

  const part = 1 / (SS * SS);
  /** How much of each dot is coat, which alone has a tone. */
  const coat = new Float32Array(wide * tall);
  /** Colour that is not of the coat, and how much of the dot it takes. */
  const color = (out: number, at: number, dye: ArrayLike<number>) => {
    const by = Math.min(1, dye[at + 3]) * part;
    if (by === 0) return;
    layers.pink[out] += by;
    layers.red[out] += (by * dye[at]) / 255;
    layers.green[out] += (by * dye[at + 1]) / 255;
    layers.blue[out] += (by * dye[at + 2]) / 255;
  };
  /** The paint at a place on the body, or on one of the things. */
  const paints: ((p: Vec) => Paint | null)[] = [
    (p) => (model.bare ? model.bare(p, solid.patch(p)) : null),
    (p) => {
      if (!painted) return null;
      const [thing, tag] = thingOf(painted.patch(p).tag);
      return thing.paint(p, tag);
    },
  ];
  /** Which way a smooth thing faces, with its fine relief. */
  const faces = (p: Vec): Vec => {
    if (!painted) return toward;
    const nrm = painted.normal(...p);
    const [thing, tag] = thingOf(painted.patch(p).tag);
    const { bump } = thing;
    if (!bump) return nrm;
    const e = 0.03;
    const at = bump(p, tag);
    const slope = [0, 1, 2].map((k) => {
      const q = [...p] as Vec;
      q[k] += e;
      return (bump(q, tag) - at) / e;
    }) as Vec;
    const along = dot(slope, nrm);
    return unit(sub(nrm, sub(slope, scale(nrm, along))));
  };
  each((out, p, _, hair, t, i) => {
    layers.alpha[out] += part;
    if (hair) {
      // Pale at the root, full of colour in the middle.
      const root = 1 - smooth(0, 0.3, t);
      const near = Math.max(0, 1 - Math.abs(t - hairs.band[i]) / 0.13);
      const own = hairs.tone[i];
      coat[out] += part;
      layers.tone[out] +=
        part *
        Math.min(
          1,
          own * (1 - (model.brush ? 0 : 0.18) * root) +
            0.13 * near * smooth(0.2, 0.5, own),
        );
      color(out, i * 4, hairs.dye);
    } else {
      const paint = paints[i === -3 ? 1 : 0](p);
      if (paint) {
        color(out, 0, [...rgbOf(paint.color), 1]);
        return;
      }
      const patch = solid.patch(p);
      coat[out] += part;
      layers.tone[out] += part * Math.min(1, model.tone(p, patch));
      const skin = model.pink?.(p, patch) ?? 0;
      if (skin > 0) color(out, 0, [...PINK, skin]);
    }
  });
  note("colour");

  // Light from all around, more of it from above.
  const around: [Vec, number][] = [];
  const looks = model.looks ?? 22;
  for (let i = 0; i < looks; i++) {
    const y = 1 - (2 * (i + 0.5)) / looks;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    const d: Vec = [Math.cos(a) * r, y, Math.sin(a) * r];
    if (model.ground && dot(d, model.ground.normal) < 0.05) continue;
    if (dot(d, toward) < -0.75) continue;
    around.push([d, 0.75 + 0.35 * d[1]]);
  }
  const total = around.reduce((sum, [, by]) => sum + by, 0);
  // The wood that it stands on, which it keeps light from.
  const { across, deep: rows } = floorSize(frame);
  const floor = Array.from(
    { length: FLOOR.lights },
    () => new Float32Array(across * rows),
  );
  // The sill is seen flatter than a cat that is looked at from higher up.
  const nearer = SLOPE / toward[1];
  const onFloor = (
    into: Float32Array,
    by: number,
    shade: (p: Vec) => number,
  ) => {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < across; i++)
        into[j * across + i] +=
          by *
          Math.exp(
            -shade([
              frame[0] - FLOOR.side + (i + 0.5) / FLOOR.perCm,
              0.02,
              (FLOOR.back + (j + 0.5) / FLOOR.perCm) * nearer,
            ]) / 0.6,
          );
  };
  const above = around.reduce(
    (sum, [l, by]) => sum + by * Math.max(0, l[1]),
    0,
  );
  for (const [l, by] of around) {
    const shade = seenFrom(l);
    onFloor(floor[0], (by * Math.max(0, l[1])) / above, shade);
    for (const cloth of cloths)
      cloth.each("ambient", (p, nrm) => {
        const clear = 0.6 + 0.4 * Math.exp(-shade(p) / 1.7);
        const facing = Math.max(0, 0.36 + 0.64 * dot(nrm, l));
        return (by * clear * facing * 0.92 * 1.55) / total;
      });
    each((out, p, nrm, _, t) => {
      // Some light finds its way into every fold, from hair to hair.
      const clear = model.brush
        ? 0.34 + 0.66 * Math.exp(-shade(p) / 1.7)
        : 0.13 + 0.87 * Math.exp(-shade(p) / 0.95);
      // Painted fur is shaded more, since no single hair shows the form.
      const wrap = model.brush ? 0.24 : 0.45;
      const facing = Math.max(0, wrap + (1 - wrap) * dot(nrm, l));
      layers.ambient[out] +=
        (part * by * clear * facing * (0.7 + 0.3 * t) * 1.55) / total;
    });
  }
  // What it rests on throws some light back up, under a chin or a belly.
  each((out, _, nrm) => {
    layers.ambient[out] += part * 0.2 * Math.max(0, 0.35 - 0.65 * nrm[1]);
  });
  for (const cloth of cloths)
    cloth.each("ambient", (_, nrm) => 0.34 * Math.max(0, 0.35 - 0.65 * nrm[1]));
  note("light from all around");

  for (const [k, name] of names.entries()) {
    const { from: at, soft = 0.42 } = model.lights[name];
    const l = unit(at);
    const shade = seenFrom(l);
    if (floor[k + 1]) onFloor(floor[k + 1], 1, shade);
    const behind = Math.max(0, -dot(l, toward));
    for (const cloth of cloths)
      cloth.each(name, (p, nrm) => {
        const least = behind ? 0.06 : 0.6;
        const clear = least + (1 - least) * Math.exp(-shade(p) / (soft * 2.6));
        const turned = Math.max(0, (dot(nrm, l) + 0.14) / 1.14);
        const edge = (1 - Math.max(0, dot(nrm, toward))) ** 2;
        const light = behind
          ? 1.2 * turned ** 1.15 + 0.75 * edge * turned ** 0.5
          : turned ** 1.1 * 0.92;
        const glows = isThin(p) ? behind ** 1.2 * 0.42 : 0;
        return light * clear + glows;
      });
    each((out, p, nrm, hair, t, i) => {
      // Pale fur around it throws light into the shade of a chin.
      const clear = model.brush
        ? (behind ? 0.06 : 0.34) +
          (behind ? 0.94 : 0.66) * Math.exp(-shade(p) / (soft * 2.6))
        : Math.exp(-shade(p) / soft);
      const facing = Math.max(0, (dot(nrm, l) + 0.35) / 1.35);
      // Between the hairs there is more hair, too fine to draw.
      let light = facing * 0.74 + behind ** 1.2 * 0.5;
      const paint = hair ? null : paints[i === -3 ? 1 : 0](p);
      if (paint) {
        const { gloss = 0.1, glow = 0, bright = 0 } = paint;
        const halfway = unit(add(l, toward));
        const shine = Math.max(0, dot(nrm, halfway)) ** (6 + 160 * gloss);
        light =
          Math.max(0, (dot(nrm, l) + 0.12) / 1.12) * 0.92 +
          shine * gloss * 0.9 +
          bright * 0.5;
        // A lantern is lit from inside, by the flame and by nothing else.
        if (glow > 0) {
          layers[name][out] +=
            part * (name === "low" ? glow : light * clear * 0.05);
          return;
        }
      }
      if (hair) {
        const lies = dot(hair, l);
        const across = Math.sqrt(Math.max(0, 1 - lies * lies));
        // A sheen, where the hair throws light toward us like a thread.
        const halfway = unit(add(l, toward));
        const tilt = dot(hair, halfway) - 0.08 + (hairs.tone[i] - 0.5) * 0.05;
        const sheen = Math.max(0, 1 - tilt * tilt) ** 26 * 0.26;
        light = facing * (0.3 + 0.62 * across) + sheen * facing;
        // From behind it comes through the hair, most at the fine ends.
        light += behind ** 1.2 * (0.35 + 0.95 * t) * across * 1.05;
        // A stroke of paint is matt, and takes the light as the body does.
        // From behind the light makes a bright edge on its own side.
        if (model.brush) {
          const turned = Math.max(0, (dot(nrm, l) + 0.14) / 1.14);
          const edge = (1 - Math.max(0, dot(nrm, toward))) ** 2;
          light = behind
            ? 1.2 * turned ** 1.15 +
              0.9 * edge * turned ** 0.5 * (0.5 + 0.5 * t)
            : turned ** 1.1 * (0.84 + 0.12 * t);
        }
      }
      layers[name][out] += part * light * clear;
    });
    note(name);
  }
  // Until now they were sums over a dot. Make them what the covered part has.
  for (const name of ["red", "green", "blue"])
    for (let i = 0; i < layers.pink.length; i++)
      if (layers.pink[i] > 0) layers[name][i] /= layers.pink[i];
  for (let i = 0; i < coat.length; i++)
    if (coat[i] > 0) layers.tone[i] /= coat[i];
  for (const name of ["pink", "ambient", ...names]) {
    const layer = layers[name];
    for (let i = 0; i < layer.length; i++)
      if (layers.alpha[i] > 0) layer[i] /= layers.alpha[i];
  }
  if (model.brush) calm(layers, ["ambient", ...names], wide, tall, perCm);
  if (model.streaks) {
    // They only change the colour: the light is that of the fur.
    const spot = new Float32Array(4);
    const FINE = 4;
    for (let y = 0; y < tall; y++)
      for (let x = 0; x < wide; x++) {
        const at = y * wide + x;
        const own = layers.tone[at];
        let [by, tone, shade] = [0, 0, 0];
        for (let k = 0; k < FINE * FINE; k++) {
          const u = frame[0] + (x + ((k % FINE) + 0.5) / FINE) / perCm;
          const v =
            frame[3] - (y + (Math.floor(k / FINE) + 0.5) / FINE) / perCm;
          model.streaks.at(u, v, spot);
          // Pure green stands for shade, greys for how dark a streak is.
          const part = (spot[1] - spot[0]) / 255;
          shade += spot[3] * part;
          by += spot[3] * (1 - part);
          tone += spot[3] * spot[0];
        }
        if (shade > 0) {
          const left = 1 - (0.42 * shade) / 255 / (FINE * FINE);
          for (const name of ["ambient", ...lamps]) layers[name][at] *= left;
        }
        if (by < 1) continue;
        // White fur stays white.
        const much = (by / 255 / (FINE * FINE)) * smooth(0.16, 0.36, own);
        layers.tone[at] =
          own + (tone / by / 255 + 0.35 * (own - 0.53) - own) * much;
      }
  }
  // The cat's own hairs come first, so any after them are of what it wears.
  const own = isEmpty ? 0 : heads[0].count;
  const isBehind = (x: number, y: number, z: number) => {
    const at = Math.floor(y * SS) * w + Math.floor(x * SS);
    return (who[at] === -3 || who[at] >= own) && depth[at] > z;
  };
  for (const cloth of cloths)
    cloth.lay(layers, { frame, perCm, wide, tall, isBehind });
  return { wide, tall, layers, floor };
}
