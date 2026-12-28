import { hash } from "../land/canvas";
import { type Ledge, ledge } from "../land/ledge";
import { yard } from "../land/yard";
import { clamp, mix, n } from "../svg";
import { drawBonfire, smokeOf } from "./bonfire";
import { glassBefore, glassBehind } from "./glass";
import { type Evening, glowOf } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { drawPowder, POWDERS, partyAt } from "./powder";
import type { Festive, Layer } from "./scene";
import { drawShelter } from "./shelter";

/** Sizes in metres. */
const SIZE = {
  plate: { wide: 0.34, thick: 0.014 },
  /** As steep as powder lies by itself, and round on top. */
  heap: { wide: 0.29, tall: 0.145 },
  gun: { long: 0.44, wide: 0.036 },
  /** A cover of glass, for each millimetre of the one in `glass.ts`. */
  glass: { wide: 0.00129, tall: 0.00124 },
};

/** The fire goes out in the night, and then the plates are set out. */
const PLATES_FROM = 3 * 60;
const NOON = 12 * 60;

const isFireTime = (isEve: boolean, minute: number) =>
  isEve && (minute >= NOON || minute < PLATES_FROM);

/** Holi: a big fire the evening before, and powder in all colours on the day. */
export const holi: Festive = {
  // Where there is no fire at all, nothing is out before the plates are.
  isShown: ({ isEve, minute }) =>
    isFireTime(isEve, minute) || minute >= PLATES_FROM,
  place: ({ isEve }, minute) => (isFireTime(isEve, minute) ? yard : ledge),
  draw(scene) {
    const { evening, altitude, latitude, isDark, isDay, isDry, isFalling } =
      scene;
    const party =
      isDay && isDry ? partyAt(altitude, latitude, evening.hour) : 0;
    return [
      { defs: glowOf(evening, "#ff9a4a") + smokeOf(evening) + warmOf(evening) },
      above(
        scene.onNear(yard, (own, near) =>
          // Nobody lights a fire while something falls.
          isFalling ? drawShelter(own, near) : drawBonfire(own, near, isDark),
        ),
      ),
      ...(party > 0 ? [{ land: drawPowder(evening, party) }] : []),
      above(
        scene.onNear(ledge, (own, near) => drawPlates(own, near, isFalling)),
      ),
    ];
  },
};

/** The shade behind the words would make fire and powder brown. */
const above = ({ land }: Layer): Layer => ({ over: land });

/** After dark light falls on the wall from the door behind us. */
const warmOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}door"><stop offset="0" stop-color="#ffc583" stop-opacity=".42"/><stop offset=".55" stop-color="#ffb870" stop-opacity=".2"/><stop offset="1" stop-color="#ffb870" stop-opacity="0"/></radialGradient>`;

/** A colour on the wall, by day in the Sun and after dark in that light. */
function matt(evening: Evening, color: string, y: number, lit?: number) {
  const { strength } = evening;
  const seen = paint(evening, color, y, lit === undefined ? {} : { lit });
  return mix(seen, mix(color, "#2a1a20", 0.3), 0.72 * strength);
}

/** Powder and paint are the brightest things here, also in the shade. */
const vivid = (
  evening: Evening,
  color: string,
  y: number,
  lit?: number,
  /** How much of its own colour it keeps, whatever the light is. */
  own = 0.42 * (1 - evening.strength),
) => mix(matt(evening, color, y, lit), color, own * (1 - 0.6 * evening.haze));

/**
 * Plates with heaps of powder and a water gun. The wall itself stays plain. When
 * something falls, each heap is under a cover of glass.
 */
function drawPlates(
  evening: Evening,
  ledge: Ledge,
  isFalling: boolean,
): string {
  const { metre, post, foot, deep } = ledge;
  const { pink, yellow, green, blue, orange } = POWDERS;
  const step = SIZE.plate.wide * metre;
  const y = foot - 0.42 * deep;
  const first = 1000 - 3 * step - 4 + step / 2;
  // One of them is on the post, and the others fill the wall.
  // A cover needs some room beside the water gun.
  const aside = isFalling ? 0.03 * metre : 0;
  const heaps = [
    {
      x: (post.from + post.to) / 2 - aside,
      y: post.top - 0.42 * deep,
      color: green,
    },
    ...[pink, yellow, blue].map((color, i) => ({
      x: first + i * step,
      y,
      color,
    })),
  ];
  return (
    sunlit(evening, ledge, isFalling && !evening.isRaining) +
    doorLight(evening, ledge) +
    (isFalling
      ? (evening.isRaining ? runs(evening, ledge, heaps) : "") +
        heaps.map((one, i) => covered(evening, metre, one, i)).join("")
      : spilt(evening, ledge, [pink, yellow, orange, blue]) +
        heaps.map((one, i) => heap(evening, metre, one, i)).join("")) +
    waterGun(evening, ledge, isFalling)
  );
}

/** The slabs and the wall once more over the shade, for they are close to us. */
function sunlit(evening: Evening, ledge: Ledge, isSnowy: boolean): string {
  const { from, foot, metre, post, deep } = ledge;
  const { strength, uid, spots } = evening;
  const back = (x: number) => 500 + (x - 500) * 0.931;
  const { up } = spots.lamp;
  const thick = 0.07 * metre;
  const top = isSnowy ? "#eaeff6" : "#cec2b0";
  const tone = (color: string, lit: number, open: number) =>
    paint(evening, color, foot, { lit, open });
  const shown = `fill-opacity="${n(1 - 0.8 * strength)}"`;
  const side = tone("#cec2b0", 0.26 + 0.16 * up, 0.86);
  const above = tone(top, 0.2 + 0.7 * up, 1.05);
  const path = (d: string, look: string) => `<path d="${d}" ${look}/>`;
  // From the post on, which hides its left end.
  const slab =
    path(
      `M${n(post.to)} ${n(foot - deep)}H1000V${n(foot)}H${n(post.to)}Z`,
      `fill="${above}" ${shown}`,
    ) +
    path(
      `M${n(post.to)} ${n(foot)}H1000v${n(thick)}H${n(post.to)}Z`,
      `fill="${side}" ${shown}`,
    );
  const [left, right] = [post.from - 7, post.to + 7];
  const onPost =
    path(
      `M${n(back(left))} ${n(post.top - deep)}H${n(back(right))}L${n(right)} ${n(post.top)}H${n(left)}Z`,
      `fill="${above}" ${shown}`,
    ) +
    path(
      `M${n(left)} ${n(post.top)}H${n(right)}v${n(thick)}H${n(left)}Z`,
      `fill="${side}" ${shown}`,
    );
  // The front, in strips: beside long words it stays in the shade. A mask would
  // look the same, but it takes longer than all the rest.
  const start = Math.max(from - 6, (ledge.words?.right ?? 0) + 18);
  const isBeside = start > from - 6;
  const wall = Array.from({ length: isBeside ? 9 : 1 }, (_, i) => {
    const x = start + 7 * i;
    const end = i < 8 && isBeside ? x + 7 : 1000;
    const high = (at: number) => (at < post.to ? post.top : foot) + thick;
    const share = (isBeside ? (i + 1) / 9 : 1) * (1 - 0.8 * strength);
    const d =
      x < post.to && end > post.to
        ? `M${n(x)} ${n(high(x))}H${n(post.to)}V${n(high(end))}H${n(end)}`
        : `M${n(x)} ${n(high(x))}H${n(end)}`;
    return path(
      `${d}V${n(foot + 0.6 * metre)}H${n(x)}Z`,
      `fill="url(#${uid}plaster)" fill-opacity="${n(share)}"`,
    );
  });
  return `<linearGradient id="${uid}plaster" gradientUnits="userSpaceOnUse" x1="0" y1="${n(foot)}" x2="0" y2="${n(foot + lowOf(ledge) * metre)}"><stop offset="0" stop-color="${tone("#debe98", 0.2 + 0.16 * up, 0.68)}" stop-opacity=".85"/><stop offset="1" stop-color="${tone("#debe98", 0.2, 0.6)}" stop-opacity="0"/></linearGradient>${wall.join("")}${slab}${onPost}`;
}

/**
 * How many metres down light on the wall goes, or it would reach the next line of
 * words, which is higher up if there is none about the weather.
 */
const lowOf = ({ words }: Ledge) => (words ? 0.38 : 0.28);

/** Light that falls on the wall from behind us. It ends before long words. */
function doorLight(evening: Evening, ledge: Ledge) {
  const { from, foot, metre, post } = ledge;
  const { strength, uid } = evening;
  if (strength < 0.03) return "";
  const d = `M${n(post.from - 7)} ${n(post.top)}H${n(post.to + 7)}V${n(foot)}H1000V${n(foot + 0.5 * metre)}H${n(from - 6)}Z`;
  const wide = Math.min(250, (1040 - ((ledge.words?.right ?? 0) + 18)) / 2);
  const cx = Math.max(870, 1040 - wide);
  return `<clipPath id="${uid}wall"><path d="${d}"/></clipPath><ellipse clip-path="url(#${uid}wall)" cx="${n(cx)}" cy="${n(foot)}" rx="${n(wide)}" ry="${n(lowOf(ledge) * metre)}" fill="url(#${uid}door)" fill-opacity="${n(strength)}"/>`;
}

interface Heap {
  x: number;
  y: number;
  color: string;
}

/** Under clouds the powder needs more of its own colour, or it would be grey. */
const dull = ({ strength }: Evening) => 0.9 - 0.4 * strength;

/** A plate that the rain or the snow cannot reach. */
function covered(evening: Evening, metre: number, one: Heap, i: number) {
  const { uid, seed, isRaining } = evening;
  const tone = (color: string) => matt(evening, color, one.y, 0.9);
  const shine = { left: lightOn(evening, -1), right: lightOn(evening, 1) };
  const { wide, tall } = SIZE.glass;
  const [across, up] = [wide, tall].map((v) => (v * metre).toFixed(4));
  const foot = one.y - SIZE.plate.thick * metre;
  const put = (part: string) =>
    `<g transform="translate(${n(one.x)} ${n(foot)})scale(${across} ${up})">${part}</g>`;
  const snow = isRaining
    ? ""
    : `<path d="M-112 -112C-100 -152 -52 -177 0 -177S102 -152 112 -110C104 -100 92 -118 74 -124C56 -130 50 -112 30 -120C14 -128 2 -122 -14 -128C-34 -134 -42 -116 -60 -122C-80 -128 -98 -98 -112 -112Z" fill="${tone("#f3f6fb")}"/>`;
  return (
    put(glassBehind(tone)) +
    heap(evening, metre, one, i, dull(evening)) +
    put(glassBefore(`${uid}g${i}`, tone, shine, seed + i) + snow)
  );
}

/**
 * Powder that got wet: a thin pool around each plate, and a little of it that
 * the rain washes over the edge and down the wall. None beside long words.
 */
function runs(evening: Evening, ledge: Ledge, heaps: Heap[]): string {
  const { seed, uid } = evening;
  const { metre, foot, deep, post, words } = ledge;
  const most = 0.9 * lowOf(ledge) * metre;
  const start = (words?.right ?? 0) + 30;
  return heaps
    .map(({ x, color }, i) => {
      const roll = (j: number, salt: number) =>
        hash(i * 20 + j, salt, seed + 893);
      const edge = x < post.to ? post.top : foot;
      const tone = vivid(evening, color, foot, 0.6, 0.8 * dull(evening));
      const fade = (id: string, long: number, open: number) =>
        `<linearGradient id="${uid}${id}${i}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(edge)}" x2="0" y2="${n(edge + long)}"><stop offset="0" stop-color="${tone}" stop-opacity="${open}"/><stop offset=".45" stop-color="${tone}" stop-opacity="${0.6 * open}"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></linearGradient>`;
      const free = (at: number) => at > start && at < 1004;
      // One is long and the other short. They get thinner on their way.
      const threads = [0, 1].map((j) => {
        const off = (j === 0 ? -1 : 1) * (0.05 + 0.13 * roll(j, 1));
        const at = x + (roll(9, 1) < 0.5 ? off : -off) * metre;
        if (!free(at)) return "";
        const long = most * (j === 0 ? 0.62 + 0.38 * roll(j, 2) : 0.3);
        const half = (0.005 + 0.005 * roll(j, 3)) * metre;
        const bend = 0.012 * (roll(j, 4) - 0.5) * metre;
        const [mid, end] = [edge + 0.5 * long, edge + long];
        const [low, tip] = [at + bend, 0.45 * half];
        return `M${n(at - 1.7 * half)} ${n(edge)}Q${n(at - half)} ${n(edge + 1)} ${n(at - half)} ${n(edge + 4)}Q${n(at - half + bend)} ${n(mid)} ${n(low - tip)} ${n(end)}A${n(tip)} ${n(tip)} 0 0 0 ${n(low + tip)} ${n(end)}Q${n(at + half + bend)} ${n(mid)} ${n(at + half)} ${n(edge + 4)}Q${n(at + half)} ${n(edge + 1)} ${n(at + 1.7 * half)} ${n(edge)}Z`;
      });
      const wide = 0.17 * metre;
      const wash = free(x - wide)
        ? `<ellipse cx="${n(x)}" cy="${n(edge)}" rx="${n(wide)}" ry="${n(0.075 * metre)}" fill="url(#${uid}wash${i})"/>`
        : "";
      const pool = `<ellipse cx="${n(x)}" cy="${n(edge - 0.24 * deep)}" rx="${n(0.19 * metre)}" ry="${n(0.24 * deep)}" fill="${tone}" fill-opacity=".62"/>`;
      return `${fade("wash", 0.075 * metre, 0.4)}${fade("run", most, 0.8)}${wash}${pool}<path d="${threads.join("")}" fill="url(#${uid}run${i})"/>`;
    })
    .join("");
}

/** One plate with a soft mound, which is bright on the side of the Sun. */
function heap(
  evening: Evening,
  metre: number,
  { x, y, color }: Heap,
  i: number,
  own?: number,
): string {
  const { seed, spots, uid } = evening;
  const roll = (j: number, salt: number) => hash(i * 40 + j, salt, seed + 881);
  const half = (SIZE.heap.wide / 2) * metre;
  const tall = SIZE.heap.tall * metre * (0.94 + 0.12 * roll(0, 1));
  const rim = (SIZE.plate.wide / 2) * metre;
  const thick = SIZE.plate.thick * metre;
  const foot = y - thick;
  const flat = 0.09;
  const lean = 0.16 * (roll(0, 2) - 0.5);
  /** How high it is there, from side to side. It slid a little here and there. */
  const rise = (u: number) => {
    const at = clamp(u - lean * (1 - u * u), -1, 1);
    const bell = Math.cos((at * Math.PI) / 2) ** 1.15;
    return bell * (1 + 0.05 * Math.sin(9 * u + 6 * roll(0, 3)) * (1 - bell));
  };
  const ridge = Array.from({ length: 25 }, (_, j) => {
    const u = j / 12 - 1;
    return `${n(x + u * half)} ${n(foot - rise(u) * tall)}`;
  }).join("L");
  const mound = `<path d="M${ridge}A${n(half)} ${n(half * flat)} 0 0 1 ${n(x - half)} ${n(foot)}Z" fill="url(#${uid}heap${i})"/>`;
  const isRight = spots.lamp.right >= 0;
  const lit = lightOn(evening, isRight ? 1 : -1);
  const tone = (share: number, by: string, light: number) =>
    vivid(evening, mix(color, by, share), y, light, own);
  const bright = tone(0.2, "#ffffff", 0.55 + 0.45 * lit);
  const plain = tone(0, "#ffffff", 0.5 + 0.3 * lit);
  const dark = tone(0.3, "#3b1030", 0.16);
  const shine = `<radialGradient id="${uid}heap${i}" gradientUnits="userSpaceOnUse" cx="${n(x + (isRight ? 0.34 : -0.34) * half)}" cy="${n(foot - 0.86 * tall)}" r="${n(1.32 * half)}"><stop offset="0" stop-color="${bright}"/><stop offset=".42" stop-color="${plain}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;
  // Crumbs on its sides, and loose powder on the plate all around its foot.
  const crumbs = Array.from({ length: 26 }, (_, j) => {
    const [a, b, c] = [4, 5, 6].map((salt) => roll(j, salt));
    const u = 1.9 * a - 0.95;
    const isLoose = j > 11;
    const at = isLoose
      ? { x: x + 1.09 * u * half, y: foot + (0.5 + b) * half * flat }
      : { x: x + u * half, y: foot - 0.86 * b * rise(u) * tall };
    const look = isLoose
      ? plain
      : c > 0.45
        ? mix(bright, "#ffffff", 0.25)
        : dark;
    return `<ellipse cx="${n(at.x)}" cy="${n(at.y)}" rx="${n(0.5 + (isLoose ? 1.5 : 0.6) * c)}" ry="${n(0.45 + 0.35 * c)}" fill="${look}"/>`;
  }).join("");
  const metal = matt(evening, "#e0b95f", y, 0.62);
  const under = matt(evening, "#7d5c26", y, 0.1);
  const cast = castOf(evening) * tall * 0.9;
  const oval = (dx: number, cy: number, rx: number, look: string) =>
    `<ellipse cx="${n(x + dx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(rx * flat)}" ${look}/>`;
  return (
    shine +
    oval(
      0.4 * cast,
      y + 0.9 * thick,
      1.02 * rim,
      'fill="#1c1a20" fill-opacity=".34"',
    ) +
    oval(0, y, 0.92 * rim, `fill="${under}"`) +
    oval(0, foot, rim, `fill="${metal}"`) +
    oval(
      0,
      foot + 0.15 * thick,
      0.93 * rim,
      `fill="${mix(metal, under, 0.55)}"`,
    ) +
    mound +
    crumbs
  );
}

/** Powder that fell beside the plates, and over the front of the slab. */
function spilt(
  evening: Evening,
  { foot, deep, metre, post }: Ledge,
  colors: string[],
): string {
  const { seed } = evening;
  return colors
    .map((color, i) => {
      const x = post.to + (0.31 + 0.23 * i) * metre;
      const y = foot - 0.2 * deep;
      const tone = vivid(evening, color, y, 0.6);
      const specks = Array.from({ length: 22 }, (_, j) => {
        const [a, b, c] = [1, 2, 3].map((s) => hash(i * 40 + j, s, seed + 890));
        const down = c > 0.7 ? 0.06 * b * metre : -0.6 * deep * b;
        return `<ellipse cx="${n(x + (a + b - 1) * 0.16 * metre)}" cy="${n(foot + down)}" rx="${n(0.6 + 1.6 * c)}" ry="${n(0.4 + 0.6 * c)}"/>`;
      });
      return `<g fill="${tone}"><path d="M${n(x - 0.1 * metre)} ${n(y)}Q${n(x)} ${n(y - 2.4)} ${n(x + 0.1 * metre)} ${n(y)}L${n(x + 0.06 * metre)} ${n(foot + 1)}Q${n(x + 0.03 * metre)} ${n(foot + 0.045 * metre)} ${n(x - 0.01 * metre)} ${n(foot + 0.02 * metre)}T${n(x - 0.07 * metre)} ${n(foot + 1)}Z" fill-opacity=".85"/>${specks.join("")}</g>`;
    })
    .join("");
}

/** A brass water gun that leans on the post, with its foot on the wall. */
function waterGun(
  evening: Evening,
  { post, foot, metre, deep }: Ledge,
  isSteep: boolean,
) {
  const { long, wide } = SIZE.gun;
  const from = {
    x: post.to + (isSteep ? 0.074 : 0.115) * metre,
    y: foot - 0.3 * deep,
  };
  // It rests on the edge of the slab on the post.
  const rest = { x: post.to + 7, y: post.top - 0.5 * wide * metre };
  const share = (long * metre) / Math.hypot(rest.x - from.x, rest.y - from.y);
  const at = (t: number) => ({
    x: from.x + (rest.x - from.x) * share * t,
    y: from.y + (rest.y - from.y) * share * t,
  });
  const part = (
    a: number,
    b: number,
    size: number,
    color: string,
    lift = 0,
  ) => {
    const [p, q] = [at(a), at(b)];
    return `<path d="M${n(p.x)} ${n(p.y - lift)}L${n(q.x)} ${n(q.y - lift)}" stroke="${matt(evening, color, foot, 0.5)}" stroke-width="${n(size * wide * metre)}"/>`;
  };
  const shine = clamp(0.2 + lightOn(evening, 0), 0, 1);
  return `<g fill="none" stroke-linecap="butt">${[
    `<ellipse cx="${n(from.x)}" cy="${n(from.y + 1)}" rx="${n(0.03 * metre)}" ry="1.6" fill="#1c1a20" fill-opacity=".4"/>`,
    part(0, 0.1, 0.4, "#a87a2c"),
    part(0.09, 0.7, 1, "#c9932f"),
    part(
      0.09,
      0.7,
      0.3,
      mix("#e9c777", "#ffffff", 0.4 * shine),
      0.2 * wide * metre,
    ),
    part(0.09, 0.13, 1.25, "#9b6c22"),
    part(0.38, 0.41, 1.2, "#9b6c22"),
    part(0.66, 0.7, 1.25, "#9b6c22"),
    part(0.7, 0.94, 0.32, "#b98a3a"),
    part(0.94, 1, 1.15, "#b9822c"),
  ].join("")}</g>`;
}
