import { hash } from "../land/canvas";
import type { Spot } from "../land/parapet";
import type { Spots } from "../land/spots";
import { mix, n } from "../svg";
import { type Evening, FLAME } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree } from "./room";
import { LEFT, lightOver, shaded, shadeOn } from "./shade";

/**
 * Lamps of baked clay. Each kind is drawn once, in millimetres and with its foot
 * at 0, and then used as often as it is needed. A bowl is 111 across, 53 high and
 * 113 with its flame, a cover 135 high, so all of them stay below our eyes.
 */

/** Whether a flame burns in it, and whether a round cover of clay keeps the rain off. */
export interface Diya {
  spot: Spot;
  isLit: boolean;
  isCovered: boolean;
}

/** The end of its wick, where the flame stands, in millimetres. */
const WICK = { x: -53, y: -45 };

/** Holes in the right half of a cover, and how large they are. */
const HOLES: [x: number, y: number, size: number][] = [
  [0, -104, 4.5],
  [22, -101, 4.2],
  [40, -90, 3.6],
  [0, -20, 4.5],
  [23, -22, 4.2],
  [43, -29, 3.6],
  [35, -46, 3.4],
  [35, -78, 3.4],
];
const dot = (x: number, y: number, r: number) =>
  `M${n(x + r)} ${n(y)}A${r} ${r} 0 1 1 ${n(x - r)} ${n(y)}A${r} ${r} 0 1 1 ${n(x + r)} ${n(y)}Z`;

/** A bowl from the side, with the lip that the wick lies on. */
const BOWL =
  "M-61 -44C-53 -18 -30 0 -14 0H15C32 0 49 -16 50 -38C50 -48 32 -53 2 -53C-21 -53 -44 -52 -61 -44Z";

/** A cover from the side. */
const HULL =
  "M-42 -8C-66 -22 -72 -62 -58 -90C-46 -113 -24 -124 0 -124C24 -124 46 -113 58 -90C72 -62 66 -22 42 -8Z";

/**
 * Clay by day, and in the light of its own flame. `isAbove` is for lamps that are
 * drawn above the shade that the words stand on, with a part of it on them.
 */
export function diyaShapes(evening: Evening, isAbove = false): string {
  const { uid, horizon, k, strength, spots } = evening;
  const clay = (color: string, lit: number, dark: string) =>
    mix(paint(evening, color, horizon, { lit }), dark, 0.75 * strength);
  const [left, right] = [lightOn(evening, -1), lightOn(evening, 1)];
  const front = 0.3 + 0.2 * spots.lamp.up;
  const inside = clay("#7b3a22", 0.15, "#c8702c");
  const rim = clay("#dd8558", 0.45, "#d9823f");
  const dots = clay("#f6e6cc", 0.4, "#d9a066");
  const body = `<linearGradient id="${uid}clay"><stop offset="0" stop-color="${clay("#c8693f", left, "#a24a22")}"/><stop offset=".55" stop-color="${clay("#b9582f", front, "#6d2f1a")}"/><stop offset="1" stop-color="${clay("#a64c29", right, "#45201a")}"/></linearGradient>`;
  const y = horizon + 30 * k;
  const seen = (color: string) => (isAbove ? shaded(evening, color, y) : color);
  const light = (share: number) =>
    n(isAbove ? lightOver(evening, share, y) : share);
  const fire =
    `<linearGradient id="${uid}fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${seen("#ff9a34")}" stop-opacity=".75"/><stop offset=".3" stop-color="${seen("#ffb63f")}"/><stop offset="1" stop-color="${seen("#ff8b2a")}"/></linearGradient>` +
    `<radialGradient id="${uid}gleam"><stop offset="0" stop-color="${FLAME}" stop-opacity="${light(0.57)}"/><stop offset=".35" stop-color="${FLAME}" stop-opacity="${light(0.19)}"/><stop offset="1" stop-color="${FLAME}" stop-opacity="0"/></radialGradient>`;
  const bowl =
    `<path d="M-60 -43C-53 -18 -30 0 -14 0H15C32 0 49 -16 50 -38Z" fill="url(#${uid}clay)"/>` +
    `<path d="M-61 -44C-44 -52 -21 -53 2 -53C32 -53 50 -48 50 -39C50 -32 30 -27 2 -27C-23 -27 -47 -35 -61 -44Z" fill="${rim}"/>` +
    `<path d="M-55 -44C-40 -49 -19 -50 2 -50C29 -50 44 -45 44 -40C44 -34 27 -31 2 -31C-21 -31 -42 -37 -55 -44Z" fill="${inside}"/>` +
    `<path d="M-32 -40C-21 -44 -8 -46 4 -46C25 -46 38 -42 38 -39C38 -35 23 -33 4 -33C-11 -33 -23 -36 -32 -40Z" fill="${clay("#c98f2e", 0.5, "#ffc65c")}"/>` +
    `<path d="M-6 -38C-21 -37 -36 -41 -52 -45" fill="none" stroke="${clay("#efe6d4", 0.4, "#ffe2a4")}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="${[-32, -18, -3, 12, 27].map((x) => dot(x, -15 - 0.0085 * (x - 2) ** 2, 2.8)).join("")}" fill="${dots}"/>`;
  // A round cover with holes cut into it: a flower toward us, and rings of dots.
  const cuts =
    Array.from(
      { length: 6 },
      (_, i) =>
        `<ellipse cy="-15.500" rx="6" ry="11" transform="translate(0 -64) rotate(${60 * i})"/>`,
    ).join("") +
    `<ellipse cx="-50" cy="-62" rx="5" ry="15"/><ellipse cx="50" cy="-62" rx="5" ry="15"/><path d="${HOLES.map(([x, y, r]) => dot(x, y, r) + (x ? dot(-x, y, r) : "")).join("")}"/>`;
  const dome =
    `<path d="M-66 -5C-66 5 66 5 66 -5L56 -13H-56Z" fill="${rim}"/>` +
    `<path d="${HULL}" fill="url(#${uid}clay)"/>` +
    `<path d="M-15 -122L-12 -132H12L15 -122Z" fill="${rim}"/><ellipse cy="-132" rx="12" ry="3" fill="${inside}"/><g fill="${inside}">${cuts}</g>`;
  const shine =
    `<circle cy="-62" r="60" fill="url(#${uid}glow)"/>` +
    `<g fill="#ffdc8a">${cuts}</g><circle cy="-64" r="5" fill="#ffdc8a"/>`;
  return `${body}${fire}<g id="${uid}diya">${bowl}</g><g id="${uid}dome">${dome}</g><g id="${uid}shine">${shine}</g><path id="${uid}bowl" d="${BOWL}"/><path id="${uid}hull" d="${HULL}"/>`;
}

/** A flame with its foot at 0, in millimetres. */
function tongues(evening: Evening, y: number, isAbove: boolean): string {
  const { uid } = evening;
  const seen = (color: string) => (isAbove ? shaded(evening, color, y) : color);
  const tongue = (wide: number, tall: number, foot: number) =>
    `M0 ${n(foot)}C${n(-wide)} ${n(foot)} ${n(-wide)} ${n(foot - 0.42 * tall)} ${n(-0.18 * wide)} ${n(foot - 0.74 * tall)}Q0 ${n(foot - 0.88 * tall)} 1 ${n(foot - tall)}Q${n(0.2 * wide)} ${n(foot - 0.8 * tall)} ${n(0.5 * wide)} ${n(foot - 0.6 * tall)}C${n(wide)} ${n(foot - 0.32 * tall)} ${n(0.9 * wide)} ${n(foot)} 0 ${n(foot)}Z`;
  return `<path d="${tongue(18, 68, 4)}" fill="url(#${uid}fire)"/><path d="${tongue(12, 47, 3)}" fill="${seen("#ffe28a")}"/><path d="${tongue(6.5, 27, 1)}" fill="${seen("#fffbe6")}"/>`;
}

/** Where the light of a lamp comes from. */
function flameOf({ spot: { x, y, metre }, isCovered }: Diya): Spot {
  const s = metre / 1000;
  return isCovered
    ? { x, y: y - 64 * s, metre }
    : { x: x + WICK.x * s, y: y + (WICK.y - 25) * s, metre };
}

/** One lamp with its shadow, and its flame if it burns. */
export function drawDiya(
  evening: Evening,
  diya: Diya,
  isAbove = false,
): string {
  const { uid, strength, seed } = evening;
  const { spot, isLit, isCovered } = diya;
  const { x, y, metre } = spot;
  const s = metre / 1000;
  const aside = castOf(evening) * 0.05 * metre;
  const half = isCovered ? 68 : 46;
  const shadow = `<ellipse cx="${n(x + aside)}" cy="${n(y)}" rx="${n(half * s)}" ry="${n(8 * s)}" fill="#1d1a22" fill-opacity="${n((isAbove ? 0.41 : 0.34) * (1 - 0.3 * strength))}"/>`;
  const lean = 7 * (hash(Math.round(x), 4, seed) - 0.5);
  const use = (id: string) => `<use href="#${uid}${id}"/>`;
  const fire = isCovered
    ? use("shine")
    : `<g transform="translate(${WICK.x} ${WICK.y}) rotate(${n(lean)})">${tongues(evening, y - 60 * s, isAbove)}</g>`;
  const layer = (color: string, share: number) =>
    share > 0
      ? `<use href="#${uid}${isCovered ? "hull" : "bowl"}" fill="${color}" fill-opacity="${n(share)}"/>`
      : "";
  // Without a flame of its own it is darker than those that burn.
  const dark = isLit ? "" : layer("#171420", 0.45 * strength);
  // The shade that the words stand on lies over all of them a little.
  const shade = isAbove
    ? layer(evening.near, LEFT * shadeOn(evening, y - 25 * s))
    : "";
  return `${isLit ? glow(evening, diya) : ""}${shadow}<g transform="translate(${n(x)} ${n(y)}) scale(${Math.round(s * 1e4) / 1e4})">${use(isCovered ? "dome" : "diya")}${isLit && isCovered ? fire : ""}${dark}${shade}${isLit && !isCovered ? fire : ""}</g>`;
}

/** Whether light from there, so far around it, would fall on the landmark. */
function meetsLandmark(
  { landmark, near }: Spots,
  { x, y }: Spot,
  reach: number,
): boolean {
  if (!landmark) return false;
  // It is the one thing that is never in a mirror.
  const at = near?.isFlipped ? 1000 - x : x;
  const { from, to, foot } = landmark;
  return at + reach > from && at - reach < to && y - reach < foot;
}

/** The light in the air around it, which reaches no name, disc or landmark. */
function glow(evening: Evening, diya: Diya): string {
  const { uid, strength, taken, haze, spots } = evening;
  const at = flameOf(diya);
  const { x, y, metre } = at;
  const reach = [0.21, 0.14, 0.09, 0.06].find((r) => {
    const wide = r * metre * (1 + 0.5 * haze);
    return isFree(taken, at, 3, wide) && !meetsLandmark(spots, at, wide);
  });
  return reach
    ? `<circle cx="${n(x)}" cy="${n(y)}" r="${n(reach * metre * (1 + 0.5 * haze))}" fill="url(#${uid}gleam)" fill-opacity="${n((1 - 0.42 * haze) * strength)}"/>`
    : "";
}
