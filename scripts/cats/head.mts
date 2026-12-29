import { noise3, type Paint, smooth } from "./groom.mts";
import {
  type Axes,
  add,
  bone,
  cross,
  dot,
  ear,
  egg,
  type Patch,
  type Shape,
  scale,
  sub,
  unit,
  type Vec,
} from "./solid.mts";

/** Where the balls of the eyes are, and how big. */
const EYE = { x: 2.2, y: 0.5, z: 3.05, r: 1.32 };
/** Which way an eye opens: a little to its side. */
const ASIDE = 0.3;
/** How far the outer corner stands above the inner one. */
const SLANT = 0.27;

/** A place on the head as the nearer eye has it: outward, up, and forward. */
const byEye = (x: number, y: number, z: number): Vec => {
  const [dx, dy, dz] = [Math.abs(x) - EYE.x, y - EYE.y, z - EYE.z];
  const out = dx * Math.cos(ASIDE) - dz * Math.sin(ASIDE);
  const ahead = dx * Math.sin(ASIDE) + dz * Math.cos(ASIDE);
  return [
    out * Math.cos(SLANT) + dy * Math.sin(SLANT),
    dy * Math.cos(SLANT) - out * Math.sin(SLANT),
    ahead,
  ];
};
/**
 * How deep inside the opening between the lids a place is, less than 0
 * outside. Two arcs that meet in the corners, the inner one drawn out.
 */
const inLids = (a: number, b: number) => {
  const arcs = Math.min(
    1.13 - Math.hypot(a, b + 0.29),
    1.13 - Math.hypot(a, b - 0.33),
  );
  const t = Math.min(1, Math.max(0, (-a - 0.8) / 0.52));
  const corner = 0.11 - 0.05 * t - Math.hypot(a + 0.8 + 0.52 * t, b + 0.1 * t);
  return Math.max(arcs, corner);
};
/** The same for a place on the head. */
const inEye = (x: number, y: number, z: number) => {
  const [a, b, c] = byEye(x, y, z);
  return c < 0 ? -1 : inLids(a, b);
};

/** How far inside the bare part of the nose a place is, less than 0 outside. */
const NOSE = { top: -1.86, tall: 1.02, half: 0.9 };
const inNose = (u: number, y: number) => {
  const down = (NOSE.top - y) / NOSE.tall;
  if (down < 0 || down > 1) return -1;
  // Wide and rounded above, and drawn in to the lip.
  const half =
    NOSE.half *
    Math.sqrt(1 - down ** 1.7) *
    (0.55 + 0.45 * Math.min(1, down * 4));
  return Math.max(half, 0.09) - u;
};

/** The parts that a head is made of. */
export const FACE = [
  "head",
  "cheek",
  "jaw",
  "bridge",
  "eye",
  "ball",
  "muzzle",
  "chin",
  "nose",
  "ear",
];

/** A head that rests somewhere and looks some way. */
export interface Head {
  shapes: Shape[];
  whiskers: Vec[][];
  /** Where a place is on the head: right, up to the crown, forward. */
  local: (p: Vec) => Vec;
  /** How dark the marks of the face are there: 0 for none. */
  mark: (p: Vec) => number;
  pink: (p: Vec, tag: string) => number;
  trim: (p: Vec, patch: Patch) => void;
  /** The open eyes. */
  bare: (p: Vec, patch: Patch) => Paint | null;
  /** The face of a tabby: how dark it is there. */
  tabby: (p: Vec, tag: string) => number;
  /** Out of the measure of the head into the world, for what it wears. */
  at: (p: Vec) => Vec;
  axes: Axes;
  size: number;
}

const gapTo = (x: number, y: number, a: number[], b: number[]) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(
    1,
    Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)),
  );
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
};
/** How far it is from a line through some points. */
const gapToLine = (x: number, y: number, line: number[][]) => {
  let best = 1e9;
  for (let i = 1; i < line.length; i++)
    best = Math.min(best, gapTo(x, y, line[i - 1], line[i]));
  return best;
};

/** A closed eye, from the corner by the nose to the other, seen from ahead. */
const LID = [
  [1.1, 0],
  [1.5, -0.06],
  [2, -0.1],
  [2.5, 0.02],
  [2.95, 0.26],
  [3.35, 0.6],
];
/** The crease of the mouth: down from the nose, and along under each pad. */
const MOUTH = [
  [0, -2.8],
  [0, -3.42],
  [0.35, -3.62],
  [0.85, -3.72],
  [1.4, -3.68],
  [1.9, -3.5],
];

export function head(
  middle: Vec,
  toNose: Vec,
  toCrown: Vec,
  {
    size = 1,
    isAwake = false,
    /** How dark it is, which opens the pupils: 0 to 1. */
    pupil = 0.45,
    /** Where the eyes turn to: right and up, in centimetres. */
    eyes = [0, 0] as [number, number],
    /** How far the ears lean to the front. */
    perk = -0.08,
    /** From straight above, the hair in the ears would look like lashes. */
    hasTufts = true,
    /** How much the ears turn to the sides. */
    turn = 0.5,
  } = {},
): Head {
  const forward = unit(toNose);
  const up = unit(sub(toCrown, scale(forward, dot(toCrown, forward))));
  const right = cross(up, forward);
  const axes: Axes = [right, up, forward];
  const way = ([x, y, z]: Vec): Vec =>
    add(add(scale(right, x), scale(up, y)), scale(forward, z));
  const at = (p: Vec): Vec => add(middle, scale(way(p), size));
  const local = (p: Vec): Vec => {
    const d = scale(sub(p, middle), 1 / size);
    return [dot(d, right), dot(d, up), dot(d, forward)];
  };
  // Hair lies away from the nose, over the brow and back along the cheeks.
  const flow = (p: Vec): Vec => {
    const [x, y, z] = local(p);
    // At the back it runs down into the nape.
    const down = 9 * smooth(2, -3.5, z);
    return way([x * 0.55, (y + 2.3) * 0.7 - down, z - 7.4]);
  };
  const part = (
    tag: string,
    p: Vec,
    radii: Vec,
    long: number,
    melt: number,
    lift = 0.26,
  ) =>
    egg(
      tag,
      at(p),
      scale(radii, size),
      { flow, long: long * size, lift },
      { melt: melt * size, axes },
    );
  const limb = (
    tag: string,
    [a, r0]: [Vec, number],
    [b, r1]: [Vec, number],
    long: number,
    melt: number,
  ) =>
    bone(
      tag,
      at(a),
      at(b),
      r0 * size,
      r1 * size,
      { flow, long: long * size, lift: 0.18 },
      { melt: melt * size },
    );
  const shapes: Shape[] = [
    part("head", [0, 1, -0.7], [4.55, 4, 4.7], 0.8, 2.4),
    part("head", [0, 1.9, 1.9], [3.35, 2.55, 2.95], 0.42, 2),
    limb("bridge", [[0, 1.1, 4.2], 1.3], [[0, -1.75, 6.05], 0.86], 0.26, 1.5),
    // The upper jaw, which the pads lie on, and the chin below them.
    part("muzzle", [0, -2.7, 4.3], [2.15, 1.35, 2.1], 0.3, 1.6),
    part("chin", [0, -3.75, 4.75], [1.05, 0.66, 1.05], 0.26, 0.8, 0.14),
  ];
  for (const s of [-1, 1])
    shapes.push(
      // The cheekbone, the widest part, and the jowl below it.
      part("cheek", [2.9 * s, -0.5, 0.7], [2.2, 2.5, 3.1], 0.8, 2.2, 0.24),
      part("cheek", [2.5 * s, -2.2, 0.3], [2.1, 1.9, 2.7], 0.9, 2.2, 0.26),
      limb(
        "jaw",
        [[2.3 * s, -2.8, 0.4], 1.5],
        [[0.5 * s, -3.65, 4.1], 0.85],
        0.42,
        1.6,
      ),
      part(
        "muzzle",
        [0.86 * s, -2.98, 5.35],
        [1.18, 0.88, 1.2],
        0.22,
        0.7,
        0.12,
      ),
      // From the pads it goes over into the cheek without a step.
      limb(
        "muzzle",
        [[1.4 * s, -2.8, 4.6], 0.98],
        [[2.7 * s, -1.9, 2.5], 1.6],
        0.34,
        1.7,
      ),
      // The lids: a shell over the ball of the eye, with an opening.
      part(
        "eye",
        [EYE.x * s, EYE.y + 0.04, EYE.z],
        [1.52, 1.5, 1.5],
        0.2,
        0.9,
        0.08,
      ),
      {
        ...part(
          "socket",
          [EYE.x * s, EYE.y, EYE.z + 1],
          [1.7, 1.4, 1.4],
          0,
          0.14,
        ),
        cuts: true,
        gap: (x, y, z) => {
          const p = local([x, y, z]);
          const [a, b, c] = byEye(...p);
          if (p[0] * s < 0) return 9;
          return Math.max(-inLids(a, b), -c) * size * 0.9;
        },
      },
      {
        ...part(
          "ball",
          [EYE.x * s, EYE.y, EYE.z],
          [EYE.r, EYE.r, EYE.r],
          0,
          0.03,
          0,
        ),
        set: true,
      },
      // The root of the ear, from which it grows without an edge.
      part("head", [3 * s, 2.5, -1.2], [1.9, 1.9, 1.7], 0.6, 1.6),
      ear(
        at([3.15 * s, 2.6, -1]),
        way([(s > 0 ? 0.42 : 0.5) * s, 1, perk]),
        way([turn * s, 0, 1]),
        5.5 * size,
        4.2 * size,
        { long: 0.3 * size },
      ),
    );
  // The bare end of the nose, with its two openings.
  shapes.push(
    part("nose", [0, -2.2, 6.42], [0.92, 0.5, 0.56], 0.05, 0.3, 0),
    ...[-1, 1].map((s) => ({
      ...part("nostril", [0.46 * s, -2.42, 6.98], [0.2, 0.15, 0.3], 0, 0.12),
      cuts: true,
    })),
  );

  const whiskers = [-1, 1].flatMap((s) => {
    const list: Vec[][] = [];
    for (let i = 0; i < 9; i++) {
      const row = i % 3;
      const col = Math.floor(i / 3);
      const rise = 0.55 - row * 0.62 + (col - 1) * 0.12;
      const long = 7.4 - col * 0.9 + row * 0.4;
      list.push(
        [
          [1.3 + col * 0.34, -2.6 - row * 0.34, 5.95 - col * 0.5],
          [1.3 + long * 0.36, -2.55 - row * 0.4 + rise, 5.9 - col * 0.6],
          [1.3 + long * 0.72, -2.75 - row * 0.4 + rise * 2.1, 4.9 - col * 0.7],
          [1.3 + long, -3.4 - row * 0.4 + rise * 2.9, 3.4 - col * 0.8],
        ].map(([x, y, z]) => at([x * s, y, z])),
      );
    }
    // Fine pale hair that grows out of the ear, from its inner edge. No two
    // go quite the same way.
    const chance = (i: number, k: number) => {
      const v = Math.sin(i * 12.99 + k * 78.23 + s * 37.7) * 43758.55;
      return v - Math.floor(v) - 0.5;
    };
    for (let i = 0; i < (hasTufts ? 20 : 0); i++) {
      const t = i / 19;
      const x = 1.9 + 0.8 * t + chance(i, 1) * 0.7;
      const y = 4.1 + 2.5 * t + chance(i, 2) * 0.5;
      const long = 0.95 + 0.7 * chance(i, 3);
      const turn = 0.62 + 0.9 * chance(i, 4);
      const [dx, dy] = [Math.cos(turn) * long, Math.sin(turn) * long];
      const bend = chance(i, 5) * 0.7;
      list.push(
        [
          [x, y, 0.2 - 0.5 * t],
          [x + dx * 0.8, y + dy * 0.8, 0.8 - 0.5 * t],
          [x + dx * 1.7 - bend * 0.3, y + dy * 1.7 + bend * 0.3, 0.8 - 0.6 * t],
          [x + dx * 2.5 - bend, y + dy * 2.4 + bend, 0.5 - 0.7 * t],
        ].map(([a, b, c]) => at([a * s, b, c])),
      );
    }
    return list;
  });

  /** The closed eyes. */
  const mark = (p: Vec): number => {
    const [x, y, z] = local(p);
    if (z < 2.2 || isAwake) return 0;
    return smooth(0.2, 0.08, gapToLine(Math.abs(x), y, LID));
  };
  const isFace = (tag: string) =>
    ["head", "cheek", "bridge", "eye", "muzzle", "chin", "jaw"].includes(tag);
  /** Where both eyes look: at one place ahead, or beside it. */
  const goal: Vec = [eyes[0] * 30, 0.4 + eyes[1] * 30, 45];
  return {
    shapes,
    whiskers,
    local,
    at,
    axes,
    size,
    bare: (p, { tag }) => {
      const [x, y, z] = local(p);
      const u = Math.abs(x);
      if (tag === "ball") {
        if (!isAwake) return null;
        const s = Math.sign(x);
        const out = unit([x - EYE.x * s, y - EYE.y, z - EYE.z]);
        const gaze = unit(sub(goal, [EYE.x * s, EYE.y, EYE.z]));
        const across = unit(cross([0, 1, 0], gaze));
        const over = cross(gaze, across);
        const [a, b] = [dot(out, across), dot(out, over)];
        const deep = inEye(x, y, z);
        // The lid keeps the light from the upper edge of the ball.
        const [, high] = byEye(x, y, z);
        const shadow =
          1 - 0.5 * smooth(0.42, 0, deep) * smooth(-0.35, 0.35, high);
        const paint = (color: Vec, gloss = 0.85, bright = 0.12): Paint => ({
          color: `#${color
            .map((v) =>
              Math.round(Math.min(255, Math.max(0, v * shadow)))
                .toString(16)
                .padStart(2, "0"),
            )
            .join("")}`,
          gloss,
          bright,
        });
        // The window or the lamp, seen in the eye.
        const world = way(out);
        const shine = Math.acos(
          Math.min(1, dot(world, unit([-0.24, 0.42, 0.88]))),
        );
        if (shine < 0.13) return { color: "#ffffff", gloss: 1, bright: 1 };
        const q = Math.acos(Math.min(1, dot(out, gaze))) / 0.92;
        const hole = Math.hypot(a / (0.1 + 0.3 * pupil), b / 0.52);
        if (hole < 1) return paint([13, 10, 12], 0.9, 0);
        // Fine threads run out from the pupil, green within and gold outside.
        const turned = Math.atan2(b, a);
        const thread =
          noise3(Math.cos(turned) * 7, Math.sin(turned) * 7, q * 1.6, 41) - 0.5;
        const t = smooth(0.35, 0.85, q + thread * 0.25);
        const dark =
          (0.95 + 0.3 * thread) *
          (1 - 0.55 * smooth(0.8, 1.02, q)) *
          (0.86 + 0.14 * smooth(1, 1.2, hole));
        const [from, to] = [
          [176, 184, 96],
          [205, 164, 66],
        ];
        return paint(
          [0, 1, 2].map((i) => (from[i] + (to[i] - from[i]) * t) * dark) as Vec,
        );
      }
      if (tag === "nose" || tag === "muzzle" || tag === "bridge") {
        const deep = z > 5.4 ? inNose(u, y) : -1;
        if (deep > 0) {
          const hole = Math.hypot(
            (u - 0.46) / 0.24,
            (y + 2.42 - (u - 0.46) * 0.4) / 0.17,
          );
          const isDark = hole < 1 || (u < 0.04 && y < -2.45);
          const shade = 0.82 + 0.18 * smooth(0, 0.22, deep);
          return {
            color: isDark
              ? "#5e2c2a"
              : `#${[218, 140, 128]
                  .map((v) =>
                    Math.round(v * shade)
                      .toString(16)
                      .padStart(2, "0"),
                  )
                  .join("")}`,
            gloss: 0.25,
          };
        }
      }
      if (!isFace(tag) || z < 2) return null;
      const crease = z > 3.2 ? gapToLine(u, y, MOUTH) : 9;
      if (crease < 0.07)
        return { color: crease < 0.035 ? "#5a3a34" : "#94766c", gloss: 0.05 };
      if (!isAwake) return null;
      const deep = inEye(x, y, z);
      // The rim is thin and dark, as if drawn with a pencil.
      if (deep > -0.1) return { color: "#33201a", gloss: 0.3 };
      return null;
    },
    tabby: (p, tag) => {
      const h = local(p);
      if (tag === "ear") return 0.6 + 0.16 * smooth(7, 10, h[1]);
      const line = mark(p);
      if (line > 0) return 0.52 + 0.48 * line;
      const u = Math.abs(h[0]);
      const wild = (noise3(h[0] * 0.8, h[1] * 0.8, h[2] * 0.8, 61) - 0.5) * 1.3;
      // The letter M over the eyes, and two lines from their outer corners.
      const brow =
        smooth(0.15, 0.9, Math.cos(h[0] * 2.45 + wild)) *
        smooth(4.2, 2.8, u) *
        smooth(1.1, 2.3, h[1]);
      const cheek =
        smooth(0.2, 0.9, Math.sin(h[1] * 1.9 - h[2] * 0.7 + 1.4 + wild)) *
        smooth(2.8, 4, u) *
        smooth(4.6, 2, h[2]);
      const eye = Math.exp(
        -(((u - 2.45) / 1.75) ** 2 + ((h[1] - 0.05) / 1.35) ** 2),
      );
      // White about the mouth, and from there down the jaw into the throat.
      const edge =
        h[1] +
        1.05 +
        0.6 * Math.max(0, u - 1.7) +
        0.33 * Math.max(0, 4.2 - h[2]) +
        wild * 0.35;
      const white = smooth(0.4, -0.6, edge) * smooth(-3.5, -1, h[2]);
      const base = 0.53 + 0.29 * Math.max(brow, cheek * 0.85) - 0.27 * eye;
      return base * (1 - 0.9 * white);
    },
    mark,
    pink: (p, tag) => {
      const [x, y, z] = local(p);
      if (Math.hypot(x, y, z) > 13) return 0;
      if (tag === "nose") return 1;
      if (tag === "ear") {
        // The hollow side is bare, the back is furred.
        const s = Math.sign(x);
        const inside =
          z + 1.1 - perk * (y - 2.7) - 0.12 * (Math.abs(x) - 3.5) ** 2 * 0.5;
        return smooth(-0.1, 0.25, inside + 0.06 * s * 0) * 0.85;
      }
      return 0;
    },
    trim: (p, patch) => {
      const [x, y, z] = local(p);
      if (Math.hypot(x, y, z) > 9.5) return;
      const u = Math.abs(x);
      if (patch.tag === "ball" && isAwake) patch.dense = 0;
      if (isAwake && z > 1.5) {
        const deep = inEye(x, y, z);
        if (deep > -0.09) patch.dense = 0;
        else if (deep > -0.8) {
          patch.long = Math.min(patch.long, 0.18 * size);
          patch.lift = 0.06;
          patch.dense = 2.4;
        }
        if (z > 4 && patch.dense > 0) patch.dense = 2.2;
      } else if (z > 1.5) {
        const lid = gapToLine(u, y, LID);
        if (lid < 0.9) {
          patch.long = Math.min(patch.long, (0.14 + 0.22 * lid) * size);
          patch.lift = Math.min(patch.lift, 0.1);
          patch.dense = 2.2;
        }
        if (z > 4) patch.dense = Math.max(patch.dense, 1.8);
      }
      if (z > 3.2 && y < -2.6) {
        // Short round the mouth, and parted by its crease.
        const crease = gapToLine(u, y, MOUTH);
        if (crease < 0.5)
          patch.long = Math.min(patch.long, (0.12 + 0.3 * crease) * size);
        patch.dense = crease < 0.06 ? 0 : Math.max(patch.dense, 2);
      }
      if (z > 5.2 && y > -3 && y < -1.4 && u < 1.2) {
        // Hair as short as velvet comes up to the bare part and stops.
        patch.long = 0.14 * size;
        patch.lift = 0.05;
        patch.dense = inNose(u, y) > -0.04 ? 0 : 2.4;
      }
      if (patch.tag === "ear") {
        patch.dense = 2.4;
        // Long at the root, where it hides the join, and like velvet above.
        patch.long *= 1 + 0.6 * smooth(6.4, 4.2, y) - 0.5 * smooth(6, 9.4, y);
      }
    },
  };
}
