import { hash, noise2 } from "../land/canvas";
import type { Cove } from "../land/cove";
import { ease } from "../noise";
import { pngLink } from "../png";
import { channels, clamp, colorAt, mix, n } from "../svg";
import { type Evening, light } from "./lights";
import { lightOn, paint } from "./paint";
import { isFree } from "./room";

/** Sizes in metres. The wood is piled up like a tent, higher than a house. */
const PILE = { wide: 5.4, tall: 6.6, log: 0.26 };
const FLAMES = 17;

/** Each tongue in metres: where it begins, its height and half its width. */
const TONGUES = [
  [0.1, 17, 1.75],
  [-1.2, 12.8, 1.45],
  [1.4, 14, 1.35],
  [-2.2, 8.4, 1.1],
  [2.4, 8.8, 1.05],
  [-0.4, 9, 2.4],
  [0.8, 7.4, 2.3],
  [-3, 4.4, 0.85],
  [3.1, 4.8, 0.8],
];

/** From the edge of a flame to its heart. */
const HEAT: [number, string][] = [
  [0, "#d8400f"],
  [0.18, "#f56a1a"],
  [0.42, "#ff9a2e"],
  [0.7, "#ffcf62"],
  [1, "#fff4cb"],
];
const TONES = Array.from({ length: 65 }, (_, i) =>
  channels(colorAt(HEAT, i / 64)),
);

/** How far it has burnt. It is lit while the Sun may still be up. */
export function burningAt(hour: number): { flames: number; embers: number } {
  const late = hour < 12 ? hour + 24 : hour;
  return {
    flames: ease(20.9, 21.4, late) * (1 - ease(25.5, 27.5, late)),
    embers: ease(20.9, 21.4, late) * (1 - ease(27.5, 30, late)),
  };
}

/** The heat of the fire at a place, from 0 where there is none to 1. */
function heatAt(salt: number, share: number) {
  const tall = FLAMES * share;
  return (across: number, up: number): number => {
    if (up < 0 || up >= tall) return 0;
    const wind =
      0.006 * up * up + 0.09 * up * (noise2(up * 0.24 + salt, 3, 5) - 0.5);
    let dark = 1;
    for (let i = 0; i < TONGUES.length; i++) {
      const [from, high, wide] = TONGUES[i];
      const t = up / (high * share);
      if (t >= 1) continue;
      const turn = noise2(up * 0.32 + salt, i * 5 + 0.5, 9) - 0.5;
      const at =
        from * (1 - 0.3 * t) + wind + 1.9 * turn * Math.min(1, t * 1.6);
      const half = wide * (0.75 + 0.8 * t) * (1 - t) ** 0.85;
      const off = Math.abs(across - at);
      if (off < half) dark *= 1 - 0.92 * (1 - off / half);
    }
    if (dark === 1) return 0;
    const hole =
      0.6 * noise2(across * 1.1 + salt, up * 0.24, 7) +
      0.4 * noise2(across * 2.6, up * 0.6 + salt, 8);
    const t = up / tall;
    return Math.max(0, 1 - dark - 0.05 - (0.18 + 0.52 * t) * hole);
  };
}

interface Picture {
  x: number;
  y: number;
  wide: number;
  tall: number;
  /** The heat and the opacity at a place in it. */
  at: (x: number, y: number) => [heat: number, cover: number];
}

function picture({ x, y, wide, tall, at }: Picture, k: number): string {
  const scale = 1.206 / Math.max(0.8, k);
  const [columns, rows] = [Math.round(wide * scale), Math.round(tall * scale)];
  const pixels = new Uint8ClampedArray(columns * rows * 4);
  for (let py = 0; py < rows; py++)
    for (let px = 0; px < columns; px++) {
      const [heat, cover] = at((px + 0.5) / scale, (py + 0.5) / scale);
      if (cover <= 0) continue;
      const o = (py * columns + px) * 4;
      const tone = TONES[Math.round(64 * clamp(heat, 0, 1))];
      for (let c = 0; c < 3; c++) pixels[o + c] = tone[c];
      pixels[o + 3] = 255 * cover;
    }
  return `<image x="${n(x)}" y="${n(y)}" width="${n(columns / scale)}" height="${n(rows / scale)}" href="${pngLink(columns, rows, pixels)}"/>`;
}

/**
 * The great fire of midsummer, on a flat rock in a lake, and all that it does
 * to the water. By day the wood stands there ready, or what is left of it.
 */
export function drawLakeFire(
  evening: Evening,
  cove: Cove,
  { isBurnt, isDry }: { isBurnt: boolean; isDry: boolean },
): string {
  const { seed, k, uid, hour } = evening;
  const { rock, far } = cove;
  const { x, foot, metre: m } = rock;
  const { flames, embers } =
    isDry && !isBurnt ? burningAt(hour) : { flames: 0, embers: 0 };
  const isOver = isBurnt || (hour < 12 && flames < 0.05);
  if (isOver && isDry) return ashes(evening, cove, embers);
  if (flames < 0.05) return pile(evening, cove, 0);

  const share = 0.3 + 0.7 * flames;
  const heat = heatAt(seed % 97, share);
  const [half, high] = [6.2 * m, (FLAMES * share + 0.5) * m];
  const fire = picture(
    {
      ...{ x: x - half, y: foot - high, wide: 2 * half, tall: high },
      at(px, py) {
        const up = (high - py) / m;
        const hot = heat((px - half) / m, up);
        const t = up / (FLAMES * share);
        const cover = clamp(hot * 6, 0, 1) * ease(-0.1, 0.8, up);
        return [hot * (1.3 - 0.6 * t), cover * (1 - 0.15 * t)];
      },
    },
    k,
  );
  // Water turns the picture upside down, and waves break it into bars.
  const line = foot + 1.1 * m + 3 * k;
  const deep = 74 * k;
  const mirror = picture(
    {
      ...{ x: x - half, y: line, wide: 2 * half, tall: deep },
      at(px, py) {
        const wave = noise2(px / 26, (py / k) * (0.62 - 0.002 * py), 17) - 0.5;
        const own = 0.25 + (0.85 * py) / deep;
        const at = (px - half) / m + 3.4 * wave * own;
        const up = (py / m) * 1.02 + 1.6;
        // It is drawn out in length, so that a bright path leads toward us.
        const body = heat(at * (1 - 0.2 * own), up * 0.72);
        const path = 0.4 * Math.exp(-((at / 1.9) ** 2)) * (1 - py / deep);
        const hot = Math.max(body, path);
        const bars = ease(-0.3, 0.16, wave + 0.24 * (1 - own));
        const end = ease(0, 3 * k, py) * ease(deep, 0.35 * deep, py);
        return [0.72 * hot, clamp(hot * 3.4, 0, 0.86) * bars * end];
      },
    },
    k,
  );
  const glow = (cx: number, cy: number, rx: number, ry: number, by: number) =>
    `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}fire)" fill-opacity="${n(by * share)}"/>`;
  return (
    // On the woods behind it, on the water, and on its rock.
    glow(x, far - 9 * k, 92, 30 * k, 0.55) +
    glow(x, line + 6 * k, 128, 30 * k, 0.75) +
    glow(x, foot + 2 * k, 1.05 * rock.half, 7 * k, 1) +
    mirror +
    smoke(evening, cove, share) +
    pile(evening, cove, flames) +
    fire +
    pile(evening, cove, flames, true) +
    sparks({ ...evening, strength: 1 }, cove, share)
  );
}

export const fireOf = ({ uid, air }: Evening) =>
  `<radialGradient id="${uid}fire"><stop offset="0" stop-color="#ffad52" stop-opacity=".72"/><stop offset=".4" stop-color="#ff8a35" stop-opacity=".32"/><stop offset="1" stop-color="#ff7a2c" stop-opacity="0"/></radialGradient><radialGradient id="${uid}smoke"><stop offset="0" stop-color="${mix("#8a7a7c", air, 0.35)}" stop-opacity=".3"/><stop offset="1" stop-color="${air}" stop-opacity="0"/></radialGradient>`;

/** Trunks that lean on each other like the poles of a tent. */
function pile(
  evening: Evening,
  { rock: { x, foot, metre } }: Cove,
  flames: number,
  isFront = false,
): string {
  const { seed } = evening;
  const { wide, tall, log } = PILE;
  const count = isFront ? 8 : 21;
  return `<g fill="none" stroke-linecap="round">${Array.from(
    { length: count },
    (_, i) => {
      const [a, b, c] = [1, 2, 3].map((j) =>
        hash(i, j, seed + (isFront ? 860 : 870)),
      );
      const side = ((i + 0.5) / count) * 2 - 1;
      // The ones on our side come last, and stand a little nearer.
      const front = i % 3 === 0 || isFront ? 0.35 : -0.1;
      const from = {
        x: x + side * (wide / 2) * metre,
        y: foot + front * (1 - side * side) * metre,
      };
      const to = {
        x: x + (-0.16 * side + 0.16 * (a - 0.5)) * (wide / 2) * metre,
        y: foot - tall * (isFront ? 0.5 + 0.28 * b : 0.82 + 0.24 * b) * metre,
      };
      const bark = paint(evening, mix("#8a6848", "#c2a27a", c), foot, {
        lit: lightOn(evening, side < 0 ? -1 : 1),
      });
      const color = mix(bark, isFront ? "#3a190d" : "#7a3312", 0.92 * flames);
      return `<path d="M${n(from.x)} ${n(from.y)}L${n(to.x)} ${n(to.y)}" stroke="${color}" stroke-width="${n(log * (0.8 + 0.5 * c) * metre)}"/>`;
    },
  ).join("")}</g>`;
}

/** Sparks that rise with the hot air, fewer and smaller the higher they are. */
function sparks(evening: Evening, { rock }: Cove, share: number): string {
  const { x, foot, metre } = rock;
  return Array.from({ length: 26 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, evening.seed + 880));
    const up = (7 + 16 * a ** 1.3) * share;
    const p = {
      x: x + ((b - 0.5) * (3 + 0.36 * up) + 0.1 * up) * metre,
      y: foot - up * metre,
    };
    const wide = 0.5 + 0.7 * c * (1 - up / 28);
    const dim = clamp(1.2 - up / 26, 0.2, 1);
    return light(evening, p, { color: "#ffb75e", wide, glow: 3 * wide, dim });
  }).join("");
}

function smoke(evening: Evening, { rock }: Cove, share: number): string {
  const { seed, taken, uid } = evening;
  const { x, foot, metre } = rock;
  return Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const r = (1.8 + 3 * t) * metre;
    const p = {
      x: x + (1.4 + 5.2 * t * t + (hash(i, 1, seed + 890) - 0.5) * 2) * metre,
      y: foot - (14 + 9 * t) * share * metre,
    };
    if (!isFree(taken, p, r)) return "";
    return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(r)}" fill="url(#${uid}smoke)" fill-opacity="${n(1 - 0.7 * t)}"/>`;
  }).join("");
}

/** What is left the next day: ash, a few black trunks, and a thread of smoke. */
function ashes(evening: Evening, { rock }: Cove, embers: number): string {
  const { seed } = evening;
  const { x, foot, metre: m } = rock;
  const ash = paint(evening, "#8c8683", foot, { lit: 0.4 });
  const coal = paint(evening, "#2e2724", foot);
  const logs = Array.from({ length: 9 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 900));
    const from = x + (2 * a - 1) * 2.4 * m;
    const long = (1.2 + 1.3 * b) * m;
    return `M${n(from)} ${n(foot + 0.1 * m)}l${n((c - 0.5) * 2 * long)} ${n(-0.45 * long * b - 0.2 * m)}`;
  });
  const glows = Array.from({ length: 16 }, (_, i) => {
    const [a, b] = [1, 2].map((j) => hash(i, j, seed + 910));
    const side = 2 * a - 1;
    return light(
      { ...evening, strength: embers },
      { x: x + side * 2 * m, y: foot - 0.7 * b * (1 - side * side) * m },
      { color: "#ff7a30", wide: 0.9, tall: 0.6, glow: 5 },
    );
  });
  return `<path d="M${n(x - 3 * m)} ${n(foot + 0.3 * m)}Q${n(x - m)} ${n(foot - 0.9 * m)} ${n(x + 0.3 * m)} ${n(foot - 0.8 * m)}T${n(x + 3 * m)} ${n(foot + 0.3 * m)}Z" fill="${ash}"/><path d="${logs.join("")}" fill="none" stroke="${coal}" stroke-width="${n(0.24 * m)}" stroke-linecap="round"/>${glows.join("")}`;
}
