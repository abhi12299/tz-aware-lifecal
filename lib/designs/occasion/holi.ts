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
  plate: { wide: 0.255, thick: 0.014 },
  heap: { wide: 0.225, tall: 0.18 },
  /** A hand in paint, from the wrist to the tip of the longest finger. */
  hand: 0.18,
  gun: { long: 0.44, wide: 0.036 },
};

/** The fire goes out in the night, and then the plates are set out. */
const PLATES_FROM = 3 * 60;
const NOON = 12 * 60;

/** Holi: a big fire the evening before, and powder in all colours on the day. */
export const holi: Festive = {
  place: ({ isEve }, minute) =>
    isEve && (minute >= NOON || minute < PLATES_FROM) ? yard : ledge,
  draw(scene) {
    const { evening, altitude, isDay, isDry, isFalling } = scene;
    return [
      { defs: glowOf(evening, "#ff9a4a") + smokeOf(evening) + warmOf(evening) },
      above(scene.onNear(yard, drawBonfire)),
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
  const first = post.to + 0.3 * metre;
  const step = SIZE.plate.wide * metre * 0.97;
  const y = foot - 0.42 * deep;
  const heaps = [pink, yellow, green, blue].map((color, i) => ({
    x: first + i * step,
    color,
    i,
  }));
  return (
    sunlit(evening, ledge) +
    doorLight(evening, ledge) +
    hands(evening, ledge) +
    (isFalling
      ? ""
      : spilt(evening, ledge, [pink, yellow, orange, blue]) +
        heaps
          .map(({ x, color, i }) => heap(evening, metre, x, y, color, i))
          .join("")) +
    waterGun(evening, ledge)
  );
}

/** The slabs and the wall once more over the shade, for they are close to us. */
function sunlit(evening: Evening, ledge: Ledge): string {
  const { from, foot, metre, post, deep } = ledge;
  const { strength, uid, spots } = evening;
  const share = 1 - 0.8 * strength;
  const back = (x: number) => 500 + (x - 500) * 0.931;
  const { up } = spots.lamp;
  const thick = 0.07 * metre;
  const tone = (color: string, lit: number, open: number) =>
    paint(evening, color, foot, { lit, open });
  /** From the post on, which hides its left end. */
  const slab = `<path d="M${n(post.to + 7)} ${n(foot - deep)}H1000V${n(foot)}H${n(post.to + 7)}Z" fill="${tone("#cec2b0", 0.2 + 0.7 * up, 1.05)}"/><path d="M${n(post.to)} ${n(foot)}H1000v${n(thick)}H${n(post.to)}Z" fill="${tone("#cec2b0", 0.26 + 0.16 * up, 0.86)}"/>`;
  const wall = `<path d="M${n(from - 6)} ${n(post.top + thick)}H${n(post.to)}V${n(foot + thick)}H1000V${n(foot + 0.6 * metre)}H${n(from - 6)}Z" fill="url(#${uid}plaster)"/>`;
  const onPost = `<path d="M${n(back(post.from - 7))} ${n(post.top - deep)}H${n(back(post.to + 7))}L${n(post.to + 7)} ${n(post.top)}H${n(post.from - 7)}Z" fill="${tone("#cec2b0", 0.2 + 0.7 * up, 1.05)}"/><path d="M${n(post.from - 7)} ${n(post.top)}H${n(post.to + 7)}v${n(thick)}H${n(post.from - 7)}Z" fill="${tone("#cec2b0", 0.26 + 0.16 * up, 0.86)}"/>`;
  return `<defs><linearGradient id="${uid}plaster" gradientUnits="userSpaceOnUse" x1="0" y1="${n(foot)}" x2="0" y2="${n(foot + 0.46 * metre)}"><stop offset="0" stop-color="${tone("#debe98", 0.2 + 0.16 * up, 0.68)}" stop-opacity=".85"/><stop offset="1" stop-color="${tone("#debe98", 0.2, 0.6)}" stop-opacity="0"/></linearGradient></defs><g opacity="${n(share)}">${wall}${slab}${onPost}</g>`;
}

function doorLight(evening: Evening, { from, foot, metre, post }: Ledge) {
  const { strength, uid } = evening;
  if (strength < 0.03) return "";
  const d = `M${n(post.from - 7)} ${n(post.top)}H${n(post.to + 7)}V${n(foot)}H1000V${n(foot + 0.5 * metre)}H${n(from - 6)}Z`;
  return `<clipPath id="${uid}wall"><path d="${d}"/></clipPath><ellipse clip-path="url(#${uid}wall)" cx="870" cy="${n(foot)}" rx="250" ry="${n(0.5 * metre)}" fill="url(#${uid}door)" fill-opacity="${n(strength)}"/>`;
}

/** One plate, and a steep heap that is bright on the side of the Sun. */
function heap(
  evening: Evening,
  metre: number,
  x: number,
  y: number,
  color: string,
  i: number,
): string {
  const { seed, spots } = evening;
  const [half, tall] = [
    (SIZE.heap.wide / 2) * metre,
    SIZE.heap.tall * metre * (0.93 + 0.14 * hash(i, 1, seed + 881)),
  ];
  const rim = (SIZE.plate.wide / 2) * metre;
  const thick = SIZE.plate.thick * metre;
  const right = spots.lamp.right >= 0;
  const id = `${evening.uid}heap${i}`;
  const tip = x + (hash(i, 2, seed + 881) - 0.5) * 0.2 * half;
  const foot = y - thick;
  const flat = 0.1;
  const outline = `M${n(x - half)} ${n(foot)}C${n(x - 0.62 * half)} ${n(foot - 0.2 * tall)} ${n(tip - 0.36 * half)} ${n(foot - 0.86 * tall)} ${n(tip - 0.1 * half)} ${n(foot - 0.97 * tall)}Q${n(tip)} ${n(foot - 1.03 * tall)} ${n(tip + 0.12 * half)} ${n(foot - 0.96 * tall)}C${n(tip + 0.4 * half)} ${n(foot - 0.82 * tall)} ${n(x + 0.6 * half)} ${n(foot - 0.22 * tall)} ${n(x + half)} ${n(foot)}A${n(half)} ${n(half * flat)} 0 0 1 ${n(x - half)} ${n(foot)}Z`;
  const lit = lightOn(evening, right ? 1 : -1);
  const bright = vivid(
    evening,
    mix(color, "#ffffff", 0.08),
    y,
    0.45 + 0.5 * lit,
  );
  const dark = vivid(evening, mix(color, "#3b1030", 0.2), y, 0.2);
  const metal = matt(evening, "#d9b25c", y, 0.5);
  const under = matt(evening, "#7d5c26", y, 0.1);
  const cast = castOf(evening) * tall * 0.9;
  const grains = Array.from({ length: 9 }, (_, j) => {
    const [a, b, c] = [3, 4, 5].map((s) => hash(i * 20 + j, s, seed + 881));
    const up = 0.75 * b;
    const at = tip + (2 * a - 1) * half * 0.85 * (1 - up);
    const tone = c > 0.5 ? mix(bright, "#ffffff", 0.28) : dark;
    return `<circle cx="${n(at)}" cy="${n(foot - up * tall * 0.9)}" r="${n(0.5 + 0.5 * c)}" fill="${tone}"/>`;
  });
  return (
    `<ellipse cx="${n(x + 0.5 * cast)}" cy="${n(y + 0.8 * thick)}" rx="${n(rim + Math.abs(0.5 * cast))}" ry="${n(rim * 0.12)}" fill="#1c1a20" fill-opacity=".36"/>` +
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rim * 0.94)}" ry="${n(rim * flat)}" fill="${under}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(y - thick)}" rx="${n(rim)}" ry="${n(rim * flat)}" fill="${metal}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(y - 0.8 * thick)}" rx="${n(rim * 0.92)}" ry="${n(rim * flat * 0.7)}" fill="${under}"/>` +
    `<linearGradient id="${id}" x1="${right ? 1 : 0}" y1="0" x2="${right ? 0 : 1}" y2=".25"><stop offset=".1" stop-color="${bright}"/><stop offset=".48" stop-color="${mix(bright, dark, 0.22)}"/><stop offset=".68" stop-color="${mix(bright, dark, 0.8)}"/><stop offset="1" stop-color="${dark}"/></linearGradient><path d="${outline}" fill="url(#${id})"/>${grains.join("")}`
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
      const x = post.to + (0.28 + 0.27 * i) * metre;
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
function hands(evening: Evening, { post, foot, metre }: Ledge): string {
  const { pink, yellow, blue, orange } = POWDERS;
  const long = SIZE.hand * metre;
  const print = (
    x: number,
    y: number,
    turn: number,
    color: string,
    isLeft = false,
  ) => {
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
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn}) scale(${isLeft ? -1 : 1} 1)" fill="${tone}" stroke="${tone}" opacity=".92"><path d="${fingers}" stroke-width="${n(2.1 * u)}" stroke-linecap="round"/><path stroke="none" d="M${n(-4.2 * u)} ${n(-7.4 * u)}Q${n(0)} ${n(-9.4 * u)} ${n(4.2 * u)} ${n(-7 * u)}Q${n(5 * u)} ${n(-2.6 * u)} ${n(2.8 * u)} ${n(0.6 * u)}Q0 ${n(1.8 * u)} ${n(-2.8 * u)} ${n(0.4 * u)}Q${n(-4.9 * u)} ${n(-3 * u)} ${n(-4.2 * u)} ${n(-7.4 * u)}Z"/></g>`;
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
  const from = { x: post.to + 0.13 * metre, y: foot - 0.4 * deep };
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
