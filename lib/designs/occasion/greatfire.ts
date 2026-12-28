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

/** How high the flames go, in metres. The wood under them is 6 to 7 high. */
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
  if (flames < 0.05)
    return ground + pile(evening, hearth, 0) + pile(evening, hearth, 0, true);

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

/** Small stones beside the rock: across, down and half as wide, in metres. */
const STONES = [
  [-11, 1.9, 0.8],
  [8.2, 2.5, 0.7],
  [12, 1.6, 1.5],
  [14, 1.2, 0.7],
];
/** Where the water breaks around them, and how long each line is. */
const RIPPLES = [
  [-12.9, 1.9, 3],
  [-9.6, 2.8, 4.4],
  [-3.6, 2.7, 2.6],
  [1.4, 3, 3.4],
  [5.6, 2.6, 2.2],
  [10.4, 2.1, 5],
];

/** A broken rock in the water: a pale top, a dark side, and a few stones. */
function rock(evening: Evening, { x, foot, metre: m }: Hearth): string {
  const { horizon } = evening;
  const tone = (color: string, lit: number, open: number) =>
    paint(evening, color, horizon, { lit, open });
  const at = ([across, down]: readonly number[]) =>
    `${n(x + across * m)} ${n(foot + down * m)}`;
  const shape = (corners: number[][]) => `M${corners.map(at).join("L")}Z`;
  // It rises on one side, and goes flat into the water on the other.
  const top = [
    [-9.2, 1.3],
    [-8.4, 0],
    [-7.2, -1.1],
    [-6, -0.8],
    [-5, -0.2],
    [-3.6, -0.35],
    [3.4, -0.3],
    [5.4, 0.1],
    [6.9, 0.15],
    [8.4, 0.8],
    [9.8, 1.35],
  ];
  const edge = [
    [7.4, 1.25],
    [4.4, 0.85],
    [2.6, 1.2],
    [-0.8, 0.9],
    [-3.4, 1.25],
    [-5.4, 0.7],
    [-6.6, 0.2],
    [-7.8, 0.9],
  ];
  const wet = [
    [9.6, 1.6],
    [5, 2],
    [1.2, 1.85],
    [-2.6, 2.1],
    [-6.4, 1.85],
    [-9, 1.7],
  ];
  const stones = STONES.map(([across, down, half]) => ({
    dark: shape([
      [across - half, down],
      [across - 0.5 * half, down - 0.75 * half],
      [across + 0.45 * half, down - 0.65 * half],
      [across + half, down],
    ]),
    pale: shape([
      [across - 0.75 * half, down - 0.35 * half],
      [across - 0.5 * half, down - 0.75 * half],
      [across + 0.45 * half, down - 0.65 * half],
      [across + 0.35 * half, down - 0.3 * half],
    ]),
  }));
  const ripples = RIPPLES.map(
    ([across, down, long]) => `M${at([across, down])}h${n(long * m)}`,
  );
  const cracks = `M${at([-4.6, 1])}L${at([-5, 1.8])}M${at([1.2, 1])}L${at([0.7, 1.8])}M${at([5.4, 0.9])}L${at([5.9, 1.7])}`;
  return `<ellipse cx="${n(x)}" cy="${n(foot + 1.95 * m)}" rx="${n(9 * m)}" ry="${n(0.55 * m)}" fill="#0b1626" fill-opacity=".4"/><path d="${shape([...top, ...wet])}${stones.map(({ dark }) => dark).join("")}" fill="${tone("#6a625c", 0.12, 0.6)}"/><path d="${shape([...top, ...edge])}${stones.map(({ pale }) => pale).join("")}" fill="${tone("#aba198", 0.42, 0.9)}"/><path d="${cracks}" stroke="${tone("#3d3733", 0.05, 0.5)}" stroke-width="${n(0.16 * m)}"/><path d="${ripples.join("")}" stroke="${tone("#c4d6df", 0.4, 0.95)}" stroke-opacity=".42" stroke-width="${n(0.2 * m)}" stroke-linecap="round"/>`;
}

/** Bare earth around the wood, so that the grass does not burn. */
const trodden = ({ x, foot, metre: m }: Hearth) =>
  `<ellipse cx="${n(x)}" cy="${n(foot + 0.2 * m)}" rx="${n(5 * m)}" ry="${n(0.75 * m)}" fill="#2a2116" fill-opacity=".5"/>`;

export const fireOf = ({ uid, air }: Evening) =>
  `<radialGradient id="${uid}fire"><stop offset="0" stop-color="#ffad52" stop-opacity=".72"/><stop offset=".4" stop-color="#ff8a35" stop-opacity=".32"/><stop offset="1" stop-color="#ff7a2c" stop-opacity="0"/></radialGradient><radialGradient id="${uid}smoke"><stop offset="0" stop-color="${mix("#8a7a7c", air, 0.35)}" stop-opacity=".3"/><stop offset="1" stop-color="${air}" stop-opacity="0"/></radialGradient>`;

/**
 * A log of the pile, in metres from the middle of its foot: across and up where
 * it begins, the same where it ends, how thick it is, and how pale from 0 to 1.
 */
type Log = readonly [number, number, number, number, number, number];

/** Behind the others. Their ends cross at the top, each at another height. */
const BACK: Log[] = [
  [-3.4, 0, 1.3, 6.1, 0.34, 0.2],
  [2.9, 0, -1.9, 5.7, 0.38, 0.5],
  [-1.9, 0, 2.3, 5.2, 0.3, 0.75],
  [0.7, 0, 0.2, 7, 0.34, 0.35],
  [3.5, 0, -0.7, 6.4, 0.28, 0.1],
  [1.6, 0, -2.6, 4.6, 0.3, 0.6],
];
/** On our side, with gaps between them that let the dark inside be seen. */
const FRONT: Log[] = [
  [-4.2, -0.1, -1, 4.2, 0.42, 0.7],
  [-3.3, -0.25, 0.1, 5, 0.36, 0.3],
  [-2.4, -0.4, -1.7, 4.6, 0.42, 0.9],
  [-1.6, -0.5, 0.7, 5.6, 0.34, 0.5],
  [-0.8, -0.5, -0.6, 4.1, 0.42, 0.75],
  [0.2, -0.55, 1.6, 4.8, 0.36, 0.3],
  [1, -0.5, 0.1, 5.2, 0.42, 1],
  [1.9, -0.5, -0.3, 4.5, 0.34, 0.55],
  [2.7, -0.4, 1.2, 4, 0.42, 0.8],
  [3.6, -0.3, 0.7, 3.8, 0.36, 0.25],
  [5.1, -0.1, 2.2, 3, 0.4, 0.75],
  // A thin one that lies across, and two along the foot.
  [-3, 0.9, 2.9, 2.5, 0.26, 0.15],
  [-5.2, -0.15, -2, -0.45, 0.46, 0.45],
  [2.2, -0.6, 5.7, -0.3, 0.48, 0.6],
];
/** Young birches among them with their leaves: each one to its tip. */
const BIRCHES = [
  [-3.6, 0.6, -2.4, 4.3],
  [0.8, 1.8, 2.5, 5],
  [3.4, 0.1, 5, 1.7],
] as const;
/** The dark inside, which is less even than a tent. */
const INSIDE = [
  [-3.7, 0],
  [-2.9, 1.5],
  [-1.9, 2.6],
  [-1.4, 3.9],
  [-0.2, 4.4],
  [0.9, 4.1],
  [1.6, 2.9],
  [3, 1.9],
  [4, 0],
  [0, -0.5],
] as const;

/** Trunks and branches in a heap. With flames only the logs are left of it. */
function pile(
  evening: Evening,
  hearth: Hearth,
  flames: number,
  isFront = false,
): string {
  const { horizon } = evening;
  const { x, foot, metre: m } = hearth;
  const at = (across: number, up: number) =>
    `${n(x + across * m)} ${n(foot - up * m)}`;
  const tone = (color: string, lit: number, open = 0.92) =>
    paint(evening, color, horizon, { lit, open });
  const burnt = isFront ? "#3a190d" : "#7a3312";
  const logs = (isFront ? FRONT : BACK).map(
    ([x0, up0, x1, up1, thick, pale]) => {
      const lit = lightOn(evening, x0 < 0 ? -1 : 1) * (isFront ? 1 : 0.6);
      const bark = tone(mix("#6b4a31", "#cfae84", pale), lit);
      return `<path d="M${at(x0, up0)}L${at(x1, up1)}" stroke="${mix(bark, burnt, 0.92 * flames)}" stroke-width="${n(thick * (1 - 0.3 * flames) * m)}"/>`;
    },
  );
  const inside = isFront
    ? ""
    : `<path d="M${INSIDE.map(([across, up]) => at(across, up)).join("L")}Z" fill="${mix(tone("#46342a", 0.12, 0.75), "#5a230d", 0.92 * flames)}"/>`;
  const green = isFront && flames < 0.05 ? branches(hearth, tone) : "";
  return `<g fill="none" stroke-linecap="butt">${isFront ? "" : logs.join("")}${inside}${isFront ? logs.join("") : ""}${green}</g>`;
}

/** White stems, and leaves that stick out over the side of the pile. */
function branches(
  { x, foot, metre: m }: Hearth,
  tone: (color: string, lit: number) => string,
): string {
  const stems = BIRCHES.map(
    ([x0, up0, x1, up1]) =>
      `M${n(x + x0 * m)} ${n(foot - up0 * m)}L${n(x + x1 * m)} ${n(foot - up1 * m)}`,
  );
  const leaves = ["#5f8a33", "#9cc052"].map((color, kind) => {
    const dots = BIRCHES.flatMap(([x0, up0, x1, up1], birch) =>
      Array.from({ length: 7 }, (_, i) => {
        const [a, b] = [1, 2].map((j) => hash(i + 20 * birch, j, 77 + kind));
        const t = 0.45 + 0.65 * a;
        const across = x0 + (x1 - x0) * t + (b - 0.5) * 1.5 * (1.25 - t);
        const up = up0 + (up1 - up0) * t;
        return `M${n(x + across * m)} ${n(foot - up * m)}h0`;
      }),
    );
    return `<path d="${dots.join("")}" stroke="${tone(color, 0.25 + 0.3 * kind)}" stroke-width="${n((0.62 - 0.14 * kind) * m)}" stroke-linecap="round"/>`;
  });
  return `<path d="${stems.join("")}" stroke="${tone("#f0ece2", 0.5)}" stroke-width="${n(0.2 * m)}"/>${leaves.join("")}`;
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
  return Array.from({ length: 7 }, (_, i) => {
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
  const logs = Array.from({ length: 7 }, (_, i) => {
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
