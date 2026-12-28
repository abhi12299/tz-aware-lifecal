import { hash } from "../land/canvas";
import { channels, mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";
import type { Point } from "./room";

/** Sizes in metres. */
export const SIZE = {
  bowl: { wide: 0.35, tall: 0.175 },
  bucket: { wide: 0.34, foot: 0.25, tall: 0.31 },
  /** A big water gun, with a tank on it. */
  gun: 0.55,
};

/** A place on the counter, and how many units a metre has there. */
export type Spot = Point & { metre: number };

/**
 * A colour of a thing in some light, the more of it the higher `lit` is. What
 * takes more or less of the light of the bulbs has a number for that too.
 */
export type Tone = (color: string, lit?: number, bulbs?: number) => string;

/** Plastic in the Sun is less strong in colour than the plastic itself. */
function soft(color: string): string {
  const [r, g, b] = channels(color);
  const grey = Math.round(0.3 * r + 0.59 * g + 0.11 * b)
    .toString(16)
    .padStart(2, "0");
  return mix(color, `#${grey}${grey}${grey}`, 0.2);
}

/** In the light of the hour, like the land around it. */
export const inHour =
  (evening: Evening): Tone =>
  (color, lit = 0.5) =>
    paint(evening, soft(color), evening.horizon, { lit, open: 0.95 });

/** In the light of the bulbs, which is warm. */
const inBulbs: Tone = (color, lit = 0.5) => {
  const [r, g, b] = channels(soft(color));
  const warm = [r, 0.86 * g, 0.7 * b]
    .map((v) => Math.round(v).toString(16).padStart(2, "0"))
    .join("");
  return mix("#14101c", `#${warm}`, 0.4 + 0.5 * lit);
};

/** How much of that light is at the foot of a thing, half way up, and above. */
const REACH = [0.95, 0.5, 0.06];
/** How far up it comes, in units. */
const HIGH = 88;

/**
 * The colours of one thing. The bulbs hang along the front edge of the counter,
 * so after dark each colour is bright at the foot, and gone farther up. `up` is
 * the way up, as the thing is drawn. What is in `defs` goes before the thing.
 */
function colorsOf(
  evening: Evening,
  name: string,
  from: Point,
  up: Point,
): { tone: Tone; shine: string | null; defs: string[] } {
  const { strength, uid } = evening;
  const hour = inHour(evening);
  if (strength < 0.03) return { tone: hour, shine: null, defs: [] };
  const defs: string[] = [];
  const known = new Map<string, string>();
  const gradient = (stops: string[]) => {
    const id = `${uid}${name}${defs.length}`;
    defs.push(
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(from.x)}" y1="${n(from.y)}" x2="${n(from.x + up.x)}" y2="${n(from.y + up.y)}">${stops.map((stop, i) => `<stop offset="${i / 2}" ${stop}/>`).join("")}</linearGradient>`,
    );
    return `url(#${id})`;
  };
  const tone: Tone = (color, lit, bulbs = lit) => {
    const [dark, bright] = [hour(color, lit), inBulbs(color, bulbs)];
    const key = dark + bright;
    const fill =
      known.get(key) ??
      gradient(
        REACH.map((by) => `stop-color="${mix(dark, bright, by * strength)}"`),
      );
    known.set(key, fill);
    return fill;
  };
  const shine = gradient(
    REACH.map(
      (by) =>
        `stop-color="${inBulbs("#dfe5ea", 0.7)}" stop-opacity="${n(0.8 * by * strength)}"`,
    ),
  );
  return { tone, shine, defs };
}

/** The colours of a thing that stands upright, and how far up the light comes. */
const upright = (evening: Evening, name: string, { x, y }: Spot, high = HIGH) =>
  colorsOf(evening, name, { x, y }, { x: 0, y: -high });

/** The dark spot right under a thing, and its colour in the wet tiles. */
function foot({ x, y }: Spot, half: number, color: string): string {
  return `<ellipse cx="${n(x)}" cy="${n(y + 4)}" rx="${n(0.9 * half)}" ry="4.6" fill="${color}" fill-opacity=".3"/><ellipse cx="${n(x)}" cy="${n(y + 0.6)}" rx="${n(1.05 * half)}" ry="2.3" fill="#10262c" fill-opacity=".42"/>`;
}

/** A gradient from the side of the Sun or Moon to the other one. */
function across(
  evening: Evening,
  id: string,
  stops: [at: number, color: string][],
): string {
  const isRight = lightOn(evening, 1) >= lightOn(evening, -1);
  const [from, to] = isRight ? [1, 0] : [0, 1];
  return `<linearGradient id="${id}" x1="${from}" y1="0" x2="${to}" y2="0">${stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join("")}</linearGradient>`;
}

/** How much light the two sides of a round thing get, and its front. */
function sides(evening: Evening): [bright: number, front: number, dim: number] {
  const [a, b] = [lightOn(evening, 1), lightOn(evening, -1)];
  return [Math.max(a, b), lightOn(evening, 0), 0.6 * Math.min(a, b)];
}

/**
 * The outline of a petal in units. It is not turned by a transform, because the
 * light of the bulbs is given in places of the picture.
 */
const PETAL = [
  [-5.4, 0.8],
  [-4.6, -3.4],
  [-0.4, -3.2],
  [1, -4.2],
  [2.6, -3.2],
  [5.4, -2],
  [5.2, 1],
  [0, 3.4],
  [-5.4, 0.8],
];

/** A silver bowl of water with petals in it, as elders are blessed with. */
export function bowl(evening: Evening, spot: Spot): string {
  // Silver throws the light on to the petals in it.
  const { tone, shine, defs } = upright(evening, "silver", spot, 1.7 * HIGH);
  const hour = inHour(evening);
  const { seed } = evening;
  const { x, y, metre } = spot;
  const half = (SIZE.bowl.wide / 2) * metre;
  const tall = SIZE.bowl.tall * metre;
  const rim = y - tall;
  const id = `${evening.uid}bowl`;
  const [bright, front, dim] = sides(evening);
  const body = `M${n(x - half)} ${n(rim)}C${n(x - 0.98 * half)} ${n(rim + 0.5 * tall)} ${n(x - 0.72 * half)} ${n(y - 0.16 * tall)} ${n(x - 0.42 * half)} ${n(y - 0.12 * tall)}L${n(x - 0.48 * half)} ${n(y)}Q${n(x)} ${n(y + 2.4)} ${n(x + 0.48 * half)} ${n(y)}L${n(x + 0.42 * half)} ${n(y - 0.12 * tall)}C${n(x + 0.72 * half)} ${n(y - 0.16 * tall)} ${n(x + 0.98 * half)} ${n(rim + 0.5 * tall)} ${n(x + half)} ${n(rim)}Z`;
  // Leaves are beaten into the metal in a row, narrower toward the sides.
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const [a, b] = [i, i + 1].map((j) => Math.sin(((j / 9) * 2 - 1) * 1.35));
    const [low, high] = [y - 0.2 * tall, rim + 0.36 * tall];
    const p = (t: number, by: number) => x + t * half * by;
    return `M${n(p(a, 0.62))} ${n(low)}Q${n(p(a, 0.93))} ${n(high + 5)} ${n(p((a + b) / 2, 0.93))} ${n(high)}Q${n(p(b, 0.93))} ${n(high + 5)} ${n(p(b, 0.62))} ${n(low)}`;
  }).join("");
  const heap = (off: number, high: number) => ({
    px: x + off * 0.84 * half,
    py: rim + 0.6 - (1 - off * off) * 0.3 * tall * high,
  });
  const colors = ["#ef7fa6", "#d9507f", "#f6a9c0"];
  const petals = Array.from({ length: 19 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 940));
    const { px, py } = heap((((i * 7) % 19) + 0.5) / 9.5 - 1, 1 - i / 19);
    const size = 0.85 + 0.4 * c;
    const turn = (b - 0.5) * 1.4;
    const [sin, cos] = [size * Math.sin(turn), size * Math.cos(turn)];
    const points = PETAL.map(
      ([u, v]) => `${n(px + u * cos - v * sin)} ${n(py + u * sin + v * cos)}`,
    );
    return `<path d="M${points[0]}Q${points.slice(1).join(" ")}Z" fill="${tone(colors[i % 3], 0.3 + 0.6 * bright * a, 0.45 + 0.4 * a)}"/>`;
  });
  // Three blossoms of jasmine lie on them.
  const jasmine = [-0.5, 0.08, 0.6].map((off, i) => {
    const { px, py } = heap(off, i === 1 ? 1 : 0.7);
    const leaf = Array.from({ length: 5 }, (_, j) => {
      const turn = ((j + 0.2 * i) / 5) * 2 * Math.PI;
      return `<ellipse cx="${n(px + 2.7 * Math.cos(turn))}" cy="${n(py - 1 + 1.7 * Math.sin(turn))}" rx="2" ry="1.5"/>`;
    });
    return `<g fill="${tone("#fffdf4", 0.9 * bright, 0.8)}">${leaf.join("")}</g><circle cx="${n(px)}" cy="${n(py - 1)}" r="1" fill="${tone("#efc75a", front)}"/>`;
  });
  const drawing =
    foot(spot, 0.52 * half, tone("#c3ced8", front)) +
    across(evening, id, [
      [0, hour("#aeb9c4", 0.7 * bright)],
      [0.16, hour("#e4e9ee", bright)],
      [0.32, hour("#ffffff", 1.15 * bright)],
      [0.5, hour("#c6cfd8", front)],
      [0.74, hour("#97a3af", dim)],
      [0.88, hour("#bcc8d1", front)],
      [1, hour("#8793a0", dim)],
    ]) +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(half)}" ry="4.4" fill="${tone("#8795a3", dim)}"/>` +
    petals.join("") +
    jasmine.join("") +
    `<path d="${body}" fill="url(#${id})"/>` +
    (shine ? `<path d="${body}" fill="${shine}"/>` : "") +
    `<path d="${leaves}" fill="none" stroke="${tone("#66747f", dim)}" stroke-opacity=".45" stroke-width="1"/>` +
    `<path d="M${n(x - half)} ${n(rim)}Q${n(x)} ${n(rim + 8.6)} ${n(x + half)} ${n(rim)}" fill="none" stroke="${tone("#ffffff", 0.9 * bright)}" stroke-width="2" stroke-linecap="round"/>`;
  return defs.join("") + drawing;
}

/** A plastic bucket that is full to the edge. */
export function bucket(evening: Evening, spot: Spot): string {
  const { tone, shine, defs } = upright(evening, "plastic", spot);
  const hour = inHour(evening);
  const { x, y, metre } = spot;
  const { wide, foot: low, tall } = SIZE.bucket;
  const [a, b, h] = [(wide / 2) * metre, (low / 2) * metre, tall * metre];
  const rim = y - h;
  const [bright, front, dim] = sides(evening);
  const id = `${evening.uid}bucket`;
  const [blue, pale] = ["#4a93d4", "#7db6e4"];
  const ring = (t: number) => {
    const half = b + (a - b) * t;
    return `M${n(x - half)} ${n(y - t * h)}Q${n(x)} ${n(y - t * h + 6)} ${n(x + half)} ${n(y - t * h)}`;
  };
  const body = `M${n(x - a)} ${n(rim)}L${n(x - b)} ${n(y)}Q${n(x)} ${n(y + 4)} ${n(x + b)} ${n(y)}L${n(x + a)} ${n(rim)}Z`;
  const drawing =
    foot(spot, b, tone(blue, front)) +
    across(evening, id, [
      [0, hour(blue, 0.8 * bright)],
      [0.2, hour(pale, bright)],
      [0.42, hour(blue, front)],
      [1, hour("#3a78b4", dim)],
    ]) +
    `<path d="${body}" fill="url(#${id})"/>` +
    (shine ? `<path d="${body}" fill="${shine}" fill-opacity=".45"/>` : "") +
    `<path d="${ring(0.12)}${ring(0.76)}" fill="none" stroke="${tone("#2f659c", dim)}" stroke-opacity=".5" stroke-width="1.2"/>` +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(a + 2)}" ry="5" fill="${tone(pale, bright)}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(a - 1.4)}" ry="3.3" fill="${tone("#d3e8f0", 0.8 * bright)}"/>` +
    `<path d="M${n(x - a - 1)} ${n(rim + 4)}C${n(x - 0.8 * a)} ${n(rim + 0.62 * h)} ${n(x + 0.8 * a)} ${n(rim + 0.62 * h)} ${n(x + a + 1)} ${n(rim + 4)}" fill="none" stroke="${tone("#eeeae0", front)}" stroke-width="2"/>`;
  return defs.join("") + drawing;
}

/**
 * A water gun from the side, turned up by some degrees about the heel of its
 * handle, which is on the counter. Its muzzle, on the right, rests on something.
 * All of it is drawn as if it was sixty centimetres long.
 */
export function gun(
  evening: Evening,
  { x, y, metre }: Spot,
  turn: number,
): string {
  const cm = (metre * SIZE.gun) / 60;
  const lean = (turn * Math.PI) / 180;
  const { tone, defs } = colorsOf(
    evening,
    "gun",
    { x: 6.6, y: 15 },
    {
      x: (HIGH / cm) * Math.sin(lean),
      y: (-HIGH / cm) * Math.cos(lean),
    },
  );
  const [bright, front, dim] = sides(evening);
  const up = Math.max(front, 0.8 * bright);
  const [body, grip, water] = ["#f0762b", "#f3c13d", "#8fcbe8"];
  const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
  const line = (d: string, color: string, wide: number, open = 1) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${wide}" stroke-opacity="${n(open)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const drawing = `<path d="M${n(x - 3)} ${n(y + 0.8)}h${n(9 * cm)}" stroke="#10262c" stroke-opacity=".42" stroke-width="3" stroke-linecap="round"/><g transform="translate(${n(x)} ${n(y)}) scale(${n(cm)}) rotate(${-turn}) translate(-6.6 -15)">${[
    // The handle, the trigger and its guard.
    line("M18.5 4Q19 10.6 24.4 10.2Q27.4 9.8 27 4", tone(grip, dim), 1.7),
    line("M20.8 4Q22.6 6 21.6 8.2", tone(body, dim), 1.6),
    shape(
      "M9.6 2H18.8L15.8 13.4Q15.4 15 13.6 15H6.6Q5 15 5.4 13.4Z",
      tone(grip, front),
    ),
    shape("M9.6 2H18.8L18 5H8.6Z", tone(mix(grip, "#8a4a20", 0.4), dim)),
    // The barrel, and the part around it that is pulled to pump.
    shape("M38 -3H54V1.8H38Z", tone("#f6b98c", up)),
    shape("M38 0H54V1.8H38Z", tone(body, dim)),
    shape(
      "M29.6 1.6H42.4Q44 1.6 43.6 3.4L42.6 7.4Q42.2 9 40.6 9H31.4Q29.8 9 29.4 7.4L28.4 3.2Q28.2 1.6 29.6 1.6Z",
      tone(grip, front),
    ),
    line(
      "M32.4 3.6V6.8M35 3.6V6.8M37.6 3.6V6.8M40.2 3.6V6.8",
      tone("#a8751c", dim),
      0.9,
      0.6,
    ),
    shape("M52.6 -4H56L60 -5.4V4.2L56 2.8H52.6Z", tone(grip, up)),
    // The tank, with water in it and air over that.
    shape("M25 -11H30.4V-4H25Z", tone(grip, front)),
    shape(
      "M9.6 -18H22.4Q28 -18 28 -12.2Q28 -6 22.4 -6H9.6Q4 -6 4 -12.2Q4 -18 9.6 -18Z",
      tone("#d9eaf0", up),
    ),
    shape(
      "M3.9 -11L27.9 -14.4Q28.8 -6 22.4 -6H9.6Q3.4 -6 3.9 -11Z",
      tone(water, front),
    ),
    line("M10 -16H20.6", tone("#ffffff", 1.1 * bright), 1.4, 0.8),
    // The body, with its lower half in the shade.
    shape(
      "M0 -5.4Q0 -7.6 2.4 -7.6H27L31 -5.4H40.6Q42 -5.4 42 -4V2.4Q42 3.8 40.6 3.8H26L23.4 5H3Q0 5 0 2Z",
      tone(body, up),
    ),
    shape(
      "M0 0H42V2.4Q42 3.8 40.6 3.8H26L23.4 5H3Q0 5 0 2Z",
      tone(mix(body, "#7a2c10", 0.25), 0.6 * front),
    ),
    shape("M4 -4.6H19L24 -1.6H37V0.2H22.6L17.6 -2.6H4Z", tone(grip, up)),
  ].join("")}</g>`;
  return defs.join("") + drawing;
}
