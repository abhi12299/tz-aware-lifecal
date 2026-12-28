import { hash } from "../land/canvas";
import { LENS } from "../land/near";
import type { Spots } from "../land/spots";
import { n } from "../svg";
import { isFree, type Point } from "./room";
import type { Air, Day, Drawing } from "./sky";

/** A paper lantern in the sky, as it is in the picture. */
export interface Lantern extends Point {
  /** Half its height. */
  radius: number;
  color: string;
  /** How bright it is, from 0 to 1. */
  strength: number;
  /** The roof that it has just left. */
  roof?: number;
}

/** How big one is, in metres. */
const TALL = 1;
const PAPER = "#ff9f45";
/** They stay below the clock and the widgets of the phone. */
const HIGHEST = 0.41;

/**
 * How far off each one is, in metres, and where it would best be: from the side
 * that they come from, and as a share of the height. They rise over the roofs,
 * drift away with the wind, and get smaller and dimmer.
 */
const DRIFT: [away: number, across: number, up: number][] = [
  [11, 0.29, 0.575],
  [15, 0.12, 0.5],
  [19, 0.47, 0.525],
  [27, 0.62, 0.59],
  [31, 0.34, 0.475],
  [36, 0.2, 0.61],
  [43, 0.58, 0.48],
  [50, 0.74, 0.535],
  [57, 0.45, 0.61],
  [64, 0.68, 0.455],
  [72, 0.52, 0.435],
  [80, 0.8, 0.475],
  [90, 0.38, 0.625],
  [96, 0.86, 0.435],
  [104, 0.63, 0.42],
  [112, 0.76, 0.42],
  [120, 0.91, 0.5],
];

/** The one that has just left a roof in the town. */
const LEAVING = 8;

/** A place close above a flat roof of the town, where it can be seen whole. */
function overRoof(
  { taken, k, seed, hour }: Air & Day,
  { houses, landmark }: Spots,
  radius: number,
): (Point & { roof: number }) | null {
  const turn = Math.floor(hour);
  const spots = houses
    .filter(
      ({ isFlat, left, right, floor, air }) =>
        // Beside smaller houses it would look like a giant.
        isFlat && air < 0.7 && right - left > 3 * radius && floor * 3 > radius,
    )
    .flatMap(({ left, right, top }, i) =>
      [0.24, 0.5, 0.76].map((share, j) => ({
        x: left + (right - left) * share,
        top,
        pick: hash(3 * i + j, turn, seed + 790),
      })),
    )
    .sort((a, b) => a.pick - b.pick);
  for (const { x, top } of spots) {
    const land = taken.skyline(x - radius, x + radius);
    // Something else stands there, or something nearer hides that roof.
    if (Math.abs(land - top) > 2.5 * k) continue;
    if (landmark && x > landmark.from - 40 && x < landmark.to + 40) continue;
    const p = { x, y: land - radius - 2.5 * k };
    if (isFree(taken, p, radius + 9, 1.5 * radius)) return { ...p, roof: land };
  }
  return null;
}

/** Lanterns that rise over the roofs, each where the sky has room for it. */
export function placeLanterns(
  sky: Air & Day,
  spots: Spots,
  count: number,
): Lantern[] {
  const { taken, landmark, height, k, seed, hour } = sky;
  const turn = Math.floor(hour);
  const isMirrored = hash(seed, 3, 760) < 0.5;
  const placed: Lantern[] = [];
  const all = DRIFT.slice(0, count).map(([away, across, up], i) => ({
    ...{ across, up, i },
    radius: ((TALL / 2) * LENS * k) / away,
  }));
  const leaving = all[LEAVING] && overRoof(sky, spots, all[LEAVING].radius);
  if (leaving) {
    const { radius } = all[LEAVING];
    placed.push({ ...leaving, radius, color: PAPER, strength: 1 });
  }
  all.forEach(({ radius, across, up, i }) => {
    if (leaving && i === LEAVING) return;
    const x = 1000 * (isMirrored ? 1 - across : across);
    let best: Point | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (let j = 0; j < 90; j++) {
      const [a, b] = [1, 2].map((s) => hash(j, 7 * turn + s, seed + 761 + i));
      const p = { x: x + 260 * (a - 0.5), y: (up + 0.1 * (b - 0.5)) * height };
      const reach = radius + 2;
      if (p.x < 40 + reach || p.x > 960 - reach) continue;
      if (p.y - reach < HIGHEST * height) continue;
      if (p.y + reach + 5 * k > taken.skyline(p.x - reach, p.x + reach))
        continue;
      if (
        landmark &&
        p.x > landmark.from - radius - 14 &&
        p.x < landmark.to + radius + 14 &&
        p.y + radius + 40 * k > taken.skyline(landmark.from, landmark.to)
      )
        continue;
      const isApart = placed.every(
        (other) =>
          Math.hypot(p.x - other.x, p.y - other.y) >
          1.5 * (radius + other.radius) + 14,
      );
      if (!isApart || !isFree(taken, p, reach, radius * 1.5)) continue;
      const cost = Math.hypot(p.x - x, (p.y - up * height) * 1.4);
      if (cost < least) [best, least] = [p, cost];
    }
    if (!best) return;
    placed.push({
      ...best,
      radius,
      color: PAPER,
      strength: 1 - (0.5 * i) / DRIFT.length,
    });
  });
  return placed;
}

/** One lantern, 100 high and with its middle at 0. All others are this one. */
const SHAPE =
  "M-23 48C-27 22 -38 0 -36 -21C-34 -41 -18 -50 0 -50C18 -50 34 -41 36 -21C38 0 27 22 23 48Z";

/**
 * Thin paper with a flame at its open end below, so it is brightest there. All
 * of them lean with one wind.
 */
export function drawLanterns(
  { seed, uid, air }: Air & Day,
  all: Lantern[],
): Drawing {
  if (all.length === 0) return null;
  const lean = hash(seed, 3, 760) < 0.5 ? -8 : 8;
  const stops = (list: [number, string, number][]) =>
    list
      .map(
        ([at, color, share]) =>
          `<stop offset="${at}" stop-color="${color}" stop-opacity="${share}"/>`,
      )
      .join("");
  const defs =
    `<linearGradient id="${uid}paper" x1="0" y1="1" x2="0" y2="0">${stops([
      [0, "#fff1c4", 1],
      [0.22, "#ffd682", 1],
      [0.58, "#f99a43", 1],
      [1, "#c65a2a", 1],
    ])}</linearGradient>` +
    // The same with the light of the flame in it, for those far off.
    `<linearGradient id="${uid}small" x1="0" y1="1" x2="0" y2="0">${stops([
      [0, "#fff1c4", 1],
      [0.22, "#ffe6a6", 1],
      [0.42, "#fdbf6c", 1],
      [0.6, "#f9983f", 1],
      [1, "#c65a2a", 1],
    ])}</linearGradient>` +
    `<radialGradient id="${uid}heart">${stops([
      [0, "#fffdf0", 1],
      [0.4, "#fff0b8", 0.7],
      [1, "#ffdf90", 0],
    ])}</radialGradient>` +
    `<radialGradient id="${uid}air">${stops([
      [0, "#ffa04a", 0.5],
      [0.4, "#ff9440", 0.2],
      [1, "#ff8a3c", 0],
    ])}</radialGradient>` +
    // Far off only its light can be seen. Close by there are seams and a flame.
    `<g id="${uid}lantern"><path d="${SHAPE}" fill="url(#${uid}paper)"/><ellipse cy="26" rx="25" ry="27" fill="url(#${uid}heart)"/></g><path id="${uid}outline" d="${SHAPE}"/>` +
    `<g id="${uid}seams"><path d="M-9 48C-11 20 -15 0 -14 -21C-13 -38 -6 -49 0 -50C6 -49 13 -38 14 -21C15 0 11 20 9 48" fill="none" stroke="#a8461c" stroke-opacity=".34" stroke-width="1.6"/><ellipse cy="48" rx="23" ry="4.6" fill="#7a3414"/><ellipse cy="47.4" rx="20" ry="3" fill="#ffe9ae"/><path d="M0 45C-6 41 -5 34 0 25C5 34 6 41 0 45Z" fill="#fffef4"/></g>`;
  const body = all.map(({ x, y, radius, strength, roof }, i) => {
    const turn = lean * (0.6 + 0.8 * hash(i, 8, seed));
    const use = (id: string) => `<use href="#${uid}${id}"/>`;
    const halo = `<circle cy="6" r="98" fill="url(#${uid}air)" fill-opacity="${n(strength)}"/>`;
    // A dim one near us has the colour of the sky over it. To make a group of
    // shapes see-through would take twenty times as long.
    const isNear = radius > 9 || roof;
    const paper = isNear
      ? use("lantern") +
        use("seams") +
        (strength < 1
          ? `<use href="#${uid}outline" fill="${air}" fill-opacity="${n(1 - strength)}"/>`
          : "")
      : `<use href="#${uid}outline" fill="url(#${uid}small)" fill-opacity="${n(strength)}"/>`;
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)}) scale(${n(radius / 50)})">${halo}${paper}</g>`;
  });
  return { defs, body: body.reverse().join("") };
}

/** The light of the one that has just left, along the edge of its roof. */
export function drawRoofLight({ uid }: Air & Day, all: Lantern[]): string {
  return all
    .filter(({ roof }) => roof)
    .map(
      ({ x, radius, roof = 0, strength }) =>
        `<clipPath id="${uid}roof"><path d="M0 ${n(roof)}H1000V${n(roof + 9)}H0Z"/></clipPath><ellipse clip-path="url(#${uid}roof)" cx="${n(x)}" cy="${n(roof)}" rx="${n(1.9 * radius)}" ry="7" fill="url(#${uid}air)" fill-opacity="${n(strength)}"/>`,
    )
    .join("");
}
