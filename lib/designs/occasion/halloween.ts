import { hash } from "../land/canvas";
import { type Ledge, ledge } from "../land/ledge";
import { clamp, mix, n } from "../svg";
import { type Evening, glowOf, light } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import type { Point } from "./room";
import type { Festive } from "./scene";

/** Halloween: carved pumpkins on the terrace wall, and paper bats on a string. */
export const halloween: Festive = {
  place: () => ledge,
  draw: (scene) => [
    { defs: glowOf(scene.evening, EMBER) },
    scene.onNear(ledge, drawWall),
  ],
};

/** How big things are, in metres. */
const SIZE = {
  /** A bulb, and from one to the next. */
  bulb: 0.036,
  gap: 0.13,
  ghost: 0.17,
  thread: 0.065,
  bowl: 0.2,
  sweet: 0.042,
} as const;

/** The colour of a candle seen through the holes, and of the light it gives. */
const EMBER = "#ff9a3c";
const BULBS = ["#ff9130", "#ffe2b0", "#ff9130", "#b48cff"];
const SWEETS = ["#8a4fc0", "#f0872a", "#3fa58f", "#e2508a", "#f3c23c"];

/** How thick the slab on the wall is, as in `ledge.ts`. */
const SLAB = 0.07;

interface Pumpkin {
  /** Its middle, in units across, and where it stands. */
  x: number;
  foot: number;
  /** In metres, and its height as a share of that. */
  wide: number;
  tall: number;
  color: string;
  face: string;
}

/** Its ribs from the sides to the front: the middle, and half across and up. */
const RIBS = [
  [36, 14, 32],
  [28, 17, 36.5],
  [15.5, 16.5, 38.5],
  [0, 14, 39],
] as const;
const ribs = RIBS.flatMap(([x, rx, ry]) =>
  (x ? [-x, x] : [0]).map((cx) => ({ cx, rx, ry })),
);

/** A wide smile. Teeth are left standing where it says so. */
function smile(
  wide: number,
  [top, upper, lower]: [number, number, number],
  teethAbove: number[],
  teethBelow: number[],
): string {
  const steps = 16;
  const row = (deep: number, teeth: number[], way: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const x = wide * ((2 * i) / steps - 1);
      const y = top + deep * (1 - (x / wide) ** 2);
      return { x, y };
    }).flatMap(({ x, y }) => {
      const tooth = teeth.find((at) => Math.abs(at - x) < wide / steps);
      if (tooth === undefined) return [[x, y]];
      const end = y + way * 6.5;
      return [
        [tooth - 4, y],
        [tooth - 3.6, end],
        [tooth + 3.6, end],
        [tooth + 4, y],
      ];
    });
  const points = [
    ...row(upper, teethAbove, 1),
    ...row(lower, teethBelow, -1).reverse(),
  ];
  return `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
}

const round = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

/** Friendly faces. All of a pumpkin is drawn as if it was 100 across. */
const FACES = {
  grin: `M-28 -43L-17 -60L-8 -43ZM28 -43L17 -60L8 -43ZM0 -42L-4.5 -34.5H4.5Z${smile(35, [-33, 9, 25], [-13, 13], [0])}`,
  glad: `${round(-15, -50, 7, 9)}${round(15, -50, 7, 9)}${smile(29, [-34, 5, 25], [0], [])}`,
  wink: `${round(-15, -49, 7.5, 9)}M7 -46Q16 -60 25 -46L22 -44Q16 -52 10 -44Z${smile(27, [-33, 7, 23], [8], [])}`,
};

/** The medium one is on the post, and the small one stands before the big one. */
function pumpkinsOn({ metre, foot, deep, post }: Ledge): Pumpkin[] {
  return [
    {
      x: (post.from + post.to) / 2 + 9,
      foot: post.top - 0.3 * deep,
      wide: 0.28,
      tall: 0.92,
      color: "#f26a0c",
      face: FACES.glad,
    },
    {
      x: 838,
      foot: foot - 0.55 * deep,
      wide: 0.38,
      tall: 1,
      color: "#f9720a",
      face: FACES.grin,
    },
    {
      x: 838 + 0.33 * metre,
      foot: foot - 0.15 * deep,
      wide: 0.22,
      tall: 0.86,
      color: "#fb7d12",
      face: FACES.wink,
    },
  ];
}

/** All that is on the wall, from behind to the front. */
function drawWall(evening: Evening, wall: Ledge): string {
  const pumpkins = pumpkinsOn(wall);
  const isLit = !evening.isRaining;
  return (
    shades(evening) +
    outlines(evening, wall) +
    (isLit ? pumpkins.map((one) => shine(evening, wall, one)).join("") : "") +
    pumpkins.map((one) => shadow(evening, wall, one)).join("") +
    wash(evening, wall) +
    drawString(evening, wall) +
    // Nobody leaves sweets out in the rain.
    (evening.isRaining ? "" : drawBowl(evening, wall)) +
    pumpkins.map((one) => drawPumpkin(evening, wall, one, isLit)).join("")
  );
}

/** The colours that go over a pumpkin, and its outline to keep them inside. */
function shades({ uid, spots: { lamp }, strength }: Evening): string {
  const day = 1 - strength;
  const stop = (at: number, color: string, share: number) =>
    `<stop offset="${at}" stop-color="${color}" stop-opacity="${n(share)}"/>`;
  const circle = (id: string, at: [number, number, number], stops: string) =>
    `<radialGradient id="${uid}${id}" gradientUnits="userSpaceOnUse" cx="${n(at[0])}" cy="${n(at[1])}" r="${at[2]}">${stops}</radialGradient>`;
  const side = 30 * clamp(1.8 * lamp.right, -1, 1);
  return (
    `<clipPath id="${uid}gourd">${ribs.map(({ cx, rx, ry }) => `<ellipse cx="${cx}" cy="-39" rx="${rx}" ry="${ry}"/>`).join("")}</clipPath>` +
    circle(
      "sunny",
      [side, -60, 50],
      stop(0, "#ffd070", 0.55 * day) + stop(0.8, "#ff9a2a", 0),
    ) +
    circle(
      "round",
      [0.8 * side, -52, 66],
      stop(0.4, "#7a1f0c", 0) + stop(1, "#4a1418", 0.72),
    ) +
    circle(
      "skin",
      [0, -30, 48],
      stop(0, "#ffb347", 0.95) +
        stop(0.55, "#ff8a2a", 0.5) +
        stop(1, "#ff7a1f", 0),
    ) +
    circle(
      "candle",
      [0, -24, 42],
      stop(0, "#fff4b4", 1) + stop(0.45, "#ffd95e", 1) + stop(1, "#ffa52e", 1),
    ) +
    `<radialGradient id="${uid}violet">${stop(0, "#8f6bd8", 0.5) + stop(0.6, "#7a58c4", 0.26) + stop(1, "#7a58c4", 0)}</radialGradient>` +
    `<radialGradient id="${uid}spill">${stop(0, "#ffb65c", 0.85) + stop(0.4, "#ff9a3c", 0.4) + stop(1, "#ff8a2c", 0)}</radialGradient>`
  );
}

/** The top of the wall, and its front, for the light that falls on them. */
function outlines({ uid }: Evening, wall: Ledge): string {
  const { to, foot, deep, post, metre } = wall;
  const thick = SLAB * metre;
  const box = (x0: number, y0: number, x1: number, y1: number) =>
    `M${n(x0)} ${n(y0)}H${n(x1)}V${n(y1)}H${n(x0)}Z`;
  const low = foot + 0.62 * metre;
  return (
    `<clipPath id="${uid}top"><path d="${box(post.to + 7, foot - deep, to, foot)}${box(post.from - 7, post.top - deep, post.to + 7, post.top)}"/></clipPath>` +
    `<clipPath id="${uid}slab"><path d="${box(post.to + 7, foot, to, foot + thick)}${box(post.from - 7, post.top, post.to + 7, post.top + thick)}"/></clipPath>` +
    `<clipPath id="${uid}front"><path d="${box(post.to, foot + thick, to, low)}${box(post.from, post.top + thick, post.to, low)}"/></clipPath>`
  );
}

/** Where it stands, and the shadow that it throws in the light of the day. */
function shadow(
  evening: Evening,
  { metre }: Ledge,
  { x, foot, wide }: Pumpkin,
): string {
  const { uid, strength } = evening;
  const half = (wide / 2) * metre;
  const aside = castOf(evening) * half;
  const spot = (cx: number, rx: number, ry: number, share: number) =>
    `<ellipse clip-path="url(#${uid}top)" cx="${n(cx)}" cy="${n(foot)}" rx="${n(rx)}" ry="${n(ry)}" fill="#1d1a2c" fill-opacity="${n(share)}"/>`;
  return (
    spot(x + aside, half * 1.05, 3.4, 0.42 * (1 - 0.7 * strength)) +
    spot(x, half * 0.78, 2.4, 0.5 + 0.25 * strength)
  );
}

/** The light that comes out of a face, on the wall that it stands on. */
function shine(
  { uid, strength }: Evening,
  { metre }: Ledge,
  { x, foot, wide }: Pumpkin,
): string {
  const half = (wide / 2) * metre;
  const pool = (clip: string, rx: number, ry: number, share: number) =>
    `<ellipse clip-path="url(#${uid}${clip})" cx="${n(x)}" cy="${n(foot)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}spill)" fill-opacity="${n(share * strength)}"/>`;
  return pool("top", 3 * half, 18, 1.2) + pool("slab", 2.7 * half, 40, 1.15);
}

/** What the string of bulbs gives to the wall below: warm, and violet around. */
function wash(
  { uid, strength }: Evening,
  { from, to, foot, metre }: Ledge,
): string {
  const pool = (id: string, x: number, rx: number, ry: number, share: number) =>
    `<ellipse clip-path="url(#${uid}front)" cx="${n(x)}" cy="${n(foot)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}${id})" fill-opacity="${n(share * strength)}"/>`;
  const middle = (from + to) / 2;
  return (
    pool("violet", middle, 330, 0.62 * metre, 1) +
    pool("spill", middle, 210, 0.42 * metre, 0.6)
  );
}

function drawPumpkin(
  evening: Evening,
  { metre }: Ledge,
  { x, foot, wide, tall, color, face }: Pumpkin,
  isLit: boolean,
): string {
  const { uid, strength } = evening;
  const size = (wide * metre) / 100;
  const y = foot - 40 * size;
  const { right } = evening.spots.lamp;
  // The string of bulbs above gives it some colour after dark.
  const skin = (tone: string, lit: number, dusk: string) =>
    mix(paint(evening, tone, y, { lit, open: 1.25 }), dusk, 0.72 * strength);
  const body = ribs
    .map(({ cx, rx, ry }) => {
      const way = cx / 50;
      const lit = lightOn(evening, 0) + 0.45 * way * right;
      const tone = skin(color, Math.max(0.05, lit), "#a8480f");
      return `<ellipse cx="${cx}" cy="-39" rx="${rx}" ry="${ry}" fill="${tone}" stroke="#7a2408" stroke-opacity=".5" stroke-width="1.5"/>`;
    })
    .join("");
  const over = (id: string, share = 1) =>
    `<path clip-path="url(#${uid}gourd)" d="M-52 -80H52V2H-52Z" fill="url(#${uid}${id})" fill-opacity="${n(share)}"/>`;
  const stem = `<path d="M-6 -73Q-4 -82 -9 -92L1 -94Q3 -82 8 -73Q0 -69 -6 -73Z" fill="${skin("#7d8a3e", lightOn(evening, 0), "#4a4a24")}"/><path d="M-1 -72Q1 -82 -3 -92" fill="none" stroke="#2c3014" stroke-opacity=".5" stroke-width="1.4"/>`;
  // We look down into the holes, so the cut shows along their lower side.
  const cut = mix(
    skin("#ffab4a", 0.4, "#c86a1c"),
    "#ff9d2e",
    isLit ? strength : 0,
  );
  const inside = mix(paint(evening, "#4a1a0c", y), "#1f0c10", 0.5);
  const holes =
    `<path d="${face}" fill="${cut}" stroke="${cut}" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<path transform="translate(0 -1.2)" d="${face}" fill="${inside}"/>` +
    (isLit
      ? `<path d="${face}" fill="url(#${uid}candle)" fill-opacity="${n(Math.min(1, 1.4 * strength))}"/>`
      : "");
  const halo = isLit
    ? light(
        evening,
        { x, y: foot - 32 * size },
        {
          wide: 0.1,
          glow: 88 * size,
          dim: 0.55,
        },
      )
    : "";
  return (
    halo +
    `<g transform="translate(${n(x)} ${n(foot)})scale(${size.toFixed(3)} ${(size * tall).toFixed(3)})">` +
    stem +
    body +
    over("round") +
    over("sunny") +
    (isLit ? over("skin", 0.85 * strength) : "") +
    holes +
    "</g>"
  );
}

const BAT =
  "M0 -10L5 -17L9 -8C14 -10 17 -14 19 -21C29 -18 42 -14 50 0Q41 -4 35 6Q27 -1 19 8Q9 4 0 17Q-9 4 -19 8Q-27 -1 -35 6Q-41 -4 -50 0C-42 -14 -29 -18 -19 -21C-17 -14 -14 -10 -9 -8L-5 -17Z";
const GHOST =
  "M-38 60V-2C-38 -62 38 -62 38 -2V60Q28 46 19 59Q9.5 72 0 59Q-9.5 46 -19 59Q-28 74 -38 60Z";

/**
 * The nails in the front of the slabs that the string goes over, from left to
 * right. Lower down it would sink into the shade behind the words.
 */
function nailsOn({ foot, metre, post }: Ledge): Point[] {
  const under = 0.2 * SLAB * metre;
  return [
    { x: post.from - 2, y: post.top + under },
    { x: post.to + 3, y: post.top + under },
    { x: post.to + 15, y: foot + under },
    { x: 878, y: foot + under },
    { x: 988, y: foot + under },
  ];
}

/** Where paper hangs on each bow. The second only leads down from the post. */
const PAPERS = [[0.5], [], [0.5], [0.25, 0.75]];

/** The string of bulbs on the front of the wall, and the paper on it. */
function drawString(evening: Evening, wall: Ledge): string {
  const { metre } = wall;
  const { isRaining, seed, strength } = evening;
  const nails = nailsOn(wall);
  const bows = nails.slice(1).map((to, i) => {
    const from = nails[i];
    const long = to.x - from.x;
    const sag = 0.13 * long;
    const count = 2 * Math.round(long / (2 * SIZE.gap * metre));
    const at = (t: number): Point => ({
      x: from.x + long * t,
      y: from.y + (to.y - from.y) * t + sag * 4 * t * (1 - t),
    });
    const places = Array.from({ length: count }, (_, j) =>
      at((j + 0.5) / count),
    );
    const cord = `M${n(from.x)} ${n(from.y)}Q${n((from.x + to.x) / 2)} ${n((from.y + to.y) / 2 + 2 * sag)} ${n(to.x)} ${n(to.y)}`;
    return { cord, places, papers: PAPERS[i], at };
  });
  const top = nails[0].y;
  const dark = mix(paint(evening, "#2c2732", top), "#77688a", 0.5 * strength);
  const cord = `<path d="${bows.map((bow) => bow.cord).join("")}" fill="none" stroke="${dark}" stroke-width="1.5"/>`;
  const heads = nails
    .map(
      ({ x, y }) =>
        `<circle cx="${n(x)}" cy="${n(y)}" r="2.2" fill="${dark}"/>`,
    )
    .join("");
  const bulbs = bows
    .flatMap(({ places }) => places)
    .map((p, i) => bulb(evening, p, BULBS[i % BULBS.length], metre));
  // Paper would not last in the rain.
  const papers = isRaining
    ? []
    : bows.flatMap(({ papers, at }, i) =>
        papers.map((t, j) =>
          paper(
            evening,
            at(t),
            metre,
            i === 0 ? 0 : [0.2, 0.17, 0.23][(i + j) % 3],
            14 * (hash(i, j + 3, seed) - 0.5),
          ),
        ),
      );
  return cord + heads + bulbs.join("") + papers.join("");
}

function bulb(evening: Evening, p: Point, color: string, metre: number) {
  const { strength } = evening;
  const r = (SIZE.bulb / 2) * metre;
  const y = p.y + r;
  const glass = mix(paint(evening, color, y), color, strength);
  return (
    light(evening, { x: p.x, y }, { color, wide: r, glow: 26, dim: 1 }) +
    `<circle cx="${n(p.x)}" cy="${n(y)}" r="${n(r)}" fill="${glass}"/>` +
    `<circle cx="${n(p.x)}" cy="${n(y)}" r="${n(0.62 * r)}" fill="#fff3d6" fill-opacity="${n(0.85 * strength)}"/>`
  );
}

/** A bat so many metres wide, or the ghost, cut out of paper, on a thread. */
function paper(
  evening: Evening,
  p: Point,
  metre: number,
  bat: number,
  sway: number,
): string {
  const { strength } = evening;
  const isGhost = bat === 0;
  const size = ((bat || SIZE.ghost) * metre) / 100;
  const long = SIZE.thread * metre;
  const drop = long + (isGhost ? 46 : 10) * size;
  const thread = `<path d="M0 0V${n(long + 2)}" stroke="#8a8290" stroke-width="1"/>`;
  // Painted as if it was higher up, or the shade below would swallow it.
  const y = evening.horizon;
  const white = mix(
    paint(evening, "#fffdf8", y, { open: 1.15 }),
    "#fff4e6",
    0.92 * strength,
  );
  const black = mix(paint(evening, "#1c1622", y), "#0d0912", 0.6);
  const eyes = `${round(-13, -6, 6.5, 9)}${round(13, -6, 6.5, 9)}${round(0, 16, 5, 6.5)}`;
  const shape = isGhost
    ? `<path d="${GHOST}" fill="${white}"/><path d="${eyes}" fill="#2a2230"/>`
    : `<path d="${BAT}" fill="${black}" stroke="#ff9d4a" stroke-opacity="${n(0.75 * strength)}" stroke-width="2.6"/>`;
  return `<g transform="translate(${n(p.x)} ${n(p.y)})rotate(${n(sway)})">${thread}<g transform="translate(0 ${n(drop)})scale(${size.toFixed(3)})">${shape}</g></g>`;
}

/** A bowl of sweets in paper that is twisted at both ends. */
function drawBowl(evening: Evening, { foot, deep, metre }: Ledge): string {
  const { strength, seed } = evening;
  const half = (SIZE.bowl / 2) * metre;
  const x = 952;
  const base = foot - 0.3 * deep;
  const tall = 0.075 * metre;
  const tone = (color: string, y: number) =>
    mix(paint(evening, color, y), mix(color, "#3a1c20", 0.45), 0.8 * strength);
  const size = SIZE.sweet * metre;
  const sweet = (cx: number, cy: number, i: number) => {
    const turn = (hash(i, 8, seed) - 0.5) * 120;
    const color = tone(SWEETS[i % SWEETS.length], cy);
    const [w, h] = [size * 0.36, size * 0.3];
    return `<path transform="translate(${n(cx)} ${n(cy)})rotate(${n(turn)})" d="M${n(-size)} ${n(-h)}L${n(-w)} 0L${n(-size)} ${n(h)}ZM${n(size)} ${n(-h)}L${n(w)} 0L${n(size)} ${n(h)}ZM${n(-1.5 * w)} 0a${n(1.5 * w)} ${n(1.2 * h)} 0 1 0 ${n(3 * w)} 0a${n(1.5 * w)} ${n(1.2 * h)} 0 1 0 ${n(-3 * w)} 0Z" fill="${color}"/>`;
  };
  const heap = [
    [-0.3, 5],
    [0.32, 5],
    [0, 7],
    [-0.62, 1],
    [0.64, 1],
    [-0.2, 1.5],
    [0.24, 1.5],
  ].map(([off, up], i) => sweet(x + off * half, base - tall - up, i));
  const bowl = `<path d="M${n(x - half)} ${n(base - tall)}H${n(x + half)}Q${n(x + 0.8 * half)} ${n(base)} ${n(x + 0.4 * half)} ${n(base)}H${n(x - 0.4 * half)}Q${n(x - 0.8 * half)} ${n(base)} ${n(x - half)} ${n(base - tall)}Z" fill="${tone("#6a4a9c", base)}"/><path d="M${n(x - half)} ${n(base - tall)}H${n(x + half)}" stroke="${tone("#a88ad8", base)}" stroke-width="2"/>`;
  return heap.join("") + bowl;
}
