import { hash } from "../land/canvas";
import { beside, type Spots, type Square, type Tree } from "../land/spots";
import { mix, n } from "../svg";
import { cluster, type Evening, type Look, light, stringColor } from "./lights";
import type { Point } from "./room";
import { drawStrands } from "./strand";

/**
 * A tree with lights on it: one set up in town, with strings of bulbs around it,
 * and the palms on a beach. In the country it is the big tree that stands there,
 * and in a wood a few firs. By day only the one in town has anything to see.
 */
export function drawTree(evening: Evening): string {
  const { spots, strength } = evening;
  const { trees, square, houses } = spots;
  const inTown = square && houses.length > 0 ? setTree(evening, square) : "";
  if (strength < LIT) return inTown;
  const palms = trees.filter(({ kind }) => kind === "palm");
  if (inTown || palms.length > 0)
    return (
      inTown + palms.map((palm) => dressPalm(evening, palm) ?? "").join("")
    );
  const oak = trees.findLast(({ kind }) => kind === "oak");
  if (oak) return dressOak(evening, oak);
  const dressed: { fir: Tree; lights: string }[] = [];
  for (const fir of findFirs(evening)) {
    if (dressed.length === 3) break;
    if (dressed.some((one) => Math.abs(one.fir.x - fir.x) < 45)) continue;
    // One has the most, so that it stays the one to look at.
    const lights = taper(evening, fir, dressed.length === 0 ? 24 : 12);
    if (lights) dressed.push({ fir, lights });
  }
  return dressed.map(({ lights }) => lights).join("");
}

/** Below this share of their light the bulbs count as off. */
const LIT = 0.03;

/** The light at the very top, with a short glint each way. */
function topLight(evening: Evening, p: Point, size: number): string {
  const lamp = light(evening, p, {
    color: "#fff1c9",
    wide: 1.7 * size,
    glow: 12 * size,
  });
  if (!lamp) return "";
  const [long, thin] = [n(5.2 * size), n(0.6 * size)];
  return `${lamp}<path transform="translate(${n(p.x)} ${n(p.y)})" d="M0 -${long}L${thin} -${thin}L${long} 0L${thin} ${thin}L0 ${long}L-${thin} ${thin}L-${long} 0L-${thin} -${thin}Z" fill="#fff4d6" fill-opacity="${n(0.85 * evening.strength * (1 - 0.6 * evening.haze))}"/>`;
}

/** Lights that wind around a cone, no two at the same height. */
function taper(
  evening: Evening,
  { x, top, foot, wide, air }: Omit<Tree, "kind" | "trunk">,
  count: number,
): string | null {
  const { seed, k } = evening;
  const tall = foot - top;
  const size = Math.min(1.15, 0.62 + tall / (95 * k));
  const lights = Array.from({ length: count }, (_, i): [Point, Look] => {
    const t = ((i + 0.35) / count) ** 0.72;
    const turn = i * 2.25 + 0.7 * hash(i, 1, seed + 720);
    const half = wide * 0.5 * t * (0.86 + 0.14 * hash(i, 2, seed));
    // The ones at the back shine through the branches.
    const back = Math.cos(turn) < -0.45 ? 0.55 : 1;
    return [
      { x: x + Math.sin(turn) * half, y: top + 1 + t * 0.86 * tall },
      {
        color: stringColor(i),
        wide: 1.05 * size,
        glow: 4.6 * size,
        far: air,
        dim: back * (0.8 + 0.2 * hash(i, 3, seed)),
      },
    ];
  });
  return cluster(evening, lights);
}

/** The middle of the house closest to a square, if it is higher than a tree. */
function beforeHouse(
  spots: Spots,
  { x, foot, tall }: Square,
  half: number,
): number {
  const middles = spots.houses
    .filter(({ top, right, left }) => top < foot - tall && right - left > 9)
    .map(({ left, right }) => (left + right) / 2)
    .filter((at) => beside(spots, at, half) === at);
  return middles.reduce(
    (best, at) => (Math.abs(at - x) < Math.abs(best - x) ? at : best),
    middles[0] ?? beside(spots, x, half),
  );
}

/** The soft shadow at the foot of a tree that was set up. */
export const shadowOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}shadow"><stop offset="0" stop-color="#0b1418" stop-opacity=".5"/><stop offset="1" stop-color="#0b1418" stop-opacity="0"/></radialGradient>`;

/** Baubles, which show by day while the lights are off. */
const BAUBLES = ["#d8412f", "#f1e8d4", "#e8b54a", "#d8412f", "#f1e8d4"];

function setTree(evening: Evening, square: Square): string {
  const { spots, near, strength, seed, air, uid } = evening;
  const { foot, isStreet } = square;
  const tall = square.tall * (isStreet ? 1.62 : 1.45);
  const wide = tall * 0.7;
  const half = wide / 2 + 6;
  // Next to small houses it stands before one of them, not before the sky.
  const x = isStreet
    ? beside(spots, square.x, half)
    : beforeHouse(spots, { ...square, tall }, half);
  const top = foot - tall;
  // Five rows of branches, each hanging over the next.
  const rows = [0.24, 0.43, 0.62, 0.81, 0.98];
  const edge = (way: number) =>
    rows
      .flatMap((t, i) => {
        const half = (wide / 2) * t * way;
        const out = `${n(x + half)} ${n(top + t * tall)}`;
        const under = `${n(x + half * 0.52)} ${n(top + (t - 0.035) * tall)}`;
        return i < rows.length - 1 ? [out, under] : [out];
      })
      .join("L");
  const paint = (day: string, night: string) =>
    mix(mix(day, air, 0.1), mix(near, night, 0.72), strength);
  const side = (way: number, color: string) =>
    `<path d="M${n(x)} ${n(top - 1)}L${edge(way)}L${n(x)} ${n(foot - 0.05 * tall)}Z" fill="${color}"/>`;
  // It stands on the ground, in a shadow of its own.
  const shade = 0.34 - 0.14 * strength;
  const shape =
    `<ellipse cx="${n(x)}" cy="${n(foot + 0.05 * tall)}" rx="${n(wide * 0.62)}" ry="${n(tall * 0.055)}" fill="url(#${uid}shadow)" fill-opacity="${n(shade / 0.34)}"/>` +
    `<path d="M${n(x)} ${n(foot - 0.06 * tall)}V${n(foot + 0.05 * tall)}" stroke="${paint("#5d4634", "#1c1a1c")}" stroke-width="${n(0.07 * tall)}"/>` +
    side(-1, paint("#3f8a55", "#1d4030")) +
    side(1, paint("#1f4a34", "#152f23"));
  const baubles = Array.from({ length: isStreet ? 16 : 8 }, (_, i) => {
    const t = ((i + 0.7) / (isStreet ? 16 : 8)) ** 0.7;
    const way = Math.sin(i * 2.4 + hash(i, 8, seed));
    return `<circle cx="${n(x + way * wide * 0.42 * t)}" cy="${n(top + 2 + t * 0.88 * tall)}" r="${n(tall * 0.034)}" fill="${mix(BAUBLES[i % BAUBLES.length], air, 0.1)}"/>`;
  });
  const peak = { x, y: top - 1 };
  const around = isStreet ? { peak } : {};
  // They fade as the lights come on.
  const plain = `<g fill-opacity="${n(1 - strength)}">${baubles.join("")}<circle cx="${n(x)}" cy="${n(top - 1)}" r="${n(tall * 0.04)}" fill="#efc25a"/></g>`;
  if (strength < LIT)
    return drawStrands(evening, "garland", around) + shape + plain;
  const lights = taper(
    evening,
    { x, top, foot, wide, air: 0.05 },
    isStreet ? 34 : 20,
  );
  if (!lights) return "";
  const strands = drawStrands(evening, "bulbs", around);
  return `${strands}${shape}${plain}${lights}${topLight(evening, peak, isStreet ? 1.1 : 0.8)}`;
}

/** Lights here and there in a crown, as they are thrown over it. */
function dressOak(evening: Evening, { x, top, foot, wide, air }: Tree): string {
  const { seed } = evening;
  const tall = foot - top;
  const lights = Array.from({ length: 30 }, (_, i): [Point, Look] => {
    const angle = i * 2.4 + hash(i, 1, seed + 730) * 0.5;
    const away = Math.sqrt((i + 0.6) / 30);
    return [
      {
        x: x + Math.cos(angle) * away * wide * 0.44,
        y: top + tall * (0.32 - Math.sin(angle) * away * 0.24),
      },
      {
        color: stringColor(i),
        wide: 0.95,
        glow: 4.4,
        far: air,
        dim: 0.7 + 0.3 * hash(i, 2, seed),
      },
    ];
  });
  return cluster(evening, lights, 0.7) ?? "";
}

/** Wound up the trunk to the crown, but not across the Moon behind it. */
function dressPalm(
  evening: Evening,
  { trunk, wide, air }: Tree,
): string | null {
  const { seed } = evening;
  const count = 22;
  const lights = Array.from({ length: count }, (_, i): [Point, Look] => {
    const place = 0.6 + (i / (count - 1)) * (trunk.length - 1.7);
    const at = Math.floor(place);
    const [[x0, y0], [x1, y1]] = [trunk[at], trunk[at + 1]];
    const half = (wide * 0.032 + 1) * (1.2 - 0.5 * (i / count));
    return [
      {
        x: x0 + (x1 - x0) * (place - at) + Math.sin(i * 2.1) * half,
        y: y0 + (y1 - y0) * (place - at),
      },
      {
        color: stringColor(i),
        wide: 1.05,
        glow: 4.5,
        far: air,
        dim: 0.75 + 0.25 * hash(i, 2, seed),
      },
    ];
  });
  // A palm at the side can lean out of the picture.
  if (lights.some(([{ x }]) => x < 10 || x > 990)) return null;
  return cluster(evening, lights, 0.6);
}

/** Firs that can be seen whole, not at the side and not too low, best first. */
function findFirs({ spots, k, horizon, seed }: Evening): Tree[] {
  const firs = spots.trees.filter(({ kind }) => kind === "fir");
  const found: { fir: Tree; cost: number }[] = [];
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
    if (cost < 1.2) found.push({ fir, cost });
  });
  return found
    .sort((a, b) => a.cost - b.cost)
    .slice(0, 12)
    .map(({ fir }) => fir);
}
