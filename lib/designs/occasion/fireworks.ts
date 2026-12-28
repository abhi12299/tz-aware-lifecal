import { hash } from "../land/canvas";
import { n } from "../svg";
import { isFree, type Point } from "./room";
import type { Air, Drawing } from "./sky";

/** One firework as it is in the picture. */
export interface Firework extends Point {
  radius: number;
  /** The colour of its trails, and how bright it is from 0 to 1. */
  color: string;
  strength: number;
}

type Kind = "round" | "double" | "rain";

/** Trails, tips and the ring inside, for each colour. */
const SPARKS: [trails: string, tips: string, inside: string][] = [
  ["#ffc873", "#fff0d2", "#ff8f6b"],
  ["#ff7d70", "#ffd9cc", "#ffd98a"],
  ["#7fe0a0", "#e2fbe8", "#fff0b8"],
  ["#93a9ff", "#e8ecff", "#ff9ed0"],
  ["#f28ad2", "#ffe0f3", "#a8e4ff"],
  ["#6fd3ee", "#def7ff", "#ffd98a"],
];
const GOLD: (typeof SPARKS)[number] = ["#ffc46a", "#ffedc4", "#ffedc4"];

/** The size of each, and where it would best be, from one side to the other. */
const SHOW: [radius: number, across: number][] = [
  [48, 0.6],
  [38, 0.27],
  [33, 0.85],
  [28, 0.45],
  [25, 0.13],
  [23, 0.72],
  [20, 0.36],
  [18, 0.93],
  [17, 0.53],
  [15, 0.2],
];

/** How far the light in the air behind a burst reaches, next to its radius. */
const FLARE = 1.5;
/** How high they go, as a share of the height, and at the height of the show. */
const HIGHEST = 0.53;
const HIGHEST_SHOW = 0.475;
/** More of them than this at a time are a show. */
const MANY = 6;
/** Behind their light a small star without a name cannot be seen anyway. */
const FAINT = 2.1;

export interface Show {
  minute: number;
  count: number;
}

/**
 * Fireworks far beyond the land, the biggest first, each where there is a gap
 * between names, planets and constellations. One that finds none is smaller, or
 * left out.
 */
export function placeFireworks(options: Air & Show): Firework[] {
  const { landmark, height, k, seed, minute, count } = options;
  const taken = {
    ...options.taken,
    stars: options.taken.stars.filter(({ radius }) => radius > FAINT),
  };
  // Others every ten minutes, like a show that goes on.
  const turn = Math.floor(minute / 10);
  const isMirrored = hash(turn, 5, seed + 750) < 0.5;
  const placed: Firework[] = [];
  const highest = count > MANY ? HIGHEST_SHOW : HIGHEST;
  const find = (radius: number, across: number, salt: number) => {
    const glow = radius * FLARE;
    const top = highest * height + glow;
    let best: Point | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 260; i++) {
      const p = {
        x: 70 + 860 * hash(i, salt, seed + 751),
        y: top + (0.67 * height - top) * hash(i, salt, seed + 752),
      };
      // It stands beyond the land, so its lowest trails may sink behind that.
      const land = taken.skyline(p.x - radius, p.x + radius);
      if (p.y + radius * 0.6 > land) continue;
      if (landmark) {
        // But not behind a landmark, nor like a flower on top of a slim one.
        const wide = landmark.to - landmark.from;
        const gap =
          Math.max(landmark.from - p.x, p.x - landmark.to) - 1.06 * radius;
        const isAbove = p.y + 1.3 * radius + 6 * k < land;
        if (wide < 260 && gap < 6 && !(isAbove && wide > 2.4 * radius))
          continue;
      }
      const isApart = placed.every(
        (other) =>
          Math.hypot(p.x - other.x, p.y - other.y) >
          1.08 * (radius + other.radius) + 9,
      );
      if (!isApart) continue;
      const middle = { x: p.x, y: p.y + 0.16 * radius };
      const reach = 1.12 * radius + 1.2;
      if (!isFree(taken, middle, reach, Math.max(reach, glow + 0.16 * radius)))
        continue;
      const cost =
        Math.max(0, land - p.y - 90 * k) / (60 * k) +
        // Over high roofs it would look like a flower on a stem.
        Math.max(0, 0.66 * height - land) / (40 * k) +
        Math.abs(p.x - 1000 * across) / 150;
      if (cost < least) [best, least] = [p, cost];
    }
    return best;
  };
  const scale = Math.min(1, k + 0.08);
  SHOW.slice(0, count).forEach(([size, across], i) => {
    for (const share of [1, 0.78, 0.6]) {
      const radius = size * share * scale;
      if (radius < 8) return;
      const at = find(radius, isMirrored ? 1 - across : across, 11 * turn + i);
      if (!at) continue;
      const [color] = sparksOf(kindOf(i, turn), i, turn);
      const strength = Math.max(0.72, 1 - 0.05 * i);
      placed.push({ ...at, radius, color, strength });
      return;
    }
  });
  return placed;
}

const kindOf = (i: number, turn: number): Kind =>
  (["double", "rain", "round", "double", "round"] as const)[(i + turn) % 5];
const sparksOf = (kind: Kind, i: number, turn: number) =>
  kind === "rain" ? GOLD : SPARKS[(i * 5 + turn) % SPARKS.length];

/** Thin trails that open from the middle and begin to fall. */
function trails(
  { x, y }: Point,
  radius: number,
  {
    count,
    fall,
    from,
    seed,
  }: Record<"count" | "fall" | "from" | "seed", number>,
): { lines: string; tips: Point[] } {
  const tips: Point[] = [];
  const lines = Array.from({ length: count }, (_, i) => {
    const angle = ((i + 0.55 * hash(i, 1, seed)) / count) * 2 * Math.PI;
    const out = radius * (0.7 + 0.3 * hash(i, 2, seed));
    const at = (t: number): Point => ({
      x: x + Math.cos(angle) * out * t,
      y: y + Math.sin(angle) * out * t * 0.9 + radius * fall * t * t,
    });
    const [a, b, c] = [at(from), at((1 + from) / 2 + 0.05), at(1)];
    tips.push(c);
    return `M${n(a.x)} ${n(a.y)}Q${n(b.x)} ${n(b.y)} ${n(c.x)} ${n(c.y)}`;
  });
  return { lines: lines.join(""), tips };
}

function burst(
  { x, y, radius, strength }: Firework,
  kind: Kind,
  [color, tip, inside]: (typeof SPARKS)[number],
  seed: number,
): string {
  const parts: string[] = [];
  const draw = (
    size: number,
    look: Parameters<typeof trails>[2],
    paint: string,
    wide: number,
  ) => {
    const { lines, tips } = trails({ x, y }, size, look);
    parts.push(
      `<path d="${lines}" fill="none" stroke="${paint}" stroke-width="${n(wide)}" stroke-linecap="round" stroke-opacity="${n(0.85 * strength)}"/>`,
    );
    const dots = tips.map(
      (p, i) =>
        `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(wide * (0.8 + 0.4 * hash(i, 3, seed)))}"/>`,
    );
    parts.push(
      `<g fill="${tip}" fill-opacity="${n(strength)}">${dots.join("")}</g>`,
    );
  };
  const thick = 1.05 + radius / 70;
  const count = Math.round(10 + radius / 2.8);
  if (kind === "rain")
    draw(radius, { count, fall: 0.62, from: 0.14, seed }, color, thick);
  else draw(radius, { count, fall: 0.3, from: 0.4, seed }, color, thick);
  if (kind === "double")
    draw(
      radius * 0.5,
      { count: Math.round(count * 0.6), fall: 0.16, from: 0.3, seed: seed + 9 },
      inside,
      thick * 0.85,
    );
  return parts.join("");
}

/** A rocket on its way up from behind the land, with a tail of sparks. */
function rocket(options: Air & Show, all: Firework[]): Point[] {
  const { landmark, taken, k, seed, minute } = options;
  const turn = Math.floor(minute / 10);
  for (let i = 0; i < 60; i++) {
    const x = 90 + 820 * hash(i, 3, seed + turn + 753);
    const land = taken.skyline(x - 8, x + 8);
    const tip = { x, y: land - (52 + 40 * hash(i, 4, seed + turn + 754)) * k };
    const lean = 7 * (hash(i, 5, seed + turn) - 0.5);
    const tail = Array.from({ length: 9 }, (_, j) => ({
      x: x + (lean * j * j) / 40,
      y: tip.y + ((land - tip.y) * j) / 9,
    }));
    if (landmark && x > landmark.from - 14 && x < landmark.to + 14) continue;
    if (all.some((f) => Math.abs(f.x - x) < f.radius + 12)) continue;
    if (tail.every((p) => isFree(taken, p, 2, 5))) return tail;
  }
  return [];
}

export function drawFireworks(options: Air & Show, all: Firework[]): Drawing {
  if (all.length === 0) return null;
  const { seed, uid, minute, count } = options;
  const turn = Math.floor(minute / 10);
  const colors = [...new Set(all.map(({ color }) => color))];
  const tail = count > 3 ? rocket(options, all) : [];
  const [tip, end] = [tail[0], tail.at(-1)];
  const rising = tail.length
    ? `<linearGradient id="${uid}rocket" gradientUnits="userSpaceOnUse" x1="${n(tip.x)}" y1="${n(tip.y)}" x2="${n(end?.x ?? 0)}" y2="${n(end?.y ?? 0)}"><stop offset="0" stop-color="#fff0cf"/><stop offset=".3" stop-color="#ffc070" stop-opacity=".7"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></linearGradient>`
    : "";
  const flares = colors.map(
    (color, i) =>
      `<radialGradient id="${uid}flare${i}"><stop offset="0" stop-color="${color}" stop-opacity=".46"/><stop offset=".45" stop-color="${color}" stop-opacity=".16"/><stop offset=".8" stop-color="${color}" stop-opacity=".035"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
  );
  const bursts = all.map((one, i) => {
    // What it was first in the list decides its kind, so that both stay apart.
    const kind = one.color === GOLD[0] ? "rain" : kindOf(i, turn);
    const sparks =
      kind === "rain"
        ? GOLD
        : (SPARKS.find(([color]) => color === one.color) ?? SPARKS[0]);
    const flare = `<circle cx="${n(one.x)}" cy="${n(one.y)}" r="${n(one.radius * FLARE)}" fill="url(#${uid}flare${colors.indexOf(one.color)})" fill-opacity="${n(one.strength)}"/>`;
    return flare + burst(one, kind, sparks, seed + i);
  });
  const trail = tail.length
    ? `<path d="M${tail.map(({ x, y }) => `${n(x)} ${n(y)}`).join("L")}" fill="none" stroke="url(#${uid}rocket)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${n(tip.x)}" cy="${n(tip.y)}" r="1.9" fill="#fff6e2"/>`
    : "";
  return { defs: flares.join("") + rising, body: trail + bursts.join("") };
}
