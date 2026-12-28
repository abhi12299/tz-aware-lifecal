import { hash } from "../land/canvas";
import { type Counter, project } from "../land/counter";
import { ease } from "../noise";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { isFree, type Point, type Taken } from "./room";

/** A throw of water: metres a second to the left, up, and away from us. */
interface Throw {
  /** Where it leaves the pipe, in metres to the right on the counter. */
  from: number;
  left: number;
  up: number;
  away: number;
}

/** A throw, and after how many seconds it has come down. */
export interface Jet extends Throw {
  end: number;
  isInBucket: boolean;
}

/** A place in metres on the counter: here the top of the pipe. */
export type Place = { right: number; up: number; away: number };
export const HEAD: Place = { right: -0.03, up: 0.24, away: 3.5 };
/** How far the end of a nozzle is to the side of the pipe. */
const ASIDE = 0.055;
const FALL = 9.81;
/** Half the size of a star that is bright enough to have a name. */
const BRIGHT = 3;

/** Over the wall and down to the street. */
const OUT: Throw[] = [
  { from: HEAD.right - ASIDE, left: 1.32, up: 2.55, away: 0.9 },
  { from: HEAD.right - ASIDE, left: 0.82, up: 2.95, away: 0.9 },
];

/** How the water comes down in a bucket that is so far from the pipe. */
function intoBucket(bucket: Place): Throw & { end: number } {
  const up = 2.7;
  const rise = bucket.up - HEAD.up;
  const end = (up + Math.sqrt(up * up - 2 * FALL * rise)) / FALL;
  const from = HEAD.right + ASIDE;
  return {
    from,
    left: (from - bucket.right) / end,
    up,
    away: (bucket.away - HEAD.away) / end,
    end,
  };
}

/**
 * Two arcs of water from the pipe at the end of the counter. Where a landmark or
 * something in the sky is in their way, one arc fills the bucket instead.
 */
export function jetsOf(evening: Evening, near: Counter, bucket: Place): Jet[] {
  const out = OUT.flatMap((one) =>
    [1, 0.9, 0.8, 0.7]
      .map((share) => ({ ...one, left: one.left * share }))
      .map((each) => ({ ...each, end: endOf(near, each), isInBucket: false }))
      .filter((each) => isOpen(evening, near, each))
      .slice(0, 1),
  );
  if (out.length > 0) return out;
  const filling = { ...intoBucket(bucket), isInBucket: true };
  return isOpen(evening, near, filling) ? [filling] : [];
}

/** Which way a jet leaves the pipe, in degrees to the right of straight up. */
export function turnOf(near: Counter, jet: Jet): number {
  const [p, q] = [0, 0.03].map((t) => placeAt(near, jet, t));
  return (Math.atan2(q.x - p.x, p.y - q.y) * 180) / Math.PI;
}

export const drawJets = (evening: Evening, near: Counter, jets: Jet[]) =>
  jets.map((one, i) => drawJet(evening, near, one, i)).join("");

/** Water that leaps out of the bucket where a jet comes down. */
export function drawSplash(
  { seed, strength }: Evening,
  { x, y, metre }: Point & { metre: number },
): string {
  const drops = Array.from({ length: 22 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 980));
    const aside = 2 * a - 1;
    const up = (0.03 + 0.16 * b * (1 - 0.55 * Math.abs(aside))) * metre;
    return `<circle cx="${n(x + aside * 0.17 * metre)}" cy="${n(y - up)}" r="${n(0.9 + 1.7 * c * c)}"/>`;
  });
  const [deep, pale] = watery(strength);
  const crown = `M${n(x - 0.09 * metre)} ${n(y + 1)}q-7 -9 -11 -11q9 0 14 6q0 -13 -4 -20q9 6 10 17q4 -10 10 -14q-2 9 0 16q6 -7 13 -6q-7 4 -11 12Z`;
  return `<path d="${crown}" fill="${pale}" fill-opacity=".85" stroke="${deep}" stroke-opacity=".6" stroke-width="1"/><g fill="#fff" stroke="${deep}" stroke-opacity=".6" stroke-width=".8">${drops.join("")}</g>`;
}

/** The dark and the pale blue of water in the air. */
const watery = (strength: number) => [
  mix("#4d9fdb", "#2b63b8", strength),
  mix("#d8f1ff", "#a9d8ff", strength),
];

/** Where the water is after some seconds. */
function placeAt(near: Counter, { from, left, up, away }: Throw, t: number) {
  const far = HEAD.away + away * t;
  const [x, y] = project(
    near,
    from - left * t,
    HEAD.up + up * t - (FALL / 2) * t * t,
    far,
  );
  return { x, y };
}

/**
 * What water and guns keep clear of. Faint stars may shine between the drops,
 * and the dotted way of the Sun or Moon goes down behind the counter anyway.
 */
export const keepsClear = (
  { discs, boxes, stars, lines, skyline }: Taken,
  isOverCounter: boolean,
): Taken => ({
  ...{ discs, boxes, skyline },
  stars: stars.filter(({ radius }) => radius > BRIGHT),
  lines: isOverCounter ? [] : lines,
});

/** When it has fallen into the shade over the words. */
function endOf(near: Counter, one: Throw): number {
  let t = one.up / FALL;
  while (placeAt(near, one, t).y < near.horizon + 78 * near.k && t < 2)
    t += 0.01;
  return t;
}

function isOpen(evening: Evening, near: Counter, one: Jet): boolean {
  const { landmark, near: spot } = evening.spots;
  const mark = landmark && {
    from: spot?.isFlipped ? 1000 - landmark.to : landmark.from,
    to: spot?.isFlipped ? 1000 - landmark.from : landmark.to,
  };
  const taken = keepsClear(evening.taken, one.isInBucket);
  return Array.from({ length: 24 }, (_, i) =>
    placeAt(near, one, (i / 23) * one.end),
  ).every(
    (p) =>
      isFree(taken, p, 8) &&
      !(mark && p.x > mark.from - 14 && p.x < mark.to + 14),
  );
}

/**
 * One arc. Near the pipe it is a few clear strands; then they tear, and what is
 * left are drops that fly on by themselves.
 */
function drawJet(evening: Evening, near: Counter, one: Jet, salt: number) {
  const { seed, strength } = evening;
  const { end, isInBucket } = one;
  // What goes into the bucket holds together until it is there.
  const loose = isInBucket ? 0.3 : 1;
  const taken = keepsClear(evening.taken, isInBucket);
  const rand = (i: number, j: number) => hash(i + 300 * salt, j, seed + 960);
  /** The same throw, but a little off, as every part of it is. */
  const off = (i: number, wide: number): Throw => {
    const by = wide * loose;
    return {
      from: one.from,
      left: one.left * (1 + (rand(i, 1) - 0.5) * by),
      up: one.up * (1 + (rand(i, 2) - 0.5) * by * 0.8),
      away: one.away * (1 + (rand(i, 3) - 0.5) * by),
    };
  };
  const line = (points: Point[]) =>
    `M${points.map(({ x, y }) => `${n(x)} ${n(y)}`).join("L")}`;

  const way = (own: Throw, from: number, to: number, steps = 14) =>
    Array.from({ length: steps + 1 }, (_, j) =>
      placeAt(near, own, end * (from + ((to - from) * j) / steps)),
    );
  const strands = Array.from({ length: 6 }, (_, i) =>
    line(way(off(i, 0.07), 0, (isInBucket ? 0.75 : 0.42) + 0.3 * rand(i, 4))),
  );
  // Farther on there are only shreds of them.
  const shreds = Array.from({ length: 26 }, (_, i) => {
    const from = 0.4 + 0.42 * rand(i, 8);
    return line(
      way(off(i + 60, 0.16), from, from + 0.05 + 0.08 * rand(i, 9), 4),
    );
  });
  const drops: Record<"small" | "middle" | "big", string[]> = {
    small: [],
    middle: [],
    big: [],
  };
  for (let i = 0; i < (isInBucket ? 120 : 260); i++) {
    const share = 0.16 + 0.84 * rand(i, 5) ** 0.75;
    const own = off(i + 100, 0.06 + 0.34 * share);
    const p = placeAt(near, own, share * end);
    const q = placeAt(near, own, share * end + 0.002 + 0.008 * rand(i, 6));
    // They grow few before they come to the words.
    const low = ease(34, 80, (p.y - near.horizon) / near.k);
    if (rand(i, 10) < low || !isFree(taken, p, 3)) continue;
    const size = rand(i, 7) ** 2.6;
    const kind = size > 0.62 ? "big" : size > 0.2 ? "middle" : "small";
    drops[kind].push(`M${n(p.x)} ${n(p.y)}l${n(q.x - p.x)} ${n(q.y - p.y)}`);
  }
  // Between the strands there is a thin sheet of water.
  const sheet = `${line([...way(off(0, 0.07), 0, 0.62), ...way(off(3, 0.07), 0, 0.62).reverse()])}Z`;
  const [deep, pale] = watery(strength);
  const stroke = (d: string, color: string, width: number, open: number) =>
    `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-opacity="${open}"/>`;
  const core = strands.join("");
  const torn = shreds.join("");
  const { small, middle, big } = drops;
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${sheet}" fill="${pale}" fill-opacity=".4"/>${[
    stroke(core, deep, 5, 0.35),
    stroke(torn, deep, 4.2, 0.4),
    stroke(middle.join(""), deep, 3.8, 0.55),
    stroke(big.join(""), deep, 5.8, 0.6),
    stroke(core, pale, 2.4, 0.75),
    stroke(torn, pale, 2.2, 0.85),
    stroke(strands.slice(0, 3).join(""), "#ffffff", 1.3, 0.95),
    stroke(small.join(""), pale, 1.6, 0.9),
    stroke(middle.join(""), pale, 2.5, 0.95),
    stroke(big.join(""), "#ffffff", 3.8, 0.95),
  ].join("")}</g>`;
}
