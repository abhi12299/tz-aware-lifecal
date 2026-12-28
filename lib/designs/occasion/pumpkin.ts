import { clamp, mix, n } from "../svg";
import { type Evening, light } from "./lights";
import { lightOn, paint } from "./paint";
import { SNOW } from "./snow";
import { tone } from "./warm";

/** A pumpkin with a face carved into it. */
export interface Pumpkin {
  /** Its middle, in units across, and where it stands. */
  x: number;
  foot: number;
  /** In metres, and its height as a share of that. */
  wide: number;
  tall: number;
  color: string;
  face: string;
}

/** How high it is with its stem, in the units that it is drawn in. */
export const TOP = 88;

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
export const FACES = {
  grin: `M-28 -43L-17 -60L-8 -43ZM28 -43L17 -60L8 -43ZM0 -42L-4.5 -34.5H4.5Z${smile(35, [-33, 9, 25], [-13, 13], [0])}`,
  glad: `${round(-15, -50, 7, 9)}${round(15, -50, 7, 9)}${smile(29, [-34, 5, 25], [0], [])}`,
  wink: `${round(-15, -49, 7.5, 9)}M7 -46Q16 -60 25 -46L22 -44Q16 -52 10 -44Z${smile(27, [-33, 7, 23], [8], [])}`,
};

/** Snow on its top, which hangs down between the ribs, and where it is bright. */
const CAP =
  "M-41 -60Q-43 -72 -31 -78Q-17 -83 0 -82Q17 -83 31 -78Q43 -72 41 -60Q35 -57 30 -64Q22 -59 14 -66Q6 -61 0 -67Q-8 -60 -15 -66Q-23 -58 -30 -64Q-36 -56 -41 -60Z";
const CAP_TOP =
  "M-40 -66Q-40 -73 -31 -78Q-17 -83 0 -82Q17 -83 31 -78Q40 -73 40 -66Q33 -65 29 -70Q21 -67 14 -72Q6 -69 0 -73Q-8 -68 -15 -72Q-23 -66 -30 -70Q-35 -64 -40 -66Z";

/** The colours that go over a pumpkin, and its outline to keep them inside. */
export function pumpkinShades({
  uid,
  spots: { lamp },
  strength,
}: Evening): string {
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
      stop(0.4, "#7a1f0c", 0) + stop(1, "#4a1418", 0.72 - 0.14 * strength),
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
    )
  );
}

export function drawPumpkin(
  evening: Evening,
  metre: number,
  { x, foot, wide, tall, color, face }: Pumpkin,
  { isLit, white }: { isLit: boolean; white: number },
): string {
  const { uid, strength } = evening;
  const size = (wide * metre) / 100;
  const y = foot - 40 * size;
  const { right } = evening.spots.lamp;
  // The string of bulbs above gives it some colour after dark.
  const skin = (hue: string, lit: number, dusk: string) =>
    mix(paint(evening, hue, y, { lit, open: 1.25 }), dusk, 0.72 * strength);
  const body = ribs
    .map(({ cx, rx, ry }) => {
      const way = cx / 50;
      const lit = lightOn(evening, 0) + 0.45 * way * right;
      const rib = skin(color, Math.max(0.05, lit), "#c4570f");
      return `<ellipse cx="${cx}" cy="-39" rx="${rx}" ry="${ry}" fill="${rib}" stroke="#7a2408" stroke-opacity=".5" stroke-width="1.5"/>`;
    })
    .join("");
  const over = ["round", "sunny", "skin"].map((id) => {
    const share = id === "skin" ? 0.85 * strength : 1;
    const isSeen = id === "skin" ? isLit && strength > 0 : true;
    return isSeen
      ? `<path d="M-52 -80H52V2H-52Z" fill="url(#${uid}${id})" fill-opacity="${n(share)}"/>`
      : "";
  });
  const stem = `<path d="M-7 -73Q-5 -79 -10 -86L1 -88Q3 -80 9 -73Q0 -69 -7 -73Z" fill="${skin("#7d8a3e", lightOn(evening, 0), "#4a4a24")}"/><path d="M-1 -72Q1 -79 -4 -86" fill="none" stroke="#2c3014" stroke-opacity=".5" stroke-width="1.4"/>`;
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
  const halo =
    isLit && strength > 0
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
  // Only the bulbs of the string are near it, so it stays cool.
  const snowy = (color: string, lit: number, warm: number) =>
    tone(evening, color, y, { lit, warm });
  const cap =
    white > 0
      ? `<path d="${CAP}" fill="${snowy("#b9c6d8", 0.3, 0.3)}"/><path d="${CAP_TOP}" fill="${snowy(SNOW, 0.6, 0.42)}"/>`
      : "";
  return (
    halo +
    `<g transform="translate(${n(x)} ${n(foot)})scale(${size.toFixed(3)} ${(size * tall).toFixed(3)})">` +
    (cap ? "" : stem) +
    body +
    `<g clip-path="url(#${uid}gourd)">${over.join("")}</g>` +
    // The stem comes out of the snow.
    (cap && cap + stem) +
    holes +
    "</g>"
  );
}
