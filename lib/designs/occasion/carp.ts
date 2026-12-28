import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";
import type { Point } from "./room";

/** A carp streamer: a tube of cloth with an open mouth, seen from its side. */

/** A carp of cloth: how long it is in metres, and its colours. */
export interface Carp {
  long: number;
  body: string;
  scale: string;
  fin: string;
  /** How much warmth it takes from the lamp. Black cloth gives little back. */
  warm?: number;
}

/** Half as high as a carp is there, from its mouth to its tail, by its length. */
const SHAPE: [at: number, half: number][] = [
  [0, 0.084],
  [0.1, 0.106],
  [0.28, 0.114],
  [0.5, 0.099],
  [0.72, 0.068],
  [0.85, 0.05],
  [1, 0.118],
];

/** A line along the middle of a thing in the wind, and places beside it. */
export type Along = (at: number, side: number) => Point;

export function halfAt(at: number): number {
  const i = Math.max(
    1,
    SHAPE.findIndex(([to]) => to >= at),
  );
  const [[a, from], [b, to]] = [SHAPE[i - 1], SHAPE[i]];
  const t = (at - a) / (b - a);
  return from + (to - from) * t * t * (3 - 2 * t);
}

export const spot = ({ x, y }: Point) => `${n(x)} ${n(y)}`;
export const span = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

/** A smooth line through the middles between points. */
function smooth(points: Point[]): string {
  const middle = (a: Point, b: Point) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const last = points.length - 1;
  return `${spot(points[0])}${points
    .slice(1, last)
    .map(
      (p, i) =>
        `Q${spot(p)} ${spot(i === last - 2 ? points[last] : middle(p, points[i + 2]))}`,
    )
    .join("")}`;
}

/** A strip along a thing, between two lines beside its middle. */
export function strip(
  along: Along,
  [from, to]: [number, number],
  upper: (at: number) => number,
  lower: (at: number) => number,
): string {
  const ats = span(from, to, 10);
  const back = [...ats].reverse();
  return `M${smooth(ats.map((at) => along(at, upper(at))))}L${smooth(back.map((at) => along(at, lower(at))))}Z`;
}

/** The colour of cloth in the air: by day in the Sun, after dark in the lamp. */
export function clothOf(evening: Evening, y: number) {
  const lit = 0.25 + 0.75 * lightOn(evening, 0);
  return (color: string, glow = 0.94, warm = 0.16) =>
    mix(
      paint(evening, color, y, { lit, open: 1.02 }),
      mix(color, "#ffc27a", warm),
      glow * evening.strength,
    );
}

/** Half as high as it is there. Without wind the cloth falls in behind the mouth. */
const halfOf = (slack: number) => (at: number) =>
  halfAt(at) * (1 - slack * Math.min(1, 3 * at));

/** The edge of a carp, for itself and for its shadow. */
export function outlineOf(along: Along, slack = 0): string {
  const half = halfOf(slack);
  const ats = span(0, 1, 15);
  const top = ats.map((at) => along(at, -half(at)));
  const low = ats.map((at) => along(at, half(at))).reverse();
  return `M${smooth(top)}L${spot(along(0.92, 0))}L${smooth(low)}Z`;
}

/** One carp along a line, from its open mouth to the tail. */
export function drawCarp(
  { strength }: Pick<Evening, "strength">,
  along: Along,
  size: number,
  { body, scale, fin, warm }: Carp,
  /** The colour of its cloth there, and how far it falls in without wind. */
  tone: (color: string, glow?: number, warm?: number) => string,
  slack = 0,
): string {
  const half = halfOf(slack);
  const fill = (d: string, color: string, share = 1) =>
    `<path d="${d}" fill="${color}"${share < 1 ? ` fill-opacity="${n(share)}"` : ""}/>`;
  const line = (d: string, color: string, wide: number) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(wide * size)}" stroke-linecap="round"/>`;

  const outline = outlineOf(along, slack);

  const dorsal = `M${spot(along(0.27, -0.9 * half(0.27)))}Q${spot(along(0.37, -half(0.37) - 0.075))} ${spot(along(0.5, -half(0.5) - 0.045))}L${spot(along(0.49, -0.9 * half(0.49)))}Z`;
  const belly = strip(
    along,
    [0.02, 0.82],
    (at) => half(at) * (0.5 + 0.45 * Math.max(0, (at - 0.55) / 0.27)),
    half,
  );
  const scales = span(0.27, 0.79, 7)
    .map((at, i) => {
      const rows = i % 2 === 0 ? [-0.62, -0.02] : [-0.92, -0.32, 0.28];
      const h = half(at);
      return rows
        .map((row) => {
          const [a, b] = [row * h - 0.3 * h, row * h + 0.3 * h];
          return `M${spot(along(at, Math.max(a, -0.95 * h)))}Q${spot(along(at + 0.115, row * h))} ${spot(along(at, b))}`;
        })
        .join("");
    })
    .join("");
  const gill = `M${spot(along(0.2, -0.94 * half(0.2)))}Q${spot(along(0.265, 0))} ${spot(along(0.2, 0.94 * half(0.2)))}`;
  const side = `M${spot(along(0.23, 0.35 * half(0.23)))}Q${spot(along(0.33, 0.35 * half(0.3)))} ${spot(along(0.4, 1.05 * half(0.4)))}Q${spot(along(0.29, 1.1 * half(0.29)))} ${spot(along(0.23, 0.35 * half(0.23)))}Z`;
  const rays = [-0.5, 0, 0.5]
    .map((v) => {
      const end = v === 0 ? 0.905 : 0.965;
      return `M${spot(along(0.86, v * half(0.86)))}L${spot(along(end, v * 1.25 * half(end)))}`;
    })
    .join("");

  const eye = along(0.105, -0.028);
  const ring = along(0, 0);
  const tip = along(0.04, 0);
  const turned = (Math.atan2(tip.y - ring.y, tip.x - ring.x) * 180) / Math.PI;
  const dot = (r: number, color: string) =>
    `<circle cx="${n(eye.x)}" cy="${n(eye.y)}" r="${n(r * size)}" fill="${color}"/>`;
  const mouth = `<ellipse cx="${n(ring.x)}" cy="${n(ring.y)}" rx="${n(0.03 * size)}" ry="${n(half(0) * size)}" transform="rotate(${n(turned)} ${spot(ring)})" fill="${tone("#5b2a2a", 0.5)}" stroke="${tone("#f7f1e4")}" stroke-width="${n(0.017 * size)}"/>`;
  // The Sun is above and the lamp is below, so the shade changes its side.
  const under = strip(along, [0, 0.9], (at) => 0.3 * half(at), half);
  const over = strip(
    along,
    [0, 0.9],
    (at) => -half(at),
    (at) => -0.35 * half(at),
  );
  const shade =
    fill(under, "#141029", 0.2 * (1 - strength)) +
    fill(over, "#fff", 0.13 * (1 - strength)) +
    (strength > 0 ? fill(over, "#0a0a1c", 0.16 * strength) : "");
  return (
    fill(dorsal, tone(fin)) +
    fill(outline, tone(body, 0.94, warm)) +
    fill(belly, tone("#f7eedd"), 0.94) +
    line(scales, tone(scale), 0.0105) +
    shade +
    line(rays, tone(scale), 0.012) +
    line(gill, tone(fin), 0.02) +
    fill(side, tone(fin)) +
    dot(0.05, tone("#fffaf0", 0.9)) +
    dot(0.034, tone(fin)) +
    dot(0.025, tone("#14141a", 0.5)) +
    mouth
  );
}
