import { hash } from "../land/canvas";
import { mix } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";
import type { Point } from "./room";

/** One place behind the point is enough for things as small as these. */
const n = (value: number) => String(Math.round(value * 10) / 10);

/** What they wear: the upper part, the lower part, and whether it is a dress. */
const CLOTHES: [top: string, low: string, isDress: boolean][] = [
  ["#ffffff", "#ffffff", true],
  ["#f4efe2", "#37507a", false],
  ["#f6d768", "#f6d768", true],
  ["#ffffff", "#c9b28c", false],
  ["#e98aa6", "#e98aa6", true],
  ["#ffffff", "#ffffff", true],
  ["#a9c8e8", "#4c4a52", false],
  ["#f3f0ea", "#cf5a4a", true],
];
const HAIR = ["#d9b36a", "#8a5a36", "#e2c88c", "#4a352a", "#b9773f"];

/** Somebody who stands or dances, seen from so far off that there is no face. */
export function person(
  evening: Evening,
  { x, y }: Point,
  {
    metre,
    tall,
    seed,
    step,
    hands,
  }: {
    metre: number;
    /** In metres. */
    tall: number;
    seed: number;
    /** How far the legs are apart, from -1 to 1. */
    step: number;
    /** Where both hands are, if they hold somebody. */
    hands?: [Point, Point];
  },
): string {
  const u = (tall * metre) / 17;
  const [top, low, isDress] = CLOTHES[seed % CLOTHES.length];
  const hair = HAIR[Math.floor(hash(seed, 2, 71) * HAIR.length)];
  const tone = (color: string) =>
    mix(
      paint(evening, color, y - 60, {
        lit: 0.3 + lightOn(evening, 0),
        open: 0.95,
      }),
      mix(color, "#ffb45e", 0.45),
      0.6 * evening.strength,
    );
  const skin = tone("#e6b593");
  const px = (dx: number) => n(x + dx * u);
  const py = (up: number) => n(y - up * u);
  const legs = `<path d="M${px(-0.8)} ${py(7)}L${px(-1 - 1.3 * step)} ${py(0.2 + Math.max(0, step))}M${px(0.8)} ${py(7)}L${px(1 + 1.3 * step)} ${py(0.2 + Math.max(0, -step))}" stroke="${isDress ? skin : tone(low)}" stroke-width="${n((isDress ? 1.1 : 1.9) * u)}"/>`;
  const arms = hands
    ? `<path d="M${n(hands[0].x)} ${n(hands[0].y)}L${px(-1.4)} ${py(12.6)}M${px(1.4)} ${py(12.6)}L${n(hands[1].x)} ${n(hands[1].y)}" stroke="${skin}" stroke-width="${n(1.1 * u)}"/>`
    : `<path d="M${px(-1.7)} ${py(12.6)}L${px(-2.2)} ${py(8)}M${px(1.7)} ${py(12.6)}L${px(2.2)} ${py(8)}" stroke="${tone(top)}" stroke-width="${n(1.2 * u)}"/>`;
  const body = isDress
    ? `<path d="M${px(-1.6)} ${py(13.4)}H${px(1.6)}L${px(1.3)} ${py(9.6)}L${px(3.4 + 0.6 * step)} ${py(4)}H${px(-3.4 + 0.6 * step)}L${px(-1.3)} ${py(9.6)}Z" fill="${tone(top)}"/>`
    : `<path d="M${px(-1.9)} ${py(13.4)}H${px(1.9)}L${px(1.6)} ${py(6.6)}H${px(-1.6)}Z" fill="${tone(top)}"/>`;
  // A wreath of leaves and flowers in the hair.
  const wreath =
    hash(seed, 3, 71) < 0.7
      ? `<path d="M${px(-1.5)} ${py(16.1)}H${px(1.5)}" stroke="${tone("#5f8f3a")}" stroke-width="${n(1.1 * u)}"/><path d="M${px(-1.1)} ${py(16.4)}h0M${px(0.9)} ${py(16.4)}h0" stroke="${tone(hash(seed, 4, 71) < 0.5 ? "#ffffff" : "#ffd84a")}" stroke-width="${n(1.1 * u)}"/>`
      : "";
  return `${legs}${body}${arms}<circle cx="${px(0)}" cy="${py(15.2)}" r="${n(1.65 * u)}" fill="${tone(hair)}" stroke="none"/>${wreath}`;
}

/**
 * People who dance in a ring and hold hands. Those behind come first, so that
 * something in the middle can be drawn before the others.
 */
export function ring(
  evening: Evening,
  { x, y }: Point,
  {
    metre,
    radius,
    deep,
    count,
    seed,
  }: {
    metre: number;
    /** In metres. */
    radius: number;
    /** Half as deep as it looks, in units. */
    deep: number;
    count: number;
    seed: number;
  },
): { behind: string; front: string } {
  const all = Array.from({ length: count }, (_, i) => {
    const turn = ((i + 0.35 + 0.18 * hash(i, 1, seed)) / count) * 2 * Math.PI;
    const isChild = hash(i, 2, seed) < 0.28;
    return {
      x: x + Math.cos(turn) * radius * metre,
      y: y + Math.sin(turn) * deep,
      tall: isChild ? 1.25 : 1.64 + 0.18 * hash(i, 3, seed),
      size: metre * (1 + 0.05 * Math.sin(turn)),
      seed: i * 3 + (seed % 89),
      step: hash(i, 4, seed) < 0.5 ? -0.9 : 0.9,
      isFront: Math.sin(turn) > 0,
    };
  });
  const between = (a: (typeof all)[number], b: (typeof all)[number]) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2 - 0.25 * (a.tall * a.size + b.tall * b.size),
  });
  const drawn = all.map((one, i) => {
    const ends = [
      between(all[(i + count - 1) % count], one),
      between(one, all[(i + 1) % count]),
    ].sort((a, b) => a.x - b.x) as [Point, Point];
    return {
      ...one,
      svg: person(evening, one, { ...one, metre: one.size, hands: ends }),
    };
  });
  const part = (isFront: boolean) =>
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${drawn
      .filter((one) => one.isFront === isFront)
      .sort((a, b) => a.y - b.y)
      .map(({ svg }) => svg)
      .join("")}</g>`;
  return { behind: part(false), front: part(true) };
}
