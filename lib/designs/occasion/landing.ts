import { hash } from "../land/canvas";
import type { Lakeside } from "../land/lakeside";
import { clamp, mix, n } from "../svg";
import { person } from "./dancers";
import type { Evening } from "./lights";
import { paint } from "./paint";
import type { Point } from "./room";

/** Where the grass meets the water, across and in units below the horizon. */
const SHORE = [
  [1000, 116],
  [966, 119],
  [938, 126],
  [908, 141],
  [884, 156],
  [856, 166],
  [820, 188],
];

/** Colours by the water, which take the light of the fire while it burns. */
type Tone = (color: string, lit?: number, open?: number) => string;

const toneBy =
  (evening: Evening, fire: number): Tone =>
  (color, lit = 0.4, open = 0.95) =>
    mix(
      paint(evening, color, evening.horizon, { lit, open }),
      mix(color, "#ff9a45", 0.5),
      0.4 * fire * clamp(0.35 + lit, 0, 1),
    );

/**
 * A bit of shore on our side of the water: a red cabin with young birches at
 * its door, a pier with a rowing boat, and people who look at the fire.
 */
export function drawLanding(
  evening: Evening,
  near: Lakeside,
  { fire, isOut }: { fire: number; isOut: boolean },
): string {
  const tone = toneBy(evening, fire);
  const { cabin, pier } = near;
  const back = { x: 978, y: cabin.foot - 0.6 * cabin.metre };
  const front = { x: 990, y: cabin.foot + 2.6 * cabin.metre };
  return (
    birch(back, 9.4 * cabin.metre, 1, tone) +
    shore(evening, tone) +
    drawPier(near, tone) +
    drawCabin(near, tone, evening.strength) +
    birch(front, 9 * cabin.metre, 2, tone) +
    boat(pier, tone) +
    (isOut ? guests({ ...evening, strength: fire }, near) : "")
  );
}

/** Grass down to the water. It goes away into the shade that the words have. */
function shore({ horizon, k, uid, seed }: Evening, tone: Tone): string {
  const at = (down: number) => horizon + down * k;
  const line = SHORE.map(([x, down]) => `${x} ${n(at(down))}`);
  const id = `${uid}shore`;
  // On a short screen the words begin closer to the horizon.
  const end = 176 - 165 * (1 - k);
  const fade = (color: string, name: string) =>
    `<linearGradient id="${id}${name}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(at(end - 54))}" x2="0" y2="${n(at(end))}"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`;
  const reeds = Array.from({ length: 34 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 760));
    const x = 846 + 70 * a;
    const next = SHORE.findIndex(([at]) => at <= x);
    const [[x0, y0], [x1, y1]] = [SHORE[next - 1], SHORE[next]];
    const down = y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) + 1 - 3 * b;
    return `M${n(x)} ${n(at(down))}l${n(3 * (c - 0.5))} ${n(-(9 + 7 * c) * k)}`;
  });
  return `${fade(tone("#7f9450", 0.42, 0.85), "a")}${fade(tone("#8f8a58", 0.35, 0.85), "b")}<path d="M${line.join("L")}V${n(at(188))}H1000Z" fill="url(#${id}a)"/><path d="M${line.join("L")}" fill="none" stroke="url(#${id}b)" stroke-width="1.6"/><path d="${reeds.join("")}" stroke="url(#${id}b)" stroke-width="1"/>`;
}

/** A birch as we see it from close by: a white stem and leaves in the light. */
function birch({ x, y }: Point, tall: number, salt: number, tone: Tone) {
  const leaves: string[][] = [[], [], []];
  for (let i = 0; i < 230; i++) {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, 40 + salt));
    const up = 0.32 + 0.66 * a;
    const half = 0.23 * Math.sin(Math.PI * clamp((up - 0.24) / 0.8, 0, 1));
    const across = (b * 2 - 1) * half;
    const step = clamp(Math.round(1 - 4 * across + 2.4 * (c - 0.5)), 0, 2);
    const dot = `M${n(x + across * tall)} ${n(y - up * tall)}h0`;
    leaves[step].push(dot);
  }
  const green = ["#465f2b", "#66853a", "#8aa650"].map(
    (color, i) =>
      `<path d="${leaves[i].join("")}" stroke="${tone(color, 0.1 + 0.25 * i)}" stroke-width="${n(0.062 * tall)}"/>`,
  );
  const marks = [0.08, 0.17, 0.23, 0.33].map(
    (up) => `M${n(x - 0.012 * tall)} ${n(y - up * tall)}h${n(0.02 * tall)}`,
  );
  return `<g fill="none" stroke-linecap="round">${green[0]}<path d="M${n(x)} ${n(y)}V${n(y - 0.62 * tall)}" stroke="${tone("#efebe0", 0.5)}" stroke-width="${n(0.034 * tall)}"/><path d="${marks.join("")}" stroke="${tone("#3c3634", 0.1)}" stroke-width=".8"/>${green[1]}${green[2]}</g>`;
}

function drawPier({ pier }: Lakeside, tone: Tone): string {
  const { x, to, y, metre: m } = pier;
  const top = y - 0.55 * m;
  const posts = Array.from(
    { length: 4 },
    (_, i) => `M${n(x + 2 + i * 1.9 * m)} ${n(top)}v${n(1.05 * m)}`,
  );
  return `<path d="${posts.join("")}" stroke="${tone("#8a7a66", 0.1, 0.5)}" stroke-width="${n(0.24 * m)}"/><path d="M${n(x + 1)} ${n(top - 0.4 * m)}H${n(to)}V${n(top + 0.08 * m)}H${n(x - 1)}Z" fill="${tone("#c4b498", 0.5)}"/><path d="M${n(x - 1)} ${n(top + 0.08 * m)}H${n(to)}v${n(0.22 * m)}H${n(x - 1)}Z" fill="${tone("#8f7f68", 0.1, 0.6)}"/>`;
}

function drawCabin({ cabin }: Lakeside, tone: Tone, darkness: number): string {
  const { x, foot, metre: m } = cabin;
  const at = (across: number, up: number) =>
    `${n(x + across * m)} ${n(foot - up * m)}`;
  const box = (left: number, right: number, low: number, high: number) =>
    `M${at(left, low)}H${n(x + right * m)}V${n(foot - high * m)}H${n(x + left * m)}Z`;
  const fill = (d: string, color: string) => `<path d="${d}" fill="${color}"/>`;
  const wide = (1000 - x) / m;
  const logs = Array.from(
    { length: 8 },
    (_, i) => `M${at(0, 0.3 * (i + 1))}H1000`,
  );
  const red = "#a4452f";
  const white = tone("#f0ece2", 0.45);
  const glass = mix(tone("#5c6874", 0.3, 0.8), "#ffcf86", 0.9 * darkness);
  return (
    // The end toward the water, the wall, and the roof over both.
    fill(
      `M${at(0, 0)}V${n(foot - 2.7 * m)}L${at(-1, 4.9)}L${at(-2.05, 2.85)}V${n(foot - 0.75 * m)}Z`,
      tone(red, 0.12, 0.62),
    ) +
    fill(box(0, wide, 0, 2.7), tone(red, 0.4, 0.85)) +
    `<path d="${logs.join("")}" stroke="${tone(red, 0.05, 0.5)}" stroke-width="${n(0.06 * m)}"/>` +
    fill(
      `M${at(-1.15, 5.05)}H1000V${n(foot - 2.6 * m)}H${n(x - 0.4 * m)}Z`,
      tone("#6c6e68", 0.4, 0.9),
    ) +
    fill(box(-0.4, wide, 2.38, 2.6), white) +
    fill(box(1.38, 2.52, 0, 2.1) + box(3.87, 5.13, 0.9, 2), white) +
    fill(box(1.5, 2.4, 0, 2), tone("#6e5a45", 0.3, 0.8)) +
    fill(box(4, 5, 1.03, 1.87), glass) +
    [1.12, 2.78].map((across) => sprig(x + across * m, foot, m, tone)).join("")
  );
}

/** A young birch, cut and put beside the door. */
function sprig(x: number, foot: number, m: number, tone: Tone): string {
  const leaves = ["#6f9c3a", "#a3c558"].map((color, kind) => {
    const dots = Array.from({ length: 12 }, (_, i) => {
      const up = 0.7 + 1.9 * hash(i, 1, 61 + kind);
      const half = 0.4 * Math.sin(Math.PI * clamp((up - 0.4) / 2.4, 0, 1));
      const across = (hash(i, 2, 61 + kind) * 2 - 1) * half;
      return `M${n(x + across * m)} ${n(foot - up * m)}h0`;
    });
    return `<path d="${dots.join("")}" stroke="${tone(color, 0.2 + 0.3 * kind)}" stroke-width="${n(0.32 * m)}"/>`;
  });
  return `<g fill="none" stroke-linecap="round"><path d="M${n(x)} ${n(foot)}v${n(-1.7 * m)}" stroke="${tone("#eeeae0")}" stroke-width="${n(0.1 * m)}"/>${leaves.join("")}</g>`;
}

/** A rowing boat that is tied to the end of the pier. */
function boat({ x, y, metre: m }: Lakeside["pier"], tone: Tone): string {
  const [left, right] = [x - 4.7 * m, x - 0.5 * m];
  const top = y - 0.12 * m;
  const long = right - left;
  const at = (across: number, dy: number) =>
    `${n(left + across * long)} ${n(top + dy * m)}`;
  const hull = `M${at(0, -0.2)}Q${at(0.5, 0.22)} ${at(1, -0.08)}L${at(0.94, 0.52)}H${n(left + 0.16 * long)}Q${at(0.05, 0.36)} ${at(0, -0.2)}Z`;
  const inside = `M${at(0, -0.2)}Q${at(0.5, -0.3)} ${at(1, -0.08)}Q${at(0.5, 0.22)} ${at(0, -0.2)}Z`;
  return `<path d="M${at(0.1, 0.62)}H${n(left + 0.96 * long)}" stroke="#0b1626" stroke-opacity=".45" stroke-width="${n(0.3 * m)}" stroke-linecap="round"/><path d="${hull}" fill="${tone("#f2ede2", 0.45)}"/><path d="${inside}" fill="${tone("#7d5638", 0.1)}"/><path d="M${at(0.42, -0.12)}l${n(0.03 * long)} ${n(0.18 * m)}M${at(0.7, -0.14)}l${n(0.02 * long)} ${n(0.18 * m)}" stroke="${tone("#c9a878")}" stroke-width="${n(0.22 * m)}"/><path d="M${at(1, -0.06)}Q${n(right + 0.3 * m)} ${n(top + 0.2 * m)} ${n(x + 0.3 * m)} ${n(y - 0.7 * m)}" fill="none" stroke="${tone("#d8cdb8")}" stroke-width=".7"/>`;
}

/** People who have come to see it: some on the pier, some on the grass. */
function guests(evening: Evening, { pier, cabin }: Lakeside): string {
  const m = pier.metre;
  const deck = pier.y - 0.62 * m;
  const all: [x: number, y: number, tall: number, seed: number][] = [
    [pier.x + 0.8 * m, deck, 1.76, 1],
    [pier.x + 1.7 * m, deck, 1.66, 15],
    [pier.x + 3.9 * m, deck, 1.2, 20],
    [pier.x + 4.8 * m, deck, 1.7, 27],
    [cabin.x - 1.2 * m, cabin.foot + 1.7 * m, 1.74, 34],
    [cabin.x + 1.9 * m, cabin.foot + 2 * m, 1.68, 46],
  ];
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${all
    .map(([x, y, tall, seed]) =>
      person(evening, { x, y }, { metre: m, tall, seed, step: 0.15 }),
    )
    .join("")}</g>`;
}
