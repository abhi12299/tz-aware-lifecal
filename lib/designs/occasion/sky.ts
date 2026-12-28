import { hash } from "../land/canvas";
import { mix, n, WIDTH } from "../svg";
import { isFree, type Point, type Taken } from "./room";

/** The part of the sky these may use, just above the roofs. */
interface Air {
  taken: Taken;
  height: number;
  /** Units of height for one unit of the design. */
  k: number;
  /** The colour of the sky just above the land. */
  air: string;
  seed: number;
  uid: string;
}

const TOP = 0.55;

/** Two papers for each kite, and where it flies next to the first. */
const KITES: {
  at: [number, number];
  wide: number;
  turn: number;
  far: number;
  paper: [string, string];
}[] = [
  { at: [0, 0], wide: 17, turn: 17, far: 0.1, paper: ["#7d3560", "#e0a43a"] },
  {
    at: [-86, -31],
    wide: 12.5,
    turn: 9,
    far: 0.26,
    paper: ["#b8432f", "#c9573d"],
  },
  {
    at: [58, -52],
    wide: 10,
    turn: 24,
    far: 0.38,
    paper: ["#dca036", "#c98a2a"],
  },
];

/** One paper kite, square to the wind, with its bow and its small tail. */
function kite(
  { x, y }: Point,
  { wide, turn, far, paper }: (typeof KITES)[number],
  {
    air,
    isFlipped,
    isSunRight,
  }: Air & { isFlipped: boolean; isSunRight: boolean },
): string {
  const w = wide / 2;
  const tone = (color: string, isShaded: boolean) =>
    mix(isShaded ? mix(color, "#2a2036", 0.24) : color, air, far);
  const half = (way: number, color: string) =>
    `<path d="M0 ${n(-w * 1.04)}Q${n(w * way * 0.62)} ${n(-w * 0.62)} ${n(w * way)} ${n(-w * 0.1)}Q${n(w * way * 0.42)} ${n(w * 0.42)} 0 ${n(w * 1.02)}Z" fill="${tone(color, way > 0 !== isSunRight)}"/>`;
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${isFlipped ? -turn : turn})">${half(-1, paper[0])}${half(1, paper[1])}<path d="M0 ${n(w * 0.94)}L${n(-w * 0.26)} ${n(w * 1.36)}L${n(w * 0.26)} ${n(w * 1.36)}Z" fill="${tone(paper[0], false)}"/><path d="M${n(-w)} ${n(-w * 0.1)}Q0 ${n(-w * 0.86)} ${n(w)} ${n(-w * 0.1)}M0 ${n(-w)}V${n(w)}" fill="none" stroke="${mix("#4a3226", air, far)}" stroke-width=".55" stroke-opacity=".6"/></g>`;
}

/**
 * Three kites far off over the roofs, all leaning with one wind. They stand
 * somewhere else each hour, and only where they are clear of the Sun, its way
 * across the sky and the land. If there is no such place there are fewer.
 */
export function drawKites(
  options: Air & { sunX: number; hour: number },
): { defs: string; body: string } | null {
  const { taken, height, k, seed, hour, sunX, uid } = options;
  const isFlipped = hash(seed, 3, 740) < 0.5;
  const way = isFlipped ? -1 : 1;
  const isSunRight = sunX > 500;
  const [top, spread] = [TOP * height, Math.min(1, k + 0.1)];
  const place = ({ x, y }: Point, i: number): Point => ({
    x: x + KITES[i].at[0] * way * spread,
    y: y + KITES[i].at[1] * k,
  });
  const isClear = (p: Point, reach: number) =>
    p.x > 60 &&
    p.x < WIDTH - 60 &&
    p.y - reach > top &&
    p.y + reach + 10 * k < taken.skyline(p.x - reach, p.x + reach) &&
    isFree(taken, p, reach);
  /** Its string sinks away from the wind, and is lost before it gets down. */
  const string = ({ x, y }: Point): [Point, Point, Point] => [
    { x, y: y + KITES[0].wide * 0.1 },
    { x: x - way * 14, y: y + 40 * k },
    { x: x - way * 62, y: y + 62 * k },
  ];
  const alongString = ([a, b, c]: [Point, Point, Point]) =>
    Array.from({ length: 24 }, (_, i) => (i + 1) / 24).map((t) => ({
      x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * b.x + t * t * c.x,
      y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * b.y + t * t * c.y,
    }));
  for (const count of [3, 2, 1]) {
    let best: Point | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 240; i++) {
      const at = {
        x: 170 + 660 * hash(i, Math.floor(hour), seed + 741),
        y: top + 0.1 * height * hash(i, Math.floor(hour), seed + 742),
      };
      const all = KITES.slice(0, count).map((_, j) => place(at, j));
      if (!all.every((p, j) => isClear(p, KITES[j].wide * 0.75))) continue;
      if (!alongString(string(at)).every((p) => isFree(taken, p, 1))) continue;
      // Not close by the Sun, and not over the highest roofs.
      const cost =
        Math.max(0, 300 - Math.abs(at.x - sunX)) / 100 +
        Math.max(0, 90 * k - (taken.skyline(at.x) - at.y)) / (50 * k) +
        Math.abs(at.x - 500) / 700;
      if (cost < least) [best, least] = [at, cost];
    }
    if (!best) continue;
    const [a, b, c] = string(best);
    const own = { ...options, isFlipped, isSunRight };
    return {
      defs: `<linearGradient id="${uid}thread" gradientUnits="userSpaceOnUse" x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(c.x)}" y2="${n(c.y)}"><stop offset="0" stop-color="#43352f" stop-opacity=".5"/><stop offset="1" stop-color="#43352f" stop-opacity="0"/></linearGradient>`,
      body: `<path d="M${n(a.x)} ${n(a.y)}Q${n(b.x)} ${n(b.y)} ${n(c.x)} ${n(c.y)}" fill="none" stroke="url(#${uid}thread)" stroke-width=".8"/>${KITES.slice(
        0,
        count,
      )
        .map((one, i) => kite(place(best as Point, i), one, own))
        .reverse()
        .join("")}`,
    };
  }
  return null;
}

/** One burst as thin trails that open and begin to fall. */
function burst(
  { x, y }: Point,
  radius: number,
  count: number,
  strength: number,
  seed: number,
  colors: [string, string],
): string {
  const lines: string[] = [];
  const tips: string[] = [];
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.55 * hash(i, 1, seed)) / count) * 2 * Math.PI;
    const out = radius * (0.66 + 0.34 * hash(i, 2, seed));
    const at = (t: number): Point => ({
      x: x + Math.cos(angle) * out * t,
      y: y + Math.sin(angle) * out * t * 0.9 + radius * 0.36 * t * t,
    });
    const [a, b, c] = [at(0.3), at(0.72), at(1)];
    lines.push(`M${n(a.x)} ${n(a.y)}Q${n(b.x)} ${n(b.y)} ${n(c.x)} ${n(c.y)}`);
    tips.push(
      `<circle cx="${n(c.x)}" cy="${n(c.y)}" r="${n(0.8 + 0.4 * hash(i, 3, seed))}"/>`,
    );
  }
  return `<path d="${lines.join("")}" fill="none" stroke="${colors[0]}" stroke-width=".95" stroke-linecap="round" stroke-opacity="${n(0.5 * strength)}"/><g fill="${colors[1]}" fill-opacity="${n(0.9 * strength)}">${tips.join("")}</g>`;
}

/** How far the light in the air behind a burst reaches, next to its radius. */
const FLARE = 1.4;

/**
 * One gold firework far beyond the land and a dim echo of it, where there is a
 * gap between the stars. Too full a sky, and there is none.
 */
export function drawFireworks(
  options: Air & { minute: number },
): { defs: string; body: string } | null {
  const { taken, height, k, seed, uid, minute } = options;
  const turn = Math.floor(minute / 10);
  const find = (radius: number, salt: number, main: Point | null) => {
    // The trails open upward a little less far than they fall.
    const glow = radius * (main ? 1 : FLARE);
    const top = TOP * height + glow;
    let best: Point | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 500; i++) {
      const p = {
        x: 110 + 780 * hash(i, salt, seed + 751),
        y: top + (0.67 * height - top) * hash(i, salt, seed + 752),
      };
      // It stands beyond the land, so its lowest trails may sink behind that.
      const land = taken.skyline(p.x - radius, p.x + radius);
      if (p.y + radius * 0.6 > land) continue;
      const apart = main ? Math.abs(p.x - main.x) : 200;
      if (apart < 90) continue;
      const middle = { x: p.x, y: p.y + 0.16 * radius };
      const reach = 1.12 * radius + 1.2;
      if (!isFree(taken, middle, reach, Math.max(reach, glow + 0.16 * radius)))
        continue;
      const cost =
        (land - p.y) / (45 * k) +
        // Over high roofs it would look like a flower on a stem.
        Math.max(0, 0.66 * height - land) / (32 * k) +
        Math.max(0, 130 - Math.abs(p.x - 500)) / 90 +
        (main ? apart / 300 : 0);
      if (cost < least) [best, least] = [p, cost];
    }
    return best;
  };
  const scale = Math.min(1, k + 0.08);
  for (const radius of [29, 25, 21, 17].map((size) => size * scale)) {
    const main = find(radius, turn, null);
    if (!main) continue;
    const small = 13 * scale;
    const echo = find(small, turn + 7, main);
    const gold: [string, string] = ["#ffd394", "#fff0d2"];
    const rose: [string, string] = ["#e9a08c", "#f4c4b0"];
    return {
      defs: `<radialGradient id="${uid}flare"><stop offset="0" stop-color="#ffdca0" stop-opacity=".3"/><stop offset=".5" stop-color="#ffc98a" stop-opacity=".1"/><stop offset="1" stop-color="#ffc98a" stop-opacity="0"/></radialGradient>`,
      body: `<circle cx="${n(main.x)}" cy="${n(main.y)}" r="${n(radius * FLARE)}" fill="url(#${uid}flare)"/>${burst(main, radius, 15, 1, seed + 1, gold)}${echo ? burst(echo, small, 10, 0.5, seed + 2, rose) : ""}`,
    };
  }
  return null;
}
