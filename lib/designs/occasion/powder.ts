import { hash, noise2 } from "../land/canvas";
import { ease } from "../noise";
import { pngLink } from "../png";
import { channels, clamp, mix, n } from "../svg";
import type { Evening } from "./lights";
import { isFree } from "./room";

/** The colours that are thrown and heaped up at Holi. */
export const POWDERS = {
  pink: "#e8267f",
  yellow: "#f7b512",
  green: "#23a455",
  blue: "#1b84d1",
  orange: "#f2641c",
  violet: "#8a45c4",
};

interface Cloud {
  /** The spot that it was thrown up from. */
  x: number;
  foot: number;
  /** In units. */
  wide: number;
  tall: number;
  color: string;
  salt: number;
}

/** Metres across and up of a big one, thrown up by many people at once. */
const BIG = { wide: 21, tall: 23 };
const SMALL = { wide: 11, tall: 11 };

/**
 * Clouds of coloured powder over the town. Two big ones go up from the lanes
 * just below us, and smaller ones from flat roofs farther off.
 */
export function drawPowder(evening: Evening): string {
  const { spots, horizon, k, hour, seed, taken } = evening;
  if (!spots.square) return "";
  const turn = Math.floor(hour);
  const { near, landmark, houses } = spots;
  const isLeft = near?.isFlipped ?? false;
  const side = (x: number) => (isLeft ? 1000 - x : x);
  const down = 64;
  const lane = (x: number, color: string, share: number, salt: number) => ({
    x: side(x + 14 * (hash(salt, turn, seed + 860) - 0.5)),
    foot: horizon + down * k,
    wide: ((BIG.wide * down) / 17) * k * share,
    tall: ((BIG.tall * down) / 17) * k * share,
    color,
    salt,
  });
  // Elsewhere there is water or a field at that spot, and no lane.
  const clouds: Cloud[] = spots.square.isStreet
    ? [lane(240, POWDERS.yellow, 0.9, 2), lane(306, POWDERS.pink, 1.1, 1)]
    : [];
  const lanes = clouds.length;
  const colors = [POWDERS.blue, POWDERS.orange, POWDERS.green];
  const roofs = houses
    .filter(
      ({ left, right, isFlat, air, top }) =>
        isFlat &&
        air < 0.6 &&
        right - left > 24 &&
        top < spots.clear &&
        left > 60 &&
        right < 940,
    )
    .sort(
      (a, b) => hash(a.left | 0, turn, seed) - hash(b.left | 0, turn, seed),
    );
  for (const { left, right, top, floor } of roofs) {
    const color = colors[clouds.length - lanes];
    if (!color) break;
    const x = (left + right) / 2;
    if (clouds.some((one) => Math.abs(one.x - x) < 90)) continue;
    // A floor is three metres high.
    const metre = clamp(floor / 3, 1.6, 6);
    const [wide, tall] = [SMALL.wide * metre, SMALL.tall * metre];
    clouds.push({
      x,
      foot: top + 2,
      wide,
      tall,
      color,
      salt: clouds.length + 3,
    });
  }
  const isOpen = ({ x, foot, wide, tall }: Cloud) =>
    isFree(taken, { x, y: foot - 0.6 * tall }, 0.5 * Math.max(wide, tall)) &&
    !(
      landmark &&
      x + 0.6 * wide > landmark.from &&
      x - 0.6 * wide < landmark.to &&
      foot - tall < landmark.foot
    );
  return clouds
    .filter(isOpen)
    .reverse()
    .map((one) => cloud(evening, one))
    .join("");
}

/**
 * One cloud, dot by dot. It is narrow where it was thrown up, opens as it rises
 * and ends in loose grains. Smoke has no grains, and a balloon has an edge.
 */
function cloud(
  evening: Evening,
  { x, foot, wide, tall, color, salt }: Cloud,
): string {
  const { spots, air, haze, k, hour, seed } = evening;
  const scale = 1.206 / Math.max(0.8, k);
  const turn = seed + salt * 17 + Math.floor(hour);
  const half = 0.86 * wide;
  const high = 1.16 * tall;
  const [across, rows] = [
    Math.round(2 * half * scale),
    Math.round(high * scale),
  ];
  const puffs = Array.from({ length: 34 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, turn + 870));
    const up = 0.08 + 0.78 * ((i + 0.5) / 34) ** 0.7;
    const open = 0.03 + 0.44 * ease(0.05, 0.7, up);
    // Some stay in the middle, so that it is highest there and never a heart.
    const aside = i % 4 === 0 ? 0.25 : 1;
    return {
      x: aside * (2 * a - 1) * open + 0.1 * (salt % 2 ? 1 : -1) * up * up,
      y: up + 0.08 * (b - 0.5) - 0.13 * aside * (2 * a - 1) ** 2,
      r: (0.09 + 0.24 * up) * (0.55 + 0.9 * c),
    };
  });
  const field = new Float32Array(across * rows);
  for (let py = 0; py < rows; py++)
    for (let px = 0; px < across; px++) {
      const u = (px + 0.5) / scale / wide - half / wide;
      const v = (rows - py - 0.5) / scale / tall;
      const [a, b] = [u + (noise2(u * 7, v * 7, turn) - 0.5) * 0.16, v];
      let sum = 0;
      for (const puff of puffs) {
        const off = ((a - puff.x) ** 2 + (b - puff.y) ** 2) / (puff.r * puff.r);
        if (off < 1) sum += (1 - off) ** 2;
      }
      const fine =
        0.72 * noise2(u * 8 + 4, v * 8, turn + 1) +
        0.28 * noise2(u * 19, v * 19, turn + 2);
      field[py * across + px] = sum * (0.5 + fine) * ease(0, 0.2, v);
    }
  const pixels = new Uint8ClampedArray(across * rows * 4);
  const tone = mix(color, air, 0.05 + 0.4 * haze);
  const pale = channels(mix(tone, "#fff6ea", 0.5));
  const deep = channels(mix(tone, "#3a1640", 0.3));
  const plain = channels(tone);
  // It is lit on the side of the Sun.
  const step = Math.max(2, Math.round(0.05 * across));
  const dx = Math.round(clamp(spots.lamp.right * 1.6, -1, 1) * step);
  for (let py = 0; py < rows; py++)
    for (let px = 0; px < across; px++) {
      const i = py * across + px;
      const thick = field[i];
      const grain = hash(px, py, turn + 3);
      // Loose grains around it, each a dot of its own.
      const isLoose = thick > 0.006 && grain > 0.95 - 0.3 * thick;
      const cover = Math.max(
        (0.3 * ease(0, 0.3, thick) + 0.62 * ease(0.15, 1.5, thick)) *
          (0.92 + 0.08 * grain),
        isLoose ? 0.55 : 0,
      );
      if (cover < 0.02) continue;
      const toward =
        field[(py - step) * across + clamp(px + dx, 0, across - 1)];
      const lit = clamp((thick - (toward ?? 0)) * 0.55, -1, 1);
      const end = lit > 0 ? pale : deep;
      const share = Math.abs(lit) * 0.85;
      for (let c = 0; c < 3; c++)
        pixels[i * 4 + c] = plain[c] + (end[c] - plain[c]) * share;
      pixels[i * 4 + 3] = 255 * cover;
    }
  const link = pngLink(across, rows, pixels);
  return `<image x="${n(x - half)}" y="${n(foot - high)}" width="${n(across / scale)}" height="${n(rows / scale)}" href="${link}"/>`;
}
