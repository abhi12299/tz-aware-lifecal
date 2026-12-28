import { hash } from "../land/canvas";
import { LENS } from "../land/near";
import { mix, n } from "../svg";
import { isFree, type Point } from "./room";
import type { Air, Day, Drawing } from "./sky";

/** A bat in the sky, as it is in the picture. */
interface Bat extends Point {
  /** From the tip of one wing to the other. */
  wide: number;
  /** Where the wings are: one of `WINGS`. */
  pose: number;
  /** How far it leans, in degrees, and how much of each wing is seen. */
  lean: number;
  left: number;
  right: number;
}

/** From tip to tip in metres, as wide as those of the larger bats of towns. */
const SPAN = 0.4;
/** They stay below the clock and the widgets of the phone. */
const HIGHEST = 0.42;
/**
 * How far off each of them is, in metres, and about how high, as a share of the
 * height. The far ones are specks over the roofs.
 */
const FLIGHT: [away: number, up: number][] = [
  [5.2, 0.535],
  [6.6, 0.58],
  [8, 0.49],
  [10, 0.6],
  [12.5, 0.52],
  [15.5, 0.555],
  [19, 0.47],
  [24, 0.6],
  [30, 0.54],
  [37, 0.505],
  [44, 0.585],
  [52, 0.56],
  [60, 0.61],
  [70, 0.53],
];

/**
 * The right wing in four positions, 100 from tip to tip: spread, lifted, pushed
 * down, and folded a little in a turn. The left one is the same in a mirror.
 */
const WINGS = [
  "M0 -6C7 -8 13 -11 19 -18L22 -21L24 -18C34 -16 44 -9 50 4C44 1 39 2 36 7C32 2 27 2 23 9C18 4 11 5 7 11L0 11Z",
  "M0 -5C6 -9 10 -16 13 -26L15 -30L18 -28C27 -31 37 -38 45 -48C46 -39 44 -32 39 -27C38 -22 34 -18 29 -17C26 -11 20 -7 14 -5C10 1 6 6 4 11L0 11Z",
  "M0 -6C8 -10 15 -13 22 -13L25 -16L27 -12C36 -5 42 9 43 26C38 20 33 18 29 20C27 14 22 12 18 15C14 10 9 9 6 12L0 11Z",
  "M0 -6C5 -10 9 -16 12 -23L14 -27L17 -23C26 -21 35 -13 41 0C35 -3 30 -2 27 3C23 -1 19 0 16 6C12 3 8 5 5 11L0 11Z",
];
/** How far a wing reaches from the body in each of them, of all its width. */
const REACH = [0.52, 0.67, 0.52, 0.47];
const BODY =
  "M-4 -13L-4.500 -21L-0.800 -16H0.800L4.500 -21L4 -13C6 -9 5 -6 4.500 -3C6 4 4 12 0 16C-4 12 -6 4 -4.500 -3C-5 -6 -6 -9 -4 -13Z";

/** At most so many bats, each where the sky has room for it. */
function placeBats(
  { taken, landmark, height, k, seed, hour }: Air & Day,
  count: number,
): Bat[] {
  // They are somewhere else each hour.
  const turn = Math.floor(hour);
  const start = hash(turn, 1, seed + 811);
  const placed: Bat[] = [];
  FLIGHT.slice(0, count).forEach(([away, up], i) => {
    const wide = (SPAN * LENS) / away;
    const pose = (i + turn) % WINGS.length;
    const reach = REACH[pose] * wide + 1;
    // Steps of the golden section spread them without any order.
    const x = 90 + 820 * ((start + i * 0.618) % 1);
    let best: Point | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (let j = 0; j < 100; j++) {
      const [a, b] = [1, 2].map((s) => hash(j, 7 * turn + s, seed + 812 + i));
      const p = { x: x + 300 * (a - 0.5), y: (up + 0.12 * (b - 0.5)) * height };
      if (p.x < 30 + reach || p.x > 970 - reach) continue;
      if (p.y - reach < HIGHEST * height) continue;
      const cost = Math.hypot(p.x - x, 1.3 * (p.y - up * height));
      if (cost >= least) continue;
      if (p.y + reach + 4 * k > taken.skyline(p.x - reach, p.x + reach))
        continue;
      if (
        landmark &&
        p.x > landmark.from - reach - 12 &&
        p.x < landmark.to + reach + 12 &&
        p.y + reach + 30 * k > taken.skyline(landmark.from, landmark.to)
      )
        continue;
      const isApart = placed.every(
        (other) =>
          Math.hypot(p.x - other.x, p.y - other.y) >
          0.8 * (wide + other.wide) + 16,
      );
      if (!isApart || !isFree(taken, p, reach)) continue;
      [best, least] = [p, cost];
    }
    if (!best) return;
    const [a, b, c] = [3, 4, 5].map((s) => hash(i, 7 * turn + s, seed + 813));
    placed.push({
      ...best,
      wide,
      pose,
      lean: 50 * (a - 0.5),
      // One that turns shows more of one wing.
      left: 0.72 + 0.28 * b,
      right: 0.72 + 0.28 * c,
    });
  });
  return placed;
}

/**
 * Bats over the roofs, dark before the sky. At night anything paler than this
 * would be lost in its blue. The town only lights the edge of their wings.
 */
export function drawBats(
  options: Air & Day,
  count: number,
  strength: number,
): Drawing {
  const { uid, air } = options;
  const bats = placeBats(options, count);
  if (bats.length === 0) return null;
  const defs =
    `<linearGradient id="${uid}wing" gradientUnits="userSpaceOnUse" x1="0" y1="-30" x2="0" y2="22"><stop offset=".3" stop-color="#07040d"/><stop offset="1" stop-color="${mix("#07040d", "#7a4a6e", 0.16 * strength)}"/></linearGradient>` +
    WINGS.map((d, i) => `<path id="${uid}wing${i}" d="${d}"/>`).join("");
  const body = bats.map(({ x, y, wide, pose, lean, left, right }) => {
    const size = wide / 100;
    const wing = (across: number) =>
      `<use href="#${uid}wing${pose}" transform="scale(${n(across)} 1)"/>`;
    const isNear = wide > 9;
    // Far ones have a little air before them, and are one plain colour.
    const fill = isNear
      ? `url(#${uid}wing)`
      : mix("#07040d", air, Math.min(0.3, 1.6 / wide));
    return `<g transform="translate(${n(x)} ${n(y)})rotate(${n(lean)})scale(${size.toFixed(3)})" fill="${fill}">${wing(-left)}${wing(right)}<path d="${BODY}"${isNear ? ' fill="#07040d"' : ""}/></g>`;
  });
  return { defs, body: body.reverse().join("") };
}
