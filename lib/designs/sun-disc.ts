import { pngLink } from "./png";
import { channels, clamp, mix, seededRandom } from "./svg";

const RAD = Math.PI / 180;
const DAY = 86_400_000;

/** Days the Sun takes to turn once, as seen from here. */
const TURN = 27.27;
/** How many groups of spots there are, and how many days each one lasts. */
const GROUPS = 9;
const LIFETIME = 48;
/** How far the flames reach past the edge, in Sun radii. */
const FLAMES = 0.14;

/** Eases from 0 to 1 as `value` goes from `from` to `to`. */
function ease(from: number, to: number, value: number): number {
  const share = clamp((value - from) / (to - from), 0, 1);
  return smooth(share);
}

function random(x: number, y: number, z: number): number {
  let h =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(z, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Smooth random values from 0 to 1 that fill space, one bump per unit. Written
 * out in full because it runs for every pixel, and lists and loops are slow.
 */
function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const a = smooth(x - i);
  const b = smooth(y - j);
  const c = smooth(z - k);
  const p = random(i, j, k);
  const q = random(i, j + 1, k);
  const r = random(i, j, k + 1);
  const s = random(i, j + 1, k + 1);
  const pq = p + (random(i + 1, j, k) - p) * a;
  const qq = q + (random(i + 1, j + 1, k) - q) * a;
  const rq = r + (random(i + 1, j, k + 1) - r) * a;
  const sq = s + (random(i + 1, j + 1, k + 1) - s) * a;
  const near = pq + (qq - pq) * b;
  return near + (rq + (sq - rq) * b - near) * c;
}

interface Spot {
  /** Where it is on a ball of radius 1 that turns with the Sun. */
  at: [number, number, number];
  radius: number;
}
interface Group extends Spot {
  /** 0 as it forms or fades, 1 at its strongest. */
  strength: number;
  spots: Spot[];
}

function onBall(latitude: number, longitude: number): Spot["at"] {
  const flat = Math.cos(latitude * RAD);
  return [
    flat * Math.sin(longitude * RAD),
    Math.sin(latitude * RAD),
    flat * Math.cos(longitude * RAD),
  ];
}

/**
 * Groups of spots that form, drift round with the Sun and fade over some weeks.
 * They keep to two belts either side of its equator and trail off in pairs, as
 * real ones do, but they are made up: these are not the spots of the day.
 */
function groupsOn(day: number): Group[] {
  return Array.from({ length: GROUPS }, (_, i) => {
    const age = day / LIFETIME + i / GROUPS;
    const next = seededRandom(Math.floor(age) * 131 + i * 17 + 5);
    const latitude = (i % 2 ? 1 : -1) * (9 + next() * 19);
    const longitude = next() * 360;
    const size = 0.5 + next() * 0.5;
    const strength = Math.sqrt(Math.sin((age % 1) * Math.PI)) * size;
    // One big spot leads, and smaller ones straggle behind it.
    const spots = Array.from({ length: 7 }, (_, k) => ({
      at: onBall(
        latitude + (k ? (next() - 0.5) * 7 : 0),
        longitude + (k ? 3 - next() * 17 : 7) * size,
      ),
      radius: strength * (k ? 0.014 + 0.026 * next() : 0.066),
    }));
    return { at: onBall(latitude, longitude), radius: 0.24, strength, spots };
  });
}

function distance(at: Spot["at"], a: number, b: number, c: number): number {
  const x = at[0] - a;
  const y = at[1] - b;
  const z = at[2] - c;
  return Math.sqrt(x * x + y * y + z * z);
}

/**
 * The Sun as a picture, `radius` pixels from the middle to the edge: churning
 * gas that dims toward the rim, bright patches, dark threads and spots.
 */
export function sunPicture({
  radius,
  north,
  lean,
  now,
  color,
  lowness,
  hasFlames,
}: {
  radius: number;
  /** Where its north pole points, clockwise from the top, and leans to us. */
  north: number;
  lean: number;
  now: Date;
  /** Colour of the brightest gas. */
  color: string;
  /** 1 on the horizon, where the air reddens it, 0 once it is well up. */
  lowness: number;
  /** Off in an eclipse, or they would show past the edge of the Moon. */
  hasFlames: boolean;
}): { size: number; link: string } {
  const reach = hasFlames ? 1 + FLAMES : 1;
  const size = 2 * Math.ceil(radius * reach) + 2;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const shades = [
    mix("#5e1d06", "#47110a", lowness),
    mix("#d9650f", "#c23a17", lowness),
    mix("#ffb02e", "#ff7a33", lowness),
    mix(color, "#ffd257", 0.3),
    color,
  ].map(channels);

  const day = now.getTime() / DAY;
  const groups = groupsOn(day);
  const [sinNorth, cosNorth] = [Math.sin(north * RAD), Math.cos(north * RAD)];
  const [sinLean, cosLean] = [Math.sin(lean * RAD), Math.cos(lean * RAD)];
  const spin = ((day / TURN) % 1) * 2 * Math.PI;
  const [sinSpin, cosSpin] = [Math.sin(spin), Math.cos(spin)];

  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      let x = (column + 0.5 - size / 2) / radius;
      let y = (size / 2 - row - 0.5) / radius;
      const away = Math.sqrt(x * x + y * y);
      if (away > reach + 1 / radius) continue;
      const cover = clamp((1 - away) * radius + 0.5, 0, 1);
      const inside = Math.min(1, 0.998 / (away || 1));
      x *= inside;
      y *= inside;
      const front = Math.sqrt(1 - x * x - y * y);

      // Onto a ball with its north pole up, then one that turns with the gas.
      const e = x * cosNorth - y * sinNorth;
      const tipped = x * sinNorth + y * cosNorth;
      const v = tipped * cosLean + front * sinLean;
      const f = front * cosLean - tipped * sinLean;
      const u = e * cosSpin - f * sinSpin;
      const w = e * sinSpin + f * cosSpin;

      const at = (row * size + column) * 4;
      let value = 0;
      let churn = 0.5;
      if (cover > 0) {
        const bend = noise(u * 4 + 9, v * 4, w * 4) - 0.5;
        // Seen edge-on, fine grain would only turn into stripes.
        const clear = ease(0.05, 0.5, front);
        const broad = noise(u * 6 + bend * 3, v * 6 + bend * 3, w * 6);
        const middling = noise(u * 15 + bend * 5, v * 15, w * 15 + bend * 5);
        const grain = noise(u * 34, v * 34, w * 34);
        churn =
          0.5 +
          0.42 * (broad - 0.5) +
          (0.36 * (middling - 0.5) + 0.34 * (grain - 0.5)) * clear;
        const vein = noise(u * 4 + bend * 4, v * 6 + bend * 3, w * 4 + 30);
        const thread =
          ease(0.8, 1, 1 - Math.abs(2 * vein - 1)) *
          ease(0.4, 0.7, noise(u * 3 + 50, v * 3, w * 3));
        value = 0.71 + 0.8 * (churn - 0.5) - 0.13 * thread * clear;

        let spot = 0;
        for (const group of groups) {
          const off = distance(group.at, u, v, w);
          if (off > 0.6) continue;
          const patch = Math.exp(-((off / group.radius) ** 2));
          value += group.strength * patch * (0.5 * churn - 0.08);
          if (off > 0.3) continue;
          for (const { at: middle, radius: wide } of group.spots) {
            // Ragged edges, and a paler ring round the dark heart.
            const near = distance(middle, u, v, w) * (0.6 + 0.8 * churn);
            const ring = 0.55 * (1 - ease(wide * 0.9, wide * 1.25, near));
            const heart = 0.45 * (1 - ease(wide * 0.4, wide * 0.7, near));
            spot = Math.max(spot, ring + heart);
          }
        }
        value = clamp(value, 0.3, 1) * (0.4 + 0.6 * Math.sqrt(front));
        value *= 1 - 0.86 * spot;
      }

      let flame = 0;
      if (cover < 1) {
        // A thin bright fringe that swells here and there into a low flame.
        const swell = noise(u * 5 + 70, v * 5, w * 5) ** 4;
        const height = 0.012 + 0.09 * swell;
        const above = Math.max(0, away - 1);
        flame =
          0.8 *
          Math.exp(-above / height) *
          (1 - ease(FLAMES * 0.6, FLAMES, above));
        if (cover === 0) value = 0.42;
      }

      const place = clamp(value, 0, 1) * (shades.length - 1);
      const below = Math.min(shades.length - 2, Math.floor(place));
      const share = place - below;
      for (let i = 0; i < 3; i++)
        pixels[at + i] =
          shades[below][i] + (shades[below + 1][i] - shades[below][i]) * share;
      pixels[at + 3] = 255 * (cover + (1 - cover) * (hasFlames ? flame : 0));
    }
  return { size, link: pngLink(size, size, pixels) };
}
