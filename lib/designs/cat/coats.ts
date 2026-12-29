import type { Rgb } from "../land/canvas";
import { pngLink } from "../png";
import { clamp } from "../svg";
import { COATS, type CoatName } from "./coat-list";
import { type Look, paintEyes } from "./eyes";
import { FLOOR, floorSize, SLOPE } from "./floor";

/**
 * Cats that were drawn beforehand, hair by hair, by `scripts/build-cats.mts`.
 * What is kept is not a picture but how each dot takes the light, so the same
 * cat can sit in any light of any hour.
 */
export interface CoatMap {
  wide: number;
  tall: number;
  /**
   * Three numbers a dot, in four pictures one below the other: tone, light from
   * all around and cover, then the three lights from outside, then the lamp,
   * the share of a colour that is not of the coat and small flames on the sill,
   * and that colour. After them comes what it does to the light on the wood.
   */
  data: Uint8Array | Uint8ClampedArray;
}

const kept = new Map<CoatName, CoatMap>();

/** Reads a stored picture, three numbers a dot. Differs in page and server. */
type Read = (file: string) => Promise<{
  wide: number;
  tall: number;
  data: Uint8Array | Uint8ClampedArray;
}>;

const coming = new Map<CoatName, Promise<void>>();
const missed = new Set<CoatName>();
/** Those with no file, or one that is out of date. */
const broken = new Set<CoatName>();
const listeners = new Set<() => void>();

/** The cat in the same pose without anything on, and then the sitting one. */
function plainOf(name: CoatName): CoatName | null {
  if (name === "greet") return null;
  if (name.startsWith("lie-asleep-")) return "lie-asleep";
  if (name.startsWith("lie-")) return "lie";
  return /^(lie|greet|look)/.test(name) ? "greet" : null;
}

/** The one that can be shown for a name, or null if there is none. */
function standIn(name: CoatName): CoatName | null {
  let own: CoatName | null = name;
  while (own && broken.has(own)) own = plainOf(own);
  return own;
}

/**
 * Gets some cats ready, because a design cannot wait while it draws. If one
 * cannot be read its stand-in is, so that there is always a picture.
 */
export async function loadCoats(names: CoatName[], read: Read) {
  await Promise.all(
    names.map((name) => {
      if (kept.has(name)) return null;
      const load =
        coming.get(name) ??
        read(`cats/${name}.png`)
          .then(({ wide, tall, data }) => {
            const { perCm, frame } = COATS[name];
            const own = Math.ceil((frame[3] - frame[1]) * perCm);
            const { across, deep } = floorSize(frame);
            const full = own * 4 * wide * 3 + across * deep * FLOOR.lights;
            const isWhole =
              wide === Math.ceil((frame[2] - frame[0]) * perCm) &&
              tall * wide * 3 >= full;
            if (!isWhole) throw new Error(`${name} has to be drawn again`);
            kept.set(name, { wide, tall: own, data });
            broken.delete(name);
            missed.delete(name);
            for (const tell of listeners) tell();
          })
          .catch(async (error) => {
            console.warn(`[cats] ${name} cannot be shown:`, error);
            broken.add(name);
            missed.delete(name);
            const other = standIn(name);
            if (other) await loadCoats([other], read);
            for (const tell of listeners) tell();
          })
          .finally(() => coming.delete(name));
      coming.set(name, load);
      return load;
    }),
  );
}

/** Cats that a drawing had to leave out, since they were not there yet. */
export const missedCoats = () => [...missed];

/** How many have come in, for a page that draws again with each. */
export const countCoats = () => kept.size + broken.size;
export function onCoat(tell: () => void) {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

/** How much room one takes, in units of the drawing. */
export function sizeOf(name: CoatName, size: number) {
  const [left, , right, top] = COATS[name].frame;
  return { wide: (right - left) * size, tall: top * size };
}

/** How strong each light is, for red, green and blue. 1 is as in daylight. */
export interface Lights {
  ambient: Rgb;
  /** From outside: the left, above and the right, as the picture shows them. */
  left?: Rgb;
  top?: Rgb;
  right?: Rgb;
  lamp?: Rgb;
  /** Small flames on the sill, to the right of it. */
  low?: Rgb;
  /** How much of its colour fur loses in this light, from 0 to 1. */
  mute?: number;
  /**
   * What the open sky behind it leaves along its outline, and how far down that
   * goes, in units of the drawing: below, there is wood behind it.
   */
  rim?: { color: Rgb; until: number };
}

/** White, cream, two of ginger, a dark stripe, and the marks of the face. */
const FUR: [number, Rgb][] = [
  [0, [243, 238, 229]],
  [0.31, [233, 208, 172]],
  [0.53, [208, 154, 102]],
  [0.7, [172, 106, 62]],
  [0.88, [126, 72, 42]],
  [1, [44, 28, 22]],
];

export const toLinear = (v: number) => (v / 255) ** 2.2;
/** The colour of the fur for each of 256 shades, as amounts of light. */
const SHADES = Float32Array.from({ length: 256 * 3 }, (_, i) => {
  const [t, c] = [Math.floor(i / 3) / 255, i % 3];
  const k = Math.max(
    1,
    FUR.findIndex(([at]) => at >= t),
  );
  const [[a, from], [b, to]] = [FUR[k - 1], FUR[k]];
  return toLinear(from[c] + ((to[c] - from[c]) * (t - a)) / (b - a));
});
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => toLinear(i));
/**
 * Back to what a screen wants. Bright light bends over instead of burning. The
 * table goes by the root of the light, so that dark places keep their steps.
 */
const STEPS = 4096;
const MOST = 4;
const SCREEN = Uint8Array.from({ length: STEPS + 1 }, (_, i) => {
  const v = (i / STEPS) ** 2 * MOST;
  const soft = v < 0.55 ? v : 0.55 + 0.45 * (1 - Math.exp(-(v - 0.55) / 0.45));
  return Math.round(255 * soft ** (1 / 2.2));
});
const TO_STEP = STEPS / Math.sqrt(MOST);
/** One channel of a dot, from the amount of light. */
export const onScreen = (light: number) =>
  SCREEN[Math.min(STEPS, Math.sqrt(light) * TO_STEP + 0.5) | 0];

/** The mean of each dot and its neighbours along rows and then columns. */
function blurred(
  from: Uint8ClampedArray,
  wide: number,
  tall: number,
  r: number,
): Float32Array {
  const across = new Float32Array(wide * tall);
  const both = new Float32Array(wide * tall);
  const all = 1 / (2 * r + 1);
  for (let y = 0; y < tall; y++) {
    const row = y * wide;
    let sum = 0;
    for (let x = -r; x < wide; x++) {
      if (x + r < wide) sum += from[row + x + r];
      if (x - r - 1 >= 0) sum -= from[row + x - r - 1];
      if (x >= 0) across[row + x] = sum * all;
    }
  }
  const sums = new Float32Array(wide);
  for (let y = -r; y < tall; y++) {
    const [add, drop, row] = [(y + r) * wide, (y - r - 1) * wide, y * wide];
    if (y + r < tall) for (let x = 0; x < wide; x++) sums[x] += across[add + x];
    if (y - r - 1 >= 0)
      for (let x = 0; x < wide; x++) sums[x] -= across[drop + x];
    if (y >= 0) for (let x = 0; x < wide; x++) both[row + x] = sums[x] * all;
  }
  return both;
}

/** Light of the sky that comes round the fur, most of it from above. */
function edgeWithSky(
  pixels: Uint8ClampedArray,
  cover: Uint8ClampedArray,
  {
    wide,
    tall,
    r,
    last,
  }: { wide: number; tall: number; r: number; last: number },
  color: Rgb,
) {
  const soft = blurred(cover, wide, tall, r);
  const end = Math.min(tall - 1, Math.ceil(last));
  for (let y = 1; y < end; y++) {
    // It is gone where the wood begins.
    const near = Math.min(1, (last - y) / (6 * r));
    for (let x = 1; x < wide - 1; x++) {
      const i = y * wide + x;
      if (cover[i] < 40) continue;
      const open = 1 - soft[i] / 255;
      if (open < 0.04) continue;
      const [gx, gy] = [
        soft[i + 1] - soft[i - 1],
        soft[i + wide] - soft[i - wide],
      ];
      const up = gy / (Math.hypot(gx, gy) + 0.01);
      const by = near * Math.min(1, 1.9 * open) ** 1.5 * (0.7 + 0.3 * up);
      for (let k = 0; k < 3; k++) {
        const at = i * 4 + k;
        const own = LINEAR[pixels[at]];
        pixels[at] = onScreen(
          own + color[k] * by * (0.35 + 0.65 * Math.sqrt(own)),
        );
      }
    }
  }
}

export interface Placed {
  /** The cat as an <image>. */
  image: string;
  /** How much of each dot it covers. */
  cover: Uint8ClampedArray;
  /** Red, green, blue and cover of each dot. */
  pixels: Uint8ClampedArray;
  wide: number;
  tall: number;
  left: number;
  top: number;
  /**
   * Dims the lights that reach a place on the wood, given in units of the
   * drawing: all around, left, above, right, the lamp, small flames.
   */
  dim: (x: number, y: number, lights: Float32Array) => void;
}

/**
 * Draws a stored cat in the light of the moment. `x` and `y` say where the spot
 * that it rests on goes, `size` how many units a centimetre of it takes.
 */
export function placeCoat(
  wanted: CoatName,
  {
    x,
    y,
    size,
    scale,
    lights,
    flip = false,
    look,
  }: {
    x: number;
    y: number;
    size: number;
    scale: number;
    lights: Lights;
    flip?: boolean;
    look?: Look;
  },
): Placed | null {
  const name = standIn(wanted);
  if (!name) return null;
  const map = kept.get(name);
  if (!map) {
    missed.add(name);
    return null;
  }
  const { perCm, frame } = COATS[name];
  const [from, , , up] = frame;
  // Dots of the map for each dot of the phone.
  const step = perCm / (size * scale);
  const spread = map.wide / step;
  const start = flip ? -(from + map.wide / perCm) : from;
  const left = Math.floor((x + start * size) * scale);
  const top = Math.floor((y - up * size) * scale);
  const wide = Math.ceil(spread) + 1;
  const tall = Math.ceil(map.tall / step) + 1;
  const pixels = new Uint8ClampedArray(wide * tall * 4);
  const cover = new Uint8ClampedArray(wide * tall);
  const { data } = map;
  const row = map.wide * 3;
  const second = map.tall * row;
  const third = 2 * second;
  const none: Rgb = [0, 0, 0];
  const { ambient, lamp = none, low = none, top: above = none } = lights;
  const { mute = 0 } = lights;
  // In a mirror the light from the left comes from the right.
  const one = (flip ? lights.right : lights.left) ?? none;
  const two = (flip ? lights.left : lights.right) ?? none;
  const [ar, ag, ab] = ambient;
  const by = 1 / 255;
  // Where the dots of the phone fall between those of the map.
  const offX = (left / scale - x) / size;
  const offY = (y - top / scale) / size;
  for (let py = 0; py < tall; py++) {
    const v = (up - (offY - (py + 0.5) / (size * scale))) * perCm - 0.5;
    const j = Math.floor(v);
    if (j < 0 || j >= map.tall - 1) continue;
    const down = v - j;
    for (let px = 0; px < wide; px++) {
      const cm = offX + (px + 0.5) / (size * scale);
      const u = ((flip ? -cm : cm) - from) * perCm - 0.5;
      const i = Math.floor(u);
      if (i < 0 || i >= map.wide - 1) continue;
      const over = u - i;
      const a = j * row + i * 3;
      const b = a + 3;
      const c = a + row;
      const d = c + 3;
      const wd = over * down;
      const wc = down - wd;
      const wb = over - wd;
      const wa = 1 - over - down + wd;
      const share =
        data[a + 2] * wa +
        data[b + 2] * wb +
        data[c + 2] * wc +
        data[d + 2] * wd;
      if (share < 1) continue;
      // Dots at the edge count for as much as there is hair in them.
      const ha = (data[a + 2] * wa) / share;
      const hb = (data[b + 2] * wb) / share;
      const hc = (data[c + 2] * wc) / share;
      const hd = (data[d + 2] * wd) / share;
      const tone = data[a] * ha + data[b] * hb + data[c] * hc + data[d] * hd;
      const all =
        (data[a + 1] * ha +
          data[b + 1] * hb +
          data[c + 1] * hc +
          data[d + 1] * hd) *
        by;
      const s = second;
      const l1 =
        data[a + s] * ha +
        data[b + s] * hb +
        data[c + s] * hc +
        data[d + s] * hd;
      const l2 =
        data[a + s + 1] * ha +
        data[b + s + 1] * hb +
        data[c + s + 1] * hc +
        data[d + s + 1] * hd;
      const l3 =
        data[a + s + 2] * ha +
        data[b + s + 2] * hb +
        data[c + s + 2] * hc +
        data[d + s + 2] * hd;
      const t = third;
      const l4 =
        (data[a + t] * ha +
          data[b + t] * hb +
          data[c + t] * hc +
          data[d + t] * hd) *
        by;
      const skin =
        (data[a + t + 1] * ha +
          data[b + t + 1] * hb +
          data[c + t + 1] * hc +
          data[d + t + 1] * hd) *
        by;
      const flame =
        (data[a + t + 2] * ha +
          data[b + t + 2] * hb +
          data[c + t + 2] * hc +
          data[d + t + 2] * hd) *
        by;
      const shade = Math.round(tone) * 3;
      const at = (py * wide + px) * 4;
      const light0 =
        ar * all +
        (one[0] * l1 + above[0] * l2 + two[0] * l3) * by +
        lamp[0] * l4 +
        low[0] * flame;
      const light1 =
        ag * all +
        (one[1] * l1 + above[1] * l2 + two[1] * l3) * by +
        lamp[1] * l4 +
        low[1] * flame;
      const light2 =
        ab * all +
        (one[2] * l1 + above[2] * l2 + two[2] * l3) * by +
        lamp[2] * l4 +
        low[2] * flame;
      let red = SHADES[shade];
      let green = SHADES[shade + 1];
      let blue = SHADES[shade + 2];
      if (skin > 0.002) {
        // Each neighbour counts for as much of that colour as it has.
        const f = 3 * second;
        const pa = data[a + t + 1] * ha;
        const pb = data[b + t + 1] * hb;
        const pc = data[c + t + 1] * hc;
        const pd = data[d + t + 1] * hd;
        const all = 1 / (pa + pb + pc + pd);
        const own = (k: number) =>
          LINEAR[
            Math.round(
              (data[a + f + k] * pa +
                data[b + f + k] * pb +
                data[c + f + k] * pc +
                data[d + f + k] * pd) *
                all,
            )
          ];
        red += (own(0) - red) * skin;
        green += (own(1) - green) * skin;
        blue += (own(2) - blue) * skin;
      }
      if (mute > 0) {
        const grey = (0.3 * red + 0.6 * green + 0.1 * blue) * mute;
        red = red * (1 - mute) + grey;
        green = green * (1 - mute) + grey;
        blue = blue * (1 - mute) + grey;
      }
      pixels[at] = onScreen(red * light0);
      pixels[at + 1] = onScreen(green * light1);
      pixels[at + 2] = onScreen(blue * light2);
      pixels[at + 3] = share;
      cover[py * wide + px] = share;
    }
  }
  if (lights.rim)
    edgeWithSky(
      pixels,
      cover,
      {
        wide,
        tall,
        r: Math.max(1, Math.round(0.42 * size * scale)),
        last: lights.rim.until * scale - top,
      },
      lights.rim.color,
    );
  const { eyes } = COATS[name] as {
    eyes?: [number, number, number, number?][];
  };
  if (look && eyes)
    paintEyes(
      pixels,
      wide,
      tall,
      eyes.map(([u, v, r, lid]) => [
        (x + (flip ? -u : u) * size) * scale - left,
        (y - v * size) * scale - top,
        r * size * scale,
        lid,
      ]),
      look,
    );
  const { across, deep } = floorSize(frame);
  const cells = across * deep;
  const base = 4 * second;
  const dim = (px: number, py: number, lights: Float32Array) => {
    const cm = (px - x) / size;
    const u = ((flip ? -cm : cm) - from + FLOOR.side) * FLOOR.perCm - 0.5;
    const v = ((py - y) / (size * SLOPE) - FLOOR.back) * FLOOR.perCm - 0.5;
    const i = Math.floor(u);
    const j = Math.floor(v);
    if (i < 0 || j < 0 || i >= across - 1 || j >= deep - 1) return;
    const [p, q] = [u - i, v - j];
    // Its shadow fades before the grid ends.
    const edge = clamp(Math.min(i, across - 1 - i) / 12, 0, 1);
    for (let k = 0; k < FLOOR.lights; k++) {
      const at = base + k * cells + j * across + i;
      const dark =
        (data[at] * (1 - p) + data[at + 1] * p) * (1 - q) +
        (data[at + across] * (1 - p) + data[at + across + 1] * p) * q;
      // In a mirror the light from the left comes from the right.
      const to = flip && (k === 1 || k === 3) ? 4 - k : k;
      lights[to] *= 1 - (dark / 255) * edge;
    }
  };
  return {
    dim,
    image: `<image x="${left / scale}" y="${top / scale}" width="${wide / scale}" height="${tall / scale}" href="${pngLink(wide, tall, pixels)}"/>`,
    cover,
    pixels,
    wide,
    tall,
    left: clamp(left, -1e5, 1e5),
    top,
  };
}
