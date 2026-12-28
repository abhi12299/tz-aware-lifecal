import { hash } from "../land/canvas";
import { LENS } from "../land/near";
import { type Roof, roof } from "../land/roof";
import { mix, n } from "../svg";
import { type Evening, mirrored } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { doorway, drawGlow, poolOf } from "./rooftop";
import { isFree, type Point, type Taken } from "./room";
import type { Festive, Layer, Scene } from "./scene";

/**
 * Paper kites as they are flown from the roofs of India. The nearest one is on a
 * line from the roof next to ours, where its reel and some more kites are. All
 * of it is drawn as if that roof was on the right, so the wind blows to the left.
 */

/** Sizes in metres. */
const METRES = {
  /** A reel: how long the drum is, its rims across, and the rod with its ends. */
  reel: { drum: 0.2, rim: 0.22, rod: 0.46 },
  /** The kites that lean on the wall, from side to side. */
  spare: 0.7,
} as const;

/** How the second colour is cut. All in halves of the width of a kite. */
const CUTS = {
  half: "M0 -.95L1 -.05L0 .95Z",
  lower: "M-1 -.05H1L0 .95Z",
  foot: "M-.6 .35H.6L0 .95Z",
  front: "M0 -.95L1 -.05L.7 .25L0 -.38L-.7 .25L-1 -.05Z",
  wings: "M1 -.05L.5 -.5V.45ZM-1 -.05L-.5 -.5V.45Z",
  quarters: "M0 -.95L-1 -.05H0ZM0 -.05H1L0 .95Z",
  disc: "M0 -.42C.53 -.42 .53 .36 0 .36C-.53 .36 -.53 -.42 0 -.42Z",
} as const;

interface Paper {
  main: string;
  other: string;
  cut: keyof typeof CUTS;
}

/** One that is in the air: its size and how far off it is, in metres. */
interface Flight {
  wide: number;
  far: number;
  paper: Paper;
}

const PINK = "#d81f68";
const YELLOW = "#f7b718";
const BLUE = "#2456b8";
const RED = "#d92f28";
const VIOLET = "#6c35a0";
const TEAL = "#0f9a94";
const CREAM = "#f6ead2";
const ORANGE = "#ee6a1f";
const GREEN = "#3f9a3a";

const cut = (main: string, other: string, by: Paper["cut"]): Paper => ({
  main,
  other,
  cut: by,
});

/** Few and large ones. No green, or orange and white beside it would be a flag. */
const GRAND: Flight[] = [
  { wide: 0.75, far: 8, paper: cut(PINK, YELLOW, "lower") },
  { wide: 0.7, far: 13, paper: cut(BLUE, YELLOW, "disc") },
  { wide: 0.66, far: 20, paper: cut(RED, CREAM, "front") },
  { wide: 0.64, far: 29, paper: cut(VIOLET, PINK, "half") },
];

/** A sky full of them. */
const MANY: Flight[] = [
  { wide: 0.75, far: 8.5, paper: cut(RED, YELLOW, "front") },
  { wide: 0.7, far: 12, paper: cut(TEAL, PINK, "lower") },
  { wide: 0.68, far: 15, paper: cut(VIOLET, YELLOW, "disc") },
  { wide: 0.64, far: 18, paper: cut(PINK, CREAM, "half") },
  { wide: 0.66, far: 21, paper: cut(BLUE, ORANGE, "foot") },
  { wide: 0.62, far: 24, paper: cut(YELLOW, RED, "wings") },
  { wide: 0.62, far: 27, paper: cut(GREEN, YELLOW, "quarters") },
  { wide: 0.64, far: 30, paper: cut(ORANGE, VIOLET, "lower") },
  { wide: 0.62, far: 33, paper: cut(PINK, BLUE, "front") },
  { wide: 0.62, far: 36, paper: cut(BLUE, CREAM, "half") },
  { wide: 0.62, far: 40, paper: cut(RED, YELLOW, "foot") },
  { wide: 0.62, far: 44, paper: cut(VIOLET, PINK, "lower") },
  { wide: 0.62, far: 48, paper: cut(TEAL, YELLOW, "half") },
];

/** Those that wait at the wall. It is pale, so none of them is. */
const SPARES = [
  cut(BLUE, YELLOW, "disc"),
  cut(PINK, BLUE, "front"),
  cut(RED, YELLOW, "lower"),
];

/** A path that is given in halves of the width, at its size. */
const sized = (path: string, half: number) =>
  path.replace(/-?\.?\d+(\.\d+)?/g, (part) => n(Number(part) * half));

/** From this many metres on a thread is too thin to see. */
const THREAD = 31;

type Tone = (color: string) => string;

/** A kite from the front: paper, the bamboo behind it, and its small fin. */
function paperKite(
  { main, other, cut }: Paper,
  half: number,
  tone: Tone,
  { shade = 0.16, isDarkRight = true } = {},
): string {
  const path = (d: string, look: string) =>
    `<path d="${sized(d, half)}" ${look}/>`;
  const body = "M0 -.95L1 -.05L0 .95L-1 -.05Z";
  const fin = path("M0 .76L.27 1.2H-.27Z", `fill="${tone(other)}"`);
  const papers =
    fin +
    path(body, `fill="${tone(main)}"`) +
    (main === other ? "" : path(CUTS[cut], `fill="${tone(other)}"`));
  // The wind bends it along its spine, so one half has less light.
  const side = isDarkRight ? 1 : -1;
  const dark = path(
    `M0 -.95L${side} -.05L0 .95Z`,
    `fill="#1d1233" fill-opacity="${n(shade)}"`,
  );
  if (half < 7) return papers + dark;
  const cane = `fill="none" stroke="${tone("#5b3b22")}" stroke-opacity=".75" stroke-width="${n(Math.max(0.5, 0.032 * half))}"`;
  return papers + dark + path("M0 -.95V.95M-1 -.05Q0 -1.13 1 -.05", cane);
}

/** The evening as in a mirror if the roof is on the left, with the land in it. */
function facing(evening: Evening): Evening {
  if (!evening.spots.near?.isFlipped) return evening;
  const turned = mirrored(evening);
  const { landmark } = evening.spots;
  const { skyline } = evening.taken;
  return {
    ...turned,
    spots: {
      ...turned.spots,
      landmark: landmark && {
        ...landmark,
        from: 1000 - landmark.to,
        to: 1000 - landmark.from,
      },
    },
    taken: {
      ...turned.taken,
      skyline: (from, to = from) => skyline(1000 - to, 1000 - from),
    },
  };
}

/** One in its place, and the way its line takes down to the one who flies it. */
interface Flying extends Flight, Point {
  half: number;
  line: [from: Point, bend: Point, to: Point] | null;
}

const along = ([a, b, c]: [Point, Point, Point], t: number): Point => ({
  x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * b.x + t * t * c.x,
  y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * b.y + t * t * c.y,
});

/** A line sinks below the straight way, and the wind takes it along a little. */
function lineTo(from: Point, to: Point, sag: number): [Point, Point, Point] {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  return [
    from,
    {
      x: (from.x + to.x) / 2 - 2 * sag * dy,
      y: (from.y + to.y) / 2 + 2 * sag * dx,
    },
    to,
  ];
}

const STEPS = Array.from({ length: 15 }, (_, i) => (i + 1) / 16);

/** Finds a place for each, the nearest first. */
function placeKites(
  evening: Evening,
  { room }: Roof,
  flights: Flight[],
  reels: Point[],
): Flying[] {
  const { taken, spots, k, horizon, seed } = evening;
  const { landmark } = spots;
  const hour = Math.floor(evening.hour);
  const height = horizon / 0.665;
  const top = 0.47 * height;
  // A thin line may cross the dotted way of the Sun, a kite may not.
  const forLines: Taken = { ...taken, lines: [] };
  const placed: Flying[] = [];
  const floorAt = (from: number, to: number) => {
    const land = taken.skyline(Math.max(0, from), Math.min(1000, to));
    return to > room.side - 8 ? Math.min(land, room.top - 6) : land;
  };
  const isLineFree = (line: Flying["line"], own: number) =>
    !line ||
    STEPS.every((t) => {
      const p = along(line, t);
      const isLandmark =
        landmark &&
        p.x > landmark.from - 12 &&
        p.x < landmark.to + 12 &&
        p.y > taken.skyline(p.x - 12, p.x + 12) - 16;
      return (
        !isLandmark &&
        isFree(forLines, p, 0.5) &&
        placed.every(
          (other) =>
            Math.hypot(p.x - other.x, p.y - other.y) >
            1.25 * other.half + (t < 0.2 ? own * 0.4 : 2),
        )
      );
    });
  flights.forEach((flight, i) => {
    const metre = (LENS / flight.far) * k;
    const half = (flight.wide / 2) * metre;
    const reach = 1.2 * half;
    const reel = reels[i];
    const pick = (salt: number) => hash(i * 7 + salt, hour, seed + 741);
    const best = {
      x: 400 + 170 * pick(1),
      y: (0.545 + 0.03 * pick(2)) * height,
    };
    const spots = Array.from({ length: 150 }, (_, j) => {
      const x = 60 + 860 * hash(j, i * 3 + hour, seed + 742);
      const y = top + (horizon - top) * hash(j, i * 3 + hour, seed + 743);
      // The edges count as well, or they would all gather there.
      const near = Math.min(
        300,
        40 + 1.6 * (y - top),
        ...placed.map((p) => Math.hypot(p.x - x, p.y - y) - p.half),
      );
      const cost =
        i === 0
          ? Math.hypot(x - best.x, (y - best.y) * 1.4)
          : -near + 0.25 * Math.abs(x - 480);
      return { x, y, cost };
    }).sort((a, b) => a.cost - b.cost);
    for (const { x, y } of spots) {
      if (
        x < 40 + reach ||
        x > 960 - reach ||
        y - reach < top ||
        y + reach + 14 * k > floorAt(x - reach, x + reach) ||
        !isFree(taken, { x, y }, reach, reach + 16) ||
        placed.some((p) => {
          const gap = Math.hypot(p.x - x, p.y - y);
          return (
            gap < 1.5 * (p.half + half) + 10 ||
            (p.line &&
              STEPS.some((t) => {
                const q = along(p.line as [Point, Point, Point], t);
                return Math.hypot(q.x - x, q.y - y) < reach + 3;
              }))
          );
        })
      )
        continue;
      const lines = reel
        ? [lineTo({ x, y }, reel, 0.07)]
        : flight.far > THREAD
          ? [null]
          : [1.5, 1.1, 0.8, 2].map((slant) => {
              const end = Math.min(985, x + slant * (horizon - y));
              const foot = taken.skyline(end) + 3;
              return lineTo({ x, y }, { x: end, y: foot }, 0.09);
            });
      const line = lines.find((one) => isLineFree(one, half));
      if (line === undefined) continue;
      placed.push({ ...flight, x, y, half, line });
      break;
    }
  });
  return placed;
}

/** One in the air, leaning away from the one who flies it. */
function flying(evening: Evening, kite: Flying, i: number): string {
  const { air, seed } = evening;
  const { x, y, half, far, paper, line } = kite;
  const pick = (salt: number) => hash(i, salt, seed + 744);
  const turn = -(8 + 20 * pick(1));
  // It lies in the wind, so we see it a little shorter than it is.
  const wide = 0.88 + 0.12 * pick(2);
  const lit = 0.35 + 0.6 * lightOn(evening, 0);
  const tone = (color: string) =>
    mix(
      paint(evening, color, y, { lit, open: 1.02 }),
      air,
      Math.min(0.4, far / 260),
    );
  const isDarkRight = evening.spots.lamp.right < 0;
  const face = paperKite(paper, half, tone, { isDarkRight });
  const body = `<g transform="translate(${n(x)} ${n(y)})rotate(${n(turn)})scale(${n(wide)} 1)">${face}</g>`;
  if (!line) return body;
  const [a, b, c] = line;
  const thread = `<path d="M${n(a.x)} ${n(a.y)}Q${n(b.x)} ${n(b.y)} ${n(c.x)} ${n(c.y)}" fill="none" ${
    i === 0
      ? `stroke="${tone("#a01c50")}" stroke-width="1.1" stroke-opacity=".8"`
      : `stroke="url(#${evening.uid}thread)" stroke-width="${n(Math.max(0.5, 1.1 - far / 60))}"`
  }/>`;
  return thread + body;
}

/** The reel on the kerb: a drum with thread between two rims on a rod. */
function drawReel(evening: Evening, { x, y }: Point, metre: number): string {
  const { strength } = evening;
  const { drum, rim, rod } = METRES.reel;
  const tone = (color: string, lit = lightOn(evening, 0)) =>
    mix(
      paint(evening, color, y, { lit }),
      mix(color, "#5a3a26", 0.35),
      0.6 * strength,
    );
  const m = (value: number) => n(value * metre);
  const [d, r] = [drum / 2, rim / 2];
  return (
    `<g transform="translate(${n(x)} ${n(y - r * metre)})rotate(-4)">` +
    `<ellipse cx="0" cy="${m(r)}" rx="${m(rod * 0.42)}" ry="${m(0.035)}" fill="#1a1418" fill-opacity=".4"/>` +
    `<path d="M${m(-rod / 2)} 0H${m(rod / 2)}" stroke="${tone("#c08a4e")}" stroke-width="${m(0.045)}" stroke-linecap="round"/>` +
    `<path d="M${m(-d)} ${m(-r * 0.78)}H${m(d)}V${m(r * 0.78)}H${m(-d)}Z" fill="${tone("#e0286f")}"/>` +
    `<path d="M${m(-d)} ${m(r * 0.2)}H${m(d)}V${m(r * 0.78)}H${m(-d)}Z" fill="#2a0d22" fill-opacity=".28"/>` +
    [-1, 1]
      .map(
        (way) =>
          `<ellipse cx="${m(way * d)}" cy="0" rx="${m(0.035)}" ry="${m(r)}" fill="${tone("#d9a262", 0.8)}"/>`,
      )
      .join("") +
    "</g>"
  );
}

/** Spare kites that lean on the wall of the room, one before the other. */
function drawSpares(evening: Evening, { room }: Roof): string {
  const half = (METRES.spare / 2) * room.metre;
  const { strength } = evening;
  const aside = castOf(evening) * 0.16 * room.metre;
  const foot = room.foot + 0.05 * room.metre - 1.18 * half;
  return SPARES.map((paper, i) => {
    const x = room.from + (0.55 + 0.56 * i) * room.metre;
    const turn = [-9, 5, 13][i % 3];
    const tone = (color: string) =>
      mix(paint(evening, color, foot), mix(color, "#2b1c22", 0.3), strength);
    const at = (dx: number, inside: string) =>
      `<g transform="translate(${n(x + dx)} ${n(foot + i * 0.6)})rotate(${turn})">${inside}</g>`;
    const shadow = `<path d="${sized("M0 -.95L1 -.05L0 .95L-1 -.05Z", half)}" fill="#22303c" fill-opacity="${n(0.24 * (1 - 0.5 * strength))}"/>`;
    return at(aside || 2, shadow) + at(0, paperKite(paper, half, tone));
  }).join("");
}

/** Where the reels lie on the kerb. */
const reelsOn = ({ from, foot, metre }: Roof, at: number[]): Point[] =>
  at.map((across) => ({ x: from + across * metre, y: foot - 0.06 * metre }));

const threadOf = ({ uid }: Evening) =>
  `<linearGradient id="${uid}thread" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#43352f" stop-opacity=".6"/><stop offset=".9" stop-color="#43352f" stop-opacity=".08"/></linearGradient>`;

/** What is in the air, and what is on the roof. */
function drawKites(
  { evening, onNear, altitude, isDry, isDark, isFalling }: Scene,
  flights: Flight[],
  at: number[],
): Layer[] {
  const { near } = evening.spots;
  if (!near) return [];
  const isUp = altitude > -2 && isDry;
  const own = near.near as Roof;
  const reels = reelsOn(own, at);
  const view = facing(evening);
  const kites = isUp ? placeKites(view, own, flights, reels) : [];
  const drawn = kites.map((kite, i) => flying(view, kite, i));
  const turned = (inside: string) =>
    near.isFlipped
      ? `<g transform="matrix(-1 0 0 1 1000 0)">${inside}</g>`
      : inside;
  return [
    {
      defs: threadOf(evening) + (isDark ? poolOf(evening) : ""),
      sky: turned(drawn.slice(at.length).reverse().join("")),
    },
    onNear(
      roof,
      (own, place) =>
        (isDark ? drawGlow(own, place) + doorway(own, place) : "") +
        // Paper does not stay out in the rain.
        (isFalling
          ? ""
          : drawSpares(own, place) +
            reels.map((p) => drawReel(own, p, place.metre)).join("")) +
        drawn.slice(0, at.length).reverse().join(""),
    ),
  ];
}

/** Independence Day of India: a few large kites. */
export const kites: Festive = {
  place: () => roof,
  draw: (scene) => drawKites(scene, GRAND, [4.3]),
};

/** Makar Sankranti: kites from every roof. */
export const kitefest: Festive = {
  place: () => roof,
  draw: (scene) => drawKites(scene, MANY, [4.3]),
};
