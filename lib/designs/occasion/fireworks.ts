import { hash } from "../land/canvas";
import { n } from "../svg";
import { isFree, type Point } from "./room";
import type { Air, Drawing } from "./sky";

type Kind = "round" | "double" | "rain";

/** One firework as it is in the picture. */
export interface Firework extends Point {
  kind: Kind;
  radius: number;
  /** The colour of its trails, and how bright it is from 0 to 1. */
  color: string;
  strength: number;
}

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
  [60, 0.61],
  [39, 0.25],
  [27, 0.86],
  [20, 0.44],
  [47, 0.12],
  [34, 0.75],
  [16, 0.35],
  [24, 0.95],
  [14, 0.53],
  [18, 0.2],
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
  /** Colours of trails to choose from. Without them it is all of them. */
  colors?: string[];
  /**
   * Whether all sparks of one colour are one path. It looks the same, and takes a
   * tenth of the time that a circle for each of them does.
   */
  isJoined?: boolean;
}

/**
 * Fireworks far beyond the land, the biggest first, each where there is a gap
 * between names, planets and constellations. One that finds none is smaller, or
 * left out.
 */
export function placeFireworks(options: Air & Show): Firework[] {
  const { landmark, height, k, seed, minute, count, colors } = options;
  const sparks = colors
    ? SPARKS.filter(([own]) => colors.includes(own))
    : SPARKS;
  const taken = {
    ...options.taken,
    stars: options.taken.stars.filter(({ radius }) => radius > FAINT),
  };
  // Others every ten minutes, like a show that goes on.
  const turn = Math.floor(minute / 10);
  const isMirrored = hash(turn, 5, seed + 750) < 0.5;
  const placed: Firework[] = [];
  const highest = count > MANY ? HIGHEST_SHOW : HIGHEST;
  const horizon = 0.665 * height;
  const isFlatBelow = (x: number, radius: number) =>
    Array.from({ length: 9 }, (_, i) => x + radius * (i / 4 - 1)).some(
      (at) => taken.skyline(at - 2, at + 2) > horizon - 4 * k,
    );
  const find = (radius: number, across: number, salt: number, low: number) => {
    const glow = radius * FLARE;
    const top = highest * height + glow;
    // Each at a height of its own, or they would stand in a row like beads.
    const want = (radius + 20 + 150 * hash(salt, 7, seed + 753)) * k;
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
      // Water and fields would cut it off in a straight line.
      if (p.y + low > horizon && isFlatBelow(p.x, radius)) continue;
      if (landmark) {
        // But not behind a landmark, nor like a flower on top of a slim one.
        const wide = landmark.to - landmark.from;
        const gap =
          Math.max(landmark.from - p.x, p.x - landmark.to) - 1.06 * radius;
        const isAbove = p.y + 1.3 * radius + 6 * k < land;
        if (wide < 260 && gap < 20 && !(isAbove && wide > 2.4 * radius))
          continue;
      }
      const isApart = placed.every(
        (other) =>
          Math.hypot(p.x - other.x, p.y - other.y) >
          0.8 * (radius + other.radius),
      );
      if (!isApart) continue;
      const middle = { x: p.x, y: p.y + 0.16 * radius };
      const reach = 1.12 * radius + 1.2;
      if (!isFree(taken, middle, reach, Math.max(reach, glow + 0.16 * radius)))
        continue;
      const cost =
        Math.abs(land - p.y - want) / (60 * k) +
        // Over high roofs it would look like a flower on a stem.
        Math.max(0, 0.66 * height - land) / (40 * k) +
        Math.abs(p.x - 1000 * across) / 150;
      if (cost < least) [best, least] = [p, cost];
    }
    return best;
  };
  const scale = Math.min(1, k + 0.08);
  const show = SHOW.slice(0, count).sort(([a], [b]) => b - a);
  show.forEach(([size, across], i) => {
    for (const share of [1, 0.78, 0.6]) {
      const radius = size * share * scale;
      if (radius < 8) return;
      const kind = kindOf(i, turn);
      // How far down its trails and their ends reach.
      const low = radius * (kind === "rain" ? 1.52 : 1.24) + 3;
      const side = isMirrored ? 1 - across : across;
      const at = find(radius, side, 11 * turn + i, low);
      if (!at) continue;
      const [color] =
        kind === "rain" ? GOLD : sparks[(i * 5 + turn) % sparks.length];
      const strength = Math.max(0.72, 1 - 0.05 * i);
      placed.push({ ...at, kind, radius, color, strength });
      return;
    }
  });
  return placed;
}

const kindOf = (i: number, turn: number): Kind =>
  (["double", "rain", "round", "double", "round"] as const)[(i + turn) % 5];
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

type Spark = Point & { size: number };

const circles = (sparks: Spark[]) =>
  sparks
    .map(
      ({ x, y, size }) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(size)}"/>`,
    )
    .join("");

/** The same circles as one path. */
function joined(sparks: Spark[]): string {
  const line = sparks.map(({ x, y, size }) => {
    const r = n(size);
    const half = `${r} ${r} 0 1 1`;
    return `M${n(x + size)} ${n(y)}A${half} ${n(x - size)} ${n(y)}A${half} ${n(x + size)} ${n(y)}Z`;
  });
  return `<path d="${line.join("")}"/>`;
}

function burst(
  { x, y, radius, kind, color, strength }: Firework,
  seed: number,
  trail: string,
  dots: typeof circles,
): string {
  const [, tip, inside] = SPARKS.find(([own]) => own === color) ?? GOLD;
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
    const ends = tips.map((p, i) => ({
      ...p,
      size: wide * (0.8 + 0.4 * hash(i, 3, seed)),
    }));
    parts.push(
      `<g fill="${tip}" fill-opacity="${n(strength)}">${dots(ends)}</g>`,
    );
  };
  const thick = 1.05 + radius / 75;
  const count = Math.round(12 + radius / 2.4);
  const outer = `url(#${trail})`;
  if (kind === "rain")
    draw(radius, { count, fall: 0.62, from: 0.1, seed }, outer, thick);
  else draw(radius, { count, fall: 0.3, from: 0.24, seed }, outer, thick);
  if (kind === "double")
    draw(
      radius * 0.5,
      { count: Math.round(count * 0.6), fall: 0.16, from: 0.3, seed: seed + 9 },
      inside,
      thick * 0.85,
    );
  // Loose sparks between the trails, some of them farther out.
  const loose = Array.from({ length: Math.round(radius / 2.6) }, (_, i) => {
    const angle = 2 * Math.PI * hash(i, 11, seed);
    const out = radius * (0.45 + 0.62 * hash(i, 12, seed));
    const [dx, dy] = [Math.cos(angle) * out, Math.sin(angle) * out * 0.9];
    const down = radius * 0.24;
    return {
      x: x + dx,
      y: y + dy + down,
      size: thick * (0.3 + 0.35 * hash(i, 13, seed)),
    };
  });
  parts.push(
    `<g fill="${color}" fill-opacity="${n(0.8 * strength)}">${dots(loose)}</g>`,
  );
  return parts.join("");
}

export function drawFireworks(options: Air & Show, all: Firework[]): Drawing {
  if (all.length === 0) return null;
  const { seed, uid, isJoined } = options;
  const drawn = all.map((one, i) => {
    const { x, y, radius, kind, color, strength } = one;
    const [flare, trail] = [`${uid}flare${i}`, `${uid}trail${i}`];
    // Trails are brightest at their ends. Only golden rain has a bright heart.
    const [heart, end] = kind === "rain" ? [1, 0.4] : [0.12, 1];
    const defs =
      `<radialGradient id="${flare}"><stop offset="0" stop-color="${color}" stop-opacity=".46"/><stop offset=".45" stop-color="${color}" stop-opacity=".16"/><stop offset=".8" stop-color="${color}" stop-opacity=".035"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="${trail}" gradientUnits="userSpaceOnUse" cx="${n(x)}" cy="${n(y + 0.1 * radius)}" r="${n(radius)}"><stop offset=".1" stop-color="${color}" stop-opacity="${heart}"/><stop offset=".85" stop-color="${color}" stop-opacity="${end}"/></radialGradient>`;
    const body = `<circle cx="${n(x)}" cy="${n(y)}" r="${n(radius * FLARE)}" fill="url(#${flare})" fill-opacity="${n(strength)}"/>`;
    return {
      defs,
      body: body + burst(one, seed + i, trail, isJoined ? joined : circles),
    };
  });
  return {
    defs: drawn.map(({ defs }) => defs).join(""),
    body: drawn.map(({ body }) => body).join(""),
  };
}
