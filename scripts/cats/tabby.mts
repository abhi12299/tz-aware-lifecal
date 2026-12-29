import { FACE as DRAWN, PUPILS, THROAT } from "./face.mts";
import { type Figure, type Head, headOf, LOOK, shapesOf } from "./figure.mts";
import { type Model, noise3, type Paint, smooth } from "./groom.mts";
import type { Drawn } from "./pencil.mts";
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

/** A stroke of the brush: a way through some points, and how wide it gets. */
export type Stroke = [way: [x: number, y: number][], wide: number, by?: number];

/** How far a place is from a stroke, against its width there: 1 is its edge. */
function under([way, wide, by = 1]: Stroke, x: number, y: number): number {
  let best = 0;
  let run = 0;
  const parts = way.slice(1).map(([bx, by], i) => {
    const [ax, ay] = way[i];
    return Math.hypot(bx - ax, by - ay);
  });
  const all = parts.reduce((a, b) => a + b, 0);
  for (let i = 1; i < way.length; i++) {
    const [ax, ay] = way[i - 1];
    const [dx, dy] = [way[i][0] - ax, way[i][1] - ay];
    const t = Math.min(
      1,
      Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
    );
    const at = (run + t * parts[i - 1]) / all;
    // Broad in the middle and pointed at both ends.
    const half =
      wide * Math.sin(Math.PI * Math.min(0.97, 0.06 + 0.92 * at)) ** 0.7;
    const off = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    best = Math.max(best, by * smooth(1.45, 0.55, off / Math.max(0.02, half)));
    run += parts[i - 1];
  }
  return best;
}

const mixed = (a: string, b: string, t: number) => {
  const to = (h: string) =>
    [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
  const [p, q] = [to(a), to(b)];
  return `#${p
    .map((v, i) =>
      Math.round(v + (q[i] - v) * Math.min(1, Math.max(0, t)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

/** The markings of the face, on its right half, in the axes of the head. */
const FACE: Stroke[] = [
  // A faint M over the eyes.
  [
    [
      [0.62, 1.55],
      [0.95, 2.5],
      [0.8, 3.5],
      [0.95, 4.6],
    ],
    0.3,
    0.8,
  ],
  [
    [
      [1.75, 1.6],
      [2, 2.5],
      [1.95, 3.5],
    ],
    0.27,
    0.7,
  ],
  // A short one from the outer corner of the eye, up toward the ear.
  [
    [
      [3.3, 0.3],
      [3.85, 0.55],
      [4.45, 1.05],
    ],
    0.2,
    0.85,
  ],
  // Two faint ones on the cheek.
  [
    [
      [3.35, -1.55],
      [4, -1.3],
      [4.75, -0.75],
    ],
    0.2,
    0.55,
  ],
  [
    [
      [3.5, -2.5],
      [4.1, -2.3],
      [4.7, -1.85],
    ],
    0.17,
    0.45,
  ],
];
const EYE = [2.3, -0.14];
/** A little smaller than the socket. */
const OPEN = 1.08;
/**
 * How far below its upper lid and above its lower one a place in an eye is. The
 * eye is an almond that stands aslant, its corner by the nose the lower one,
 * and the upper lid is the flatter.
 */
const lids = (u: number, y: number): [upper: number, lower: number] => {
  const [a, b] = [(u - EYE[0]) / OPEN, (y - EYE[1]) / OPEN];
  const x = (a * 0.98 + b * 0.19) / (a < 0 ? 1.2 : 1.12);
  const v = b * 0.98 - a * 0.19;
  if (Math.abs(x) > 1) return [-1, -1];
  return [
    0.7 * (1 - Math.abs(x) ** 2.5) - v,
    v + 0.74 * (1 - Math.abs(x) ** 2.1),
  ];
};
/** How deep inside the open eye a place is, less than 0 outside. */
const inEye = (u: number, y: number) => Math.min(...lids(u, y));
const MOUTH: Stroke[] = [
  [
    [
      [0, -3.3],
      [0, -4.05],
    ],
    0.07,
  ],
  [
    [
      [-0.12, -4],
      [0.3, -4.17],
      [0.65, -4.23],
      [1.02, -4.2],
    ],
    0.08,
  ],
];
/** The same places a little wider, where no hair grows. */
const LIPS = MOUTH.map(([way, wide]): Stroke => [way, wide + 0.09]);

const FACE_TAGS = [
  "head",
  "cheek",
  "bridge",
  "eye",
  "muzzle",
  "chin",
  "nose",
  "tuft",
];

export interface Markings {
  stripes: Stroke[];
  /** Streaks that are drawn instead: how dark, and how much of it. */
  streaks?: Drawn;
  /** White reaches where this is more than 0, about a centimetre soft. */
  white: (u: number, v: number, tag: string) => number;
  /** How dark the ginger is between the stripes. */
  ground: (u: number, v: number, tag: string) => number;
}

const BELLY: ReadonlySet<string> = new Set(["body"]);

/** A young ginger cat with white, painted in broad strokes. */
export function tabby(
  figure: Figure,
  { stripes, streaks, white, ground }: Markings,
  {
    frame,
    hairs = 60_000,
    brush = 4.6,
    flow,
    drawnFor = headOf(figure),
    bib,
    calm,
    belly = 0.27,
    bellyFrom = [14, 10],
    bellyOn = BELLY,
    fade = 0,
  }: {
    frame: Model["frame"];
    hairs?: number;
    brush?: number;
    flow: (u: number, v: number, tag: string) => Vec;
    /** The head as it was held when its drawing was made. */
    drawnFor?: Head;
    /** The white of throat and chest, if it is not the one drawn with the face. */
    bib?: { drawn: Drawn; on: ReadonlySet<string> };
    /** Its face when it is at ease or asleep. */
    calm?: { drawn: Drawn; lids: number[] | null };
    /** How much less white its belly is than its chest. */
    belly?: number;
    /** Between which heights the white of its chest turns into that. */
    bellyFrom?: [number, number];
    /** The parts that this is for. */
    bellyOn?: ReadonlySet<string>;
    /** How softly the white of its belly ends, in centimetres. */
    fade?: number;
  },
): Model {
  const toward = unit([0, LOOK, 1]);
  const up = unit(
    sub([0, 1, 0], [0, toward[1] * toward[1], toward[2] * toward[1]]),
  );
  const seen = (p: Vec) => [p[0], dot(p, up)] as const;
  const head = headOf(figure);
  const shapes = shapesOf(figure).map((s) =>
    ["body", "chest", "neck", "thigh", "arm", "hock"].includes(s.tag)
      ? { ...s, flow: (p: Vec) => flow(...seen(p), s.tag) }
      : s,
  );
  const isFace = (tag: string) => FACE_TAGS.includes(tag);
  const wild = (p: Vec, by: number, seed: number) =>
    noise3(p[0] * by, p[1] * by, p[2] * by, seed) - 0.5;

  const tone = (p: Vec, { tag }: { tag: string }): number => {
    const rough = wild(p, 1.5, 21) * 0.5 + wild(p, 4, 22) * 0.35;
    if (tag === "ear") {
      const { deep, up, side, inner } = inEar(p);
      // Within its ginger rim it is beige, and paler where fur grows in.
      const hollow =
        smooth(0, 0.16, deep) * smooth(0.95, 0.76, side + 0.1 * rough);
      const fluff = smooth(
        -0.1,
        0.5,
        inner + 0.6 * rough - 0.16 * Math.max(0, up - 1.6),
      );
      return 0.57 + (0.4 - 0.2 * fluff - 0.57) * hollow;
    }
    if (isFace(tag)) {
      const [x, y, z] = head.local(p);
      const u = Math.abs(x) + rough * 0.25;
      const v = y + rough * 0.35;
      // The blaze: a point between the eyes that widens over the nose.
      const blaze = v > 1.7 ? -1 : 0.14 + 0.2 * (1.7 - v) - u;
      // Ginger cheeks come down on both sides, and end by the whiskers.
      const cheek = -1.95 - 0.52 * Math.max(0, u - 0.85) ** 1.2 - v;
      const pale = z > -1.5 ? smooth(-0.16, 0.18, Math.max(blaze, cheek)) : 0;
      let dark = 0;
      if (z > -3) for (const s of FACE) dark = Math.max(dark, under(s, u, v));
      const eye = Math.hypot(
        (Math.abs(x) - EYE[0]) / 1.75,
        (y - EYE[1] + 0.42) / 1.35,
      );
      const base =
        0.55 +
        0.05 * smooth(1, 4, y) -
        0.08 * smooth(-0.5, -3, y) +
        0.03 * smooth(3, 5.4, Math.abs(x)) -
        0.1 * smooth(1.05, 0.7, eye) * smooth(0.35, -0.5, y - EYE[1]);
      return (
        (base + (0.72 - base) * dark) * (1 - pale) +
        (0.03 + 0.06 * smooth(-3.7, -5.3, y)) * pale
      );
    }
    const [u, v] = seen(p);
    // The white ends in tufts, long ones at the chest.
    const tuft = (noise3(p[0] * 0.95, p[1] * 0.5, p[2] * 0.95, 26) - 0.5) * 2.6;
    const soft = tag === "body" || tag === "chest" ? fade : 0;
    const w = smooth(
      -0.3 - soft,
      0.4 + soft,
      white(u, v, tag) + rough * 0.6 + tuft,
    );
    if (tag === "paw" || tag === "toe") return 0.03;
    const [a, b] = [u + rough * 0.15, v + wild(p, 0.7, 23) * 0.7];
    let dark = 0;
    for (const s of stripes) dark = Math.max(dark, under(s, a, b));
    dark *= 0.72 + 0.5 * noise3(p[0] * 0.45, p[1] * 0.45, p[2] * 0.45, 24);
    const base = ground(u, v, tag) + 0.05 * wild(p, 0.35, 25);
    // The belly is cream, the chest is white.
    const pale =
      tag === "thigh"
        ? 0.3
        : bellyOn.has(tag)
          ? 0.03 + belly * smooth(...bellyFrom, v)
          : 0.03;
    return (base + (0.745 - base) * Math.min(1, dark)) * (1 - w) + pale * w;
  };

  const bare = (p: Vec, { tag }: { tag: string }): Paint | null => {
    if (!isFace(tag)) return null;
    const [x, y, z] = head.local(p);
    if (z < 1.8) return null;
    const u = Math.abs(x);
    // Nose: a rounded triangle with two nostrils.
    if (z > 4.6) {
      const down = (-2.56 - y) / 0.9;
      const half =
        down > 0 && down < 1
          ? 0.76 * (1 - down ** 1.35) * (0.72 + 0.28 * Math.min(1, down * 7)) +
            0.04
          : -1;
      if (half > u) {
        const slit = Math.hypot(
          (u - 0.42) * 1.15,
          (y + 2.98 + 0.25 * (u - 0.42)) * 2.4,
        );
        const shade = mixed("#e3a49b", "#c97f79", down * 1.2);
        return {
          color:
            slit < 0.2
              ? "#7d4541"
              : u < 0.035 && down > 0.45
                ? "#a8625d"
                : shade,
          gloss: 0.25,
        };
      }
    }
    if (z > 3) {
      let line = 0;
      for (const s of MOUTH) line = Math.max(line, under(s, u, y));
      if (line > 0.4)
        return { color: mixed("#c9a596", "#6e463e", line), gloss: 0.02 };
    }
    const deep = inEye(u, y);
    const lid = 0.07 + 0.05 * smooth(-0.2, 0.5, y - EYE[1]);
    if (deep < -lid) return null;
    if (deep < 0) return { color: "#4a2f22", gloss: 0.1 };
    const s = Math.sign(x);
    const [ex, ey] = [(x - EYE[0] * s) / OPEN, (y - EYE[1]) / OPEN];
    const r = Math.hypot(ex, ey);
    const light = mixed(
      "#cdbb74",
      "#9a8a48",
      smooth(
        0.25,
        0.95,
        r + 0.12 * noise3(Math.atan2(ey, ex) * 4, r * 2, s, 41),
      ),
    );
    const shut = smooth(0.34, 0, lids(u, y)[0]);
    return {
      color: mixed(
        mixed(light, "#655a2c", smooth(0.86, 1.06, r)),
        "#3f3a22",
        0.75 * shut,
      ),
      gloss: 0.5,
      bright: 0.08,
    };
  };

  /** Where a place is on an ear: how far on its hollow side, up, and across. */
  const inEar = (p: Vec) => {
    const q = head.local(p);
    const { root, up, open, tall, wide } = figure.ears[q[0] < 0 ? 0 : 1];
    const u = unit(up);
    const f = unit(sub(open, scale(u, dot(open, u))));
    const s = cross(u, f);
    const d = sub(q, root);
    const [h, a] = [dot(d, u), dot(d, s)];
    const t = Math.min(1, Math.max(0, h / tall));
    const bend = (0.62 - 0.3 * t) / (wide / 2);
    return {
      deep: dot(d, f) - bend * a * a + 0.3 * (1 - t),
      up: h,
      /** 1 at the edge by the crown, and -1 at the outer one. */
      inner: (q[0] < 0 ? a : -a) / (0.5 * wide),
      side: Math.abs(a) / (0.5 * wide * (1 - t ** 2.2) + 0.05) + 0.1 * t,
    };
  };
  return {
    solid: new Solid(shapes, 0),
    streaks,
    over: {
      drawn: calm?.drawn ?? DRAWN,
      under: {
        drawn: bib?.drawn ?? THROAT,
        where: bib ? seen : undefined,
        on: bib?.on,
        middle: head.at([0, -11, -2]),
        reach: 14,
      },
      tags: new Set([...FACE_TAGS, "ear"]),
      where: (p) => seen(drawnFor.at(head.local(p))),
      middle: head.at([0, -0.6, 0]),
      reach: 10.6,
    },
    tone,
    bare,
    pink: (p, { tag }) => {
      if (tag !== "ear") return 0;
      const { deep, up, side } = inEar(p);
      return (
        0.5 *
        smooth(0.02, 0.2, deep) *
        smooth(0.7, 1.7, up) *
        smooth(0.92, 0.62, side)
      );
    },
    trim: (p, patch) => {
      if (patch.tag === "ear") {
        // Short as velvet, so that its rim is a clean line.
        patch.dense = 2.4;
        patch.long = 0.2;
        patch.lift = 0.03;
        return;
      }
      if (!isFace(patch.tag)) return;
      const [x, y, z] = head.local(p);
      const u = Math.abs(x);
      if (z < 1.8) return;
      const deep = inEye(u, y);
      if (deep > -0.16) patch.dense = 0;
      else if (deep > -1.1) {
        patch.long = Math.min(patch.long, 0.22 + 0.25 * (-0.16 - deep));
        patch.dense = 2.4;
      }
      if (z > 4.4 && y < -2.4 && y > -3.7 && u < 1.05) patch.dense = 0;
      for (const s of LIPS) if (z > 3 && under(s, u, y) > 0.2) patch.dense = 0;
      if (y < -2 && patch.dense > 0) patch.dense = 2.4;
    },
    eyes: (calm?.lids === null ? [] : PUPILS).map(([u, v, r], i) => {
      // Where the way of our look goes through the front of the eye.
      const on = (z: number): Vec =>
        add([u, v * up[1], v * up[2]], scale(toward, z));
      const [a, b] = [drawnFor.local(on(0))[2], drawnFor.local(on(1))[2]];
      const p = head.at(drawnFor.local(on((4 - a) / (b - a))));
      const lid = calm?.lids ? [calm.lids[i]] : [];
      return [...seen(p), r, ...lid] as [number, number, number, number?];
    }),
    toward: [0, LOOK, 1],
    up: [0, 1, 0],
    frame,
    lights: {},
    hairs,
    brush,
    ground: { at: [0, 0, 0], normal: [0, 1, 0] },
  };
}
