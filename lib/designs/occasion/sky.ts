import { hash } from "../land/canvas";
import type { Spots } from "../land/spots";
import { mix, n, WIDTH } from "../svg";
import { isFree, type Point, type Taken } from "./room";

/** The part of the sky these may use, just above the roofs. */
interface Air {
  taken: Taken;
  landmark: Spots["landmark"];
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

interface Flying {
  at: [dx: number, dy: number];
  /** Half its size, with some room. */
  reach: number;
}

/**
 * A place for things that fly close together, just above the roofs. It is
 * another one each hour, not close by the Sun and not over the highest roofs.
 */
function findPlace(
  { taken, height, k, seed }: Air,
  things: Flying[],
  { sunX, hour }: { sunX: number; hour: number },
  isFine: (at: Point) => boolean = () => true,
): Point | null {
  const top = TOP * height;
  let best: Point | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 240; i++) {
    const at = {
      x: 170 + 660 * hash(i, Math.floor(hour), seed + 741),
      y: top + 0.1 * height * hash(i, Math.floor(hour), seed + 742),
    };
    const isClear = things.every(({ at: [dx, dy], reach }) => {
      const p = { x: at.x + dx, y: at.y + dy };
      return (
        p.x > 60 &&
        p.x < WIDTH - 60 &&
        p.y - reach > top &&
        p.y + reach + 10 * k < taken.skyline(p.x - reach, p.x + reach) &&
        isFree(taken, p, reach)
      );
    });
    if (!isClear || !isFine(at)) continue;
    const cost =
      Math.max(0, 300 - Math.abs(at.x - sunX)) / 100 +
      Math.max(0, 90 * k - (taken.skyline(at.x) - at.y)) / (50 * k) +
      Math.abs(at.x - 500) / 700;
    if (cost < least) [best, least] = [at, cost];
  }
  return best;
}

interface Day {
  sunX: number;
  hour: number;
}
type Drawing = { defs: string; body: string } | null;

/**
 * Three kites far off over the roofs, all leaning with one wind. If there is no
 * place that is clear for all of them there are fewer.
 */
export function drawKites(options: Air & Day): Drawing {
  const { taken, landmark, k, seed, sunX, uid } = options;
  const isFlipped = hash(seed, 3, 740) < 0.5;
  const way = isFlipped ? -1 : 1;
  const spread = Math.min(1, k + 0.1);
  const all = KITES.map(
    ({ at: [dx, dy], wide }): Flying => ({
      at: [dx * way * spread, dy * k],
      reach: wide * 0.75,
    }),
  );
  /** Its string sinks away from the wind, and is lost before it gets down. */
  const string = ({ x, y }: Point): [Point, Point, Point] => [
    { x, y: y + KITES[0].wide * 0.1 },
    { x: x - way * 14, y: y + 40 * k },
    { x: x - way * 62, y: y + 62 * k },
  ];
  /** Or it would look tied to the top of a landmark. */
  const isOverLandmark = ({ x, y }: Point) =>
    !!landmark &&
    x > landmark.from - 14 &&
    x < landmark.to + 14 &&
    y + 26 * k > taken.skyline(x - 14, x + 14);
  const isStringFree = (at: Point) => {
    const [a, b, c] = string(at);
    return Array.from({ length: 24 }, (_, i) => (i + 1) / 24).every((t) => {
      const x = (1 - t) ** 2 * a.x + 2 * t * (1 - t) * b.x + t * t * c.x;
      const y = (1 - t) ** 2 * a.y + 2 * t * (1 - t) * b.y + t * t * c.y;
      return isFree(taken, { x, y }, 1) && !isOverLandmark({ x, y });
    });
  };
  for (const count of [3, 2, 1]) {
    const some = all.slice(0, count);
    const best = findPlace(options, some, options, isStringFree);
    if (!best) continue;
    const [a, b, c] = string(best);
    const own = { ...options, isFlipped, isSunRight: sunX > 500 };
    const kites = some.map(({ at: [dx, dy] }, i) =>
      kite({ x: best.x + dx, y: best.y + dy }, KITES[i], own),
    );
    return {
      defs: `<linearGradient id="${uid}thread" gradientUnits="userSpaceOnUse" x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(c.x)}" y2="${n(c.y)}"><stop offset="0" stop-color="#43352f" stop-opacity=".5"/><stop offset="1" stop-color="#43352f" stop-opacity="0"/></linearGradient>`,
      body: `<path d="M${n(a.x)} ${n(a.y)}Q${n(b.x)} ${n(b.y)} ${n(c.x)} ${n(c.y)}" fill="none" stroke="url(#${uid}thread)" stroke-width=".8"/>${kites.reverse().join("")}`,
    };
  }
  return null;
}

/** Where each balloon is next to the first, how wide, and its colour. */
const BALLOONS: { at: [number, number]; wide: number; color: string }[] = [
  { at: [0, 0], wide: 15, color: "#cf4636" },
  { at: [-26, -17], wide: 13.5, color: "#e2a62c" },
  { at: [22, -25], wide: 13, color: "#2f8f9a" },
  { at: [-7, -46], wide: 11.5, color: "#c04f86" },
  { at: [42, -54], wide: 10.5, color: "#e9d9b4" },
  { at: [-40, -60], wide: 10, color: "#5a7fc0" },
  { at: [14, -76], wide: 9, color: "#dd7a3a" },
];

/** A few balloons that got away, smaller the higher they are. */
export function drawBalloons(options: Air & Day): Drawing {
  const { k, air, sunX, uid } = options;
  const all = BALLOONS.map(
    ({ at: [dx, dy], wide }): Flying => ({ at: [dx, dy * k], reach: wide }),
  );
  for (const count of [7, 5, 3]) {
    const best = findPlace(options, all.slice(0, count), options);
    if (!best) continue;
    const balloons = BALLOONS.slice(0, count).map(({ at, wide, color }, i) => {
      const [x, y] = [best.x + at[0], best.y + at[1] * k];
      const w = wide / 2;
      const paint = mix(color, air, 0.1 + 0.035 * i);
      const shine = `<ellipse cx="${n(w * 0.32 * (sunX > x ? 1 : -1))}" cy="${n(-w * 0.45)}" rx="${n(w * 0.26)}" ry="${n(w * 0.36)}" fill="#fff" fill-opacity=".4"/>`;
      return `<g transform="translate(${n(x)} ${n(y)})"><path d="M0 ${n(w * 1.3)}q${n(w * 0.5)} ${n(w * 0.8)} 0 ${n(w * 1.6)}" fill="none" stroke="#43352f" stroke-width=".5" stroke-opacity=".45"/><path d="M0 ${n(w * 1.36)}C${n(-w * 0.7)} ${n(w * 0.75)} ${n(-w)} ${n(w * 0.3)} ${n(-w)} ${n(-w * 0.1)}A${n(w)} ${n(w * 1.08)} 0 0 1 ${n(w)} ${n(-w * 0.1)}C${n(w)} ${n(w * 0.3)} ${n(w * 0.7)} ${n(w * 0.75)} 0 ${n(w * 1.36)}Z" fill="${paint}"/><path d="M0 ${n(w * 1.36)}C${n(-w * 0.7)} ${n(w * 0.75)} ${n(-w)} ${n(w * 0.3)} ${n(-w)} ${n(-w * 0.1)}A${n(w)} ${n(w * 1.08)} 0 0 1 ${n(w)} ${n(-w * 0.1)}C${n(w)} ${n(w * 0.3)} ${n(w * 0.7)} ${n(w * 0.75)} 0 ${n(w * 1.36)}Z" fill="url(#${uid}round)"/>${shine}</g>`;
    });
    return {
      defs: `<radialGradient id="${uid}round" cx="${sunX > 500 ? ".66" : ".34"}" cy=".3" r=".85"><stop offset=".35" stop-color="#1b1430" stop-opacity="0"/><stop offset="1" stop-color="#1b1430" stop-opacity=".34"/></radialGradient>`,
      body: balloons.reverse().join(""),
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
  return `<path d="${lines.join("")}" fill="none" stroke="${colors[0]}" stroke-width="1.05" stroke-linecap="round" stroke-opacity="${n(0.62 * strength)}"/><g fill="${colors[1]}" fill-opacity="${n(0.9 * strength)}">${tips.join("")}</g>`;
}

/** How far the light in the air behind a burst reaches, next to its radius. */
const FLARE = 1.4;
/** Fireworks may go a little higher than what people hang up. */
const HIGHEST = 0.53;

/** Trails and tips of each kind of firework. */
const SPARKS: [string, string][] = [
  ["#ffd394", "#fff0d2"],
  ["#f08a7c", "#ffd3c4"],
  ["#8fd6a4", "#dcf7e0"],
  ["#a9b8ff", "#e6eaff"],
  ["#e79ad0", "#fbdcf0"],
];
/** The size of each, and where it would best be, from one side to the other. */
const SHOW: [radius: number, across: number][] = [
  [36, 0.6],
  [27, 0.28],
  [23, 0.84],
  [18, 0.46],
  [15, 0.14],
  [14, 0.7],
];

/**
 * Fireworks far beyond the land, the biggest first, each where there is a gap
 * between the stars. One that finds none is smaller, or left out.
 */
export function drawFireworks(
  options: Air & { minute: number; count: number },
): Drawing {
  const { taken, landmark, height, k, seed, uid, minute, count } = options;
  // Others every ten minutes, like a show that goes on.
  const turn = Math.floor(minute / 10);
  const isMirrored = hash(turn, 5, seed + 750) < 0.5;
  const placed: (Point & { radius: number; kind: number })[] = [];
  const find = (radius: number, across: number, salt: number) => {
    const glow = radius * FLARE;
    const top = HIGHEST * height + glow;
    let best: Point | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 260; i++) {
      const p = {
        x: 80 + 840 * hash(i, salt, seed + 751),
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
          1.15 * (radius + other.radius),
      );
      if (!isApart) continue;
      const middle = { x: p.x, y: p.y + 0.16 * radius };
      const reach = 1.12 * radius + 1.2;
      if (!isFree(taken, middle, reach, Math.max(reach, glow + 0.16 * radius)))
        continue;
      const cost =
        Math.max(0, land - p.y - 60 * k) / (45 * k) +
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
      const at = find(radius, isMirrored ? 1 - across : across, 7 * turn + i);
      if (!at) continue;
      placed.push({ ...at, radius, kind: (i + turn) % SPARKS.length });
      return;
    }
  });
  if (placed.length === 0) return null;
  const kinds = [...new Set(placed.map(({ kind }) => kind))];
  return {
    defs: kinds
      .map((kind) => {
        const [color] = SPARKS[kind];
        return `<radialGradient id="${uid}flare${kind}"><stop offset="0" stop-color="${color}" stop-opacity=".34"/><stop offset=".5" stop-color="${color}" stop-opacity=".1"/><stop offset=".8" stop-color="${color}" stop-opacity=".022"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
      })
      .join(""),
    body: placed
      .map(({ x, y, radius, kind }, i) => {
        const strength = Math.max(0.6, 1 - 0.09 * i);
        const trails = Math.round(9 + radius / 3.2);
        const flare = `<circle cx="${n(x)}" cy="${n(y)}" r="${n(radius * FLARE)}" fill="url(#${uid}flare${kind})"/>`;
        return (
          flare +
          burst({ x, y }, radius, trails, strength, seed + i, SPARKS[kind])
        );
      })
      .join(""),
  };
}
