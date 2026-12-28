import { NEAR_SHADE, shadeAt, type Words } from "../land/near";
import type { Leaf, Persimmon } from "../land/persimmon";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import type { Point } from "./room";
import { toneOf } from "./silklight";
import { snowOn } from "./snow";
import { tone } from "./warm";

/** Its leaves in autumn. Most are green still, so that the fruit is seen. */
const LEAVES: [share: number, color: string][] = [
  [0.5, "#4f7a35"],
  [0.74, "#7f9a3a"],
  [0.9, "#d79a35"],
  [1, "#c5562d"],
];

/** The tree behind the wall. After dark the lanterns light it from below. */
export function drawPersimmon(
  evening: Evening,
  { boughs, radius: r, isBeside }: Persimmon,
  white: number,
  words: Words | null,
): string {
  const { k, horizon, uid } = evening;
  // All of it is far above the shade, so one height does for its colours.
  const y0 = horizon - 60 * k;
  const paint = toneOf(evening);
  const bark = paint("#6b4c3a", y0);
  const [dark, light, shine, cap] = [
    paint("#d95c14", y0, 0, 0.9),
    paint("#ff8a22", y0, 0, 1.3),
    paint("#ffe0a8", y0, -1, 1.3),
    paint("#6f7a34", y0),
  ];
  const halves = LEAVES.map(([, color]) => ({
    up: paint(color, y0, -1, 1.1),
    down: paint(color, y0, 1, 0.7),
  }));
  const leaf = ({ x, y, turn, long, kind }: Leaf) => {
    const { up, down } = halves[LEAVES.findIndex(([share]) => kind <= share)];
    const isLeft = Math.abs(turn) > 90;
    // The half that looks up is brighter.
    const half = (way: number, color: string) =>
      `<path d="M0 0Q${n(0.42 * long)} ${n(way * 0.34 * long)} ${n(long)} 0Z" fill="${color}"/>`;
    return `<g transform="translate(${n(x)} ${n(y)})rotate(${turn})">${half(1, isLeft ? up : down)}${half(-1, isLeft ? down : up)}</g>`;
  };
  const fruit = ({ x, y, middle }: Point & { middle: number }) => {
    const at = (across: number, down: number) =>
      `${n(x + across * r)} ${n(middle + down * r)}`;
    return (
      `<path d="M${n(x)} ${n(y)}V${n(middle - 0.7 * r)}" stroke="${bark}" stroke-width="${n(2 * k)}"/>` +
      `<ellipse cx="${n(x)}" cy="${n(middle)}" rx="${n(1.08 * r)}" ry="${n(0.94 * r)}" fill="${dark}"/>` +
      `<ellipse cx="${n(x - 0.14 * r)}" cy="${n(middle - 0.12 * r)}" rx="${n(0.86 * r)}" ry="${n(0.74 * r)}" fill="${light}"/>` +
      `<ellipse cx="${n(x - 0.42 * r)}" cy="${n(middle - 0.3 * r)}" rx="${n(0.2 * r)}" ry="${n(0.15 * r)}" fill="${shine}"/>` +
      (white > 0
        ? snowOn(evening, { x, y: middle - 0.66 * r }, 0.8 * r, 6 * r)
        : `<path d="M${at(-0.62, -0.74)}Q${at(-0.2, -1.12)} ${at(0, -0.98)}Q${at(0.2, -1.12)} ${at(0.62, -0.74)}Q${at(0, -0.42)} ${at(-0.62, -0.74)}Z" fill="${cap}"/>`)
    );
  };
  // A stem beside the wall goes down into the shade, as the wall does.
  const [first, last] = [horizon - 20 * k, (horizon / 0.665) * NEAR_SHADE[1]];
  const x0 = boughs[boughs.length - 1].sides[0][0];
  const stops = Array.from({ length: 9 }, (_, i) => {
    const y = first + ((last - first) * i) / 8;
    const share = words ? shadeAt(words, x0, y) : 0;
    const color = mix(paint("#6b4c3a", y), evening.near, share);
    return `<stop offset="${i / 8}" stop-color="${color}"/>`;
  });
  const deep = isBeside
    ? `<linearGradient id="${uid}stem" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${n(first)}" y2="${n(last)}">${stops.join("")}</linearGradient>`
    : "";
  const line = (corners: [x: number, y: number][]) =>
    `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`;
  const snow =
    white > 0 ? tone(evening, "#eef3fa", y0, { lit: 0.6, warm: 0.5 }) : "";
  const all = boughs.map(({ sides, top, leaves, fruit: fruits }, i) => {
    const isStem = isBeside && i === boughs.length - 1;
    const behind = leaves.filter((_, i) => i % 3 === 0).map(leaf);
    const before = leaves.filter((_, i) => i % 3 !== 0).map(leaf);
    const wood = `<path d="${line(sides)}Z" fill="${isStem ? `url(#${uid}stem)` : bark}"/>`;
    const lies = snow
      ? `<path d="${line(top)}" fill="none" stroke="${snow}" stroke-width="${n(4.5 * k)}" stroke-linecap="round" stroke-linejoin="round"/>`
      : "";
    return [...behind, wood, lies, ...before, ...fruits.map(fruit)].join("");
  });
  return deep + all.join("");
}
