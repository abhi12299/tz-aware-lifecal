import { hash, noise2, type Rgb } from "../land/canvas";
import type { Yard } from "../land/yard";
import { ease } from "../noise";
import { pngLink } from "../png";
import { channels, clamp, colorAt, mix, n } from "../svg";
import { type Evening, light } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree } from "./room";

/** A fire that a whole street comes to, in metres. */
const FIRE = {
  pile: { wide: 5.6, tall: 3.1, log: 0.24 },
  /** Before it is lit it is higher, and has a pole in its middle. */
  stack: { wide: 6, tall: 4.6, thick: 0.2 },
  flames: { wide: 5.6, tall: 12 },
  /** At this distance the ground has half of its light. */
  reach: 18,
};
const LIGHT: Rgb = [1.25, 0.66, 0.27];

/** Each tongue in metres: where it begins, its height and half its width. */
const TONGUES = [
  [0.2, 12, 1.25],
  [-1.3, 9, 1.05],
  [1.6, 9.8, 1],
  [-2.3, 5.6, 0.85],
  [2.5, 6.2, 0.8],
  [-0.5, 5.6, 1.7],
  [0.9, 4.8, 1.6],
];

/** From the edge of a flame to its heart. */
const HEAT: [number, string][] = [
  [0, "#c22f10"],
  [0.18, "#ec5a16"],
  [0.42, "#ff8f27"],
  [0.7, "#ffc652"],
  [1, "#fff1bd"],
];
/** The same as numbers, for each step of heat. */
const TONES = Array.from({ length: 65 }, (_, i) =>
  channels(colorAt(HEAT, i / 64)),
);

/** How far the fire has burnt: its flames, and what glows after them. */
function burning(hour: number) {
  const isAfter = hour < 12;
  return {
    flames: isAfter ? 0 : 1 - ease(22.5, 24, hour),
    embers: isAfter ? 1 - ease(0.5, 3, hour) : 1,
  };
}

/**
 * The evening before Holi: a pile of wood on the open ground, that waits there
 * in the afternoon, burns from dusk to midnight and lights all that is around it.
 */
export function drawBonfire(
  evening: Evening,
  yard: Yard,
  isBurning: boolean,
): string {
  const { strength, hour } = evening;
  if (!isBurning) return yard.picture(null) + stack(evening, yard);
  const { flames, embers } = burning(hour);
  const lit = strength * (0.3 * embers + 0.7 * flames);
  const place = yard.picture({
    color: LIGHT,
    strength: lit,
    reach: FIRE.reach * (0.5 + 0.5 * flames),
  });
  if (flames < 0.05) return place + drawEmbers(evening, yard, embers);
  return (
    place +
    smoke(evening, yard, flames) +
    pile(evening, yard) +
    flame(evening, yard, flames) +
    pile(evening, yard, true) +
    sparks(evening, yard, flames)
  );
}

/**
 * The wood before it is lit: branches that lean on a tall pole in the middle,
 * dark before the pale ground, with straw between them. Under a roof it is lower,
 * has no pole, and stands in the light of a lamp above it.
 */
export function stack(
  evening: Evening,
  { middle }: Yard,
  roof?: { tall: number; lamp: string },
): string {
  const { seed, spots, strength } = evening;
  const { x, foot, metre } = middle;
  const { wide, thick } = FIRE.stack;
  const tall = roof?.tall ?? FIRE.stack.tall;
  const isRight = spots.lamp.right >= 0;
  const tone = (color: string, lit: number) => {
    const plain = mix(
      paint(evening, color, 0, { lit, open: 0.8 }),
      "#0c0d18",
      0.4 * strength,
    );
    if (!roof) return plain;
    const warm = mix(mix(color, roof.lamp, 0.3), "#1a0f0a", 0.62 - 0.7 * lit);
    return mix(plain, warm, 0.9 * strength);
  };
  const half = (wide / 2) * metre;
  const cast = roof ? 0 : -2.4 * castOf(evening) * metre;
  const shade = `<ellipse cx="${n(x - cast)}" cy="${n(foot + 0.1 * metre)}" rx="${n(1.12 * half + Math.abs(cast))}" ry="${n(0.62 * metre)}" fill="#1a1512" fill-opacity=".42"/>`;
  const body = `<path d="M${n(x - half)} ${n(foot)}Q${n(x - 0.5 * half)} ${n(foot - 0.45 * tall * metre)} ${n(x - 0.1 * half)} ${n(foot - 0.86 * tall * metre)}H${n(x + 0.1 * half)}Q${n(x + 0.5 * half)} ${n(foot - 0.45 * tall * metre)} ${n(x + half)} ${n(foot)}Q${n(x)} ${n(foot + 0.9 * metre)} ${n(x - half)} ${n(foot)}Z" fill="${tone("#4a3222", 0.1)}"/>`;
  const branches = Array.from({ length: 40 }, (_, i) => {
    const [a, b, c, d] = [1, 2, 3, 4].map((j) => hash(i, j, seed + 815));
    // From the back to the front, so that the ones on our side come last.
    const depth = i / 39;
    const side = 2 * a - 1;
    const reach = Math.sqrt(1 - 0.75 * depth * (1 - side * side));
    const start = {
      x: x + side * half * reach * 1.04,
      y: foot + (0.62 * depth * (1 - side * side) - 0.05) * metre,
    };
    const top = {
      x: x + (-0.16 * side + 0.16 * (b - 0.5)) * half,
      y: foot - tall * (0.62 + 0.42 * c) * metre,
    };
    const isLit = side > 0 === isRight;
    const color = d > 0.72 ? "#c9a765" : d > 0.35 ? "#94694a" : "#6d4a34";
    return `<path d="M${n(start.x)} ${n(start.y)}L${n(top.x)} ${n(top.y)}" stroke="${tone(color, isLit ? 0.75 : 0.16)}" stroke-width="${n(thick * (0.6 + 0.8 * b) * metre)}"/>`;
  });
  const pole = `<path d="M${n(x)} ${n(foot - 0.5 * tall * metre)}V${n(foot - 1.3 * tall * metre)}" stroke="${tone("#6d4a34", 0.4)}" stroke-width="${n(0.2 * metre)}"/>`;
  return `${shade}${body}<g fill="none" stroke-linecap="round">${roof ? "" : pole}${branches.join("")}</g>`;
}

/** Logs that lean on each other. The ones on our side stand before the fire. */
function pile(evening: Evening, { middle }: Yard, isFront = false): string {
  const { seed, strength } = evening;
  const { x, foot, metre } = middle;
  const { wide, tall, log } = FIRE.pile;
  const count = isFront ? 9 : 17;
  const logs = Array.from({ length: count }, (_, i) => {
    const salt = isFront ? 820 : 810;
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + salt));
    const side = ((i + 0.5) / count) * 2 - 1;
    const from = {
      x: x + side * (wide / 2) * metre,
      y: foot + (isFront ? 0.5 * (1 - side * side) : -0.2) * metre,
    };
    // It leans over the middle, and its end sticks out there.
    const to = {
      x: x + (-0.28 * side + 0.3 * (a - 0.5)) * (wide / 2) * metre,
      y: foot - tall * (isFront ? 0.5 + 0.35 * b : 0.75 + 0.35 * b) * metre,
    };
    const bark = paint(evening, mix("#7d5a3c", "#a98560", c), foot, {
      lit: lightOn(evening, side < 0 ? -1 : 1),
    });
    const color = mix(bark, isFront ? "#2b130b" : "#6b2a10", 0.9 * strength);
    const line = `M${n(from.x)} ${n(from.y)}L${n(to.x)} ${n(to.y)}`;
    const thick = log * (0.75 + 0.5 * c) * metre;
    const edge =
      isFront && strength > 0
        ? `<path d="${line}" transform="translate(${n(-0.3 * side * thick)} ${n(-0.35 * thick)})" stroke="#ff9a45" stroke-opacity="${n(0.55 * strength)}" stroke-width="${n(0.3 * thick)}"/>`
        : "";
    return `<path d="${line}" stroke="${color}" stroke-width="${n(thick)}"/>${edge}`;
  });
  const shade = isFront
    ? ""
    : `<ellipse cx="${n(x)}" cy="${n(foot)}" rx="${n(0.58 * wide * metre)}" ry="${n(0.5 * metre)}" fill="#120c0a" fill-opacity=".45"/>`;
  return `${shade}<g fill="none" stroke-linecap="round">${logs.join("")}</g>`;
}

/** Flames, dot by dot: tongues that sway, part, and get thinner as they rise. */
function flame(evening: Evening, { middle }: Yard, flames: number): string {
  const { seed, strength, spots, k } = evening;
  const { x, foot, metre } = middle;
  const scale = 1.206 / Math.max(0.8, k);
  const tall = FIRE.flames.tall * (0.35 + 0.65 * flames);
  const [half, high] = [4.4 * metre, (tall + 1) * metre];
  const [wide, rows] = [Math.round(2 * half * scale), Math.round(high * scale)];
  const pixels = new Uint8ClampedArray(wide * rows * 4);
  const salt = seed % 97;
  const share = tall / FIRE.flames.tall;
  for (let py = 0; py < rows; py++) {
    const up = (rows - py - 0.5) / scale / metre;
    // All of them sway in one light wind, and each a little by itself.
    const sway =
      0.006 * up * up + 0.1 * up * (noise2(up * 0.3 + salt, 3, 5) - 0.5);
    const own = TONGUES.map(([from, high, half], i) => {
      const t = up / (high * share);
      const turn = noise2(up * 0.42 + salt, i * 5 + 0.5, 9) - 0.5;
      return {
        at: from * (1 - 0.12 * t) + sway + 1.5 * turn * Math.min(1, t * 1.6),
        // Round below, and drawn out to a point.
        half: t < 1 ? half * (0.72 + 0.9 * t) * (1 - t) ** 0.85 : 0,
      };
    });
    const t = up / tall;
    for (let px = 0; px < wide; px++) {
      const across = (px + 0.5) / scale / metre - half / metre;
      let dark = 1;
      for (const { at, half } of own) {
        const off = Math.abs(across - at);
        if (off < half) dark *= 1 - 0.92 * (1 - off / half);
      }
      if (dark === 1) continue;
      // Long and thin holes, so that it is no solid thing.
      const hole =
        0.6 * noise2(across * 1.5 + salt, up * 0.3, 7) +
        0.4 * noise2(across * 3.4, up * 0.8 + salt, 8);
      const heat = 1 - dark - 0.05 - (0.2 + 0.55 * t) * hole;
      const cover = clamp(heat * 6, 0, 1);
      if (cover === 0) continue;
      const hot = clamp(heat * (1.25 - 0.6 * t), 0, 1);
      const [r, g, b] = TONES[Math.round(64 * hot)];
      const o = (py * wide + px) * 4;
      pixels[o] = r;
      pixels[o + 1] = g;
      pixels[o + 2] = b;
      // Its foot is among the logs, and its tips are thin.
      pixels[o + 3] =
        Math.round(51 * cover * ease(-0.1, 0.9, up) * (1 - 0.2 * t)) * 5;
    }
  }
  const link = pngLink(wide, rows, pixels, true);
  const shown = clamp(strength * 2.2, 0, 1) * (spots.isHome ? 1 : 0);
  return `<image x="${n(x - half)}" y="${n(foot - high)}" width="${n(wide / scale)}" height="${n(rows / scale)}"${shown < 1 ? ` opacity="${n(shown)}"` : ""} href="${link}"/>`;
}

/** Sparks that rise with the hot air, fewer and smaller the higher they are. */
function sparks(evening: Evening, { middle }: Yard, flames: number): string {
  const { seed } = evening;
  const { x, foot, metre } = middle;
  return Array.from({ length: 34 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 830));
    const up = 4 + 15 * a ** 1.3 * flames;
    const spread = 1.4 + 0.22 * up;
    const p = {
      x: x + ((b - 0.5) * 2 * spread + 0.09 * up) * metre,
      y: foot - up * metre,
    };
    const dim = flames * clamp(1.15 - up / 22, 0.2, 1);
    const wide = 0.5 + 0.75 * c * (1 - up / 28);
    return light(evening, p, { color: "#ffb75e", wide, glow: 3.2 * wide, dim });
  }).join("");
}

/** A little smoke, warm from below where the fire shines on it. */
function smoke(evening: Evening, { middle }: Yard, flames: number): string {
  const { seed, strength, taken, uid } = evening;
  const { x, foot, metre } = middle;
  return Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    const up = 9 + 11 * t;
    const r = (1.5 + 2.6 * t) * metre;
    const p = {
      x: x + (0.4 + 3.4 * t * t + (hash(i, 1, seed + 840) - 0.5) * 2) * metre,
      y: foot - up * metre,
    };
    if (!isFree(taken, p, r)) return "";
    const share = strength * flames * (1 - 0.8 * t);
    return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(r)}" fill="url(#${uid}smoke)" fill-opacity="${n(share)}"/>`;
  }).join("");
}

/** What is left after midnight: ash, a few burnt logs and what glows in them. */
function drawEmbers(
  evening: Evening,
  { middle }: Yard,
  embers: number,
): string {
  const { seed, strength } = evening;
  const { x, foot, metre } = middle;
  const heap = `<path d="M${n(x - 2.9 * metre)} ${n(foot + 0.3 * metre)}Q${n(x - 1.2 * metre)} ${n(foot - 1.1 * metre)} ${n(x)} ${n(foot - 1.05 * metre)}T${n(x + 2.9 * metre)} ${n(foot + 0.3 * metre)}Z" fill="#33211d"/>`;
  const glows = Array.from({ length: 30 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 850));
    const side = 2 * a - 1;
    const p = {
      x: x + side * 2.4 * metre,
      y: foot - 0.95 * b * (1 - side * side) * metre + 0.1 * metre,
    };
    return light(evening, p, {
      color: c > 0.6 ? "#ffa04a" : "#f0561f",
      wide: (0.1 + 0.14 * c) * metre,
      tall: (0.07 + 0.08 * c) * metre,
      glow: 0.7 * metre,
      dim: embers * (0.6 + 0.4 * c),
    });
  });
  return strength > 0 ? heap + glows.join("") : heap;
}

export const smokeOf = ({ uid, air }: Evening) =>
  `<radialGradient id="${uid}smoke"><stop offset="0" stop-color="${mix("#c98a62", air, 0.3)}" stop-opacity=".34"/><stop offset=".5" stop-color="${mix("#b07a5e", air, 0.4)}" stop-opacity=".16"/><stop offset="1" stop-color="${air}" stop-opacity="0"/></radialGradient>`;
