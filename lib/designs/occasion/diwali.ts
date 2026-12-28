import { hash } from "../land/canvas";
import {
  facesOf,
  onPost,
  onSide,
  onTop,
  type Parapet,
  parapet,
} from "../land/parapet";
import { ease } from "../noise";
import { clamp, mix, n } from "../svg";
import { drawFireworks, placeFireworks } from "./fireworks";
import { drawLamps } from "./lamps";
import { drawLanterns, placeLanterns } from "./lanterns";
import { type Evening, glowOf } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree } from "./room";
import type { Festive, Layer, Scene } from "./scene";

/** How big things are, in metres. */
const METRES = {
  /** A clay lamp: across, and from one to the next. */
  lamp: { wide: 0.11, gap: 0.3 },
  /** The head of a marigold, and a bow of a garland of them. */
  flower: 0.05,
  bow: { wide: 0.45, deep: 0.075 },
};

/** Diwali: clay lamps on the wall of our terrace, and lanterns in the sky. */
export const diwali: Festive = {
  place: () => parapet,
  isLate: true,
  draw(scene) {
    const { evening, isDark, onNear } = scene;
    if (!isDark) return [onNear(parapet, drawWall)];
    return [
      ...flying(scene),
      { defs: glowOf(evening), land: drawLamps(evening) },
      onNear(parapet, drawWall),
    ];
  },
};

/** How many lanterns are in the sky. Most go up after dinner. */
function lanternsAt(minute: number, isEve: boolean): number {
  if (minute < 12 * 60) return minute < 60 && !isEve ? 4 : 0;
  if (isEve) return minute < 22 * 60 ? 6 : 3;
  if (minute < 18 * 60 + 30) return 9;
  return minute < 22 * 60 + 30 ? 17 : 10;
}

/** Lanterns have the best places in the sky. The fireworks are far behind. */
function flying({
  evening,
  sky,
  minute,
  isDry,
  isEve,
  altitude,
}: Scene): Layer[] {
  if (!isDry || !evening.spots.isHome) return [];
  const up = ease(0, 0.6, evening.strength);
  const lanterns = placeLanterns(sky, lanternsAt(minute, isEve), up);
  const layers: Layer[] = [];
  if (altitude < -6 && !isEve && (minute >= 12 * 60 || minute < 60)) {
    const discs = [
      ...sky.taken.discs,
      ...lanterns.map((one) => ({ ...one, radius: 1.5 * one.radius })),
    ];
    const show = {
      ...sky,
      taken: { ...sky.taken, discs },
      minute,
      count: minute < 60 ? 1 : 3,
    };
    const fireworks = placeFireworks(show).map((one) => ({
      ...one,
      radius: 0.62 * one.radius,
      strength: 0.8 * one.strength,
    }));
    const drawn = drawFireworks(show, fireworks);
    if (drawn) layers.push({ defs: drawn.defs, sky: drawn.body, fireworks });
  }
  const drawn = drawLanterns(sky, lanterns);
  if (drawn) layers.push({ defs: drawn.defs, sky: drawn.body, lanterns });
  return layers;
}

const outline = (corners: [x: number, y: number][]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** All that is on the wall, from the far end to us. */
function drawWall(evening: Evening, wall: Parapet): string {
  const { isEve, isRaining, hour, seed, strength } = evening;
  const { gap } = METRES.lamp;
  // The nearest one is whole, and no lamp leaves the picture.
  const first = 1.95;
  const count = Math.floor((wall.far - 0.3 - first) / gap);
  // Clay lamps burn down in the night, and some are only lit on the day itself.
  const left = hour < 12 ? 0.25 + 0.75 * ease(3, 0, hour) : 1;
  const lamps = Array.from({ length: count + 1 }, (_, i) => {
    const away = first + (count - i) * gap;
    const isLit =
      strength > 0 &&
      !isRaining &&
      hash(i, 1, seed + 700) <= left &&
      !(isEve && i % 2 === 0);
    return { spot: onTop(wall, away), isLit, i };
  });
  // One more stands on the post, like a mark at the end of the row.
  lamps.unshift({
    spot: onPost(wall),
    isLit: strength > 0 && !isRaining,
    i: 0,
  });
  const lit = lamps.filter(({ isLit }) => isLit).map(({ spot }) => spot);
  const flowers = lamps.map(({ i }, j) => {
    if (j === 0) return "";
    const away = first + (count - i - 0.5) * gap;
    const { x, y, metre } = onTop(wall, away, 0.3 + 0.4 * hash(i, 2, seed));
    if (x > 975) return "";
    return flowerAt(evening, x, y - 0.018 * metre, metre, i % 2, true);
  });
  return (
    // Without a flame nothing lights the clay and the flowers.
    shapes(lit.length > 0 ? evening : { ...evening, strength: 0 }) +
    pools(evening, wall, lit) +
    garland(evening, wall) +
    lamps
      .map(
        ({ spot, isLit }, i) =>
          clayLamp(evening, spot) +
          (isLit ? flame(evening, spot) : "") +
          flowers[i],
      )
      .join("")
  );
}

/** Warm light on the top of the wall and on its side, inside their edges. */
function pools(
  { uid, strength }: Evening,
  wall: Parapet,
  lit: ReturnType<typeof onTop>[],
): string {
  if (lit.length === 0) return "";
  const { top, slab, side, post, cap } = facesOf(wall);
  const clip = (id: string, d: string) =>
    `<clipPath id="${uid}${id}"><path d="${d}"/></clipPath>`;
  const oval = (
    id: string,
    down: number,
    rx: number,
    ry: number,
    share: number,
  ) =>
    `<g clip-path="url(#${uid}${id})" fill="url(#${uid}warm)" fill-opacity="${n(share * strength)}">${lit.map(({ x, y, metre }) => `<ellipse cx="${n(x)}" cy="${n(y + down * metre)}" rx="${n(rx * metre)}" ry="${n(ry * metre)}"/>`).join("")}</g>`;
  return (
    clip("top", outline(top)) +
    clip("edge", outline(slab)) +
    clip("side", outline(side)) +
    clip("post", outline(post)) +
    clip("cap", outline(cap)) +
    oval("post", 0.1, 0.4, 0.4, 0.55) +
    oval("cap", 0, 0.4, 0.2, 0.9) +
    oval("side", 0.1, 0.34, 0.24, 0.36) +
    oval("edge", 0.02, 0.3, 0.14, 0.62) +
    oval("top", 0, 0.24, 0.08, 1)
  );
}

/** What is there many times is drawn once: a lamp, and two marigolds. */
function shapes(evening: Evening): string {
  const { uid, horizon, strength, spots } = evening;
  const y = horizon + 40;
  const night = 0.75 * strength;
  const clay = (color: string, lit: number, dark: string) =>
    mix(paint(evening, color, y, { lit }), dark, night);
  const [left, right] = [lightOn(evening, -1), lightOn(evening, 1)];
  const body = `<linearGradient id="${uid}clay"><stop offset="0" stop-color="${clay("#c8693f", left, "#a24a22")}"/><stop offset=".55" stop-color="${clay("#b9582f", 0.3 + 0.2 * spots.lamp.up, "#6d2f1a")}"/><stop offset="1" stop-color="${clay("#a64c29", right, "#45201a")}"/></linearGradient>`;
  const inside = clay("#7b3a22", 0.15, "#c8702c");
  const oil = clay("#c98f2e", 0.5, "#ffc65c");
  const rim = clay("#dd8558", 0.45, "#d9823f");
  const dots = clay("#f6e6cc", 0.4, "#d9a066");
  const lamp =
    `<g id="${uid}diya">` +
    `<path d="M-57 -41C-50 -17 -28 0 -13 0H14C30 0 46 -15 47 -36Z" fill="url(#${uid}clay)"/>` +
    `<path d="M-58 -42C-42 -49 -20 -50 2 -50C30 -50 47 -45 47 -37C47 -30 28 -26 2 -26C-22 -26 -44 -33 -58 -42Z" fill="${rim}"/>` +
    `<path d="M-52 -41.500C-38 -46 -18 -47 2 -47C27 -47 42 -43 42 -37.500C42 -32 26 -29 2 -29C-20 -29 -40 -35 -52 -41.500Z" fill="${inside}"/>` +
    `<path d="M-30 -38C-20 -42 -8 -43 4 -43C24 -43 36 -40 36 -36.500C36 -33 22 -31 4 -31C-10 -31 -22 -34 -30 -38Z" fill="${oil}"/>` +
    `<path d="M-6 -36C-20 -35 -34 -39 -49 -43" fill="none" stroke="${clay("#efe6d4", 0.4, "#ffe2a4")}" stroke-width="4.500" stroke-linecap="round"/>` +
    [-30, -17, -3, 11, 25]
      .map(
        (x) =>
          `<circle cx="${x}" cy="${n(-14 - 0.009 * (x - 2) ** 2)}" r="2.600" fill="${dots}"/>`,
      )
      .join("") +
    "</g>";
  const flower = (id: string, colors: [string, string, string]) => {
    const [low, middle, high] = colors.map((color, i) =>
      mix(
        paint(evening, color, y, { lit: Math.max(0.4, left), open: 1.25 }),
        mix(color, "#7a2a0c", 0.26 - 0.12 * i),
        0.92 * strength,
      ),
    );
    const ring = (count: number, out: number, size: number, turn: number) =>
      Array.from({ length: count }, (_, i) => {
        const a = ((i + turn) / count) * 2 * Math.PI;
        return `<circle cx="${n(out * Math.cos(a))}" cy="${n(out * Math.sin(a))}" r="${size}"/>`;
      }).join("");
    return `<g id="${uid}${id}"><g fill="${low}"><circle r="40"/>${ring(9, 38, 12, 0)}</g><g fill="${middle}"><circle r="27"/>${ring(8, 25, 9, 0.5)}</g><g fill="${high}">${ring(5, 9, 8, 0.2)}</g></g>`;
  };
  const warm = `<radialGradient id="${uid}warm"><stop offset="0" stop-color="#ffc070" stop-opacity=".9"/><stop offset=".45" stop-color="#ff9d48" stop-opacity=".42"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>`;
  const fire = `<linearGradient id="${uid}fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff9a34" stop-opacity=".75"/><stop offset=".3" stop-color="#ffb63f"/><stop offset="1" stop-color="#ff8b2a"/></linearGradient>`;
  return `<defs>${body}${warm}${fire}${lamp}${flower("gold", ["#d98a12", "#f3ae1c", "#ffd04a"])}${flower("orange", ["#c4490f", "#e8691a", "#ff9238"])}</defs>`;
}

/** A lamp of baked clay with oil and a wick, and its shadow on the wall. */
function clayLamp(
  evening: Evening,
  { x, y, metre }: ReturnType<typeof onTop>,
): string {
  const { uid, strength } = evening;
  const size = METRES.lamp.wide * metre;
  const aside = castOf(evening) * 0.05 * metre;
  const dark = 0.34 * (1 - 0.3 * strength);
  return `<ellipse cx="${n(x + aside)}" cy="${n(y)}" rx="${n(0.42 * size)}" ry="${n(0.07 * size)}" fill="#1d1a22" fill-opacity="${n(dark)}"/><use href="#${uid}diya" transform="translate(${n(x)} ${n(y)}) scale(${n(size / 104)})"/>`;
}

/** Its flame, at the end of the wick. The glow never reaches a name or a disc. */
function flame(
  evening: Evening,
  { x, y, metre }: ReturnType<typeof onTop>,
): string {
  const { uid, strength, taken, seed, haze } = evening;
  const size = METRES.lamp.wide * metre;
  const s = size / 104;
  const at = { x: x - 50 * s, y: y - 66 * s };
  const reach = [1.9, 1.3, 0.8].find((r) => isFree(taken, at, 3, r * size));
  const up = clamp(strength * 3, 0, 1);
  const lean = 7 * (hash(Math.round(x), 4, seed) - 0.5);
  const tongue = (wide: number, tall: number, foot: number) =>
    `M0 ${foot}C${-wide} ${foot} ${-wide} ${n(foot - 0.42 * tall)} ${n(-0.18 * wide)} ${n(foot - 0.74 * tall)}Q0 ${n(foot - 0.88 * tall)} 1 ${foot - tall}Q${n(0.2 * wide)} ${n(foot - 0.8 * tall)} ${n(0.5 * wide)} ${n(foot - 0.6 * tall)}C${wide} ${n(foot - 0.32 * tall)} ${n(0.9 * wide)} ${foot} 0 ${foot}Z`;
  const glow = reach
    ? `<circle cx="${n(at.x)}" cy="${n(at.y)}" r="${n(reach * size * (1 + 0.5 * haze))}" fill="url(#${uid}glow)" fill-opacity="${n(0.95 * strength)}"/>`
    : "";
  return `${glow}<g transform="translate(${n(x - 50 * s)} ${n(y - 42 * s)}) rotate(${n(lean)}) scale(${n(s)})" opacity="${n(up)}"><path d="${tongue(17, 64, 4)}" fill="url(#${uid}fire)"/><path d="${tongue(11, 44, 3)}" fill="#ffe28a"/><path d="${tongue(6, 25, 1)}" fill="#fffbe6"/></g>`;
}

function flowerAt(
  { uid }: Evening,
  x: number,
  y: number,
  metre: number,
  kind: number,
  isFlat = false,
): string {
  const s = (METRES.flower * metre) / 100;
  return `<use href="#${uid}${kind ? "gold" : "orange"}" transform="translate(${n(x)} ${n(y)}) scale(${n(s)} ${n(isFlat ? 0.72 * s : s)})"/>`;
}

/** Marigolds on a thread, in bows from nails below the edge of the wall. */
function garland(evening: Evening, wall: Parapet): string {
  const { wide, deep } = METRES.bow;
  const step = 0.043;
  const count = Math.floor((wall.far - wall.near) / step);
  const each = Math.round(wide / step);
  return Array.from({ length: count }, (_, i) => {
    const t = (i % each) / each;
    const isNail = i % each === 0;
    const { x, y, metre } = onSide(
      wall,
      wall.far - i * step,
      0.045 + deep * 4 * t * (1 - t),
    );
    if (x > 1030) return "";
    const kind = Math.floor(i / 3) % 2;
    const drop = isNail
      ? [2, 1].map((j) => flowerAt(evening, x, y + 0.04 * j * metre, metre, 1))
      : [];
    return drop.join("") + flowerAt(evening, x, y, metre, isNail ? 1 : kind);
  }).join("");
}
