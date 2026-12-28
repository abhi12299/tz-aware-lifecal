import type { Balcony } from "../land/balcony";
import { mix, n } from "../svg";
import { type Evening, light } from "./lights";
import { lightOn, paint } from "./paint";
import { oval } from "./tabletop";

/**
 * The rabbit that children pull behind them at Mid-Autumn: white paper in folds
 * over a frame of wire, on four wheels, with a candle in it. It is a lantern and
 * no toy, so it is made as the round ones are, and its face is a dot of paint.
 * It is drawn 100 units long and looks toward the middle of the picture.
 */

/** Its length in metres, and that of a small one. */
export const RABBIT = { large: 0.42, small: 0.215 };

/** The middle of an oval of paper, and half its size. */
type Oval = readonly [x: number, y: number, rx: number, ry: number];
const BODY: Oval = [13, -37, 37, 25.5];
const HEAD: Oval = [-27, -52, 20.5, 18];
const TAIL: Oval = [50, -44, 8.5, 8.5];
const HAUNCH: Oval = [30, -26, 16.5, 14.5];
const PAWS: Oval[] = [
  [-13, -14.5, 11.5, 5.5],
  [26, -14, 15, 5.5],
];
const EAR =
  "M-34 -65C-40 -82 -35 -99 -27.5 -101C-19 -99 -17.5 -81 -22.5 -65Q-28 -61 -34 -65Z";
const EAR_INSIDE =
  "M-31 -68C-34.6 -82 -31.6 -94 -27.6 -95.6C-23 -94 -22 -80 -25.4 -68Q-28 -66 -31 -68Z";
const BACK_EAR = "rotate(27 -25 -60)";

/** Folds from top to bottom, closer toward the sides, as on a round lantern. */
const folds = ([x, y, rx, ry]: Oval, shares: number[]) =>
  `M${x} ${n(y - ry)}V${n(y + ry)}${shares
    .map((share) => {
      const wide = `A${n(rx * share)} ${ry} 0 0`;
      return `M${x} ${n(y - ry)}${wide} 0 ${x} ${n(y + ry)}${wide} 0 ${x} ${n(y - ry)}`;
    })
    .join("")}`;

/** Paper by day, and lit from inside. */
export function rabbitDefs(evening: Evening): string {
  const { uid, spots, horizon } = evening;
  const stop = (at: number, color: string) =>
    `<stop offset="${at}" stop-color="${color}"/>`;
  const right = spots.lamp.right;
  // Thin paper lets light through, so its shade is never as grey as a wall.
  const paper = (way: number, by: number) =>
    mix(
      paint(evening, "#fff6e2", horizon, {
        lit: lightOn(evening, way) * by,
        open: 1.1,
      }),
      "#fff1da",
      0.36,
    );
  const [bright, dark] = [paper(right < 0 ? -1 : 1, 1.2), paper(0, 0.25)];
  const across = right < 0 ? [bright, dark] : [dark, bright];
  return (
    `<linearGradient id="${uid}paper" x2="1" y2=".25">${stop(0.1, across[0])}${stop(0.9, across[1])}</linearGradient>` +
    `<radialGradient id="${uid}lit" cy=".6" r=".62">${stop(0, "#fffdf0")}${stop(0.4, "#fff5cd")}${stop(0.78, "#ffdf9c")}${stop(1, "#f6b264")}</radialGradient>` +
    `<radialGradient id="${uid}candle"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#fffbe0" stop-opacity=".8"/><stop offset="1" stop-color="#fff0b0" stop-opacity="0"/></radialGradient>`
  );
}

export function drawRabbit(
  evening: Evening,
  { metre }: Balcony,
  [x, y]: readonly [x: number, y: number],
  long = RABBIT.large,
): string {
  const { uid, strength } = evening;
  const size = (long * metre) / 100;
  const tone = (color: string, share = 0.12) =>
    mix(
      paint(evening, color, evening.horizon, { open: 1.05 }),
      mix(color, "#7a2a1c", share),
      strength,
    );
  const wire = mix(tone("#b98a5c"), "#cf6f34", 0.75 * strength);
  /** Paper with a wire around it, and folds in it. */
  const paper = (d: string, within = "", turn = "") =>
    `<g${turn && ` transform="${turn}"`}><path d="${d}" fill="url(#${uid}paper)"/>${strength > 0 ? `<path d="${d}" fill="url(#${uid}lit)" fill-opacity="${n(strength)}"/>` : ""}${within && `<path d="${within}" fill="none" stroke="${wire}" stroke-width="1" stroke-opacity=".62"/>`}<path d="${d}" fill="none" stroke="${wire}" stroke-width="1.3"/></g>`;
  const part = (one: Oval, shares: number[] = []) =>
    paper(oval(...one), shares.length > 0 ? folds(one, shares) : "");
  // The same rose as that of the lantern beside it.
  const rose = mix(tone("#e58a9e"), "#f79a94", 0.6 * strength);
  const ear = (turn = "") =>
    paper(EAR, "", turn) +
    `<path${turn && ` transform="${turn}"`} d="${EAR_INSIDE}" fill="${rose}"/>`;
  // The candle in it shines through the paper.
  const candle =
    strength > 0
      ? `<ellipse cx="11" cy="-33" rx="21" ry="19" fill="url(#${uid}candle)" fill-opacity="${n(0.9 * strength)}"/>`
      : "";
  const gold = tone("#e8b23e", 0.12);
  const wheel = (at: number, share = 0) =>
    `<circle cx="${at}" cy="-7" r="7" fill="${tone("#2f8f80", 0.12 + share)}"/><circle cx="${at}" cy="-7" r="4.6" fill="none" stroke="${tone("#e8b23e", share)}" stroke-width="1.2"/><circle cx="${at}" cy="-7" r="1.7" fill="${tone("#e8b23e", share)}"/>`;
  const board = `<path d="M-32 -11.5H46V-7H-32Z" fill="${tone("#a8763c", 0.3)}"/>`;
  const ink = tone("#4a2a2a", 0.5);
  const face =
    `<path d="${oval(-36.5, -53.5, 1.9, 2.3)}" fill="${ink}"/>` +
    `<path d="M-46.6 -52.2L-43.4 -50.4L-46.2 -48.2Z" fill="${tone("#d9647a", 0.2)}"/>`;
  // A band of green paper with a golden edge is where the head is tied on.
  const collar =
    `<path d="M-8.6 -58Q-6.4 -45 -17.6 -34" fill="none" stroke="${gold}" stroke-width="6.4"/>` +
    `<path d="M-8.6 -58Q-6.4 -45 -17.6 -34" fill="none" stroke="${tone("#2f8f80", 0.12)}" stroke-width="4"/>`;
  const drawing =
    wheel(-14, 0.4) +
    wheel(26, 0.4) +
    board +
    part(TAIL, [0.5]) +
    part(BODY, [0.22, 0.43, 0.62, 0.78, 0.91]) +
    candle +
    part(HAUNCH, [0.42, 0.78]) +
    PAWS.map((paw) => part(paw)).join("") +
    ear(BACK_EAR) +
    collar +
    ear() +
    part(HEAD, [0.36, 0.66, 0.88]) +
    face +
    wheel(-22) +
    wheel(35);
  const halo = light(
    evening,
    { x, y: y - 58 * size },
    { color: "#fff0c0", wide: 0.1, glow: 92 * size, dim: 0.8 },
  );
  return `${halo}<g transform="translate(${n(x)} ${n(y)})scale(${size.toFixed(3)})">${drawing}</g>`;
}
