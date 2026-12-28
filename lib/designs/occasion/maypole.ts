import { hash } from "../land/canvas";
import type { Knoll } from "../land/knoll";
import { clamp, mix } from "../svg";
import type { Evening } from "./lights";
import { paint } from "./paint";
import type { Point } from "./room";

/** One place behind the point is enough for things as small as these. */
const n = (value: number) => String(Math.round(value * 10) / 10);

/** Sizes in metres. */
const POLE = {
  /** With the leaves that are bound around it. */
  thick: 0.64,
  /** How far its crossbar is below its top. */
  bar: { down: 2.9, half: 3.1 },
  wreath: { radius: 1.26, thick: 0.66, below: 0.4 },
  garland: 0.36,
  flower: 0.3,
};

/** How tall a pole is, and one where a high one would be in the way. */
export const TALL = [12.8, 11.2];

/** Birch leaves in the shade, in the light, and in the Sun. */
const LEAVES = ["#41682a", "#6f9c3a", "#a3c558"];
const PETALS = ["#ffffff", "#ffd63f", "#f2719f", "#6f86ee"];
/** What lamps on the grass make of all that. */
const WARM = "#ffb45e";

/** Points all over the pole, to see what it stands before. */
export function outlineOf(
  metre: number,
  { x, y }: Point,
  tall: number,
): Point[] {
  const { bar, wreath } = POLE;
  const cross = tall - bar.down;
  const { radius, below } = wreath;
  const middle = cross - below - radius;
  const side = [
    [0.5 * bar.half, (tall + cross) / 2],
    [0.5 * bar.half, cross],
    [bar.half, cross],
    ...Array.from({ length: 8 }, (_, i) => {
      const turn = (i * Math.PI) / 4;
      return [
        bar.half + 1.2 * radius * Math.cos(turn),
        middle + 1.2 * radius * Math.sin(turn),
      ];
    }),
  ];
  return [
    ...[1.05, 1, 0.85, 0.7, 0.5, 0.3].map((up) => [0, up * tall]),
    ...side,
    ...side.map(([across, up]) => [-across, up]),
  ].map(([across, up]) => ({ x: x + across * metre, y: y - up * metre }));
}

/** Dots of one colour as one line, which keeps the picture small. */
const dots = (all: Point[], color: string, size: number) =>
  all.length === 0
    ? ""
    : `<path d="${all.map(({ x, y }) => `M${n(x)} ${n(y)}h0`).join("")}" stroke="${color}" stroke-width="${n(size)}"/>`;

/**
 * The pole of midsummer: bound with birch leaves and flowers all over, with a
 * wreath at each end of its crossbar, and two garlands down from its top.
 */
export function drawMaypole(
  evening: Evening,
  { metre: m }: Knoll,
  { x, y }: Point,
  tall: number,
): string {
  const { seed, spots, strength } = evening;
  const { thick, bar, wreath, garland, flower } = POLE;
  const at = (across: number, up: number): Point => ({
    x: x + across * m,
    y: y - up * m,
  });
  const sunny = spots.lamp.right >= 0 ? 1 : -1;
  const leaves: Point[][] = [[], []];
  const petals: Point[][] = PETALS.map(() => []);
  let count = 0;
  const random = (salt: number) => hash(count, salt, seed % 97);

  /** Leaves that stick out all around a place, the bright ones to the Sun. */
  const leaf = (p: Point, wide: number) => {
    for (let i = 0; i < 3; i++, count++) {
      const [a, b] = [random(1) - 0.5, random(2) - 0.5];
      const isLit = a * sunny - 0.5 * b + 0.5 * (random(3) - 0.5) > 0;
      const to = { x: p.x + a * 1.15 * wide * m, y: p.y + b * 1.15 * wide * m };
      leaves[isLit ? 1 : 0].push(to);
    }
  };
  const bloom = (p: Point, kind: number) => petals[kind % 4].push(p);
  const along = (from: Point, to: Point, wide: number, sag = 0) => {
    const long = Math.hypot(to.x - from.x, to.y - from.y) / m;
    const place = (t: number): Point => ({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t + sag * 4 * t * (1 - t) * m,
    });
    const steps = Math.round(long / 0.26);
    for (let i = 0; i <= steps; i++) leaf(place(i / steps), wide);
    return place;
  };

  const ends = [-1, 1].map((side) => at(side * bar.half, tall - bar.down));
  const peak = at(0, tall - 0.4);
  const sag = 0.5;
  ends.forEach((end, side) => {
    const place = along(peak, end, garland, sag);
    for (let i = 1; i < 6; i++) bloom(place(i / 6), i + 2 * side);
  });
  // A band of flowers winds around the pole.
  along(at(0, 0.6), at(0, tall), thick);
  for (let i = 0; i < 26; i++)
    bloom(at(0.2 * Math.sin(i * 1.05), 1.1 + (i * (tall - 1.5)) / 26), i >> 1);
  const across = along(ends[0], ends[1], 0.9 * thick);
  for (let i = 0; i < 10; i++) bloom(across((i + 0.5) / 10), i + 1);
  for (let i = 0; i < 7; i++) {
    const turn = i * 0.9;
    bloom(at(0.36 * Math.cos(turn), tall + 0.2 + 0.3 * Math.sin(turn)), i);
  }
  const rings = ends.map((end) => ({
    x: end.x,
    y: end.y + (wreath.below + wreath.radius) * m,
  }));
  const r = wreath.radius * m;
  const cords = rings.map(({ x: cx, y: cy }) =>
    [-0.6, 0.6]
      .map(
        (dx) =>
          `M${n(cx)} ${n(cy - r - wreath.below * m)}L${n(cx + dx * r)} ${n(cy - 0.8 * r)}`,
      )
      .join(""),
  );
  const hoops = rings.map((ring, side) => {
    for (let i = 0; i < 24; i++) {
      const turn = (i / 24) * 2 * Math.PI;
      const p = {
        x: ring.x + Math.cos(turn) * r,
        y: ring.y + Math.sin(turn) * r,
      };
      leaf(p, wreath.thick);
      if (i % 2 === 0) bloom(p, (i >> 1) + side);
    }
    return `M${n(ring.x - r)} ${n(ring.y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0`;
  });

  const tone = (color: string, lit: number) =>
    mix(
      paint(evening, color, y - 60, { lit, open: 0.98 }),
      mix(mix(color, "#ffffff", 0.22), WARM, 0.32),
      clamp(1.15 * strength * (0.35 + lit), 0, 0.92),
    );
  const base = tone(LEAVES[0], 0.12);
  const line = (d: string, wide: number) =>
    `<path d="${d}" stroke="${base}" stroke-width="${n(wide * m)}"/>`;
  const bow = (end: Point) =>
    `M${n(peak.x)} ${n(peak.y)}Q${n((peak.x + end.x) / 2)} ${n((peak.y + end.y) / 2 + 2 * sag * m)} ${n(end.x)} ${n(end.y)}`;
  return `<g fill="none" stroke-linecap="round"><path d="M${n(x)} ${n(y)}v${n(-m)}" stroke="${tone("#8d7256", 0.3)}" stroke-width="${n(0.26 * m)}"/><path d="${cords.join("")}" stroke="${tone("#6b5a44", 0.2)}" stroke-width=".8"/>${line(ends.map(bow).join(""), 0.6 * garland)}${line(`M${n(x)} ${n(y - 0.7 * m)}V${n(y - tall * m)}M${n(ends[0].x)} ${n(ends[0].y)}H${n(ends[1].x)}`, 0.76 * thick)}${line(hoops.join(""), 0.8 * wreath.thick)}${leaves
    .map((all, i) => dots(all, tone(LEAVES[i + 1], 0.2 + 0.35 * i), 0.19 * m))
    .join(
      "",
    )}${petals.map((all, i) => dots(all, tone(PETALS[i], 0.62), flower * m)).join("")}</g>`;
}
