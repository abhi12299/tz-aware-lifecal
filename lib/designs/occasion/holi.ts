import { hash } from "../land/canvas";
import { type Ledge, ledge } from "../land/ledge";
import { yard } from "../land/yard";
import { clamp, mix, n } from "../svg";
import { drawBonfire, smokeOf } from "./bonfire";
import { type Evening, glowOf } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { drawPowder, POWDERS } from "./powder";
import type { Festive, Layer } from "./scene";

/** Sizes in metres. */
const SIZE = {
  plate: { wide: 0.34, thick: 0.014 },
  /** As steep as powder lies by itself, and round on top. */
  heap: { wide: 0.29, tall: 0.145 },
  /** A hand in paint, from the wrist to the tip of the longest finger. */
  hand: 0.18,
  gun: { long: 0.44, wide: 0.036 },
};

/** The fire goes out in the night, and then the plates are set out. */
const PLATES_FROM = 3 * 60;
const NOON = 12 * 60;

const isFireTime = (isEve: boolean, minute: number) =>
  isEve && (minute >= NOON || minute < PLATES_FROM);

/** Holi: a big fire the evening before, and powder in all colours on the day. */
export const holi: Festive = {
  // Nobody lights a fire in rain, and in the dark the wood cannot be seen.
  isShown: ({ isEve, minute, isDark, isFalling }) =>
    !(isFireTime(isEve, minute) && isDark && isFalling),
  place: ({ isEve }, minute) => (isFireTime(isEve, minute) ? yard : ledge),
  draw(scene) {
    const { evening, altitude, isDark, isDay, isDry, isFalling } = scene;
    return [
      { defs: glowOf(evening, "#ff9a4a") + smokeOf(evening) + warmOf(evening) },
      above(scene.onNear(yard, (own, near) => drawBonfire(own, near, isDark))),
      ...(isDay && isDry && altitude >= 3
        ? [{ land: drawPowder(evening) }]
        : []),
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
const vivid = (evening: Evening, color: string, y: number, lit?: number) =>
  mix(
    matt(evening, color, y, lit),
    color,
    0.42 * (1 - evening.strength) * (1 - 0.6 * evening.haze),
  );

/** Plates with heaps of powder, a water gun, and hands in paint on the wall. */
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
  const heaps = [
    { x: (post.from + post.to) / 2, y: post.top - 0.42 * deep, color: green },
    ...[pink, yellow, blue].map((color, i) => ({
      x: first + i * step,
      y,
      color,
    })),
  ];
  return (
    sunlit(evening, ledge, isFalling && !evening.isRaining) +
    doorLight(evening, ledge) +
    hands(evening, ledge) +
    (isFalling
      ? ""
      : spilt(evening, ledge, [pink, yellow, orange, blue]) +
        heaps.map((one, i) => heap(evening, metre, one, i)).join("")) +
    waterGun(evening, ledge)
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

/** One plate with a soft mound, which is bright on the side of the Sun. */
function heap(
  evening: Evening,
  metre: number,
  { x, y, color }: { x: number; y: number; color: string },
  i: number,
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
    vivid(evening, mix(color, by, share), y, light);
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

/** Hands that were pressed on the wall with paint, with the fingers apart. */
function hands(evening: Evening, { post, foot, metre, words }: Ledge): string {
  const { pink, yellow, blue, orange } = POWDERS;
  const long = SIZE.hand * metre;
  const print = (
    x: number,
    y: number,
    turn: number,
    color: string,
    isLeft = false,
  ) => {
    // The thumb and the fingers need room beside long words as well.
    if (words && x - 0.6 * long < words.right + 18) return "";
    const tone = vivid(evening, color, y - 0.5 * long, 0.5);
    const u = long / 18;
    // Four fingers and the thumb: from the palm, to the tip.
    const fingers = [
      [-3.1, -7.4, -4.6, -13],
      [-1, -8.2, -1.4, -15.6],
      [1.2, -8, 1.8, -15],
      [3.2, -7, 4.9, -12.2],
      [3.6, -2.8, 8, -6.4],
    ]
      .map((c) => `M${c[0] * u} ${c[1] * u}L${n(c[2] * u)} ${n(c[3] * u)}`)
      .join("");
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn}) scale(${isLeft ? -1 : 1} 1)" fill="${tone}" stroke="${tone}"><path d="${fingers}" stroke-width="${n(2.1 * u)}" stroke-linecap="round"/><path stroke="none" d="M${n(-4.2 * u)} ${n(-7.4 * u)}Q${n(0)} ${n(-9.4 * u)} ${n(4.2 * u)} ${n(-7 * u)}Q${n(5 * u)} ${n(-2.6 * u)} ${n(2.8 * u)} ${n(0.6 * u)}Q0 ${n(1.8 * u)} ${n(-2.8 * u)} ${n(0.4 * u)}Q${n(-4.9 * u)} ${n(-3 * u)} ${n(-4.2 * u)} ${n(-7.4 * u)}Z"/></g>`;
  };
  const low = foot + 0.31 * metre;
  return (
    print((post.from + post.to) / 2, foot + 0.17 * metre, -8, pink) +
    print(post.to + 0.34 * metre, low, 10, yellow, true) +
    print(post.to + 0.6 * metre, low - 0.02 * metre, -12, blue) +
    print(post.to + 0.93 * metre, low, 7, orange, true)
  );
}

/** A brass water gun that leans on the post, with its foot on the wall. */
function waterGun(evening: Evening, { post, foot, metre, deep }: Ledge) {
  const { long, wide } = SIZE.gun;
  const from = { x: post.to + 0.115 * metre, y: foot - 0.3 * deep };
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
