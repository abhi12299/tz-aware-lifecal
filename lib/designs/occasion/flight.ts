import { hash } from "../land/canvas";
import { LENS } from "../land/near";
import type { Roof } from "../land/roof";
import { mix, n } from "../svg";
import { drawKite, type Paper } from "./kite";
import { type Evening, mirrored } from "./lights";
import { lightOn, paint } from "./paint";
import { isFree, type Point } from "./room";

/**
 * Kites in the air and the lines that hold them. All of it is drawn as if the
 * roof next to ours was on the right, so the wind always blows to the left.
 */

/** One that is in the air: its size and how far off it is, in metres. */
export interface Flight {
  wide: number;
  far: number;
  paper: Paper;
}

/** From a kite down to the one who flies it, with the point that bends it. */
export type Line = [from: Point, bend: Point, to: Point];

/** One in its place. */
export interface Flying extends Flight, Point {
  /** Its number in the list, as one without room is left out. */
  i: number;
  half: number;
  line: Line | null;
  /** Whether the other end of its line is on a roof that can be seen. */
  isHeld: boolean;
}

/** From this many metres on a thread is too thin to see. */
const THREAD = 31;

/** The evening as in a mirror if the roof is on the left, with the land in it. */
export function facing(all: Evening): Evening {
  // What is below the horizon is in nobody's way, and that is half of a day.
  const lines = all.taken.lines.filter(
    ([a, b]) => Math.min(a.y, b.y) < all.horizon,
  );
  const evening = { ...all, taken: { ...all.taken, lines } };
  if (!evening.spots.near?.isFlipped) return evening;
  const turned = mirrored(evening);
  const { landmark, houses } = evening.spots;
  const { skyline } = evening.taken;
  const turn = <T extends { from: number; to: number }>(one: T): T => ({
    ...one,
    from: 1000 - one.to,
    to: 1000 - one.from,
  });
  return {
    ...turned,
    spots: {
      ...turned.spots,
      landmark: landmark && turn(landmark),
      houses: houses.map((house) => ({
        ...turn(house),
        left: 1000 - house.right,
        right: 1000 - house.left,
      })),
    },
    taken: {
      ...turned.taken,
      skyline: (from, to = from) => skyline(1000 - to, 1000 - from),
    },
  };
}

/** A place on a line, after a share of its way down. */
export const along = ([a, b, c]: Line, t: number): Point => ({
  x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * b.x + t * t * c.x,
  y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * b.y + t * t * c.y,
});

/** A line sinks below the straight way, and the wind takes it along a little. */
export function lineTo(from: Point, to: Point, most: number): Line {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  // A steep one has less to sink, or it would leave the kite straight down.
  const sag = most * Math.min(1, Math.abs(dx) / Math.abs(dy || 1));
  return [
    from,
    {
      x: (from.x + to.x) / 2 - 2 * sag * dy,
      y: (from.y + to.y) / 2 + 2 * sag * dx,
    },
    to,
  ];
}

export const pathOf = ([a, b, c]: Line) =>
  `M${n(a.x)} ${n(a.y)}Q${n(b.x)} ${n(b.y)} ${n(c.x)} ${n(c.y)}`;

const STEPS = Array.from({ length: 23 }, (_, i) => (i + 1) / 24);

/** Whether something there would stand before the landmark, or seem tied to it. */
export function isAtLandmark(
  { spots: { landmark }, taken }: Evening,
  { x, y }: Point,
  reach: number,
): boolean {
  return (
    !!landmark &&
    x > landmark.from - reach &&
    x < landmark.to + reach &&
    y > taken.skyline(x - reach, x + reach) - reach - 4
  );
}

/** Whether something there would hang into the words below the land. */
export function isInWords({ spots }: Evening, p: Point, reach: number) {
  const words = spots.near?.near.words;
  return (
    !!words &&
    Math.abs(p.x - 500) < words.right - 500 + reach + 8 &&
    p.y > words.top - reach - 10
  );
}

/** Whether a line keeps clear of names, discs, stars, the landmark and kites. */
export function isLineFree(
  evening: Evening,
  line: Line,
  kites: (Point & { half: number })[],
): boolean {
  // It is so thin that it may cross the dotted way of the Sun or Moon.
  const taken = { ...evening.taken, lines: [] };
  return STEPS.every((t) => {
    const p = along(line, t);
    return (
      !isAtLandmark(evening, p, 12) &&
      !isInWords(evening, p, 4) &&
      isFree(taken, p, 0.5) &&
      kites.every((kite) => gapOf(p, kite) > 1.25 * kite.half + 2)
    );
  });
}

export const gapOf = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Whether a kite there would cover a line that is there already. */
export const isOnLine = (line: Line | null, p: Point, reach: number) =>
  !!line && STEPS.some((t) => gapOf(along(line, t), p) < reach);

/** Places on the roofs in sight that a line can come from. */
export function roofsOf({ spots: { houses }, taken, k }: Evening): Point[] {
  return houses.flatMap(({ left, right, top }) => {
    const x = (left + right) / 2;
    if (x < 16 || x > 984) return [];
    const y = taken.skyline(x);
    // What is on another house, or behind one, is not its own roof.
    return Math.abs(y - top) < 14 * k ? [{ x, y: y + 3 }] : [];
  });
}

/**
 * Ways for a line down from there: to roofs that no other line comes from, or
 * else toward somebody out of sight.
 */
export function waysDown(
  { horizon, taken }: Evening,
  from: Point,
  roofs: Point[],
  used: Point[],
): { line: Line; isHeld: boolean }[] {
  const drop = horizon - from.y;
  const off = (to: Point) => Math.abs(to.x - from.x - 1.3 * drop);
  const isNew = (x: number, gap: number) =>
    used.every((end) => Math.abs(end.x - x) >= gap);
  const held = roofs
    .filter(
      ({ x }) =>
        x > from.x + 0.75 * drop && x < from.x + 2.9 * drop && isNew(x, 34),
    )
    .sort((a, b) => off(a) - off(b))
    .slice(0, 4);
  const lost = [1.4, 1.8, 1.1, 0.8, 0.55]
    .map((slant) => from.x + slant * drop)
    .filter((x) => x < 985 && isNew(x, 60))
    .map((x) => ({ x, y: taken.skyline(x) }));
  return [
    ...held.map((to) => ({ line: lineTo(from, to, 0.09), isHeld: true })),
    ...lost.map((to) => ({ line: lineTo(from, to, 0.09), isHeld: false })),
  ];
}

/** Finds a place for each, the nearest first. The first one is on our reel. */
export function placeKites(
  evening: Evening,
  { room }: Roof,
  flights: Flight[],
  reel: Point,
): Flying[] {
  const { taken, k, horizon, seed } = evening;
  const hour = Math.floor(evening.hour);
  const height = horizon / 0.665;
  const top = 0.47 * height;
  const roofs = roofsOf(evening);
  const placed: Flying[] = [];
  const floorAt = (from: number, to: number) => {
    const land = taken.skyline(Math.max(0, from), Math.min(1000, to));
    return to > room.side - 8 ? Math.min(land, room.top - 6) : land;
  };
  flights.forEach((flight, i) => {
    const half = ((flight.wide / 2) * LENS * k) / flight.far;
    const reach = 1.2 * half;
    const pick = (salt: number) => hash(i * 7 + salt, hour, seed + 741);
    const best = {
      x: 400 + 170 * pick(1),
      y: (0.545 + 0.03 * pick(2)) * height,
    };
    const isOpen = ({ x, y }: Point) =>
      x > 40 + reach &&
      x < 960 - reach &&
      y - reach > top &&
      y + reach + 14 * k < floorAt(x - reach, x + reach) &&
      isFree(taken, { x, y }, reach, reach + 16) &&
      placed.every(
        (p) =>
          gapOf(p, { x, y }) > 1.5 * (p.half + half) + 10 &&
          !isOnLine(p.line, { x, y }, reach + 3),
      );
    const places = Array.from({ length: 150 }, (_, j) => {
      const x = 60 + 860 * hash(j, i * 3 + hour, seed + 742);
      const y = top + (horizon - top) * hash(j, i * 3 + hour, seed + 743);
      // The edge counts as well, or they would all gather there.
      const near = Math.min(
        300,
        40 + 1.6 * (y - top),
        ...placed.map((p) => gapOf(p, { x, y }) - p.half),
      );
      const cost =
        i === 0
          ? Math.hypot(x - best.x, (y - best.y) * 1.4)
          : -near + 0.25 * Math.abs(x - 480);
      return { x, y, cost };
    }).sort((a, b) => a.cost - b.cost);
    for (const { x, y } of places) {
      if (!isOpen({ x, y })) continue;
      const one = { ...flight, x, y, half, i };
      if (flight.far > THREAD) {
        placed.push({ ...one, line: null, isHeld: false });
        break;
      }
      const used = placed.flatMap(({ line }) => (line ? [line[2]] : []));
      const ways =
        i === 0
          ? [{ line: lineTo({ x, y }, reel, 0.07), isHeld: true }]
          : waysDown(evening, { x, y }, roofs, used);
      const way = ways.find(({ line }) => isLineFree(evening, line, placed));
      if (!way) continue;
      placed.push({ ...one, ...way });
      break;
    }
  });
  return placed;
}

/** One in the air, leaning away from the one who flies it. */
export function drawFlying(
  evening: Evening,
  { x, y, half, far, paper, i }: Omit<Flying, "line" | "isHeld">,
): string {
  const { air, seed, strength, spots } = evening;
  const pick = (part: number) => hash(i, part, seed + 744);
  const turn = -(8 + 20 * pick(1));
  // It lies in the wind, so we see it a little narrower than it is.
  const wide = 0.88 + 0.12 * pick(2);
  const lit = 0.35 + 0.6 * lightOn(evening, 0);
  const tone = (color: string) => {
    const plain = paint(evening, color, y, { lit, open: 1.02 });
    // After dark the lanterns below it show its colours a little.
    const seen = mix(plain, mix(color, "#5c2219", 0.38), 0.72 * strength);
    return mix(seen, air, Math.min(0.4, far / 260));
  };
  const face = drawKite(paper, half, tone, {
    isDarkRight: spots.lamp.right < 0,
  });
  return `<g transform="translate(${n(x)} ${n(y)})rotate(${n(turn)})scale(${n(wide)} 1)">${face}</g>`;
}

/** What the lines are drawn with: to a roof, or lost before they are down. */
export const threadsOf = ({ uid, strength }: Evening) => {
  const color = mix("#43352f", "#d9b48c", strength);
  const fade = (id: string, end: number, left: number) =>
    `<linearGradient id="${uid}${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".6"/><stop offset="${end}" stop-color="${color}" stop-opacity="${left}"/></linearGradient>`;
  return fade("held", 0.95, 0.14) + fade("lost", 0.72, 0);
};

export const drawThread = (
  { uid }: Evening,
  { line, isHeld, far }: Pick<Flying, "line" | "isHeld" | "far">,
) =>
  line
    ? `<path d="${pathOf(line)}" fill="none" stroke="url(#${uid}${isHeld ? "held" : "lost"})" stroke-width="${n(Math.max(0.5, 1.1 - far / 60))}"/>`
    : "";
