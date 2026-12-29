/**
 * A body as one solid with no seams: round shapes that melt into each other.
 * Lengths are in centimetres. x is to the right, y is up, z is toward us.
 */
export type Vec = [x: number, y: number, z: number];

export const add = (a: Vec, b: Vec): Vec => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
];
export const sub = (a: Vec, b: Vec): Vec => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
export const scale = (a: Vec, by: number): Vec => [
  a[0] * by,
  a[1] * by,
  a[2] * by,
];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: Vec): Vec => scale(a, 1 / (length(a) || 1));
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Right, up and forward of something that is turned, each one long. */
export type Axes = [right: Vec, up: Vec, forward: Vec];

/** What grows on a part of the body. */
export interface Fur {
  /** Which way the hair lies. Only its part along the skin counts. */
  flow: Vec | ((p: Vec) => Vec);
  /** Length of the hair. */
  long: number;
  /** How much it stands off the skin, from 0 to 1. */
  lift?: number;
  /** How close together, against the usual. */
  dense?: number;
}

export interface Shape extends Fur {
  /** How far off the surface is, less than 0 inside. */
  gap: (x: number, y: number, z: number) => number;
  /** How softly it melts into the rest. */
  melt: number;
  middle: Vec;
  reach: number;
  tag: string;
  /** May go below the ground, as a tail over an edge does. */
  hangs?: boolean;
  /** Is taken away from the body, as the opening of an eye is. */
  cuts?: boolean;
  /** Lies in what was cut away, as the ball of an eye does. */
  set?: boolean;
}

/** Turns about the axes x, y and z, in degrees, as three rows. */
function turning([a, b, c]: Vec): [Vec, Vec, Vec] {
  const [ax, ay, az] = [a, b, c].map((v) => (v * Math.PI) / 180);
  const [sx, cx, sy, cy, sz, cz] = [
    Math.sin(ax),
    Math.cos(ax),
    Math.sin(ay),
    Math.cos(ay),
    Math.sin(az),
    Math.cos(az),
  ];
  return [
    [cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz],
    [cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz],
    [-sy, sx * cy, cx * cy],
  ];
}

export function egg(
  tag: string,
  middle: Vec,
  radii: Vec,
  fur: Fur,
  {
    melt = 1.6,
    turn = [0, 0, 0] as Vec,
    axes,
  }: { melt?: number; turn?: Vec; axes?: Axes } = {},
): Shape {
  // Its own axes are the columns of the turning.
  const [r0, r1, r2] = axes
    ? ([0, 1, 2].map((i) => axes.map((a) => a[i])) as [Vec, Vec, Vec])
    : turning(turn);
  const [a, b, c] = radii;
  const [mx, my, mz] = middle;
  return {
    ...fur,
    tag,
    middle,
    melt,
    reach: Math.max(...radii),
    gap: (x, y, z) => {
      const [dx, dy, dz] = [x - mx, y - my, z - mz];
      // Into its own axes, which are the columns of the turning.
      const u = r0[0] * dx + r1[0] * dy + r2[0] * dz;
      const v = r0[1] * dx + r1[1] * dy + r2[1] * dz;
      const w = r0[2] * dx + r1[2] * dy + r2[2] * dz;
      const [p, q, s] = [u / a, v / b, w / c];
      const k0 = Math.sqrt(p * p + q * q + s * s);
      const [p2, q2, s2] = [p / a, q / b, s / c];
      const k1 = Math.sqrt(p2 * p2 + q2 * q2 + s2 * s2);
      return k1 < 1e-9 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
    },
  };
}

/** Two balls and all that lies between them, for a bone with its flesh. */
export function bone(
  tag: string,
  from: Vec,
  to: Vec,
  r0: number,
  r1: number,
  fur: Partial<Fur> & Pick<Fur, "long">,
  { melt = 1.2 } = {},
): Shape {
  const way = sub(to, from);
  const long2 = dot(way, way) || 1e-9;
  const [ax, ay, az] = from;
  const [bx, by, bz] = way;
  return {
    flow: way,
    ...fur,
    tag,
    middle: add(from, scale(way, 0.5)),
    melt,
    reach: Math.sqrt(long2) / 2 + Math.max(r0, r1),
    gap: (x, y, z) => {
      const [dx, dy, dz] = [x - ax, y - ay, z - az];
      const t = Math.min(1, Math.max(0, (dx * bx + dy * by + dz * bz) / long2));
      const [ex, ey, ez] = [dx - bx * t, dy - by * t, dz - bz * t];
      return Math.sqrt(ex * ex + ey * ey + ez * ez) - (r0 + (r1 - r0) * t);
    },
  };
}

/** Bones one after another, as for a spine or a tail. */
export function chain(
  tag: string,
  joints: [x: number, y: number, z: number, r: number][],
  fur: Partial<Fur> & Pick<Fur, "long">,
  options: { melt?: number } = {},
): Shape[] {
  return joints
    .slice(1)
    .map(([x, y, z, r], i) =>
      bone(
        tag,
        [joints[i][0], joints[i][1], joints[i][2]],
        [x, y, z],
        joints[i][3],
        r,
        fur,
        options,
      ),
    );
}

/** A smooth way through some points, cut into short bones. */
export function curveChain(
  tag: string,
  joints: [x: number, y: number, z: number, r: number][],
  fur: Partial<Fur> & Pick<Fur, "long">,
  { melt = 0.8, steps = 5, hangs = false } = {},
): Shape[] {
  const at = (i: number) => joints[Math.min(joints.length - 1, Math.max(0, i))];
  const fine: [number, number, number, number][] = [];
  for (let i = 0; i < joints.length - 1; i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      fine.push(
        [0, 1, 2, 3].map(
          (j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ) as [number, number, number, number],
      );
    }
  fine.push(joints[joints.length - 1]);
  return chain(tag, fine, fur, { melt }).map((s) => ({ ...s, hangs }));
}

/** How wide an ear is at each height: broad at the root, soon drawing in. */
const LEAF = [
  [0, 0.94],
  [0.14, 1],
  [0.32, 0.95],
  [0.5, 0.8],
  [0.68, 0.58],
  [0.82, 0.38],
  [0.92, 0.22],
  [1, 0.05],
];
function leaf(t: number): number {
  let i = 1;
  while (i < LEAF.length - 1 && LEAF[i][0] < t) i++;
  const [[a, from], [b, to]] = [LEAF[i - 1], LEAF[i]];
  return from + ((to - from) * (t - a)) / (b - a);
}

/**
 * An ear: a thin leaf, bent round its length like the peel of an orange.
 * `up` is where the tip points, `open` where its hollow looks.
 */
export function ear(
  root: Vec,
  up: Vec,
  open: Vec,
  tall: number,
  wide: number,
  fur: Pick<Fur, "long">,
): Shape {
  const u = unit(up);
  const f = unit(sub(open, scale(u, dot(open, u))));
  const s = cross(u, f);
  const middle = add(root, scale(u, tall / 2));
  return {
    ...fur,
    tag: "ear",
    middle,
    melt: 1.5,
    reach: tall * 0.75,
    flow: u,
    lift: 0.12,
    gap: (x, y, z) => {
      const [dx, dy, dz] = [x - root[0], y - root[1], z - root[2]];
      const h = dx * u[0] + dy * u[1] + dz * u[2];
      const a = dx * s[0] + dy * s[1] + dz * s[2];
      const d = dx * f[0] + dy * f[1] + dz * f[2];
      const t = Math.min(1, Math.max(0, h / tall));
      // Under the root it draws in again, so that no corner stands out.

      const half = (wide / 2) * leaf(t) * Math.max(0.1, Math.min(1, 1 + h / 2));
      const bend = (0.62 - 0.3 * t) / (wide / 2);
      const thick = 0.24 - 0.1 * t;
      const side = Math.abs(a) - half;
      const flat = Math.abs(d - bend * a * a + 0.5 * (1 - t) * 0.6) - thick;
      const above = h - tall;
      const [p, q, r] = [
        Math.max(0, side),
        Math.max(0, flat),
        Math.max(0, above, -h - 1.6),
      ];
      const out = Math.sqrt(p * p + q * q + r * r);
      return (out > 0 ? out : Math.max(side, flat, above)) * 0.8;
    },
  };
}

/** What the fur is like at a place, from all the parts close by. */
export interface Patch {
  flow: Vec;
  long: number;
  lift: number;
  dense: number;
  tag: string;
}

/** How wide the blocks are that remember which shapes are close by. */
const BLOCK = 1.6;

export class Solid {
  readonly shapes: Shape[];
  /** The height of what it rests on, which presses it flat. */
  readonly ground: number;
  private readonly lying: Shape[];
  private readonly hanging: Shape[];
  private readonly cuts: Shape[];
  private readonly sets: Shape[];
  private readonly room: number;
  private readonly blocks = new Map<number, Shape[]>();
  constructor(shapes: Shape[], ground = -1e9) {
    this.shapes = shapes;
    this.ground = ground;
    this.lying = shapes.filter(
      ({ hangs, cuts, set }) => !hangs && !cuts && !set,
    );
    this.hanging = shapes.filter(({ hangs }) => hangs);
    this.cuts = shapes.filter(({ cuts }) => cuts);
    this.sets = shapes.filter(({ set }) => set);
    this.room = Math.max(0, ...this.lying.map(({ melt }) => melt));
  }

  /** The shapes that can matter near a place. */
  private close(x: number, y: number, z: number): Shape[] {
    const [i, j, k] = [x, y, z].map((v) => Math.floor(v / BLOCK) + 512);
    const key = (i * 1024 + j) * 1024 + k;
    let list = this.blocks.get(key);
    if (!list) {
      const [a, b, c] = [i, j, k].map((v) => (v - 511.5) * BLOCK);
      list = this.lying.filter(
        ({ middle, reach }) =>
          Math.hypot(a - middle[0], b - middle[1], c - middle[2]) - reach <
          BLOCK * 0.87 + this.room + 0.8,
      );
      this.blocks.set(key, list);
    }
    return list;
  }

  gap(x: number, y: number, z: number): number {
    let body = this.melted(this.close(x, y, z), x, y, z, 1e9);
    // Far from the skin, what the block left out may be the closest.
    if (body > 0.8) body = this.melted(this.lying, x, y, z, 1e9);
    for (const s of this.cuts) {
      if (length(sub([x, y, z], s.middle)) - s.reach > 2) continue;
      const d = -s.gap(x, y, z);
      const h = Math.max(0, s.melt - Math.abs(body - d)) / s.melt;
      body = Math.max(body, d) + h * h * h * s.melt * (1 / 6);
    }
    if (this.sets.length) body = this.melted(this.sets, x, y, z, body);
    const low = this.ground - y;
    // Round where it meets the ground, as flesh is.
    const k = 0.9;
    const h = Math.max(0, k - Math.abs(body - low)) / k;
    const flat = Math.max(body, low) + h * h * h * k * (1 / 6);
    return this.hanging.length
      ? this.melted(this.hanging, x, y, z, flat)
      : flat;
  }

  private melted(
    shapes: Shape[],
    x: number,
    y: number,
    z: number,
    start: number,
  ): number {
    let best = start;
    for (const s of shapes) {
      // Far from it, its rough distance is good enough.
      const [dx, dy, dz] = [x - s.middle[0], y - s.middle[1], z - s.middle[2]];
      const rough = Math.sqrt(dx * dx + dy * dy + dz * dz) - s.reach;
      if (rough > best + s.melt) continue;
      const d = s.gap(x, y, z);
      const k = s.melt;
      const h = Math.max(0, k - Math.abs(best - d)) / k;
      best = Math.min(best, d) - h * h * h * k * (1 / 6);
    }
    return best;
  }

  normal(x: number, y: number, z: number): Vec {
    const e = 0.03;
    const d = this.gap(x, y, z);
    return unit([
      this.gap(x + e, y, z) - d,
      this.gap(x, y + e, z) - d,
      this.gap(x, y, z + e) - d,
    ]);
  }

  patch(p: Vec): Patch {
    let [fx, fy, fz, long, lift, dense, sum] = [0, 0, 0, 0, 0, 0, 0];
    let [near, tag] = [1e9, ""];
    for (const s of this.shapes) {
      if (s.cuts) continue;
      const [dx, dy, dz] = [
        p[0] - s.middle[0],
        p[1] - s.middle[1],
        p[2] - s.middle[2],
      ];
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) - s.reach > 2.5) continue;
      // What lies in an opening is not covered by the shapes around it.
      const d = s.gap(p[0], p[1], p[2]) - (s.set ? 9 : 0);
      if (s.set && d > -8.95) continue;
      if (d < near) {
        near = d;
        tag = s.tag;
      }
      const w = Math.exp(-Math.max(0, d) / 0.45);
      if (w < 0.003) continue;
      const f = unit(typeof s.flow === "function" ? s.flow(p) : s.flow);
      fx += f[0] * w;
      fy += f[1] * w;
      fz += f[2] * w;
      long += s.long * w;
      lift += (s.lift ?? 0.3) * w;
      dense += (s.dense ?? 1) * w;
      sum += w;
    }
    if (sum === 0)
      return { flow: [0, -1, 0], long: 1, lift: 0.3, dense: 1, tag };
    return {
      flow: [fx / sum, fy / sum, fz / sum],
      long: long / sum,
      lift: lift / sum,
      dense: dense / sum,
      tag,
    };
  }

  box(room: number): [Vec, Vec] {
    const low: Vec = [1e9, 1e9, 1e9];
    const high: Vec = [-1e9, -1e9, -1e9];
    for (const { middle, reach } of this.shapes)
      for (let i = 0; i < 3; i++) {
        low[i] = Math.min(low[i], middle[i] - reach - room);
        high[i] = Math.max(high[i], middle[i] + reach + room);
      }
    return [low, high];
  }
}

/**
 * A foot at the end of a leg: flat and round, with four toes that lie close
 * together, of which the middle two reach further. `back` is the side that
 * shows when it stands.
 */
export function foot(
  from: Vec,
  to: Vec,
  r0: number,
  r1: number,
  back: Vec,
  { beans = false, melt = 1 } = {},
): Shape[] {
  const forward = unit(sub(to, from));
  const up = unit(sub(back, scale(forward, dot(back, forward))));
  const right = cross(up, forward);
  const axes: Axes = [right, up, forward];
  const way = (x: number, y: number, z: number): Vec =>
    add(add(scale(right, x), scale(up, y)), scale(forward, z));
  const at = (x: number, y: number, z: number): Vec =>
    add(to, way(x * r1, y * r1, z * r1));
  const fur = { flow: forward, long: 0.26, lift: 0.12 };
  const list = [
    bone(
      "paw",
      from,
      at(0, 0.06, -0.25),
      r0,
      r1 * 0.76,
      { ...fur, long: 0.4 },
      { melt },
    ),
    egg("paw", at(0, -0.12, 0.3), [r1, r1 * 0.72, r1 * 1.02], fur, {
      melt: 0.8,
      axes,
    }),
  ];
  for (const i of [-1.5, -0.5, 0.5, 1.5]) {
    // Each toe points down to the ground, and the outer ones to the sides.
    const ahead = unit(way(i * 0.12, -0.36, 1));
    const over = unit(sub(up, scale(ahead, dot(up, ahead))));
    list.push(
      egg(
        "paw",
        at(
          i * 0.5,
          -0.2 - 0.05 * Math.abs(i),
          0.96 - 0.12 * i * i + 0.03 * Math.abs(i),
        ),
        [0.33 * r1, 0.46 * r1, 0.56 * r1],
        fur,
        { melt: 0.26, axes: [cross(over, ahead), over, ahead] },
      ),
    );
  }
  if (beans) {
    const skin = { flow: forward, long: 0.05, lift: 0 };
    list.push(
      egg("pad", at(0, -0.92, 0.12), [0.56 * r1, 0.24 * r1, 0.44 * r1], skin, {
        melt: 0.12,
        axes,
      }),
    );
    for (const i of [-1.5, -0.5, 0.5, 1.5])
      list.push(
        egg(
          "pad",
          at(i * 0.5, -0.62, 1.06 - 0.2 * Math.abs(i)),
          [0.22 * r1, 0.2 * r1, 0.3 * r1],
          skin,
          { melt: 0.08, axes },
        ),
      );
  }
  return list;
}

/** For parts that no hair grows on. */
export const NONE: Fur = { flow: [0, 1, 0], long: 0, lift: 0 };

const STILL: Axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/** Into the axes of something that is turned. */
const into = (axes: Axes, dx: number, dy: number, dz: number): Vec => [
  axes[0][0] * dx + axes[0][1] * dy + axes[0][2] * dz,
  axes[1][0] * dx + axes[1][1] * dy + axes[1][2] * dz,
  axes[2][0] * dx + axes[2][1] * dy + axes[2][2] * dz,
];

/** A wall turned round an axis, as a bowl or a cone, through [radius, height]. */
export function lathe(
  tag: string,
  line: [r: number, y: number][],
  thick: number,
  {
    middle = [0, 0, 0] as Vec,
    axes = STILL,
    melt = 0.1,
    fur = NONE,
  }: { middle?: Vec; axes?: Axes; melt?: number; fur?: Fur } = {},
): Shape {
  const ys = line.map(([, y]) => y);
  const mid = (Math.min(...ys) + Math.max(...ys)) / 2;
  const reach =
    Math.max(...line.map(([r, y]) => Math.hypot(r, y - mid))) + thick;
  return {
    ...fur,
    tag,
    middle: add(middle, scale(axes[1], mid)),
    melt,
    reach,
    gap: (x, y, z) => {
      const [u, v, w] = into(axes, x - middle[0], y - middle[1], z - middle[2]);
      const r = Math.sqrt(u * u + w * w);
      let best = 1e9;
      for (let i = 1; i < line.length; i++) {
        const [r0, y0] = line[i - 1];
        const [dr, dy] = [line[i][0] - r0, line[i][1] - y0];
        const t = Math.min(
          1,
          Math.max(
            0,
            ((r - r0) * dr + (v - y0) * dy) / (dr * dr + dy * dy || 1),
          ),
        );
        best = Math.min(best, Math.hypot(r - r0 - dr * t, v - y0 - dy * t));
      }
      return best - thick / 2;
    },
  };
}

/** A box with rounded edges, thin ones for paper. */
export function box(
  tag: string,
  middle: Vec,
  half: Vec,
  round: number,
  {
    axes = STILL,
    melt = 0.1,
    fur = NONE,
  }: { axes?: Axes; melt?: number; fur?: Fur } = {},
): Shape {
  return {
    ...fur,
    tag,
    middle,
    melt,
    reach: length(half),
    gap: (x, y, z) => {
      const d = into(axes, x - middle[0], y - middle[1], z - middle[2]);
      const [a, b, c] = d.map((v, i) => Math.abs(v) - half[i] + round);
      return (
        Math.hypot(Math.max(0, a), Math.max(0, b), Math.max(0, c)) +
        Math.min(0, Math.max(a, b, c)) -
        round
      );
    },
  };
}

/** A thin sheet cut to an outline seen from the front, and bent in depth. */
export function sheet(
  tag: string,
  outline: [x: number, y: number][],
  depth: (x: number, y: number) => number,
  thick: number,
  { melt = 0.03, fur = NONE }: { melt?: number; fur?: Fur } = {},
): Shape {
  const middle = scale(
    outline.reduce((sum, [x, y]) => add(sum, [x, y, depth(x, y)]), [
      0, 0, 0,
    ] as Vec),
    1 / outline.length,
  );
  /** How far outside the outline, less than 0 inside. */
  const outside = (x: number, y: number) => {
    let best = 1e9;
    let isIn = false;
    outline.forEach(([ax, ay], i) => {
      const [bx, by] = outline[(i + 1) % outline.length];
      const [dx, dy] = [bx - ax, by - ay];
      const t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
      const s = Math.min(1, Math.max(0, t));
      best = Math.min(best, Math.hypot(x - ax - dx * s, y - ay - dy * s));
      if (ay > y !== by > y && x < ax + (dx * (y - ay)) / dy) isIn = !isIn;
    });
    return isIn ? -best : best;
  };
  return {
    ...fur,
    tag,
    middle,
    melt,
    reach:
      Math.max(
        ...outline.map(([x, y]) =>
          length(add([x, y, depth(x, y)], scale(middle, -1))),
        ),
      ) + thick,
    gap: (x, y, z) => {
      const d = outside(x, y);
      const e = Math.abs(z - depth(x, y)) * 0.8 - thick / 2;
      return (
        Math.hypot(Math.max(0, d), Math.max(0, e)) + Math.min(0, Math.max(d, e))
      );
    },
  };
}

/** The same things somewhere else, turned and another size. */
export function moved(
  shapes: Shape[],
  to: Vec,
  axes: Axes = STILL,
  size = 1,
): Shape[] {
  const out = (v: Vec): Vec =>
    add(add(scale(axes[0], v[0]), scale(axes[1], v[1])), scale(axes[2], v[2]));
  const back = (x: number, y: number, z: number): Vec =>
    scale(into(axes, x - to[0], y - to[1], z - to[2]), 1 / size);
  return shapes.map((s) => ({
    ...s,
    middle: add(to, scale(out(s.middle), size)),
    reach: s.reach * size,
    melt: s.melt * size,
    long: s.long * size,
    flow: (p: Vec) =>
      out(typeof s.flow === "function" ? s.flow(back(...p)) : s.flow),
    gap: (x, y, z) => s.gap(...back(x, y, z)) * size,
  }));
}
