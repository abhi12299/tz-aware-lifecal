/**
 * Writes lib/designs/moon-map.ts and lib/designs/jupiter-map.ts: the surfaces
 * that Live sky paints, cut down from NASA's public-domain maps to what a phone
 * can show. The originals are too big to keep here, so download them first:
 *
 * - The Moon's colour, from Lunar Reconnaissance Orbiter's camera, and its
 *   height, from the same craft's laser altimeter (NASA's Scientific
 *   Visualization Studio):
 *   https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_1k.jpg
 *   https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_3_8bit.jpg
 * - Jupiter, from Cassini (NASA/JPL/Space Science Institute):
 *   https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia07/pia07782/PIA07782.jpg
 *
 * All three are flat maps with north at the top, running eastward from left to
 * right. The Moon's have the middle of the side we see at their centre.
 *
 * Needs ImageMagick. Run with: pnpm build-sky-maps <folder with the three files>
 */

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const folder = process.argv[2];
if (!folder) throw new Error("Say which folder holds NASA's three maps");

/** Pixels across each finished map. The Moon is drawn a little smaller. */
const MOON_SIZE = 256;
const JUPITER_SIZE = 56;

/** How many shades one character can hold. */
const SHADES = 64;

/** How much to lift fine detail: 0 leaves it alone. */
const SHARPEN = 0.8;

/** Swells in the ground wider than this are left out: 1 is the Moon's radius. */
const HILL = 0.17;

type Picture = { width: number; height: number; data: Buffer; depth: number };

function readMap(file: string, width: number, depth: 1 | 3): Picture {
  const height = width / 2;
  const data = execFileSync(
    "magick",
    [
      join(folder, file),
      ...["-resize", `${width}x${height}!`, "-depth", "8"],
      ...(depth === 1 ? ["-colorspace", "Gray", "gray:-"] : ["rgb:-"]),
    ],
    { maxBuffer: 1 << 26 },
  );
  if (data.length !== width * height * depth)
    throw new Error(`${file} is not the map this script expects`);
  return { width, height, data, depth };
}

/** One channel of a map at a longitude and latitude, blending its pixels. */
function lookUp(map: Picture, lon: number, lat: number, channel = 0): number {
  const x = ((lon + 180) / 360) * map.width - 0.5;
  const y = Math.min(
    map.height - 1.001,
    Math.max(0, ((90 - lat) / 180) * map.height - 0.5),
  );
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const at = (column: number, row: number) =>
    map.data[
      (row * map.width + ((column + map.width) % map.width)) * map.depth +
        channel
    ];
  const across = x - left;
  const down = y - top;
  return (
    (at(left, top) * (1 - across) + at(left + 1, top) * across) * (1 - down) +
    (at(left, top + 1) * (1 - across) + at(left + 1, top + 1) * across) * down
  );
}

/**
 * Looks at a ball from far away: calls `sample` for spots spread over every
 * pixel whose middle is on the disc, and averages what it returns.
 */
function photograph(
  size: number,
  sample: (longitude: number, latitude: number) => number,
): Float64Array {
  const picture = new Float64Array(size * size).fill(Number.NaN);
  const SPOTS = 5;
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      const half = size / 2;
      if (Math.hypot(column + 0.5 - half, row + 0.5 - half) >= half) continue;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < SPOTS * SPOTS; i++) {
        const x = ((column + ((i % SPOTS) + 0.5) / SPOTS) / size) * 2 - 1;
        const y =
          1 - ((row + (Math.floor(i / SPOTS) + 0.5) / SPOTS) / size) * 2;
        const away = x * x + y * y;
        if (away >= 1) continue;
        const z = Math.sqrt(1 - away);
        const degrees = 180 / Math.PI;
        sum += sample(Math.atan2(x, z) * degrees, Math.asin(y) * degrees);
        count++;
      }
      picture[row * size + column] = sum / count;
    }
  return picture;
}

/** Blurs a picture of a disc, leaving out the empty corners. */
function blur(picture: Float64Array, size: number, reach: number) {
  const span = Math.ceil(reach * 2.5);
  const weights = Array.from({ length: span * 2 + 1 }, (_, i) =>
    Math.exp(-(((i - span) / reach) ** 2) / 2),
  );
  const pass = (from: Float64Array, step: number) =>
    from.map((value, i) => {
      if (Number.isNaN(value)) return value;
      let sum = 0;
      let total = 0;
      const place = step === 1 ? i % size : Math.floor(i / size);
      for (let k = -span; k <= span; k++) {
        if (place + k < 0 || place + k >= size) continue;
        const near = from[i + k * step];
        if (Number.isNaN(near)) continue;
        sum += near * weights[k + span];
        total += weights[k + span];
      }
      return sum / total;
    });
  return pass(pass(picture, 1), size);
}

/** Packs the disc into text, a character for each pixel, row by row. */
function pack(picture: Float64Array, low: number, high: number): string {
  let text = "";
  for (const value of picture) {
    if (Number.isNaN(value)) continue;
    const share = Math.min(1, Math.max(0, (value - low) / (high - low)));
    const shade = Math.round(share * (SHADES - 1));
    // Printable characters from "(", stepping over the backslash.
    text += String.fromCharCode(shade + (shade < 52 ? 40 : 41));
  }
  return text;
}

const colour = readMap("lroc_color_poles_1k.jpg", 1024, 1);
const height = readMap("ldem_3_8bit.jpg", 1024, 1);
const jupiter = readMap("PIA07782.jpg", 720, 3);

const plain = photograph(MOON_SIZE, (lon, lat) => lookUp(colour, lon, lat));
// The PNG renderer softens every picture it places. This makes up for it.
const soft = blur(plain, MOON_SIZE, 0.8);
const albedo = plain.map((value, i) => value + (value - soft[i]) * SHARPEN);
const ground = photograph(MOON_SIZE, (lon, lat) => lookUp(height, lon, lat));
// Only slopes show, and only small ones look like anything, so take out the
// wide swells. What is left fits in far fewer shades.
const swell = blur(ground, MOON_SIZE, (HILL * MOON_SIZE) / 2);
const hills = ground.map((value, i) => value - swell[i]);

const sorted = [...albedo]
  .filter((v) => !Number.isNaN(v))
  .sort((a, b) => a - b);
const dark = sorted[Math.floor(sorted.length * 0.002)];
const bright = sorted[Math.floor(sorted.length * 0.998)];
/** The map's 8 bits run over roughly 20 km, from lowest ground to highest. */
const KM = 20 / 255;
const RELIEF = 3;

const save = (file: string, text: string) =>
  writeFileSync(new URL(`../lib/designs/${file}`, import.meta.url), text);

save(
  "moon-map.ts",
  `// Generated by scripts/build-sky-maps.mts. Do not edit by hand.
// From NASA's Lunar Reconnaissance Orbiter: brightness from its camera, height
// from its laser altimeter (NASA's Scientific Visualization Studio).

/** Pixels across the disc. Only pixels whose middle is on it are listed. */
export const MOON_MAP_SIZE = ${MOON_SIZE};

/** Shades in the two maps, one character each, running from "(". */
export const SHADES = ${SHADES};

/** How far the lightest height is above the darkest, in Moon radii. */
export const RELIEF = ${((2 * RELIEF) / 1737.4).toFixed(6)};

export const BRIGHTNESS =
  ${JSON.stringify(pack(albedo, dark, bright))};

export const HEIGHT =
  ${JSON.stringify(pack(hills, -RELIEF / KM, RELIEF / KM))};
`,
);

/** The Great Red Spot is at 49 degrees west on this map, 19 off the middle. */
const FACING = -30;

/** A full Jupiter, darker toward its edge, with the spot in view. */
const bands = [0, 1, 2].map((channel) =>
  photograph(JUPITER_SIZE, (lon, lat) => {
    const front =
      Math.cos((lon * Math.PI) / 180) * Math.cos((lat * Math.PI) / 180);
    const shade = 0.36 + 0.64 * front ** 0.55;
    return lookUp(jupiter, lon + FACING, lat, channel) * shade;
  }),
);
// Carry each row's last colour out to the corners, so the rim has no fringe.
const face = Buffer.alloc(JUPITER_SIZE ** 2 * 3);
for (let i = 0; i < JUPITER_SIZE ** 2; i++) {
  const half = JUPITER_SIZE / 2;
  let [x, y] = [(i % JUPITER_SIZE) + 0.5, Math.floor(i / JUPITER_SIZE) + 0.5];
  const away = Math.hypot(x - half, y - half);
  if (away > half - 1) {
    x = half + ((x - half) * (half - 1)) / away;
    y = half + ((y - half) * (half - 1)) / away;
  }
  const from = Math.floor(y) * JUPITER_SIZE + Math.floor(x);
  for (const channel of [0, 1, 2]) face[i * 3 + channel] = bands[channel][from];
}
const photo = execFileSync(
  "magick",
  [
    ...["-size", `${JUPITER_SIZE}x${JUPITER_SIZE}`, "-depth", "8", "rgb:-"],
    ...["-modulate", "112,135", "-sampling-factor", "4:4:4"],
    ...["-strip", "-quality", "88", "jpg:-"],
  ],
  { input: face },
);

save(
  "jupiter-map.ts",
  `// Generated by scripts/build-sky-maps.mts. Do not edit by hand.
// From Cassini's map of Jupiter, PIA07782 (NASA/JPL/Space Science Institute).

/** A square picture of the whole planet, north at the top. */
export const JUPITER =
  "data:image/jpeg;base64,${photo.toString("base64")}";
`,
);
