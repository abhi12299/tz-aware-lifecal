import type { Balcony } from "../land/balcony";
import { ease } from "../noise";
import { clamp, mix, n } from "../svg";
import type { Evening } from "./lights";
import { castOf, paint } from "./paint";
import type { Point, Taken } from "./room";
import type { Layer } from "./scene";

/**
 * What the things on our table share. Each of them is drawn in centimetres, with
 * its foot in the middle at 0 0, and is then put in its place with `put`.
 */

/** A drawing in centimetres, put on the table at a point of the picture. */
export const put = (
  { metre }: Balcony,
  x: number,
  y: number,
  drawing: string,
): string =>
  `<g transform="translate(${n(x)} ${n(y)})scale(${(metre / 100).toFixed(3)})">${drawing}</g>`;

/** A place on the table: -1 to 1 from left to right, and from back to front. */
export const placeOn = (
  { table: { x, y, rx, ry } }: Balcony,
  across: number,
  front: number,
): [x: number, y: number] => [x + across * rx, y + front * ry];

/** The clear edges of table and wall, and the shades that make things round. */
export function tableDefs(
  { uid, strength, spots: { lamp } }: Evening,
  lamplight: string,
): string {
  const stop = (at: number, color: string, share: number) =>
    `<stop offset="${at}" stop-color="${color}" stop-opacity="${n(share)}"/>`;
  // By day the Sun gives a bright side, after dark what glows on the left.
  const sunny = clamp(1.8 * lamp.right, -1, 1);
  const side = sunny * (1 - strength) - 0.75 * strength;
  return (
    `<radialGradient id="${uid}body" cx="${n(0.5 + 0.3 * side)}" cy=".28" r=".8">${stop(0, "#fff6e0", 0.42)}${stop(0.4, "#fff6e0", 0)}${stop(0.5, "#1c1024", 0)}${stop(1, "#1c1024", 0.5)}</radialGradient>` +
    `<radialGradient id="${uid}warm">${stop(0, lamplight, 0.8)}${stop(0.45, lamplight, 0.34)}${stop(1, lamplight, 0)}</radialGradient>`
  );
}

/** Where the light on the table and on the wall ends. */
export function edges({ uid }: Evening, { table, wall }: Balcony): string {
  const { x, y, rx, ry, thick } = table;
  const oval = `M${n(x - rx)} ${n(y)}A${n(rx)} ${n(ry)} 0 0 1 ${n(x + rx)} ${n(y)}`;
  return (
    `<clipPath id="${uid}top"><path d="${oval}A${n(rx)} ${n(ry)} 0 0 1 ${n(x - rx)} ${n(y)}Z"/></clipPath>` +
    `<clipPath id="${uid}rim"><path d="M${n(x - rx)} ${n(y)}A${n(rx)} ${n(ry)} 0 0 0 ${n(x + rx)} ${n(y)}V${n(y + thick)}A${n(rx)} ${n(ry)} 0 0 1 ${n(x - rx)} ${n(y + thick)}Z"/></clipPath>` +
    `<clipPath id="${uid}bricks"><path d="M${n(wall.from - 7)} ${n(wall.top)}V${n(wall.coping)}H${n(wall.from)}V${n(y)}H${n(x - rx)}A${n(rx)} ${n(ry)} 0 0 1 ${n(x + rx)} ${n(y)}H1010V${n(wall.top)}Z"/></clipPath>`
  );
}

/**
 * The top of the table and its rim once more, over the shade behind the words.
 * Below that the wood would be grey by day, and the things on it too bright.
 */
export function drawTop(evening: Evening, { table }: Balcony): string {
  const { x, y, rx, ry, thick } = table;
  const { up } = evening.spots.lamp;
  const wood = (color: string, lit: number, open: number) =>
    paint(evening, color, y - 40, { lit, open });
  const half = `A${n(rx)} ${n(ry)} 0 0`;
  const grain = [-0.52, -0.1, 0.36].map((t) => {
    const wide = rx * Math.sqrt(1 - t * t) * 0.93;
    return `M${n(x - wide)} ${n(y + t * ry)}H${n(x + wide)}`;
  });
  return (
    `<path d="M${n(x - rx)} ${n(y)}V${n(y + thick)}${half} 0 ${n(x + rx)} ${n(y + thick)}V${n(y)}Z" fill="${wood("#a4522f", 0.2 + 0.16 * up, 0.9)}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${wood("#cf7f4c", 0.24 + 0.5 * up, 1.04)}"/>` +
    `<path d="${grain.join("")}" stroke="${wood("#a4522f", 0.3, 1)}" stroke-width="1" stroke-opacity=".5"/>`
  );
}

/** Light of a lamp on the table, its rim, or the wall behind it. */
export const pool = (
  { uid, strength }: Evening,
  on: "top" | "rim" | "bricks",
  [cx, cy]: readonly [x: number, y: number],
  [rx, ry]: readonly [across: number, up: number],
  share = 1,
): string =>
  strength > 0
    ? `<ellipse clip-path="url(#${uid}${on})" cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}warm)" fill-opacity="${n(share * strength)}"/>`
    : "";

/** Where a thing stands, and its shadow in the light of the day. */
export function standing(
  evening: Evening,
  { metre }: Balcony,
  [x, y]: readonly [x: number, y: number],
  half: number,
): string {
  const { uid, strength } = evening;
  const wide = (half / 100) * metre;
  // After dark it falls away from the lantern.
  const aside = castOf(evening) * (1 - strength) + 0.4 * strength;
  const spot = (cx: number, rx: number, ry: number, share: number) =>
    `<ellipse clip-path="url(#${uid}top)" cx="${n(cx)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="#1a1020" fill-opacity="${share}"/>`;
  return (
    spot(x + aside * wide, wide * 1.12, 0.012 * metre, 0.3) +
    spot(x, wide * 0.96, 0.008 * metre, 0.5)
  );
}

/** Gives a colour as it looks on the table. */
export type Tone = (color: string, shade?: number) => string;

/**
 * What a thing before the sky must keep clear of: names, discs, and the figures
 * of the stars. Walls and trees hide faint stars everywhere, and the dotted way
 * of the Sun or Moon goes down behind the land as well.
 */
export function skyOf({ taken }: Evening): Taken {
  const { stars, lines } = taken;
  const isAt = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) < 1;
  const figures = lines.filter((ends) =>
    ends.some((end) => stars.some((star) => isAt(star, end))),
  );
  const isInOne = (star: Point) =>
    figures.some((ends) => ends.some((end) => isAt(end, star)));
  return { ...taken, stars: stars.filter(isInOne), lines: figures };
}

/** The same with its lamps lit early, as people do under rain clouds. */
export const inGloom = (evening: Evening, altitude: number): Evening => ({
  ...evening,
  strength: Math.max(evening.strength, 0.85 * ease(14, 6, altitude)),
});

/** Goes over the shade behind the words, which would make lit paper grey. */
export const above = ({ land }: Layer): Layer => ({ over: land });

/** A colour on the table: in the light of the hour, or of the lantern on it. */
export function toneOf(evening: Evening, { table }: Balcony): Tone {
  return (color, shade = 0.22) =>
    mix(
      paint(evening, color, table.y - 40, { open: 1.05 }),
      mix(color, "#4a1c14", shade),
      0.92 * evening.strength,
    );
}

/** A shape in one colour, and made round. */
export const round = ({ uid }: Evening, d: string, fill: string): string =>
  `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#${uid}body)"/>`;

/** An oval as a path. */
export const oval = (x: number, y: number, rx: number, ry: number): string =>
  `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0Z`;

/** A white plate with a blue rim, so many centimetres across. */
export function plate(evening: Evening, tone: Tone, wide: number): string {
  const [r, foot] = [wide / 2, wide / 4.6];
  return (
    round(
      evening,
      `M${n(-r)} -2.1Q${n(-r * 0.62)} 0 ${n(-foot)} 0H${n(foot)}Q${n(r * 0.62)} 0 ${n(r)} -2.1Z`,
      tone("#e9ebea"),
    ) +
    `<ellipse cy="-2.1" rx="${n(r)}" ry="1.75" fill="${tone("#fbfaf4")}" stroke="${tone("#3c6fb4")}" stroke-width=".5"/>` +
    `<ellipse cy="-1.95" rx="${n(r * 0.78)}" ry="1.2" fill="${tone("#e4e6e4")}"/>`
  );
}

const POMELO =
  "M0 -17C3.4 -17 5.6 -15.2 7.8 -12C11 -7 8.6 0 0 0C-8.6 0 -11 -7 -7.8 -12C-5.6 -15.2 -3.4 -17 0 -17Z";
const LEAF = "M.4 -16.8Q5.4 -22 11.4 -18.8Q7 -14.4 .4 -16.8Z";

/** A pomelo, 17 cm high, with a leaf still on it. */
export function pomelo(evening: Evening, tone: Tone): string {
  const pores = [
    [-3, -11],
    [1.4, -13],
    [3.8, -8.6],
    [-0.4, -7.4],
    [-4.8, -5.6],
    [2.2, -3.6],
    [-2.2, -2.8],
    [5.4, -4.6],
  ].map(([x, y]) => `M${x} ${y}h.01`);
  return (
    round(evening, POMELO, tone("#e2d648")) +
    `<path d="${pores.join("")}" stroke="${tone("#a9a02e")}" stroke-width=".55" stroke-linecap="round"/>` +
    `<path d="${LEAF}" fill="${tone("#4c9040")}"/><path d="M0 -16.8V-18.4M.4 -16.8Q5 -18 11 -18.7" fill="none" stroke="${tone("#2f5c2a")}" stroke-width=".5"/>`
  );
}
