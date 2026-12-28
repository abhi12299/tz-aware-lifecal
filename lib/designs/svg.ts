import { GLYPHS as LETTERS, UNITS_PER_EM } from "./glyphs";

/** The font file came without a degree sign, so this ring stands in for it. */
const GLYPHS: typeof LETTERS = {
  ...LETTERS,
  "°": [
    400,
    "M200 722A142 142 0 1 0 200 438A142 142 0 1 0 200 722ZM200 662A82 82 0 1 1 200 498A82 82 0 1 1 200 662Z",
  ],
};

/** What is printed instead of a character that has no outline of its own. */
const STAND_INS: Record<string, string> = {
  "'": "’",
  "´": "’",
  "`": "’",
  đ: "d",
};

/** The empty box that the font has for a character it does not know. */
const UNKNOWN: [number, string] = [
  600,
  "M94 0L94 714L505 714L505 0ZM145 51L454 51L454 663L145 663Z",
];

/** Every design draws on a canvas this wide, whatever the phone. */
export const WIDTH = 1000;

/** The one line of words under a calendar, between the phone's two buttons. */
export const CAPTION = { y: 0.922, size: 36 };

/** Trims coordinates so the markup stays small. */
export function n(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
}

export function mix(from: string, to: string, amount: number): string {
  const a = channels(from);
  const b = channels(to);
  return `#${a
    .map((c, i) =>
      Math.round(c + (b[i] - c) * amount)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Colour at `position` on a scale given as [position, colour] stops. */
export function colorAt(stops: [number, string][], position: number): string {
  const next = stops.findIndex(([at]) => at >= position);
  if (next === 0) return stops[0][1];
  if (next === -1) return stops[stops.length - 1][1];
  const [fromAt, from] = stops[next - 1];
  const [toAt, to] = stops[next];
  return mix(from, to, (position - fromAt) / (toAt - fromAt));
}

/** Number at `position` on a scale given as [position, number] stops. */
export function valueAt(stops: [number, number][], position: number): number {
  const next = stops.findIndex(([at]) => at >= position);
  if (next === 0) return stops[0][1];
  if (next === -1) return stops[stops.length - 1][1];
  const [fromAt, from] = stops[next - 1];
  const [toAt, to] = stops[next];
  return from + ((to - from) * (position - fromAt)) / (toAt - fromAt);
}

/** How well white reads on a colour, as a contrast from 1 to 21. */
export function whiteOn(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const share = value / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

/** Repeatable random numbers, so a drawing never changes between renders. */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The outlines for a line of words. Names come from outside, so any character
 * can be in them. A letter without an outline goes without its accent, and what
 * is still unknown shows as a box, so that nothing is left out unseen.
 */
function outlines(value: string): [number, string][] {
  return [...value].flatMap((char) => {
    if (GLYPHS[char]) return [GLYPHS[char]];
    const plain =
      STAND_INS[char] ?? char.normalize("NFKD").replace(/\p{M}/gu, "");
    return [...plain].map((c) => GLYPHS[c] ?? UNKNOWN);
  });
}

export function textWidth(value: string, size: number): number {
  const units = outlines(value).reduce((sum, [advance]) => sum + advance, 0);
  return (units * size) / UNITS_PER_EM;
}

/** One line of text as outlines. Runs can differ in colour. */
export function text(
  runs: { value: string; fill: string }[],
  {
    x,
    y,
    size,
    align = "middle",
  }: {
    x: number;
    y: number;
    size: number;
    align?: "start" | "middle" | "end";
  },
): string {
  const scale = size / UNITS_PER_EM;
  const total = runs.reduce((sum, r) => sum + textWidth(r.value, size), 0);
  let cursor = x - total * { start: 0, middle: 0.5, end: 1 }[align];
  return runs
    .map(({ value, fill }) => {
      const paths = outlines(value).map(([advance, d]) => {
        const at = cursor;
        cursor += advance * scale;
        return d
          ? `<path transform="translate(${n(at)} ${n(y)}) scale(${scale} ${-scale})" d="${d}"/>`
          : "";
      });
      return `<g fill="${fill}">${paths.join("")}</g>`;
    })
    .join("");
}

export function daysLeftLabel(daysLeft: number): string {
  if (daysLeft === 0) return "Last day of the year";
  return daysLeft === 1 ? "1 day left" : `${daysLeft} days left`;
}
