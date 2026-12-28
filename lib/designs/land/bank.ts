import { ease } from "../noise";
import { clamp } from "../svg";
import { type Canvas, hash, noise2, type Rgb } from "./canvas";
import type { Look } from "./country";
import { blend, under } from "./light";
import { bush } from "./trees";
import type { View } from "./view";

/**
 * Where a rise of grass ends by the sea: a low bank with bushes on it. In open
 * water a beach of its own lies before that, and on the shore the one that is
 * there already.
 */

const SNOW: Rgb = [236, 242, 250];
const SAND: Rgb = [226, 200, 158];
const EARTH: Rgb = [112, 90, 62];
const STONE: Rgb = [150, 144, 134];
const SCRUB: Rgb = [118, 116, 74];
const GREEN: Rgb = [84, 104, 52];

/** It begins here, and runs out of the picture on the other side. */
export const BANK_FROM = 600;

/** Units below the horizon: steep beside the words, and nearly flat behind. */
export const bankAt = (x: number) =>
  64 +
  110 * (1 - ease(610, 790, x)) ** 1.6 +
  1.6 * Math.sin(x / 27) +
  0.9 * Math.sin(x / 9);

/** The beach is wide beside us, and far behind only seen here and there. */
const waterAt = (x: number) =>
  bankAt(x + 8 + 34 * noise2(x / 60, 3.5, 67)) -
  1 -
  9 * noise2(x / 38, 1.5, 61) -
  1.5 * noise2(x / 9, 4.5, 62);

/** Bushes on it: across, how far below its edge, and how large. */
const BUSHES = [
  [676, 9, 10],
  [690, 8, 13],
  [704, 8, 11],
  [716, 5, 8],
  [727, 3, 5],
  [796, 1, 4],
  [807, 2, 8],
  [905, 1, 7],
  [984, 1, 6],
  [996, 3, 10],
];

const leafOf = ({ cover }: Look) => (cover === "bare" ? SCRUB : GREEN);

/** Draws it with the light of the hour, and `mist` as the share of air before it. */
export function drawBank(view: View, mist: number) {
  const { horizon, k, look } = view;
  if (view.isInSea) drawBeach(view, mist);
  drawEdge(view, mist);
  const bare = leafOf(look);
  for (const [i, [x, deep, r]] of BUSHES.entries()) {
    const tint = 0.85 + 0.3 * hash(i, 1, look.seed + 655);
    const leaf = bare.map((v) => v * tint) as Rgb;
    const foot = horizon + (bankAt(x) + deep) * k;
    bush(view, mist, x, foot, r * k, leaf, look.seed + i * 5);
  }
}

/** Sand down to the water, wet where the last wave ran back, and a few stones. */
function drawBeach(view: View, mist: number) {
  const { canvas, horizon, k, darkness, lamp, look } = view;
  const { scale, width, air } = canvas;
  const dry = under(
    blend(SAND, SNOW, look.white * 0.85),
    lamp,
    0.1 + 0.6 * lamp.up,
    0.72,
  );
  const light: Rgb = [air[0], air[1], air[2]];
  const damp = blend(blend(light, dry, 0.3), EARTH, 0.2 * lamp.up);
  const foam = blend(light, [255, 255, 255], 0.5 - 0.4 * darkness);
  for (let px = Math.floor(BANK_FROM * scale); px < width; px++) {
    const x = px / scale;
    const edge = canvas.row(horizon + waterAt(x) * k);
    const end = canvas.row(horizon + bankAt(x) * k);
    const isBroken = noise2(x / 15, 9.5, 64) > 0.42;
    const strong = 0.55 + 0.45 * noise2(x / 7, 2.5, 66);
    // A second, broken line where the next wave is on its way.
    const next = edge - (6 + 3 * noise2(x / 50, 7.5, 63)) * scale * k;
    if (isBroken) line(canvas, px, next, 1.1, foam, 0.3 * strong);
    for (let y = Math.max(0, Math.floor(edge)); y < end; y++) {
      const past = (y + 0.5 - edge) / scale;
      const soak = 1 - ease(1, 9, past);
      const tone = 1 + 0.2 * (noise2(x / 24, past / 6, 65) - 0.5);
      const cover = clamp(y + 1 - edge, 0, 1);
      canvas.dot(
        px,
        y,
        (dry[0] + (damp[0] - dry[0]) * soak) * tone,
        (dry[1] + (damp[1] - dry[1]) * soak) * tone,
        (dry[2] + (damp[2] - dry[2]) * soak) * tone,
        cover,
        mist,
      );
    }
    line(canvas, px, edge, 1.3, foam, 0.7 * strong);
  }
  const stone = under(blend(STONE, SNOW, look.white * 0.6), lamp, 0.3, 0.66);
  const shade = under(STONE, lamp, 0.05, 0.4);
  const veil = new Float32Array(canvas.rows).fill(mist);
  for (let i = 0; i < 18; i++) {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, look.seed + 671));
    const x = 670 + 330 * a ** 1.6;
    const [from, to] = [waterAt(x), bankAt(x)];
    const y = horizon + (from + (0.2 + 0.6 * b) * (to - from)) * k;
    const r = (1.2 + 1.3 * c) * (x < 760 ? 1 : 0.6);
    canvas.box(x - r, y - 0.5 * r * k, x + r, y + 0.4 * r * k, shade, veil);
    canvas.box(x - 0.8 * r, y - r * k, x + 0.8 * r, y, stone, veil);
  }
}

/** One dot across, and so many down with soft ends. */
function line(
  canvas: Canvas,
  px: number,
  at: number,
  thick: number,
  [r, g, b]: Rgb,
  opacity: number,
) {
  for (let y = Math.floor(at - thick); y <= at + thick; y++) {
    const cover = clamp(thick - Math.abs(y + 0.5 - at), 0, 1);
    canvas.dot(px, y, r, g, b, cover * opacity, 0);
  }
}

/** The dark edge of the turf, thicker where it is steep, and grass that hides it. */
function drawEdge(view: View, mist: number) {
  const { canvas, horizon, k, lamp, look } = view;
  const { scale, width } = canvas;
  const earth = under(blend(EARTH, SNOW, look.white * 0.5), lamp, 0.12, 0.6);
  const blade = blend(leafOf(look), SNOW, look.white * 0.6);
  const turf = under(blade, lamp, 0.1 + 0.4 * lamp.up, 0.8);
  // The ground behind it is a coarse picture, and would let sand shine through.
  const deep = 7 * scale * k;
  for (let px = Math.floor(BANK_FROM * scale); px < width; px++) {
    const x = px / scale;
    const end = canvas.row(horizon + bankAt(x) * k);
    const steep = clamp(bankAt(x - 4) - bankAt(x + 4), 0, 9);
    const from = end - (0.7 + 0.5 * steep) * scale * k;
    const dark = 0.5 + 0.5 * noise2(x / 13, 2.5, 68);
    for (let y = Math.max(0, Math.floor(from)); y < end + 1; y++) {
      const cover = clamp(y + 1 - from, 0, 1) * clamp(end + 1 - y, 0, 1);
      canvas.dot(px, y, earth[0], earth[1], earth[2], cover * dark, mist);
    }
    for (let y = Math.max(0, Math.floor(end)); y < end + deep; y++) {
      const cover = clamp(y + 1 - end, 0, 1) * ease(end + deep, end + 1, y);
      canvas.dot(px, y, turf[0], turf[1], turf[2], cover, mist);
    }
  }
  const tones = [0.5, 0.75, 1].map((open) =>
    under(blade, lamp, 0.5 * open * lamp.up, open),
  );
  const veil = new Float32Array(canvas.rows).fill(mist);
  for (let i = 0; i < 90; i++) {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, look.seed + 691));
    // They stand together, on whole dots so that they are sharp.
    const x = Math.round((690 + 310 * a) * scale) / scale;
    if (noise2(x / 16, 5.5, 69) < 0.42) continue;
    const foot = horizon + (bankAt(x) + 1.5 * c) * k;
    const top = foot - (1.8 + 3.4 * b) * k;
    canvas.box(x, top, x + 1 / scale, foot, tones[i % 3], veil);
  }
}
