import { hash, type Rgb } from "../land/canvas";
import { blend, part } from "../land/light";
import { pngLink } from "../png";
import { clamp, n } from "../svg";
import type { Evening } from "./lights";

/**
 * A fir that was cut and set up. Like the trees of the land it is worked out dot
 * by dot, for only then has it needles, and light among them.
 */

/** A small lamp on it, in metres from its trunk and down from its top. */
export interface Lamp {
  x: number;
  y: number;
  color: string;
}

export interface Fir {
  /** Where its trunk and the lower end of its branches are. */
  x: number;
  foot: number;
  /** Units for a metre there, and dots for a unit. */
  metre: number;
  scale: number;
  /** From its top to its lowest branches, and across, in metres. */
  tall: number;
  wide: number;
  /** How much snow lies on it, from 0 to 1. */
  white: number;
  lamps: Lamp[];
}

/** How far it reaches at a share of the way down, next to its widest place. */
export const reachAt = (t: number) => 0.04 + 0.96 * t ** 0.94;

/** Cover, which way it faces, how open to the sky it is, and room for snow. */
const PARTS = 4;
interface Shape {
  width: number;
  height: number;
  /** The dot that the trunk is at. */
  middle: number;
  parts: Float32Array;
}

/** Room at both sides and above, in metres. */
const EDGE = 0.12;
/** Lines to a dot, so that needles have smooth edges. */
const FINE = 2;
const ROWS = 15;

/** Its branches, from behind to the front and from below. */
function branchesOf() {
  return Array.from({ length: ROWS }, (_, row) => {
    const t = ((row + 0.6) / ROWS) ** 0.92;
    const count = Math.round(6 + 15 * t);
    return Array.from({ length: count }, (_, i) => {
      const pick = hash(i, row, 31);
      const turn = ((i + 0.7 * pick) / count) * 2 * Math.PI + row * 1.3;
      return {
        t,
        row,
        side: Math.sin(turn),
        toward: Math.cos(turn),
        long: 0.84 + 0.22 * hash(i, row, 32),
        seed: row * 40 + i,
      };
    });
  })
    .flat()
    .sort(
      (a, b) =>
        Number(a.toward > -0.15) - Number(b.toward > -0.15) ||
        b.row - a.row ||
        a.toward - b.toward,
    );
}

/** The same tree always, so its shape is only worked out once for each size. */
const shapes = new Map<string, Shape>();

function shapeOf(tall: number, wide: number, dots: number): Shape {
  const key = `${n(tall)} ${n(wide)} ${n(dots)}`;
  const known = shapes.get(key);
  if (known) return known;
  const width = Math.ceil((wide + 2 * EDGE) * dots);
  const height = Math.ceil((tall + 2 * EDGE) * dots);
  const middle = Math.round(width / 2);
  const long = width * FINE;
  const fine = new Float32Array(long * height * FINE * PARTS);
  const unit = dots * FINE;
  const mark = (
    x: number,
    y: number,
    side: number,
    open: number,
    up: number,
  ) => {
    const [px, py] = [
      Math.floor(middle * FINE + x * unit),
      Math.floor((y + EDGE) * unit),
    ];
    if (px < 0 || py < 0 || px >= long || py >= height * FINE) return;
    fine.set([1, side, open, up], (py * long + px) * PARTS);
  };
  // The dark inside, so that nothing can be seen through it.
  for (let y = 0.015 * tall; y < tall * 0.97; y += 1 / unit) {
    const half = (wide / 2) * reachAt(y / tall) * 0.62;
    for (let x = -half; x < half; x += 1 / unit) mark(x, y, 0, 0.1, 0);
  }
  for (const { t, side, toward, long: share, seed } of branchesOf()) {
    const reach = (wide / 2) * reachAt(t) * share;
    // High up they point to the sky, and low down they hang.
    const fall = -0.62 + 1.0 * t + 0.16 * toward;
    const at = (s: number) => [
      side * reach * s,
      t * tall * 0.94 + reach * (fall * s - 0.13 * s * s),
    ];
    const steps = Math.max(4, Math.round(reach * dots * 0.42));
    for (let step = 1; step <= steps; step++) {
      const s = step / steps;
      const [x, y] = at(s);
      const twig = (0.05 + 0.2 * reach) * (1.2 - 0.85 * s);
      for (const way of [-1, 0, 1]) {
        const pick = hash(seed, step * 3 + way, 33);
        const [dx, dy] = [
          side * 0.6 + toward * way * 0.8,
          fall * 0.5 + 0.26 + 0.22 * (pick - 0.5),
        ];
        const out = (way === 0 ? 0.7 : 1) * twig * (0.75 + 0.5 * pick);
        const open = (0.2 + 0.52 * s + 0.2 * toward) * (0.72 + 0.56 * pick);
        const many = Math.max(2, Math.ceil(out * unit));
        for (let i = 0; i <= many; i++) {
          const u = i / many;
          const [px, py] = [x + dx * out * u, y + dy * out * u];
          const tip = open * (0.8 + 0.45 * u);
          const up = clamp(1.3 * s + 0.9 * pick - 0.5 - 0.4 * u, 0, 1);
          mark(px, py, side + 0.3 * way, tip, up);
          mark(px, py + 0.8 / unit, side + 0.3 * way, tip * 0.72, 0.5 * up);
        }
      }
    }
  }
  const parts = new Float32Array(width * height * PARTS);
  for (let y = 0; y < height * FINE; y++)
    for (let x = 0; x < long; x++) {
      const from = (y * long + x) * PARTS;
      const to = (((y / FINE) | 0) * width + ((x / FINE) | 0)) * PARTS;
      for (let i = 0; i < PARTS; i++)
        parts[to + i] += fine[from + i] / FINE ** 2;
    }
  const shape = { width, height, middle, parts };
  shapes.set(key, shape);
  return shape;
}

const INNER: Rgb = [30, 78, 50];
const TIP: Rgb = [86, 142, 74];
const SNOW: Rgb = [238, 243, 250];

/** Light of small lamps takes some of the blue out of the needles. */
const WARM: Rgb = [1.25, 0.86, 0.6];

/** The light of its own lamps on the needles around them, for each dot. */
function lampLight(
  { width, height, middle }: Shape,
  lamps: Lamp[],
  dots: number,
): Float32Array {
  const glow = new Float32Array(width * height * 3);
  const reach = 0.25 * dots;
  for (const { x, y, color } of lamps) {
    const [cx, cy] = [middle + x * dots, (y + EDGE) * dots];
    const tint = part(color);
    const [x0, y0] = [Math.max(0, cx - reach) | 0, Math.max(0, cy - reach) | 0];
    for (let py = y0; py < Math.min(height, cy + reach); py++)
      for (let px = x0; px < Math.min(width, cx + reach); px++) {
        const off = ((px + 0.5 - cx) ** 2 + (py + 0.5 - cy) ** 2) / reach ** 2;
        if (off >= 1) continue;
        const at = (py * width + px) * 3;
        for (let i = 0; i < 3; i++)
          glow[at + i] += WARM[i] * (tint[i] / 255) * (1 - off) ** 2;
      }
  }
  return glow;
}

/** The tree as a picture, and its outline for the shadow that it throws. */
export function drawFir(
  { strength, spots: { lamp } }: Evening,
  { x, foot, metre, scale, tall, wide, white, lamps }: Fir,
): { tree: string; outline: string } {
  const dots = metre * scale;
  const shape = shapeOf(tall, wide, dots);
  const { width, height, middle, parts } = shape;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const glow = strength > 0 ? lampLight(shape, lamps, dots) : null;
  for (let i = 0; i < width * height; i++) {
    const cover = parts[i * PARTS];
    if (cover === 0) continue;
    const [side, open, up] = [1, 2, 3].map((k) => parts[i * PARTS + k] / cover);
    const bare = blend(
      blend(INNER, TIP, open * 1.1),
      SNOW,
      white * clamp(1.5 * up, 0, 1),
    );
    const lit =
      clamp(0.2 + 0.8 * side * lamp.right + 0.4 * lamp.up, 0, 1) * open * 1.7;
    for (let k = 0; k < 3; k++) {
      const warm = glow ? glow[i * 3 + k] * (0.35 + 0.9 * open) : 0;
      pixels[i * 4 + k] =
        bare[k] *
        (lamp.sky[k] * (0.22 + 0.9 * open) +
          lamp.direct[k] * lit +
          strength * 0.85 * warm);
    }
    pixels[i * 4 + 3] = 255 * Math.min(1, cover);
  }
  // On whole dots of the screen, so that it stays sharp.
  const left = (Math.round(x * scale) - middle) / scale;
  const top = Math.round((foot - (tall + EDGE) * metre) * scale) / scale;
  const tree = `<image x="${left}" y="${top}" width="${width / scale}" height="${height / scale}" preserveAspectRatio="none" href="${pngLink(width, height, pixels)}"/>`;
  return { tree, outline: outlineOf(shape, left, top, scale) };
}

/** Down its left side and up its right one, without the single needles. */
function outlineOf(
  { width, height, middle, parts }: Shape,
  left: number,
  top: number,
  scale: number,
): string {
  const reach = (y: number, way: number) => {
    let last = 0;
    for (let x = 0; x < width / 2; x++)
      if (parts[(y * width + middle + way * x) * PARTS] > 0.5) last = x;
    return last;
  };
  const step = 7;
  const side = (way: number) =>
    Array.from({ length: Math.floor(height / step) - 1 }, (_, i) => {
      const y = (i + 0.5) * step;
      const rows = Array.from({ length: step }, (_, j) => i * step + j);
      const far = rows.reduce((sum, row) => sum + reach(row, way), 0) / step;
      return `${n(left + (middle + way * far) / scale)} ${n(top + y / scale)}`;
    });
  return `M${[...side(-1), ...side(1).reverse()].join("L")}Z`;
}
