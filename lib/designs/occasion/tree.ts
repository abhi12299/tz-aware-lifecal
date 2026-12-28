import { hash } from "../land/canvas";
import type { Spots, Square, Tree } from "../land/spots";
import { mix, n } from "../svg";
import { BULB, type Evening, light, RED } from "./lights";

/** One in five is red. */
const colorOf = (i: number) => (i % 5 === 3 ? RED : BULB);

/** One tree with lights on it: one that stands there, or one set up in town. */
export function drawTree(evening: Evening): string {
  const { spots, seed } = evening;
  const { trees, square, houses } = spots;
  const palm = trees.find(({ kind }) => kind === "palm");
  if (palm) return dressPalm(evening, palm);
  if (square && houses.length > 0) return setTree(evening);
  const oak = trees.findLast(({ kind }) => kind === "oak");
  if (oak) return dressOak(evening, oak);
  const fir = findFir(evening);
  const count = Math.round(15 + 4 * hash(1, 5, seed));
  return fir ? taper(evening, fir, count) : "";
}

/** Points that wind around a cone, no two at the same height. */
function taper(
  evening: Evening,
  { x, top, foot, wide, air }: Omit<Tree, "kind" | "trunk">,
  count: number,
): string {
  const { seed, k } = evening;
  const tall = foot - top;
  const size = Math.min(1, 0.62 + tall / (95 * k));
  return Array.from({ length: count }, (_, i) => {
    const t = ((i + 0.35) / count) ** 0.72;
    const turn = i * 2.25 + 0.7 * hash(i, 1, seed + 720);
    const p = {
      x: x + Math.sin(turn) * wide * 0.5 * t * (0.86 + 0.14 * hash(i, 2, seed)),
      y: top + 1 + t * 0.86 * tall,
    };
    // The ones at the back shine through the branches.
    const back = Math.cos(turn) < -0.45 ? 0.55 : 1;
    return light(evening, p, {
      color: colorOf(i),
      wide: 1.05 * size,
      glow: 4.6 * size,
      far: air,
      dim: back * (0.8 + 0.2 * hash(i, 3, seed)),
    });
  }).join("");
}

/** The middle of the house closest to a square, if it is higher than a tree. */
function beforeHouse({ houses }: Spots, { x, foot, tall }: Square): number {
  const middles = houses
    .filter(({ top, right, left }) => top < foot - tall && right - left > 9)
    .map(({ left, right }) => (left + right) / 2);
  return middles.reduce(
    (best, at) => (Math.abs(at - x) < Math.abs(best - x) ? at : best),
    middles[0] ?? x,
  );
}

function setTree(evening: Evening): string {
  const { spots, near, strength, seed } = evening;
  if (!spots.square) return "";
  const { foot, tall, isStreet } = spots.square;
  // Next to small houses it stands before one of them, not before the sky.
  const x = isStreet ? spots.square.x : beforeHouse(spots, spots.square);
  const top = foot - tall;
  const wide = tall * 0.56;
  // Three rows of branches, each hanging over the next.
  const side = (way: number) =>
    [0.34, 0.66, 0.98].flatMap((t, i) => {
      const half = (wide / 2) * t * way;
      return [
        `${n(x + half)} ${n(top + t * tall)}`,
        ...(i < 2
          ? [`${n(x + half * 0.6)} ${n(top + (t - 0.03) * tall)}`]
          : []),
      ];
    });
  const shape = `<path d="M${n(x)} ${n(top - 1)}L${side(1).join("L")}L${side(-1).reverse().join("L")}Z" fill="${mix(near, "#16241d", 0.6)}" fill-opacity="${n(0.92 * strength)}"/>`;
  const count = isStreet ? Math.round(15 + 3 * hash(1, 5, seed)) : 11;
  return shape + taper(evening, { x, top, foot, wide, air: 0.1 }, count);
}

/** Lights here and there in a crown, as they are thrown over it. */
function dressOak(evening: Evening, { x, top, foot, wide, air }: Tree): string {
  const { seed } = evening;
  const tall = foot - top;
  return Array.from({ length: 17 }, (_, i) => {
    const angle = i * 2.4 + hash(i, 1, seed + 730) * 0.5;
    const away = Math.sqrt((i + 0.6) / 17);
    return light(
      evening,
      {
        x: x + Math.cos(angle) * away * wide * 0.44,
        y: top + tall * (0.32 - Math.sin(angle) * away * 0.24),
      },
      {
        color: colorOf(i),
        wide: 0.95,
        glow: 4.4,
        far: air,
        dim: 0.7 + 0.3 * hash(i, 2, seed),
      },
    );
  }).join("");
}

/** Wound up the trunk to the crown. */
function dressPalm(evening: Evening, { trunk, wide, air }: Tree): string {
  const { seed } = evening;
  const count = 15;
  return Array.from({ length: count }, (_, i) => {
    const place = 0.6 + (i / (count - 1)) * (trunk.length - 1.7);
    const at = Math.floor(place);
    const [[x0, y0], [x1, y1]] = [trunk[at], trunk[at + 1]];
    const half = (wide * 0.032 + 1) * (1.2 - 0.5 * (i / count));
    return light(
      evening,
      {
        x: x0 + (x1 - x0) * (place - at) + Math.sin(i * 2.1) * half,
        y: y0 + (y1 - y0) * (place - at),
      },
      {
        color: colorOf(i),
        wide: 1.05,
        glow: 4.5,
        far: air,
        dim: 0.75 + 0.25 * hash(i, 2, seed),
      },
    );
  }).join("");
}

/** A fir that can be seen whole, not at the side and not too low. */
function findFir({ spots, k, horizon, seed }: Evening): Tree | null {
  const firs = spots.trees.filter(({ kind }) => kind === "fir");
  let best: Tree | null = null;
  let least = Number.POSITIVE_INFINITY;
  firs.forEach((fir, i) => {
    const tall = (fir.foot - fir.top) / k;
    if (tall < 22 || tall > 52 || fir.x < 130 || fir.x > 870) return;
    if (fir.foot > horizon + 56 * k || fir.top < horizon - 110 * k) return;
    let hidden = 0;
    for (const other of firs.slice(i + 1)) {
      const near =
        1 - Math.abs(other.x - fir.x) / (0.5 * (fir.wide + other.wide));
      if (near > 0) hidden += near * Math.max(0, fir.foot - other.top);
    }
    const cost =
      hidden / (fir.foot - fir.top) +
      Math.abs(tall - 36) / 40 +
      Math.abs(fir.x - 500) / 1500 +
      0.12 * hash(i, 6, seed);
    if (cost < least) [best, least] = [fir, cost];
  });
  return least < 1.2 ? best : null;
}
