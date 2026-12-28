import type { Rgb } from "../land/canvas";
import { hash } from "../land/canvas";
import type { Yard } from "../land/yard";
import { mix, n } from "../svg";
import { stack } from "./bonfire";
import type { Evening } from "./lights";
import { paint } from "./paint";

/**
 * Sizes in metres: half its width, how far its poles are before and behind the
 * wood, how high its ridge and its edges are, and how high the wood is under it.
 */
const ROOF = { half: 4.5, deep: 2.3, ridge: 7, edge: 4.75, wood: 4 };
/** A lamp hangs in it. It is as strong as this, and reaches so far. */
const LAMP = { color: "#ffc46b", up: 5, strength: 0.62, reach: 9 };
const LIGHT: Rgb = [1.2, 0.82, 0.42];
const CLOTH = "#f0a81e";

/**
 * The evening before Holi, when something falls: nobody lights the wood then. It
 * waits under a tarpaulin on four poles, with a lamp inside and a string of
 * lights to the house.
 */
export function drawShelter(evening: Evening, yard: Yard): string {
  const { strength, isRaining } = evening;
  const { x, foot, metre } = yard.middle;
  const place = yard.picture(
    strength > 0.05
      ? {
          color: LIGHT,
          strength: LAMP.strength * strength,
          reach: LAMP.reach,
        }
      : null,
  );
  /** A point so many metres to the right, above the ground and toward us. */
  const at = (across: number, up: number, out: number): [number, number] => [
    x + across * (1 + 0.011 * out) * metre,
    foot + (0.18 * out - up) * metre,
  ];
  const poles = (out: number) =>
    [-1, 1]
      .map((side) => {
        const [px, py] = at(side * (ROOF.half - 0.15), 0, out);
        const [, top] = at(0, ROOF.edge, out);
        return `M${n(px)} ${n(py)}V${n(top)}`;
      })
      .join("");
  const wood = (lit: number) =>
    mix(paint(evening, "#a98a54", 0, { lit }), "#c98f45", 0.6 * strength);
  const pole = (out: number, lit: number) =>
    `<path d="${poles(out)}" fill="none" stroke="${wood(lit)}" stroke-width="${n(0.17 * metre)}"/>`;
  return (
    place +
    puddles(evening, yard) +
    pole(-ROOF.deep, 0.3) +
    stack(evening, yard, { tall: ROOF.wood, lamp: LAMP.color }) +
    bulb(evening, at(0.9, LAMP.up, 0.4), metre) +
    pole(ROOF.deep, 0.6) +
    cloth(evening, metre, at) +
    (isRaining ? drips(evening, metre, at) : "") +
    lights(evening, yard, at)
  );
}

type At = (across: number, up: number, out: number) => [number, number];

/** The lamp under it, with its glow on what is around it. */
function bulb({ strength, uid }: Evening, [x, y]: number[], metre: number) {
  if (strength < 0.05) return "";
  const r = 5.2 * metre;
  return `<radialGradient id="${uid}lamp"><stop offset="0" stop-color="${LAMP.color}" stop-opacity=".75"/><stop offset=".3" stop-color="${LAMP.color}" stop-opacity=".28"/><stop offset="1" stop-color="${LAMP.color}" stop-opacity="0"/></radialGradient><circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#${uid}lamp)" fill-opacity="${n(strength)}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(0.24 * metre)}" fill="#fff3cf"/>`;
}

/** The slope on our side: it hangs down a little between the poles. */
function cloth(evening: Evening, metre: number, at: At): string {
  const { strength, uid, isRaining, seed } = evening;
  const { half, deep, ridge, edge } = ROOF;
  const dull = isRaining ? CLOTH : mix(CLOTH, "#eef2f8", 0.75);
  const tone = (lit: number) =>
    mix(paint(evening, dull, 0, { lit, open: 1 }), CLOTH, 0.32);
  const [a, b] = [at(-half, ridge, 0), at(half, ridge, 0)];
  const [c, d] = [at(half + 0.3, edge, deep), at(-half - 0.3, edge, deep)];
  const mid = (a[0] + b[0]) / 2;
  const hang = 0.5 * metre;
  const shape = `M${n(a[0])} ${n(a[1])}Q${n(mid)} ${n(a[1] + 0.6 * hang)} ${n(b[0])} ${n(b[1])}Q${n(b[0] + 0.05 * metre)} ${n((b[1] + c[1]) / 2 + 0.3 * hang)} ${n(c[0])} ${n(c[1])}Q${n(mid)} ${n(c[1] + hang)} ${n(d[0])} ${n(d[1])}Q${n(a[0] - 0.05 * metre)} ${n((a[1] + d[1]) / 2 + 0.3 * hang)} ${n(a[0])} ${n(a[1])}Z`;
  // The lamp shines through it, the most where it hangs.
  const [lx, ly] = at(0.9, LAMP.up, 0.4);
  const glow = (color: string, day: number) =>
    mix(tone(day), color, 0.94 * strength);
  const defs = `<radialGradient id="${uid}cloth" gradientUnits="userSpaceOnUse" cx="${n(lx)}" cy="${n(ly)}" r="${n(5.6 * metre)}"><stop offset="0" stop-color="${glow("#ffd569", 1)}"/><stop offset=".45" stop-color="${glow("#dc8f22", 0.66)}"/><stop offset="1" stop-color="${glow("#6d4014", 0.42)}"/></radialGradient>`;
  // Folds from the ridge to the edge, and a hem.
  const folds = Array.from({ length: 7 }, (_, i) => {
    const u = -1 + (2 * (i + 0.6 + 0.6 * hash(i, 1, seed + 895))) / 7.4;
    const [px, py] = at(u * half, ridge, 0);
    const [qx, qy] = at(u * (half + 0.3), edge, deep);
    const low = hang * 0.5 * (1 - u * u);
    return `M${n(px)} ${n(py + 0.6 * low)}L${n(qx)} ${n(qy + low)}`;
  }).join("");
  const hem = `M${n(d[0])} ${n(d[1])}Q${n(mid)} ${n(c[1] + hang)} ${n(c[0])} ${n(c[1])}`;
  // Ropes hold it on both sides.
  const ropes = [-1, 1]
    .map((side) => {
      const [px, py] = at(side * (half + 0.3), edge, deep);
      const [qx, qy] = at(side * (half + 2.6), 0, deep + 0.8);
      return `M${n(px)} ${n(py)}L${n(qx)} ${n(qy)}`;
    })
    .join("");
  // Snow stays on its upper part.
  const lumps = Array.from({ length: 9 }, (_, i) => {
    const u = 1 - (2 * i) / 8;
    const low = (0.5 + 0.7 * hash(i, 2, seed + 895)) * metre;
    return `${n(mid + u * 0.98 * half * metre)} ${n(a[1] + low)}`;
  });
  const snow = `<path d="M${n(a[0])} ${n(a[1] - 0.12 * metre)}Q${n(mid)} ${n(a[1] + 0.4 * hang)} ${n(b[0])} ${n(b[1] - 0.12 * metre)}L${lumps.join("L")}Z" fill="${mix(paint(evening, "#eef3fa", 0, { lit: 0.7 }), "#d9b98a", 0.35 * strength)}"/>`;
  const line = (d: string, color: string, wide: number, open: number) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(wide)}" stroke-opacity="${open}"/>`;
  return (
    defs +
    line(ropes, glow("#b98f5a", 0.6), 0.6, 0.7) +
    `<path d="${shape}" fill="url(#${uid}cloth)"/>` +
    line(folds, glow("#8a5312", 0.25), 0.9, 0.4) +
    line(hem, glow("#ffe39a", 0.95), 1, 0.8) +
    (isRaining ? "" : snow)
  );
}

/** Water that runs off its edge. */
function drips(evening: Evening, metre: number, at: At): string {
  const { seed, strength } = evening;
  const { half, edge, deep } = ROOF;
  const d = Array.from({ length: 11 }, (_, i) => {
    const [a, b] = [1, 2].map((j) => hash(i, j, seed + 896));
    const u = -0.94 + (1.88 * (i + 0.8 * a)) / 11;
    const [px, py] = at(u * half, edge, deep);
    const from = py + (0.5 * (1 - u * u) + 0.2 + 2.6 * b) * metre;
    return `M${n(px)} ${n(from)}v${n((0.35 + 0.5 * a) * metre)}`;
  }).join("");
  const color = mix(paint(evening, "#e6eef4", 0), "#ffe2ad", 0.6 * strength);
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width=".8" stroke-opacity=".75" stroke-linecap="round"/>`;
}

/** Small lights along its edge, and from there to the roof of the house. */
function lights(evening: Evening, { corner, middle }: Yard, at: At): string {
  const { strength } = evening;
  const { half, edge, deep } = ROOF;
  const [left, right] = [-1, 1].map((s) => at(s * (half + 0.3), edge, deep));
  const hang = (
    [ax, ay]: number[],
    [bx, by]: number[],
    low: number,
    count: number,
  ) => {
    const point = (t: number) =>
      `${n(ax + (bx - ax) * t)} ${n(ay + (by - ay) * t + 4 * low * t * (1 - t))}`;
    const steps = Array.from({ length: 13 }, (_, i) => point(i / 12));
    return {
      wire: `M${steps.join("L")}`,
      dots: Array.from(
        { length: count },
        (_, i) => `M${point((i + 0.5) / count)}h0`,
      ).join(""),
    };
  };
  const { metre } = middle;
  const parts = [
    hang(left, right, 0.42 * metre, 11),
    hang(right, [corner.x, corner.y], 0.8 * metre, 7),
  ];
  const dots = parts.map((part) => part.dots).join("");
  const wire = mix(paint(evening, "#4a4a48", 0), "#3a2a1c", strength);
  const color = mix(paint(evening, "#f3ead2", 0), "#fff0c4", strength);
  const glow =
    strength > 0.05
      ? `<path d="${dots}" stroke="#ffb64a" stroke-width="6.500" stroke-opacity="${n(0.3 * strength)}"/>`
      : "";
  return `<g fill="none" stroke-linecap="round"><path d="${parts[1].wire}" stroke="${wire}" stroke-width=".7"/>${glow}<path d="${dots}" stroke="${color}" stroke-width="1.900"/></g>`;
}

/** Water on the ground, with the light of the lamp in it. */
function puddles(evening: Evening, { middle }: Yard): string {
  const { strength, isRaining, air, uid } = evening;
  if (!isRaining) return "";
  const { x, foot, metre } = middle;
  const color = mix(mix(air, "#8f9aa3", 0.4), "#e8a24c", 0.8 * strength);
  const open = 0.4 + 0.2 * strength;
  const soft = `<radialGradient id="${uid}pool"><stop offset="0" stop-color="${color}" stop-opacity="${n(open)}"/><stop offset=".7" stop-color="${color}" stop-opacity="${n(0.56 * open)}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
  const pools = [
    [-5.4, 0.7, 2],
    [-1.6, 1.35, 3.1],
    [4.3, 1.1, 2.2],
  ].map(
    ([across, out, wide]) =>
      `<ellipse cx="${n(x + across * metre)}" cy="${n(foot + out * metre)}" rx="${n(wide * metre)}" ry="${n(0.14 * wide * metre)}" fill="url(#${uid}pool)"/>`,
  );
  return soft + pools.join("");
}
