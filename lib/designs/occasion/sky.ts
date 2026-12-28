import { hash } from "../land/canvas";
import type { Spots } from "../land/spots";
import { mix, n, WIDTH } from "../svg";
import { isFree, type Point, type Taken } from "./room";

/** The part of the sky these may use, just above the roofs. */
export interface Air {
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

export interface Day {
  sunX: number;
  hour: number;
}
export type Drawing = { defs: string; body: string } | null;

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
