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
export const HEAD: Place = { right: -0.03, up: 0.26, away: 4.1 };
/** How far the end of a nozzle is to the side of the pipe. */
const ASIDE = 0.055;
const FALL = 9.81;
/** Coloured bulbs, as they hang everywhere on these evenings. */
export const BULBS = ["#f07fa8", "#f6c46a", "#74cbe6", "#8fd08a"];
/** Half the size of a star that is bright enough to have a name. */
const BRIGHT = 3;

/** Over the wall and down to the street. */
const OUT: Throw[] = [
  { from: HEAD.right - ASIDE, left: 1.42, up: 2.75, away: 0.9 },
  { from: HEAD.right - ASIDE, left: 0.9, up: 3.15, away: 0.9 },
];

/** How fast two jets go up that fill the bucket, and where they come down. */
const IN = [
  { up: 2.75, aside: 0.045 },
  { up: 3.3, aside: -0.045 },
];

/** A throw that comes down in a bucket which is so far from the pipe. */
function intoBucket(
  bucket: Place,
  { up, aside }: (typeof IN)[number],
): Throw & { end: number } {
  const rise = bucket.up - HEAD.up;
  const end = (up + Math.sqrt(up * up - 2 * FALL * rise)) / FALL;
  const from = HEAD.right + ASIDE;
  return {
    from,
    left: (from - bucket.right - aside) / end,
    up,
    away: (bucket.away - HEAD.away) / end,
    end,
  };
}

/**
 * Two arcs of water from the pipe at the end of the counter. Where a landmark or
 * something in the sky is in their way, they fill the bucket instead.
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
  return IN.map((one) => ({
    ...intoBucket(bucket, one),
    isInBucket: true,
  })).filter((each) => isOpen(evening, near, each));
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
  evening: Evening,
  { x, y, metre }: Point & { metre: number },
): string {
  const { seed } = evening;
  const drops = Array.from({ length: 22 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 980));
    const aside = 2 * a - 1;
    const up = (0.03 + 0.16 * b * (1 - 0.55 * Math.abs(aside))) * metre;
    return `<circle cx="${n(x + aside * 0.17 * metre)}" cy="${n(y - up)}" r="${n(0.9 + 1.7 * c * c)}"/>`;
  });
  const [deep, pale, bright] = watery(evening);
  const crown = `M${n(x - 0.09 * metre)} ${n(y + 1)}q-7 -9 -11 -11q9 0 14 6q0 -13 -4 -20q9 6 10 17q4 -10 10 -14q-2 9 0 16q6 -7 13 -6q-7 4 -11 12Z`;
  return `<path d="${crown}" fill="${pale}" fill-opacity=".85" stroke="${deep}" stroke-opacity=".3" stroke-width=".8"/><g fill="${bright}" stroke="${deep}" stroke-opacity=".3" stroke-width=".7">${drops.join("")}</g>`;
}

/**
 * The deep, the pale and the bright colour of water in the air. It is as clear as
 * glass, so it takes the colour of the sky behind it from a low Sun on.
 */
function watery({
  strength,
  air,
  spots: { lamp },
}: Evening): [string, string, string] {
  const share = Math.max(strength, 0.6 * ease(0.24, 0.06, lamp.up));
  const at = (day: string, night: string, own: number) =>
    mix(day, mix(air, night, own), share);
  return [
    at("#4d9fdb", "#35538c", 0.45),
    at("#d8f1ff", "#a9c4ea", 0.42),
    at("#ffffff", "#dbe8ff", 0.62),
  ];
}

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
 * What the water keeps clear of, as far as it is near. Faint stars may shine
 * between the drops, and the dotted way of the Sun or Moon goes down behind the
 * counter anyway.
 */
function keepsClear({ taken, horizon }: Evening, isInBucket: boolean): Taken {
  const isNear = ({ y }: Point) => y > horizon - 150;
  return {
    ...taken,
    stars: taken.stars.filter((star) => star.radius > BRIGHT && isNear(star)),
    lines: isInBucket
      ? []
      : taken.lines.filter(([a, b]) => isNear(a) || isNear(b)),
  };
}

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
  const taken = keepsClear(evening, one.isInBucket);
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
  const loose = isInBucket ? 0.42 : 1;
  const taken = keepsClear(evening, isInBucket);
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
  for (let i = 0; i < (isInBucket ? 170 : 240); i++) {
    const share = 0.16 + 0.84 * rand(i, 5) ** 0.75;
    const own = off(i + 100, 0.05 + 0.2 * share + 0.34 * share ** 3);
    const p = placeAt(near, own, share * end);
    const q = placeAt(near, own, share * end + 0.002 + 0.008 * rand(i, 6));
    // They grow few before they come to the words.
    const low = ease(34, 80, (p.y - near.horizon) / near.k);
    const thin = 0.45 * ease(0.55, 1, share);
    if (rand(i, 10) < Math.max(low, thin) || !isFree(taken, p, 3)) continue;
    const size = rand(i, 7) ** 2.6 * (1.1 - 0.55 * ease(0.4, 0.95, share));
    const kind = size > 0.62 ? "big" : size > 0.2 ? "middle" : "small";
    drops[kind].push(`M${n(p.x)} ${n(p.y)}l${n(q.x - p.x)} ${n(q.y - p.y)}`);
  }
  // Between the strands there is a thin sheet of water.
  const sheet = `${line([...way(off(0, 0.07), 0, 0.62), ...way(off(3, 0.07), 0, 0.62).reverse()])}Z`;
  const [deep, pale, bright] = watery(evening);
  const stroke = (d: string, color: string, width: number, open: number) =>
    `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-opacity="${open}"/>`;
  const { small, middle, big } = drops;
  // After dark some of them catch the light of the bulbs.
  const caught = [...middle, ...big];
  const glints =
    strength < 0.03
      ? []
      : BULBS.map((color, i) =>
          stroke(
            caught.filter((_, j) => j % 23 === 5 * i).join(""),
            color,
            2.2,
            Number(n(0.75 * strength)),
          ),
        );
  const core = strands.join("");
  const torn = shreds.join("");
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${sheet}" fill="${pale}" fill-opacity=".4"/>${[
    stroke(core, deep, 5, 0.35),
    stroke(torn, deep, 4.2, 0.4),
    stroke(middle.join(""), deep, 3.4, 0.55),
    stroke(big.join(""), deep, 4.8, 0.6),
    stroke(core, pale, 2.4, 0.75),
    stroke(torn, pale, 2.2, 0.85),
    stroke(strands.slice(0, 3).join(""), bright, 1.3, 0.95),
    stroke(small.join(""), pale, 1.4, 0.9),
    stroke(middle.join(""), pale, 2.2, 0.95),
    stroke(big.join(""), bright, 3.2, 0.95),
    ...glints,
  ].join("")}</g>`;
}
