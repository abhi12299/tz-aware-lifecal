import { hash, noise2 } from "../land/canvas";
import { ease } from "../noise";
import { pngLink } from "../png";
import { channels, clamp, colorAt, mix, n } from "../svg";
import { type Evening, light } from "./lights";
import { lightOn, paint } from "./paint";
import { isFree } from "./room";

/** Where a fire burns, and what it is on. */
export interface Hearth {
  x: number;
  foot: number;
  /** Units of a metre. A smaller fire has a smaller one. */
  metre: number;
  /** Whether it is on a rock in the water, or else on grass. */
  isAfloat: boolean;
}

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
const STEPS = 24;
const TONES = Array.from({ length: STEPS + 1 }, (_, i) =>
  channels(colorAt(HEAT, i / STEPS)),
);

/** How far the fire has got. */
export interface Burning {
  /** From 0 to 1, and what still glows when they are gone. */
  flames: number;
  embers: number;
  /** Whether only ash is left. Otherwise the wood stands there ready. */
  isBurnt: boolean;
}

/**
 * The fire at an hour. It is lit while the Sun may still be up, and burns until
 * after midnight. `isEve` is from that noon to the next one: a morning without
 * it comes before the fire, and an afternoon without it the day after.
 */
export function burningAt(
  hour: number,
  { isEve, isDry }: { isEve: boolean; isDry: boolean },
): Burning {
  // Rain keeps them from lighting it at all.
  if (!isDry) return { flames: 0, embers: 0, isBurnt: false };
  if (!isEve) return { flames: 0, embers: 0, isBurnt: hour >= 12 };
  const late = hour < 12 ? hour + 24 : hour;
  const lit = ease(20.9, 21.4, late);
  const flames = lit * (1 - ease(25.5, 27.5, late));
  const embers = lit * (1 - ease(27.5, 30, late));
  return { flames, embers, isBurnt: late > 24 && flames < 0.05 };
}

/** The heat across one row of the fire: 0 where there is none, up to 1. */
type Row = (across: number) => number;

/** The fire row by row, `up` metres over its foot. Null above it. */
function rowsOf(salt: number, share: number) {
  const tall = FLAMES * share;
  return (up: number): Row | null => {
    if (up < 0 || up >= tall) return null;
    const wind =
      0.006 * up * up + 0.09 * up * (noise2(up * 0.24 + salt, 3, 5) - 0.5);
    const own: [at: number, half: number][] = [];
    TONGUES.forEach(([from, high, wide], i) => {
      const t = up / (high * share);
      if (t >= 1) return;
      const turn = noise2(up * 0.32 + salt, i * 5 + 0.5, 9) - 0.5;
      own.push([
        from * (1 - 0.3 * t) + wind + 1.9 * turn * Math.min(1, t * 1.6),
        wide * (0.75 + 0.8 * t) * (1 - t) ** 0.85,
      ]);
    });
    const holes = 0.18 + (0.52 * up) / tall;
    return (across) => {
      let dark = 1;
      for (const [at, half] of own) {
        const off = Math.abs(across - at);
        if (off < half) dark *= 1 - 0.92 * (1 - off / half);
      }
      if (dark === 1) return 0;
      const hole = noise2(across * 1.3 + salt, up * 0.28, 7);
      return Math.max(0, 0.95 - dark - holes * hole);
    };
  };
}

interface Picture {
  x: number;
  y: number;
  wide: number;
  tall: number;
  /** For each row, what the heat and the opacity are at a place across. */
  row: (y: number) => ((x: number) => [heat: number, cover: number]) | null;
}

function picture({ x, y, wide, tall, row }: Picture, k: number): string {
  const scale = 1.206 / Math.max(0.8, k);
  const [columns, rows] = [Math.round(wide * scale), Math.round(tall * scale)];
  const pixels = new Uint8ClampedArray(columns * rows * 4);
  for (let py = 0; py < rows; py++) {
    const at = row((py + 0.5) / scale);
    if (!at) continue;
    for (let px = 0; px < columns; px++) {
      const [heat, cover] = at((px + 0.5) / scale);
      if (cover < 0.02) continue;
      const o = (py * columns + px) * 4;
      const tone = TONES[Math.round(STEPS * clamp(heat, 0, 1))];
      for (let c = 0; c < 3; c++) pixels[o + c] = tone[c];
      // In steps that nobody sees, which keeps the picture small.
      pixels[o + 3] = Math.round(cover * 16) * 15.9;
    }
  }
  return `<image x="${n(x)}" y="${n(y)}" width="${n(columns / scale)}" height="${n(rows / scale)}" href="${pngLink(columns, rows, pixels)}"/>`;
}

/**
 * The great fire of midsummer and what its light does to the water or grass. By
 * day the wood stands there ready, or what is left of it.
 */
export function drawGreatFire(
  evening: Evening,
  hearth: Hearth,
  { flames, embers, isBurnt }: Burning,
): string {
  const { seed, k, uid } = evening;
  const { x, foot, metre: m, isAfloat } = hearth;
  const ground = isAfloat ? rock(evening, hearth) : trodden(hearth);
  if (isBurnt) return ground + ashes(evening, hearth, embers);
  if (flames < 0.05) return ground + pile(evening, hearth, 0);

  const share = 0.3 + 0.7 * flames;
  const rows = rowsOf(seed % 97, share);
  const [half, high] = [5 * m, (FLAMES * share + 0.3) * m];
  const fire = picture(
    {
      ...{ x: x - half, y: foot - high, wide: 2 * half, tall: high },
      row(py) {
        const up = (high - py) / m;
        const row = rows(up);
        if (!row) return null;
        const t = up / (FLAMES * share);
        const end = ease(-0.1, 0.8, up) * (1 - 0.15 * t);
        return (px) => {
          const hot = row((px - half) / m);
          return [hot * (1.3 - 0.6 * t), clamp(hot * 6, 0, 1) * end];
        };
      },
    },
    k,
  );
  const glow = (cy: number, rx: number, ry: number, by: number) =>
    `<ellipse cx="${n(x)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}fire)" fill-opacity="${n(by * share)}"/>`;
  return (
    (isAfloat
      ? glow(foot + 7 * k, 96, 13 * k, 0.6) + mirror(evening, hearth, share)
      : glow(foot + 6 * k, 104, 24 * k, 0.9)) +
    ground +
    glow(foot + 1.5 * k, 34, 6 * k, 1) +
    smoke(evening, hearth, share) +
    pile(evening, hearth, flames) +
    fire +
    pile(evening, hearth, flames, true) +
    sparks({ ...evening, strength: 1 }, hearth, share)
  );
}

/** Water turns the fire upside down, and waves break it into bars. */
function mirror(
  { seed, k }: Evening,
  { x, foot, metre: m }: Hearth,
  share: number,
): string {
  const rows = rowsOf(seed % 97, share);
  const half = 5 * m;
  const deep = 72 * k;
  return picture(
    {
      ...{ x: x - half, y: foot + 1.2 * m, wide: 2 * half, tall: deep },
      row(py) {
        const own = 0.25 + (0.85 * py) / deep;
        // It is drawn out in length, so that a bright path leads toward us.
        const row = rows(0.72 * ((py / m) * 1.02 + 1.6));
        const end = ease(0, 3 * k, py) * ease(deep, 0.3 * deep, py);
        const line = (py / k) * (0.62 - 0.002 * py);
        return (px) => {
          const wave = noise2(px / 26, line, 17) - 0.5;
          const at = (px - half) / m + 3.4 * wave * own;
          const path = 0.4 * Math.exp(-((at / 1.9) ** 2)) * (1 - py / deep);
          const hot = Math.max(row?.(at * (1 - 0.2 * own)) ?? 0, path);
          const bars = ease(-0.3, 0.16, wave + 0.24 * (1 - own));
          return [0.72 * hot, clamp(hot * 3.4, 0, 0.86) * bars * end];
        };
      },
    },
    k,
  );
}

/** A flat rock in the water, bright on top and dark where it is wet. */
function rock(evening: Evening, { x, foot, metre: m }: Hearth): string {
  const { horizon } = evening;
  const tone = (color: string, lit: number, open: number) =>
    paint(evening, color, horizon, { lit, open });
  const at = (dx: number, dy: number) => `${n(x + dx * m)} ${n(foot + dy * m)}`;
  const line = `M${at(-6.1, 1.1)}Q${at(-5.6, 0.2)} ${at(-4, 0.05)}Q${at(-2, -0.32)} ${at(0.4, -0.2)}T${at(4.2, 0)}Q${at(5.8, 0.25)} ${at(6.3, 1.1)}`;
  return `<ellipse cx="${n(x)}" cy="${n(foot + 1.25 * m)}" rx="${n(7 * m)}" ry="${n(0.55 * m)}" fill="#0b1626" fill-opacity=".4"/><path d="${line}Q${at(0, 1.9)} ${at(-6.1, 1.1)}Z" fill="${tone("#6f675f", 0.12, 0.55)}"/><path d="M${at(-5.2, 0.5)}Q${at(-4.6, 0.1)} ${at(-3.6, 0)}Q${at(-1.6, -0.3)} ${at(0.6, -0.18)}T${at(4.2, 0.04)}Q${at(5.2, 0.2)} ${at(5.4, 0.55)}Q${at(1.4, 0.75)} ${at(-5.2, 0.5)}Z" fill="${tone("#9c9288", 0.4, 0.85)}"/>`;
}

/** Bare earth around the wood, so that the grass does not burn. */
const trodden = ({ x, foot, metre: m }: Hearth) =>
  `<ellipse cx="${n(x)}" cy="${n(foot + 0.2 * m)}" rx="${n(5 * m)}" ry="${n(0.75 * m)}" fill="#2a2116" fill-opacity=".5"/>`;

export const fireOf = ({ uid, air }: Evening) =>
  `<radialGradient id="${uid}fire"><stop offset="0" stop-color="#ffad52" stop-opacity=".72"/><stop offset=".4" stop-color="#ff8a35" stop-opacity=".32"/><stop offset="1" stop-color="#ff7a2c" stop-opacity="0"/></radialGradient><radialGradient id="${uid}smoke"><stop offset="0" stop-color="${mix("#8a7a7c", air, 0.35)}" stop-opacity=".3"/><stop offset="1" stop-color="${air}" stop-opacity="0"/></radialGradient>`;

/** Trunks that lean on each other like the poles of a tent. */
function pile(
  evening: Evening,
  { x, foot, metre }: Hearth,
  flames: number,
  isFront = false,
): string {
  const { seed, horizon } = evening;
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
      const bark = paint(evening, mix("#8a6848", "#c2a27a", c), horizon, {
        lit: lightOn(evening, side < 0 ? -1 : 1),
      });
      const color = mix(bark, isFront ? "#3a190d" : "#7a3312", 0.92 * flames);
      return `<path d="M${n(from.x)} ${n(from.y)}L${n(to.x)} ${n(to.y)}" stroke="${color}" stroke-width="${n(log * (0.8 + 0.5 * c) * metre)}"/>`;
    },
  ).join("")}</g>`;
}

/** Sparks that rise with the hot air, fewer and smaller the higher they are. */
function sparks(
  evening: Evening,
  { x, foot, metre }: Hearth,
  share: number,
): string {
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

function smoke(
  evening: Evening,
  { x, foot, metre }: Hearth,
  share: number,
): string {
  const { seed, taken, uid } = evening;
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
function ashes(
  evening: Evening,
  { x, foot, metre: m }: Hearth,
  embers: number,
): string {
  const { seed, horizon } = evening;
  const ash = paint(evening, "#a39c98", horizon, { lit: 0.4 });
  const coal = paint(evening, "#2e2724", horizon);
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
