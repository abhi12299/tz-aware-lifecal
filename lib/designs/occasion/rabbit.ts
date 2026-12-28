import type { Balcony } from "../land/balcony";
import { mix, n } from "../svg";
import { type Evening, light } from "./lights";
import { lightOn, paint } from "./paint";
import { oval } from "./tabletop";

/**
 * The rabbit that children pull behind them at Mid-Autumn: white paper on a
 * frame of wire, on four wheels, with a candle in it. It is drawn 100 units long
 * and looks toward the middle of the picture.
 */

/** Its length in metres. */
export const RABBIT = 0.42;

const BODY = oval(13, -37, 37, 25.5);
const HEAD = oval(-27, -52, 20.5, 18);
const TAIL = oval(50, -44, 8.5, 8.5);
const EAR =
  "M-34 -65C-40 -82 -35 -99 -27.5 -101C-19 -99 -17.5 -81 -22.5 -65Q-28 -61 -34 -65Z";
const EAR_INSIDE =
  "M-31 -68C-34.6 -82 -31.6 -94 -27.6 -95.6C-23 -94 -22 -80 -25.4 -68Q-28 -66 -31 -68Z";
const BACK_EAR = "rotate(27 -25 -60)";
const HAUNCH = oval(30, -26, 16.5, 14.5);
const PAWS = [oval(-13, -14.5, 11.5, 5.5), oval(26, -14, 15, 5.5)];
/** The wires that go around its body and along it, which the paper is glued to. */
const HOOPS =
  "M-7 -57Q-17 -37 -8 -18M8 -62Q0 -37 8 -12.2M23 -61.2Q20 -50 20.5 -37M37 -55.6Q41 -48 41 -38M-23 -38Q12 -48 50 -37";
/** Folds of the paper between them. */
const FOLDS =
  "M0 -60.4Q-9 -37 0 -14.6M15.5 -62.2Q9.6 -44 11.4 -29M30 -59Q31.6 -50 31 -41M44 -50.6Q46.6 -45 46 -36M-34 -68.6Q-42.4 -52 -34 -35M-17.6 -67.4Q-11.6 -52 -18.6 -36";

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
      0.42,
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
): string {
  const { uid, strength } = evening;
  const size = (RABBIT * metre) / 100;
  const tone = (color: string, share = 0.12) =>
    mix(
      paint(evening, color, evening.horizon, { open: 1.05 }),
      mix(color, "#7a2a1c", share),
      strength,
    );
  const seam = mix(tone("#d9b48e"), "#e2894a", 0.7 * strength);
  const skin = (d: string, turn = "") =>
    `<g${turn && ` transform="${turn}"`}><path d="${d}" fill="url(#${uid}paper)"/>${strength > 0 ? `<path d="${d}" fill="url(#${uid}lit)" fill-opacity="${n(strength)}"/>` : ""}<path d="${d}" fill="none" stroke="${seam}" stroke-width="1"/></g>`;
  const pink = mix(tone("#f493a8"), "#ff9aa0", 0.6 * strength);
  const ear = (turn = "") =>
    skin(EAR, turn) +
    `<path${turn && ` transform="${turn}"`} d="${EAR_INSIDE}" fill="${pink}"/>`;
  const frame =
    `<path d="${HOOPS}" fill="none" stroke="${seam}" stroke-width="1.1"/>` +
    // The candle in it shines through the paper.
    (strength > 0
      ? `<ellipse cx="12" cy="-32" rx="20" ry="19" fill="url(#${uid}candle)" fill-opacity="${n(strength)}"/>`
      : "");
  const wheel = (at: number, share = 0) =>
    `<circle cx="${at}" cy="-7" r="7" fill="${tone("#e0506a", 0.15 + share)}"/><circle cx="${at}" cy="-7" r="4.6" fill="none" stroke="${tone("#ffd98c", share)}" stroke-width="1.2"/><circle cx="${at}" cy="-7" r="1.7" fill="${tone("#ffd98c", share)}"/>`;
  const board = `<path d="M-32 -11.5H46V-7H-32Z" fill="${tone("#a83a48", 0.3)}"/>`;
  const face =
    `<path d="${oval(-35.5, -54.5, 3, 3.7)}" fill="#5c1626"/><circle cx="-36.4" cy="-56" r="1.1" fill="#fff"/>` +
    `<path d="${oval(-29, -45.4, 4.6, 3)}" fill="${pink}" fill-opacity=".75"/>` +
    `<path d="${oval(-46.6, -50.4, 2, 1.6)}" fill="${tone("#e8607c")}"/><path d="M-45.4 -48.4Q-43 -44.6 -39.6 -45.8" fill="none" stroke="#8c3a3c" stroke-width="1.1" stroke-linecap="round"/>`;
  // A ribbon with a bow is where the head is tied to the body.
  const ribbon =
    `<path d="M-8 -55Q-7 -44 -17.4 -34.4" fill="none" stroke="${tone("#ee5f7c", 0.08)}" stroke-width="4.4" stroke-linecap="round"/>` +
    `<path d="M-13 -38L-4 -44.6L-3 -34ZM-13 -38L-20.6 -28.6L-10.4 -27.4Z" fill="${tone("#f5748d", 0.05)}"/><circle cx="-12.8" cy="-37.4" r="2.8" fill="${tone("#d8415f", 0.1)}"/>`;
  const drawing =
    wheel(-14, 0.4) +
    wheel(26, 0.4) +
    board +
    skin(TAIL) +
    skin(BODY) +
    frame +
    skin(HAUNCH) +
    PAWS.map((paw) => skin(paw)).join("") +
    ear(BACK_EAR) +
    ribbon +
    ear() +
    skin(HEAD) +
    `<path d="${FOLDS}" fill="none" stroke="${seam}" stroke-width=".7" stroke-opacity=".55"/>` +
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
