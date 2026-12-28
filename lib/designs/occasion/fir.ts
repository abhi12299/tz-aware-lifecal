import { hash, type Rgb } from "../land/canvas";
import { part } from "../land/light";
import { pngLink } from "../png";
import { clamp, n } from "../svg";
import type { Evening } from "./lights";
import type { Point } from "./room";

/**
 * Things of fir: a tree that was cut and set up, and garlands. Like the trees of
 * the land they are worked out dot by dot, for only then have they needles, and
 * light among them. All of this is in metres until it is put into the picture.
 */

/** A small lamp, from the upper left corner of what it is on. */
export interface Lamp extends Point {
  color: string;
}

/** Cover, which way it faces, how open to the sky it is, and room for snow. */
const PARTS = 4;
interface Shape {
  width: number;
  height: number;
  parts: Float32Array;
}

/** Marks one spot of a needle, with the four parts but for the cover. */
type Mark = (p: Point, side: number, open: number, up: number) => void;

/** Lines to a dot, so that needles have smooth edges. */
const FINE = 2;

/** Shapes are always the same, so each is worked out once for every size. */
const shapes = new Map<string, Shape>();

/** Draws a shape so many metres wide and tall. `step` is its smallest spot. */
function shapeOf(
  name: string,
  [wide, tall]: [number, number],
  dots: number,
  draw: (mark: Mark, step: number) => void,
): Shape {
  const key = [name, wide, tall, dots].join(" ");
  const known = shapes.get(key);
  if (known) return known;
  const [width, height] = [Math.ceil(wide * dots), Math.ceil(tall * dots)];
  const long = width * FINE;
  const fine = new Float32Array(long * height * FINE * PARTS);
  const unit = dots * FINE;
  draw(({ x, y }, side, open, up) => {
    const [px, py] = [Math.floor(x * unit), Math.floor(y * unit)];
    if (px < 0 || py < 0 || px >= long || py >= height * FINE) return;
    fine.set([1, side, open, up], (py * long + px) * PARTS);
  }, 1 / unit);
  const parts = new Float32Array(width * height * PARTS);
  for (let y = 0; y < height * FINE; y++)
    for (let x = 0; x < long; x++) {
      const from = (y * long + x) * PARTS;
      const to = (((y / FINE) | 0) * width + ((x / FINE) | 0)) * PARTS;
      for (let i = 0; i < PARTS; i++)
        parts[to + i] += fine[from + i] / FINE ** 2;
    }
  const shape = { width, height, parts };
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
  { width, height }: Shape,
  lamps: Lamp[],
  dots: number,
): Float32Array {
  const glow = new Float32Array(width * height * 3);
  const reach = 0.25 * dots;
  for (const { x, y, color } of lamps) {
    const [cx, cy] = [x * dots, y * dots];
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

/** Where a picture goes, and how it is lit. */
interface Place {
  /** Its upper left corner, and units for a metre there. */
  x: number;
  y: number;
  metre: number;
  /** Dots of the screen for a unit. */
  scale: number;
  /** How much snow lies on it, from 0 to 1. */
  white: number;
  lamps: Lamp[];
}

/** On whole dots of the screen, so that it stays sharp. */
const imageOf = (
  { width, height }: Shape,
  { x, y, scale }: Pick<Place, "x" | "y" | "scale">,
  href: string,
  look = "",
) =>
  `<image x="${n(Math.round(x * scale) / scale)}" y="${n(Math.round(y * scale) / scale)}" width="${n(width / scale)}" height="${n(height / scale)}" preserveAspectRatio="none" ${look}href="${href}"/>`;

/** A shape in the light of the hour, and after dark in that of its lamps. */
function paintShape(
  { strength, spots: { lamp } }: Evening,
  shape: Shape,
  place: Place,
): string {
  const { width, height, parts } = shape;
  const { white, lamps, metre, scale } = place;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const glow = strength > 0 ? lampLight(shape, lamps, metre * scale) : null;
  for (let i = 0; i < width * height; i++) {
    const at = i * PARTS;
    const cover = parts[at];
    if (cover === 0) continue;
    const side = parts[at + 1] / cover;
    const open = parts[at + 2] / cover;
    const snow = white * clamp((1.5 * parts[at + 3]) / cover, 0, 1);
    const lit =
      clamp(0.2 + 0.8 * side * lamp.right + 0.4 * lamp.up, 0, 1) * open * 1.7;
    for (let k = 0; k < 3; k++) {
      const green = INNER[k] + (TIP[k] - INNER[k]) * Math.min(1, open * 1.1);
      const warm = glow ? glow[i * 3 + k] * (0.35 + 0.9 * open) : 0;
      pixels[i * 4 + k] =
        (green + (SNOW[k] - green) * snow) *
        (lamp.sky[k] * (0.22 + 0.9 * open) +
          lamp.direct[k] * lit +
          strength * 0.85 * warm);
    }
    pixels[i * 4 + 3] = 255 * Math.min(1, cover);
  }
  return imageOf(shape, place, pngLink(width, height, pixels));
}

/** How far it reaches at a share of the way down, next to its widest place. */
export const reachAt = (t: number) => 0.04 + 0.96 * t ** 0.94;

/** Room around the tree in its picture. */
export const EDGE = 0.12;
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

/** One needle or twig, brighter toward its tip. */
function twig(
  mark: Mark,
  step: number,
  from: Point,
  to: Point,
  { side, open, up }: { side: number; open: number; up: number },
) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const many = Math.max(2, Math.ceil(Math.hypot(dx, dy) / step));
  for (let i = 0; i <= many; i++) {
    const u = i / many;
    const p = { x: from.x + dx * u, y: from.y + dy * u };
    const tip = open * (0.8 + 0.45 * u);
    const snow = clamp(up - 0.4 * u, 0, 1);
    mark(p, side, tip, snow);
    mark({ x: p.x, y: p.y + 0.8 * step }, side, tip * 0.72, 0.5 * snow);
  }
}

const firShape = (tall: number, wide: number, dots: number) =>
  shapeOf("fir", [wide + 2 * EDGE, tall + 2 * EDGE], dots, (mark, step) => {
    const middle = wide / 2 + EDGE;
    // The dark inside, so that nothing can be seen through it.
    for (let y = 0.015 * tall; y < tall * 0.97; y += step) {
      const half = (wide / 2) * reachAt(y / tall) * 0.62;
      for (let x = -half; x < half; x += step)
        mark({ x: middle + x, y: y + EDGE }, 0, 0.1, 0);
    }
    for (const { t, side, toward, long, seed } of branchesOf()) {
      const reach = (wide / 2) * reachAt(t) * long;
      // High up they point to the sky, and low down they hang.
      const fall = -0.62 + t + 0.16 * toward;
      const steps = Math.max(4, Math.round(reach * dots * 0.42));
      for (let i = 1; i <= steps; i++) {
        const s = i / steps;
        const from = {
          x: middle + side * reach * s,
          y: EDGE + t * tall * 0.94 + reach * (fall * s - 0.13 * s * s),
        };
        for (const way of [-1, 0, 1]) {
          const pick = hash(seed, i * 3 + way, 33);
          const out =
            (way === 0 ? 0.7 : 1) *
            (0.05 + 0.2 * reach) *
            (1.2 - 0.85 * s) *
            (0.75 + 0.5 * pick);
          const to = {
            x: from.x + out * (side * 0.6 + toward * way * 0.8),
            y: from.y + out * (fall * 0.5 + 0.26 + 0.22 * (pick - 0.5)),
          };
          twig(mark, step, from, to, {
            side: side + 0.3 * way,
            open: (0.2 + 0.52 * s + 0.2 * toward) * (0.72 + 0.56 * pick),
            up: 1.3 * s + 0.9 * pick - 0.5,
          });
        }
      }
    }
  });

/** From its top to its lowest branches, and across. */
interface Size {
  tall: number;
  wide: number;
}

/** The tree. Its place is the corner of its picture, `EDGE` around it. */
export function drawFir(
  evening: Evening,
  place: Place,
  { tall, wide }: Size,
): string {
  const shape = firShape(tall, wide, place.metre * place.scale);
  return paintShape(evening, shape, place);
}

/** Shadows as links, for they are the same at any hour. */
const shades = new Map<Shape, string>();

/**
 * The shadow of the tree on a wall. Light comes through between its needles, so
 * its edge is soft.
 */
export function shadeOfFir(
  place: Omit<Place, "lamps" | "white">,
  { tall, wide }: Size,
  share: number,
): string {
  const dots = place.metre * place.scale;
  const shape = firShape(tall, wide, dots);
  const { width, height, parts } = shape;
  let link = shades.get(shape);
  if (!link) {
    let cover = Float32Array.from(
      { length: width * height },
      (_, i) => parts[i * PARTS],
    );
    // Three times the mean of what is around each dot is a smooth blur.
    const reach = Math.max(1, Math.round(0.045 * dots));
    for (let round = 0; round < 3; round++)
      for (const [step, many, last] of [
        [1, width, height],
        [width, height, width],
      ]) {
        const next = new Float32Array(cover.length);
        const row = step === 1 ? width : 1;
        for (let j = 0; j < last; j++)
          for (let i = 0; i < many; i++) {
            let sum = 0;
            for (let k = -reach; k <= reach; k++)
              if (i + k >= 0 && i + k < many)
                sum += cover[j * row + (i + k) * step];
            next[j * row + i * step] = sum / (2 * reach + 1);
          }
        cover = next;
      }
    const pixels = new Uint8ClampedArray(width * height * 4);
    cover.forEach((value, i) => {
      pixels.set([34, 48, 60, 255 * value], i * 4);
    });
    link = pngLink(width, height, pixels);
    shades.set(shape, link);
  }
  return imageOf(shape, place, link, `opacity="${n(share)}" `);
}

/** Needles all around a line, such as a garland or a wreath. */
export function drawRope(
  evening: Evening,
  place: Place,
  {
    name,
    size,
    line,
    thick,
    pale = 1,
  }: {
    name: string;
    size: [number, number];
    line: Point[];
    thick: number;
    /** More for what hangs before something dark. */
    pale?: number;
  },
): string {
  const { metre, scale } = place;
  const shape = shapeOf(name, size, metre * scale, (mark, step) => {
    /** Goes along the line, and tells which way it runs there. */
    const walk = (
      gap: number,
      visit: (p: Point, dx: number, dy: number, i: number) => void,
    ) => {
      let count = 0;
      line.slice(1).forEach((to, i) => {
        const from = line[i];
        const long = Math.hypot(to.x - from.x, to.y - from.y);
        const [dx, dy] = [(to.x - from.x) / long, (to.y - from.y) / long];
        for (let at = 0; at < long; at += gap)
          visit({ x: from.x + dx * at, y: from.y + dy * at }, dx, dy, count++);
      });
    };
    const half = thick / 2;
    walk(step, ({ x, y }, dx, dy) => {
      for (let off = -0.55 * half; off < 0.55 * half; off += step)
        mark({ x: x - dy * off, y: y + dx * off }, 0, 0.34, 0.1);
    });
    walk(0.011, ({ x, y }, dx, dy, i) => {
      const [a, b, c] = [1, 2, 3].map((salt) => hash(i, salt, 34));
      // From anywhere in its middle outward, and a little along the line.
      const way = 2 * a - 1;
      const from = {
        x: x - dy * way * half * 0.5,
        y: y + dx * way * half * 0.5,
      };
      const [along, aside] = [0.75 * (b - 0.35), way * 0.9 + 0.5 * (c - 0.5)];
      const out = half * (0.65 + 0.5 * c);
      const to = {
        x: from.x + out * (dx * along - dy * aside),
        y: from.y + out * (dy * along + dx * aside),
      };
      const rise = (from.y - to.y) / out;
      twig(mark, step, from, to, {
        side: (to.x - from.x) / out,
        open: pale * (0.68 + 0.3 * rise) * (0.72 + 0.62 * b),
        up: 0.75 * rise + 0.7 * c + 0.1,
      });
    });
  });
  return paintShape(evening, shape, place);
}
