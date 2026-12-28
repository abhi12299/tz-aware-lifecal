import { hash } from "../land/canvas";
import { LENS } from "../land/near";
import { mix, n } from "../svg";
import {
  along,
  drawFlying,
  drawThread,
  type Flight,
  gapOf,
  isAtLandmark,
  isInWords,
  isLineFree,
  isOnLine,
  type Line,
  lineTo,
  pathOf,
  roofsOf,
  waysDown,
} from "./flight";
import type { Evening } from "./lights";
import { isFree, type Point } from "./room";

/**
 * Tukkal: paper lanterns with a candle that are tied to the line of a kite, one
 * after the other, and go up with it after dark.
 */

/** Sizes in metres: a lantern, its loop, and from one to the next. */
const SIZE = { tall: 0.3, loop: 0.06, gap: 0.9 } as const;

/** A kite with lanterns on its line. */
export interface Row extends Flight {
  /** How far off the lower end of the line is, in metres. */
  from: number;
  count: number;
  /** How much of its lower end has no lanterns, in metres. */
  bare: number;
  /** Where the kite would best be: units across, and a share of the height. */
  best: readonly [x: number, y: number];
}

interface Hanging extends Point {
  /** How high it is in the picture. */
  tall: number;
}

interface Placed extends Row, Point {
  /** Its number in the list, as one without room is left out. */
  i: number;
  half: number;
  line: Line;
  isHeld: boolean;
  lanterns: Hanging[];
}

/** Behind their light a small star without a name cannot be seen anyway. */
const FAINT = 2.1;
/** The dotted way of the Moon comes in shorter steps than any constellation. */
const STEP = 12;
/** Between the lanterns of two lines, or they would read as one. */
const ROOM = 52;
/** How far the light of a lantern reaches, in its heights. */
const GLOW = 1.15;

/** Lanterns along a line, evenly in metres, so they are closer far away. */
function hangOn(
  { horizon, k }: Evening,
  line: Line,
  { from, far, count, bare }: Row,
): Hanging[][] {
  const [kite, , foot] = line;
  const place = ({ x, y }: Point, away: number) => [
    ((x - 500) * away) / LENS,
    ((y - horizon) * away) / (LENS * k),
    away,
  ];
  const [a, b] = [place(foot, from), place(kite, far)];
  const long = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const at = (metres: number): Hanging => {
    const up = 1 - metres / long;
    const away = from + (far - from) * up;
    const { x, y } = along(line, 1 - (up * far) / away);
    const metre = (LENS / away) * k;
    const tall = SIZE.tall * metre;
    return { x, y: y + SIZE.loop * metre + tall / 2, tall };
  };
  const most = Math.min(count, Math.floor((long - bare - 1.3) / SIZE.gap) + 1);
  // Each one may sit a little higher or lower to keep clear of a star.
  return Array.from({ length: Math.max(0, most) }, (_, i) =>
    [0, 0.2, -0.2, 0.36, -0.36].map((off) => at(1.3 + (i + off) * SIZE.gap)),
  );
}

/** Finds room for each line of lanterns. The first one is on our reel. */
export function placeRows(
  evening: Evening,
  rows: Row[],
  reel: Point,
): Placed[] {
  const { taken, horizon, k, seed } = evening;
  const height = horizon / 0.665;
  const top = 0.475 * height;
  const signs = taken.lines.filter(([a, b]) => gapOf(a, b) > STEP);
  const isInSign = (star: Point) =>
    signs.some(([a, b]) => gapOf(a, star) < 1 || gapOf(b, star) < 1);
  const bright = {
    ...taken,
    stars: taken.stars.filter((p) => p.radius > FAINT || isInSign(p)),
  };
  const roofs = roofsOf(evening);
  const placed: Placed[] = [];
  const crosses = (line: Line) =>
    signs.filter((sign) => isCrossing(line, sign)).length;
  /** Those from our own roof may hang before the land, others are behind it. */
  const isOpen = (p: Hanging, isOurs: boolean) =>
    p.x > 14 + p.tall &&
    p.x < 986 - p.tall &&
    (isOurs ||
      p.y + 0.8 * p.tall < taken.skyline(p.x - p.tall, p.x + p.tall)) &&
    !isInWords(evening, p, 0.7 * p.tall) &&
    !isAtLandmark(evening, p, GLOW * p.tall) &&
    isFree(bright, p, 0.6 * p.tall + 2, GLOW * p.tall) &&
    placed.every(
      ({ lanterns, line, x, y, half }) =>
        lanterns.every((q) => gapOf(p, q) > ROOM * k + p.tall + q.tall) &&
        !isOnLine(line, p, p.tall) &&
        gapOf(p, { x, y }) > 1.6 * half + p.tall,
    );
  rows.forEach((row, i) => {
    const half = ((row.wide / 2) * LENS * k) / row.far;
    const reach = 1.2 * half;
    const best = { x: row.best[0], y: row.best[1] * height };
    const places = Array.from({ length: 110 }, (_, j) => {
      const x = 80 + 780 * hash(j, i, seed + 752);
      const y = top + reach + 0.13 * height * hash(j, i, seed + 753);
      return { x, y, cost: gapOf({ x, y }, best) };
    }).sort((a, b) => a.cost - b.cost);
    let found: Placed | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (const { x, y, cost } of places) {
      if (cost >= least) break;
      if (
        y + reach + 20 * k > taken.skyline(x - reach, x + reach) ||
        !isFree(bright, { x, y }, reach, reach + 28) ||
        placed.some(
          (other) =>
            gapOf(other, { x, y }) < 2 * (other.half + half) ||
            isOnLine(other.line, { x, y }, 1.6 * reach),
        )
      )
        continue;
      const used = placed.map(({ line }) => line[2]);
      const ways =
        i === 0
          ? [0.09, 0.06, 0.12, 0.03].map((sag) => ({
              line: lineTo({ x, y }, reel, sag),
              isHeld: true,
            }))
          : waysDown(evening, { x, y }, roofs, used);
      for (const { line, isHeld } of ways) {
        const spots = hangOn(evening, line, row);
        // A gap in the row costs more than a place that is not the best.
        let all =
          cost +
          60 * crosses(line) +
          90 * Math.max(0, row.count - spots.length);
        const lanterns: Hanging[] = [];
        for (const some of spots) {
          if (all >= least) break;
          const one = some.find((p) => isOpen(p, i === 0));
          if (one) lanterns.push(one);
          else all += 90;
        }
        if (lanterns.length < 4 || all >= least) continue;
        if (!isLineFree({ ...evening, taken: bright }, line, placed)) continue;
        least = all;
        found = { ...row, i, x, y, half, line, isHeld, lanterns };
      }
    }
    if (found) placed.push(found);
  });
  return placed;
}

/** Whether a line goes across the line between two stars. */
function isCrossing(line: Line, [a, b]: [Point, Point]): boolean {
  const side = (p: Point, q: Point, r: Point) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return Array.from({ length: 8 }, (_, i) => i / 8).some((t) => {
    const [p, q] = [along(line, t), along(line, t + 1 / 8)];
    return (
      side(p, q, a) * side(p, q, b) < 0 && side(a, b, p) * side(a, b, q) < 0
    );
  });
}

/** Papers of the lanterns, from the flame to the edge, and their trimming. */
const PAPERS = [
  ["#ffe3a0", "#f99f3a", "#bd551c", "#a02a48"],
  ["#ffd0a6", "#ef6259", "#a32443", "#eaa838"],
  ["#fff0ae", "#f4bf3c", "#b97a18", "#c4402f"],
] as const;

export function lanternsOf({ uid, strength }: Evening): string {
  // Candles are lit before it is quite dark.
  const lit = 0.6 + 0.4 * strength;
  return PAPERS.map(
    ([heart, middle, edge, trim], i) =>
      `<radialGradient id="${uid}paper${i}" cy=".64" r=".78"><stop offset="0" stop-color="${mix(middle, heart, lit)}"/><stop offset=".45" stop-color="${middle}"/><stop offset="1" stop-color="${edge}"/></radialGradient>` +
      // A frame of thin cane, three panels of paper, and a fringe below.
      `<g id="${uid}tukkal${i}"><circle r="${100 * GLOW}" fill="url(#${uid}candle)"/><path d="M-20 -46L0 -70L20 -46" fill="none" stroke="#e8c79a" stroke-opacity=".6" stroke-width="3"/><path d="M-31 47l6 15 7 -15 6 15 6 -15 6 15 6 -15 6 15 6 -15 6 15 7 -15Z" fill="${trim}"/><path d="M-33 -44Q-40 0 -33 44H33Q40 0 33 -44Z" fill="url(#${uid}paper${i})"/><path d="M-13 -44Q-16 0 -13 44M13 -44Q16 0 13 44" fill="none" stroke="${edge}" stroke-opacity=".55" stroke-width="2.6"/><path d="M-35 -48H35V-39H-35ZM-35 40H35V49H-35Z" fill="${trim}"/><ellipse cy="17" rx="11" ry="19" fill="#fffbe6" fill-opacity="${n(0.85 * lit)}"/></g>`,
  )
    .join("")
    .concat(
      `<radialGradient id="${uid}candle"><stop offset="0" stop-color="#ffa552" stop-opacity="${n(0.55 * lit)}"/><stop offset=".45" stop-color="#ff9a4a" stop-opacity="${n(0.2 * lit)}"/><stop offset="1" stop-color="#ff8f42" stop-opacity="0"/></radialGradient>`,
    );
}

/** The line, its lanterns, and the kite that carries them all. */
export function drawRow(evening: Evening, row: Placed): string {
  const { uid, seed } = evening;
  const { i } = row;
  const thread =
    i === 0
      ? `<path d="${pathOf(row.line)}" fill="none" stroke="#e8c79a" stroke-opacity=".55" stroke-width="1.1"/>`
      : drawThread(evening, row);
  const lanterns = row.lanterns.map(({ x, y, tall }, j) => {
    // The wind takes all of them to the left, some a little more.
    const turn = 5 + 9 * hash(j, i, seed + 755);
    return `<use href="#${uid}tukkal${(j + i) % PAPERS.length}" transform="translate(${n(x)} ${n(y)})rotate(${n(turn)})scale(${n(tall / 100)})"/>`;
  });
  const kite = drawFlying(evening, row);
  return thread + kite + lanterns.reverse().join("");
}
