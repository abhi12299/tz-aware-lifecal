import { hash } from "../land/canvas";
import { highLedge, type Ledge } from "../land/ledge";
import { ease } from "../noise";
import { mix, n } from "../svg";
import { drawBats } from "./bats";
import { type Evening, glowOf, light } from "./lights";
import { castOf, paint } from "./paint";
import {
  drawPumpkin,
  FACES,
  type Pumpkin,
  pumpkinShades,
  TOP,
} from "./pumpkin";
import type { Point } from "./room";
import type { Festive, When } from "./scene";
import { fadeIn } from "./shade";
import { drift, SNOW, snowOf } from "./snow";

/** How far the Sun is below the horizon at dawn, in degrees. */
const DAWN = -6;
const NOON = 12 * 60;

/** All day, and in the night after it until dawn. In the morning it is gone. */
const isOut = ({ isDay, altitude }: When) => isDay || altitude < DAWN;

/** Halloween: carved pumpkins on the terrace wall, and bats over the roofs. */
export const halloween: Festive = {
  isShown: isOut,
  place: () => highLedge,
  draw(scene) {
    const { evening, sky, altitude, isDark, isDry, isFalling } = scene;
    const { fly, onNear } = scene;
    // The candles are lit as the Sun gets low, before other lights.
    const strength = Math.max(evening.strength, ease(4, -3, altitude));
    const { land } = onNear(highLedge, (own, wall) =>
      drawWall({ ...own, strength }, wall, isFalling),
    );
    return [
      isDark && isDry && evening.spots.isHome
        ? fly(drawBats(sky, batsAt(scene), evening.strength))
        : {},
      // The shade behind the words would make all of it dull.
      { defs: glowOf(evening, EMBER), over: land },
    ];
  },
};

/** Most bats are out in the evening, fewer after midnight, and none before it. */
function batsAt({ isDay, minute }: When): number {
  if (minute >= NOON) return 14;
  return isDay ? 0 : 9;
}

/** How big things are, in metres. */
const SIZE = {
  /** A bulb, and from one to the next. */
  bulb: 0.042,
  gap: 0.13,
  ghost: 0.18,
  thread: 0.06,
  bowl: 0.25,
  sweet: 0.05,
  /** How high snow lies on the wall. */
  snow: 0.035,
  /** How thick the slab on the wall is, as in `ledge.ts`. */
  slab: 0.07,
} as const;

/** The light that a candle gives. */
const EMBER = "#ff9a3c";
const BULBS = ["#ff9130", "#ffe2b0", "#ff9130", "#b48cff"];
const SWEETS = ["#a45fe0", "#ff8a2e", "#3fb59c", "#f0588f", "#ffd04a"];
const STONE = "#cec2b0";
const PLASTER = "#debe98";

/** The medium one is on the post, and the small one stands before the big one. */
function pumpkinsOn({ metre, foot, deep, post }: Ledge): Pumpkin[] {
  return [
    {
      x: (post.from + post.to) / 2 + 3,
      foot: post.top - 0.3 * deep,
      wide: 0.35,
      tall: 0.88,
      color: "#f26a0c",
      face: FACES.glad,
    },
    {
      x: 826,
      foot: foot - 0.55 * deep,
      wide: 0.49,
      tall: 0.97,
      color: "#f9720a",
      face: FACES.grin,
    },
    {
      x: 826 + 0.355 * metre,
      foot: foot - 0.1 * deep,
      wide: 0.28,
      tall: 0.86,
      color: "#fb7d12",
      face: FACES.wink,
    },
  ];
}

/**
 * The stems reach a little above the horizon. Where the Moon, a planet, a name
 * or a landmark is low behind one, that pumpkin is a flatter one.
 */
function fitted(
  { taken, spots: { landmark, near }, horizon }: Evening,
  { metre }: Ledge,
  one: Pumpkin,
): Pumpkin {
  const { x, foot, wide, tall } = one;
  const size = (wide * metre) / 100;
  const top = foot - TOP * size * tall;
  const meets = (from: number, to: number, low: number) =>
    to > x - 50 * size - 3 && from < x + 50 * size + 3 && low > top - 3;
  // On the left all but the landmark is in a mirror already.
  const sides = landmark && [landmark.from, landmark.to];
  const [from, to] =
    sides && near?.isFlipped
      ? [1000 - sides[1], 1000 - sides[0]]
      : (sides ?? [0, 0]);
  const isMet =
    taken.discs.some((p) =>
      meets(p.x - p.radius, p.x + p.radius, p.y + p.radius),
    ) ||
    taken.boxes.some(([left, , right, bottom]) => meets(left, right, bottom)) ||
    (landmark !== null && meets(from, to, horizon));
  const flat = (foot - horizon - 1) / (TOP * size);
  return isMet ? { ...one, tall: Math.min(tall, flat) } : one;
}

/** All that is on the wall, from behind to the front. */
function drawWall(evening: Evening, wall: Ledge, isFalling: boolean): string {
  const { metre, white } = wall;
  const pumpkins = pumpkinsOn(wall).map((one) => fitted(evening, wall, one));
  // In rain and snow the candles are out, and paper and sweets are taken in.
  const isLit = !isFalling;
  const bows = bowsOn(wall);
  return (
    shades(evening, wall) +
    drawFaces(evening, wall) +
    (isLit ? shine(evening, wall, pumpkins) : "") +
    wash(evening, wall, bows) +
    shadows(evening, wall, pumpkins) +
    drawString(evening, wall, bows, isFalling) +
    (isFalling ? "" : drawBowl(evening, wall)) +
    pumpkins
      .map((one) => drawPumpkin(evening, metre, one, { isLit, white }))
      .join("") +
    (white > 0 ? snowOnWall(evening, wall) : "")
  );
}

/** Snow on the edges of the slabs, which hides the feet of the pumpkins. */
function snowOnWall(evening: Evening, wall: Ledge): string {
  const { post, foot, metre, deep } = wall;
  const edge = (from: Point, to: Point, seed: number) =>
    drift(evening, [from, to], SIZE.snow * metre, seed);
  // The slab on the post begins farther left at the back.
  const start = { x: post.from - 19, y: post.top - 0.6 * deep };
  return (
    snowOf(evening, { x: 850 }, evening.horizon) +
    // It goes on beyond the side of the picture, like the wall.
    edge({ x: post.to, y: foot }, { x: 1024, y: foot }, 5) +
    edge(start, { x: post.to + 8, y: post.top }, 6)
  );
}

const box = (x0: number, y0: number, x1: number, y1: number) =>
  `M${n(x0)} ${n(y0)}H${n(x1)}V${n(y1)}H${n(x0)}Z`;

/**
 * Where the light on the front of the wall has faded out. Without the weather
 * the words below it are a little higher.
 */
const lowOn = ({ foot, metre, words }: Ledge) =>
  foot + (words ? 0.52 : 0.35) * metre;

/** The colours of the light, and the outlines that keep it on the wall. */
function shades(evening: Evening, wall: Ledge): string {
  const { uid } = evening;
  const { foot, deep, post, metre } = wall;
  const thick = SIZE.slab * metre;
  const low = lowOn(wall);
  // The bottom of the front slants a little, as `fadeIn` needs it.
  const slant = wayOut(wall) ? 1 : 0;
  const [a, b] = [post.from - 7, post.to + 7];
  const stop = (at: number, color: string, share: number) =>
    `<stop offset="${at}" stop-color="${color}" stop-opacity="${share}"/>`;
  const clip = (id: string, d: string) =>
    `<clipPath id="${uid}${id}"><path d="${d}"/></clipPath>`;
  return (
    pumpkinShades(evening) +
    clip(
      "top",
      box(b, foot - deep, 1010, foot) + box(a, post.top - deep, b, post.top),
    ) +
    clip(
      "slab",
      box(b, foot, 1010, foot + thick) + box(a, post.top, b, post.top + thick),
    ) +
    clip(
      "front",
      `M${n(post.from)} ${n(post.top + thick)}H${n(post.to)}V${n(foot + thick)}H1010V${n(low)}L${n(post.from)} ${n(low + slant)}Z`,
    ) +
    `<radialGradient id="${uid}violet">${stop(0, "#9a74e6", 0.5) + stop(0.6, "#7a58c4", 0.24) + stop(1, "#7a58c4", 0)}</radialGradient>` +
    `<radialGradient id="${uid}spill">${stop(0, "#ffbe68", 0.9) + stop(0.4, "#ff9a3c", 0.45) + stop(1, "#ff8a2c", 0)}</radialGradient>`
  );
}

/**
 * Beside long words the wall goes into the shade, and its light as well. This is
 * the way along which it comes out of it, or null if the words are short.
 */
const wayOut = ({ words, post }: Ledge): [Point, Point] | null =>
  words && words.right + 74 > post.from - 7
    ? [
        { x: words.right + 18, y: words.top - 6 },
        { x: words.right + 74, y: words.top - 44 },
      ]
    : null;

/** The front of the wall between two places, as far as it is seen beside words. */
const fadeOnFront = (
  wall: Ledge,
  way: [Point, Point],
  [start, end] = [wall.post.from, 1010],
  share = 1,
) =>
  fadeIn(
    way,
    {
      top: wall.post.top + SIZE.slab * wall.metre,
      low: lowOn(wall),
      start: Math.max(start, wall.post.from),
      end: Math.min(end, 1010),
    },
    share,
  );

/**
 * The wall once more over the shade that the words stand on, for it is close to
 * us. After dark it has the dusky colours that the light of the bulbs gives it.
 */
function drawFaces(evening: Evening, wall: Ledge): string {
  const { uid, strength, spots, horizon } = evening;
  const { foot, metre, post, deep, white } = wall;
  const { up, right } = spots.lamp;
  const thick = SIZE.slab * metre;
  const low = lowOn(wall);
  // As in `ledge.ts`: how much smaller things at the back of the wall are.
  const share = 1 / (1 + (0.32 * 200) / 866);
  const back = (x: number) => 500 + (x - 500) * share;
  const [a, b] = [post.from - 7, post.to + 7];
  const tone = (color: string, lit: number, open: number, dusk: string) =>
    mix(paint(evening, color, horizon, { lit, open }), dusk, 0.8 * strength);
  const snowy = mix(STONE, SNOW, 0.9 * white);
  const top = tone(
    snowy,
    0.2 + 0.7 * up,
    1.05,
    mix("#5c4152", SNOW, 0.4 * white),
  );
  const front = tone(STONE, 0.26 + 0.16 * up, 0.86, "#4a3448");
  const end = tone(STONE, 0.12 + 0.8 * Math.max(0, -right), 0.6, "#241a30");
  const wallAt = (at: number, open: number, dusk: string, opacity: number) =>
    `<stop offset="${at}" stop-color="${tone(PLASTER, 0.2 + 0.16 * up, open, dusk)}" stop-opacity="${opacity}"/>`;
  /** Its top begins at `x0`, or farther left at the back. */
  const slab = (x0: number, x1: number, y: number, far = x0) =>
    `<path d="M${n(far)} ${n(y - deep)}H${n(back(x1))}L${n(x1)} ${n(y)}H${n(x0)}Z" fill="${top}"/><path d="${box(x0, y, x1, y + thick)}" fill="${front}"/>`;
  const way = wayOut(wall);
  const dim = n(0.4 - 0.15 * strength);
  const under = `${box(post.from, post.top + thick, post.to, post.top + 1.8 * thick)}${box(post.to, foot + thick, 1010, foot + 1.8 * thick)}`;
  const [from, to] = way ?? [];
  const plaster =
    from && to
      ? `<linearGradient id="${uid}under" gradientUnits="userSpaceOnUse" x1="${n(from.x)}" y1="${n(from.y)}" x2="${n(to.x)}" y2="${n(to.y)}"><stop offset="0" stop-color="#17121f" stop-opacity="0"/><stop offset="1" stop-color="#17121f" stop-opacity="${dim}"/></linearGradient><g clip-path="url(#${uid}front)" fill="url(#${uid}plaster)">${fadeOnFront(wall, [from, to])}</g><path d="${under}" fill="url(#${uid}under)"/>`
      : `<path d="${box(post.from, post.top + thick, post.to, low)}${box(post.to, foot + thick, 1010, low)}" fill="url(#${uid}plaster)"/><path d="${under}" fill="#17121f" fill-opacity="${dim}"/>`;
  return (
    `<linearGradient id="${uid}plaster" gradientUnits="userSpaceOnUse" x1="0" y1="${n(foot)}" x2="0" y2="${n(low)}">${wallAt(0, 0.72, "#3d2b48", 0.95)}${wallAt(0.45, 0.68, "#33254a", 0.7)}${wallAt(1, 0.6, "#241c3c", 0)}</linearGradient>` +
    plaster +
    slab(post.to, 1010 / share, foot) +
    slab(a, b, post.top, back(a)) +
    `<path d="M${n(back(a))} ${n(post.top - deep)}L${n(a)} ${n(post.top)}v${n(thick)}L${n(back(a))} ${n(post.top - deep + thick * share)}Z" fill="${end}"/>`
  );
}

/** Where they stand, and the shadows that they throw in the light of the day. */
function shadows(
  evening: Evening,
  { metre }: Ledge,
  pumpkins: Pumpkin[],
): string {
  const { uid, strength } = evening;
  const spots = pumpkins.map(({ x, foot, wide }) => {
    const half = (wide / 2) * metre;
    const aside = castOf(evening) * half;
    const spot = (cx: number, rx: number, ry: number, share: number) =>
      `<ellipse cx="${n(cx)}" cy="${n(foot)}" rx="${n(rx)}" ry="${n(ry)}" fill-opacity="${n(share)}"/>`;
    return (
      spot(x + aside, half * 1.05, 3.4, 0.45 * (1 - 0.7 * strength)) +
      spot(x, half * 0.78, 2.4, 0.5 + 0.25 * strength)
    );
  });
  return `<g clip-path="url(#${uid}top)" fill="#1d1a2c">${spots.join("")}</g>`;
}

type Oval = [x: number, y: number, rx: number, ry: number];

/** Soft ovals of light, inside the edges of what they fall on. */
function pools(
  { uid, strength }: Evening,
  clip: string,
  id: string,
  ovals: Oval[],
  share = 1,
): string {
  if (strength === 0) return "";
  const all = ovals.map(
    ([x, y, rx, ry]) =>
      `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}"/>`,
  );
  return `<g clip-path="url(#${uid}${clip})" fill="url(#${uid}${id})" fill-opacity="${n(share * strength)}">${all.join("")}</g>`;
}

/** The light that comes out of the faces, on the slabs that they stand on. */
function shine(
  evening: Evening,
  { metre }: Ledge,
  pumpkins: Pumpkin[],
): string {
  const ovals = (across: number, ry: number) =>
    pumpkins.map(({ x, foot, wide }): Oval => {
      return [x, foot, across * (wide / 2) * metre, ry];
    });
  return (
    pools(evening, "top", "spill", ovals(2.6, 18)) +
    pools(evening, "slab", "spill", ovals(2.1, 38))
  );
}

/** What the bulbs give to the wall behind them: warm, and violet around. */
function wash(evening: Evening, wall: Ledge, bows: Bow[]): string {
  if (evening.strength === 0) return "";
  const { from, to, foot, metre } = wall;
  const middle = (from + to) / 2;
  const warm = bows.flatMap(({ at, papers }) =>
    papers.map((t): Oval => {
      const { x, y } = at(t);
      return [x, y + 14, 84, 46];
    }),
  );
  const violet: Oval = [middle, foot, 330, 0.54 * metre];
  const way = wayOut(wall);
  if (!way)
    return (
      pools(evening, "front", "violet", [violet]) +
      pools(evening, "front", "spill", warm, 0.72)
    );
  const { uid, strength } = evening;
  const faded = (id: string, [x, y, rx, ry]: Oval, share: number, i = 0) =>
    `<radialGradient id="${uid}${id}${i}" href="#${uid}${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${n(x)} ${n(y)}) scale(${n(rx)} ${n(ry)})"/><g fill="url(#${uid}${id}${i})">${fadeOnFront(wall, way, [x - rx, x + rx], share * strength)}</g>`;
  return `<g clip-path="url(#${uid}front)">${faded("violet", violet, 1)}${warm.map((oval, i) => faded("spill", oval, 0.72, i)).join("")}</g>`;
}

interface Bow {
  from: Point;
  to: Point;
  sag: number;
  at: (t: number) => Point;
  bulbs: Point[];
  papers: number[];
}

/**
 * Where paper hangs on each bow, as shares of its way. The second one only leads
 * down from the post to the wall.
 */
const PAPERS = [[0.5], [], [0.5], [0.25, 0.75]];

/**
 * The bows of the string between nails in the front of the slabs, from left to
 * right. Lower down they would be too close to the words.
 */
function bowsOn({ foot, metre, post }: Ledge): Bow[] {
  const under = 0.2 * SIZE.slab * metre;
  const nails: Point[] = [
    { x: post.from - 2, y: post.top + under },
    { x: post.to + 3, y: post.top + under },
    { x: post.to + 15, y: foot + under },
    { x: 878, y: foot + under },
    { x: 988, y: foot + under },
  ];
  return nails.slice(1).map((to, i) => {
    const from = nails[i];
    const long = to.x - from.x;
    const sag = 0.13 * long;
    const at = (t: number): Point => ({
      x: from.x + long * t,
      y: from.y + (to.y - from.y) * t + sag * 4 * t * (1 - t),
    });
    // An even number, so that none is where paper hangs.
    const count = 2 * Math.round(long / (2 * SIZE.gap * metre));
    const bulbs = Array.from({ length: count }, (_, j) =>
      at((j + 0.5) / count),
    );
    return { from, to, sag, at, bulbs, papers: PAPERS[i] };
  });
}

/** The string of bulbs on the front of the wall, and the paper on it. */
function drawString(
  evening: Evening,
  { metre, words }: Ledge,
  bows: Bow[],
  isFalling: boolean,
): string {
  const { seed, strength, horizon } = evening;
  const dark = mix(
    paint(evening, "#2c2732", horizon),
    "#4a3a58",
    0.5 * strength,
  );
  const line = bows
    .map(
      ({ from, to, sag }) =>
        `M${n(from.x)} ${n(from.y)}Q${n((from.x + to.x) / 2)} ${n((from.y + to.y) / 2 + 2 * sag)} ${n(to.x)} ${n(to.y)}`,
    )
    .join("");
  const cord = `<path d="${line}" fill="none" stroke="${dark}" stroke-width="1.5"/>`;
  const nails = [bows[0].from, ...bows.map(({ to }) => to)]
    .map(
      ({ x, y }) =>
        `<circle cx="${n(x)}" cy="${n(y)}" r="2.2" fill="${dark}"/>`,
    )
    .join("");
  const bulbs = bows
    .flatMap(({ bulbs }) => bulbs)
    .map((p, i) => bulb(evening, p, BULBS[i % BULBS.length], metre));
  const hung = bows.flatMap(({ papers, at }, i) =>
    papers.map((t, j) => {
      const isGhost = i === 0;
      const p = at(t);
      const wide = isGhost ? SIZE.ghost : [0.2, 0.18, 0.24][(i + j) % 3];
      const sway = 14 * (hash(i, j + 3, seed) - 0.5);
      // It must not hang into the words.
      const isBeside =
        words &&
        p.x - 0.5 * wide * metre < words.right + 14 &&
        p.y + 0.4 * metre > words.top - 8;
      if (isFalling || isBeside) return "";
      return paper(evening, p, metre, wide, isGhost, sway);
    }),
  );
  return cord + nails + bulbs.join("") + hung.join("");
}

function bulb(evening: Evening, p: Point, color: string, metre: number) {
  const { strength, horizon } = evening;
  const r = (SIZE.bulb / 2) * metre;
  const y = p.y + r;
  // By day the glass has its colour, and a spot of light on it.
  const glass = mix(
    paint(evening, color, horizon, { open: 1.2 }),
    color,
    0.35 + 0.65 * strength,
  );
  const heart = 0.62 - 0.27 * (1 - strength);
  const up = 0.35 * r * (1 - strength);
  return (
    (strength > 0
      ? light(evening, { x: p.x, y }, { color, wide: r, glow: 26 })
      : "") +
    `<circle cx="${n(p.x)}" cy="${n(y)}" r="${n(r)}" fill="${glass}"/>` +
    `<circle cx="${n(p.x)}" cy="${n(y - up)}" r="${n(heart * r)}" fill="#fff3d6" fill-opacity="${n(0.6 + 0.3 * strength)}"/>`
  );
}

const BAT =
  "M0 -10L5 -17L9 -8C14 -10 17 -14 19 -21C29 -18 42 -14 50 0Q41 -4 35 6Q27 -1 19 8Q9 4 0 17Q-9 4 -19 8Q-27 -1 -35 6Q-41 -4 -50 0C-42 -14 -29 -18 -19 -21C-17 -14 -14 -10 -9 -8L-5 -17Z";
const GHOST =
  "M-38 60V-2C-38 -62 38 -62 38 -2V60Q28 46 19 59Q9.5 72 0 59Q-9.5 46 -19 59Q-28 74 -38 60Z";
const GHOST_FACE =
  "M-19.500 -6a6.500 9 0 1 0 13 0a6.500 9 0 1 0 -13 0ZM6.500 -6a6.500 9 0 1 0 13 0a6.500 9 0 1 0 -13 0ZM-5 16a5 6.500 0 1 0 10 0a5 6.500 0 1 0 -10 0Z";

/** A bat or the ghost, so many metres wide, cut out of paper, on a thread. */
function paper(
  evening: Evening,
  p: Point,
  metre: number,
  wide: number,
  isGhost: boolean,
  sway: number,
): string {
  const { strength, horizon } = evening;
  const size = (wide * metre) / 100;
  const long = SIZE.thread * metre;
  const drop = long + (isGhost ? 46 : 10) * size;
  const thread = `<path d="M0 0V${n(long + 2)}" stroke="#8a8290" stroke-width="1"/>`;
  const white = mix(
    paint(evening, "#fffdf8", horizon, { open: 1.15 }),
    "#fff0dc",
    0.92 * strength,
  );
  const black = mix(paint(evening, "#1c1622", horizon), "#0d0912", 0.6);
  const shape = isGhost
    ? `<path d="${GHOST}" fill="${white}"/><path d="${GHOST_FACE}" fill="#2a2230"/>`
    : `<path d="${BAT}" fill="${black}"/>`;
  return `<g transform="translate(${n(p.x)} ${n(p.y)})rotate(${n(sway)})">${thread}<g transform="translate(0 ${n(drop)})scale(${size.toFixed(3)})">${shape}</g></g>`;
}

/** A bowl of sweets in paper that is twisted at both ends. */
function drawBowl(evening: Evening, { foot, deep, metre }: Ledge): string {
  const { strength, seed, horizon, uid } = evening;
  const half = (SIZE.bowl / 2) * metre;
  const x = 957;
  const base = foot - 0.3 * deep;
  const tall = 0.1 * metre;
  // The candle beside it lights it after dark.
  const tone = (color: string, dusk = mix(color, "#4a2018", 0.22)) =>
    mix(
      paint(evening, color, horizon, { lit: 0.5, open: 1.1 }),
      dusk,
      0.85 * strength,
    );
  const size = SIZE.sweet * metre;
  const sweet = (cx: number, cy: number, i: number) => {
    const turn = (hash(i, 8, seed) - 0.5) * 120;
    const [w, h] = [size * 0.36, size * 0.3];
    return `<path transform="translate(${n(cx)} ${n(cy)})rotate(${n(turn)})" d="M${n(-size)} ${n(-h)}L${n(-w)} 0L${n(-size)} ${n(h)}ZM${n(size)} ${n(-h)}L${n(w)} 0L${n(size)} ${n(h)}ZM${n(-1.5 * w)} 0a${n(1.5 * w)} ${n(1.2 * h)} 0 1 0 ${n(3 * w)} 0a${n(1.5 * w)} ${n(1.2 * h)} 0 1 0 ${n(-3 * w)} 0Z" fill="${tone(SWEETS[i % SWEETS.length])}"/>`;
  };
  const heap = [
    [-0.3, 7],
    [0.32, 7],
    [0, 10],
    [-0.62, 2],
    [0.64, 2],
    [-0.2, 3],
    [0.24, 3],
  ].map(([off, up], i) => sweet(x + off * half, base - tall - up, i));
  const side = (at: number, color: string, dusk: string) =>
    `<stop offset="${at}" stop-color="${tone(color, dusk)}"/>`;
  const shade = `<linearGradient id="${uid}bowl">${side(0, "#8458c8", "#b06a9a")}${side(0.5, "#7348b4", "#6d3f94")}${side(1, "#5b3796", "#3b2560")}</linearGradient>`;
  const bowl = `<path d="M${n(x - half)} ${n(base - tall)}H${n(x + half)}Q${n(x + 0.8 * half)} ${n(base)} ${n(x + 0.4 * half)} ${n(base)}H${n(x - 0.4 * half)}Q${n(x - 0.8 * half)} ${n(base)} ${n(x - half)} ${n(base - tall)}Z" fill="url(#${uid}bowl)"/><path d="M${n(x - half)} ${n(base - tall)}H${n(x + half)}" stroke="${tone("#b896ea", "#e0a8c0")}" stroke-width="2.4" stroke-linecap="round"/>`;
  return shade + heap.join("") + bowl;
}
