import { hash } from "../land/canvas";
import { clamp, mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";
import type { Point } from "./room";

/** Sizes in metres. */
export const SIZE = {
  bowl: { wide: 0.38, tall: 0.2 },
  bucket: { wide: 0.37, foot: 0.27, tall: 0.35 },
  /** A big water gun, with a tank on it. Its parts are given in centimetres. */
  gun: 0.6,
};

/** A place on the counter, and how many units a metre has there. */
export type Spot = Point & { metre: number };

/** A colour by day in the light of the Sun, and after dark in that of the bulbs. */
export function tone(evening: Evening, color: string, lit = 0.5): string {
  const { strength, horizon, haze } = evening;
  const seen = paint(evening, color, horizon, { lit });
  const vivid = mix(seen, color, 0.3 * (1 - strength) * (1 - 0.6 * haze));
  const dark = mix(color, "#131a3c", clamp(0.44 - 0.5 * lit, 0.05, 0.55));
  return mix(vivid, dark, 0.94 * strength);
}

/** A soft shadow where a thing stands, and its colour in the wet tiles. */
function foot({ x, y }: Spot, half: number, color: string): string {
  return `<ellipse cx="${n(x)}" cy="${n(y + 4.5)}" rx="${n(0.9 * half)}" ry="6" fill="${color}" fill-opacity=".35"/><ellipse cx="${n(x)}" cy="${n(y + 0.6)}" rx="${n(1.06 * half)}" ry="2.8" fill="#0b2a33" fill-opacity=".5"/>`;
}

/** A silver bowl of water with petals in it, as elders are blessed with. */
export function bowl(evening: Evening, spot: Spot): string {
  const { uid, seed, strength } = evening;
  const { x, y, metre } = spot;
  const half = (SIZE.bowl.wide / 2) * metre;
  const tall = SIZE.bowl.tall * metre;
  const rim = y - tall;
  const id = `${uid}silver`;
  const right = lightOn(evening, 1) >= lightOn(evening, -1);
  const silver = (color: string, lit: number) =>
    mix(tone(evening, color, lit), "#b9d4ff", 0.12 * strength);
  const stops: [number, string][] = [
    [0, silver("#7d8b98", 0.3)],
    [0.14, silver("#c9d3dc", 0.6)],
    [0.3, silver("#ffffff", 0.95)],
    [0.46, silver("#c3ced8", 0.6)],
    [0.68, silver("#8896a4", 0.4)],
    [0.86, silver("#d6e3ea", 0.7)],
    [1, silver("#6f7f8d", 0.3)],
  ];
  const across = right ? [1, 0] : [0, 1];
  const body = `M${n(x - half)} ${n(rim)}C${n(x - 0.98 * half)} ${n(rim + 0.5 * tall)} ${n(x - 0.72 * half)} ${n(y - 0.16 * tall)} ${n(x - 0.42 * half)} ${n(y - 0.12 * tall)}L${n(x - 0.48 * half)} ${n(y)}Q${n(x)} ${n(y + 3)} ${n(x + 0.48 * half)} ${n(y)}L${n(x + 0.42 * half)} ${n(y - 0.12 * tall)}C${n(x + 0.72 * half)} ${n(y - 0.16 * tall)} ${n(x + 0.98 * half)} ${n(rim + 0.5 * tall)} ${n(x + half)} ${n(rim)}Z`;
  // Leaves are beaten into the metal in a row, narrower toward the sides.
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const [a, b] = [i, i + 1].map((j) => Math.sin(((j / 9) * 2 - 1) * 1.35));
    const [low, high] = [y - 0.2 * tall, rim + 0.36 * tall];
    const p = (t: number, by: number) => x + t * half * by;
    return `M${n(p(a, 0.62))} ${n(low)}Q${n(p(a, 0.93))} ${n(high + 6)} ${n(p((a + b) / 2, 0.93))} ${n(high)}Q${n(p(b, 0.93))} ${n(high + 6)} ${n(p(b, 0.62))} ${n(low)}`;
  }).join("");
  const line = silver("#53616f", 0.2);
  const colors = ["#ff5c9a", "#ffffff", "#ff86b5", "#e8286f", "#fff3c4"];
  const petals = Array.from({ length: 24 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 940));
    const off = (((i * 7) % 24) + 0.5) / 12 - 1;
    const px = x + off * 0.86 * half + (a - 0.5) * 4;
    const py = rim + 1 - (1 - off * off) * 12 * (1 - i / 24);
    return `<ellipse cx="${n(px)}" cy="${n(py)}" rx="${n(5.4 + 1.6 * c)}" ry="${n(2.7 + 1.2 * a)}" transform="rotate(${n((b - 0.5) * 60)} ${n(px)} ${n(py)})" fill="${tone(evening, colors[i % colors.length], 0.75)}"/>`;
  });
  return (
    foot(spot, 0.52 * half, silver("#c3ced8", 0.6)) +
    `<linearGradient id="${id}" x1="${across[0]}" y1="0" x2="${across[1]}" y2="0">${stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join("")}</linearGradient>` +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(half)}" ry="5.4" fill="${silver("#6b7a88", 0.3)}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(rim + 0.4)}" rx="${n(0.95 * half)}" ry="4.2" fill="${mix("#bfeaff", "#31508c", strength)}"/>` +
    petals.join("") +
    `<path d="${body}" fill="url(#${id})"/>` +
    `<path d="${leaves}" fill="none" stroke="${line}" stroke-opacity=".6" stroke-width="1.2"/>` +
    `<path d="M${n(x - 0.96 * half)} ${n(rim + 0.24 * tall)}Q${n(x)} ${n(rim + 0.24 * tall + 7)} ${n(x + 0.96 * half)} ${n(rim + 0.24 * tall)}M${n(x - 0.44 * half)} ${n(y - 0.12 * tall)}Q${n(x)} ${n(y - 0.05 * tall)} ${n(x + 0.44 * half)} ${n(y - 0.12 * tall)}" fill="none" stroke="${line}" stroke-opacity=".7" stroke-width="1.3"/>` +
    `<path d="M${n(x - half)} ${n(rim)}Q${n(x)} ${n(rim + 10.5)} ${n(x + half)} ${n(rim)}" fill="none" stroke="${silver("#ffffff", 0.95)}" stroke-width="2.6" stroke-linecap="round"/>`
  );
}

/** A plastic bucket that is full to the edge. */
export function bucket(evening: Evening, spot: Spot): string {
  const { uid, strength } = evening;
  const { x, y, metre } = spot;
  const { wide, foot: low, tall } = SIZE.bucket;
  const [a, b, h] = [(wide / 2) * metre, (low / 2) * metre, tall * metre];
  const rim = y - h;
  const right = lightOn(evening, 1) >= lightOn(evening, -1);
  const [x1, x2] = right ? [1, 0] : [0, 1];
  const matt = (color: string, lit: number) => tone(evening, color, lit);
  const wideAt = (t: number) => b + (a - b) * t;
  const ring = (t: number) =>
    `M${n(x - wideAt(t))} ${n(y - t * h)}Q${n(x)} ${n(y - t * h + 7)} ${n(x + wideAt(t))} ${n(y - t * h)}`;
  const id = `${uid}bucket`;
  return (
    foot(spot, b, matt("#1f86ea", 0.5)) +
    `<linearGradient id="${id}" x1="${x1}" y1="0" x2="${x2}" y2="0"><stop offset="0" stop-color="${matt("#1f82e6", 0.65)}"/><stop offset=".2" stop-color="${matt("#8cc8ff", 0.95)}"/><stop offset=".36" stop-color="${matt("#1b78dc", 0.7)}"/><stop offset="1" stop-color="${matt("#0f4596", 0.35)}"/></linearGradient>` +
    `<path d="M${n(x - a)} ${n(rim)}L${n(x - b)} ${n(y)}Q${n(x)} ${n(y + 5)} ${n(x + b)} ${n(y)}L${n(x + a)} ${n(rim)}Z" fill="url(#${id})"/>` +
    `<path d="${ring(0.12)}${ring(0.72)}" fill="none" stroke="${matt("#0b2f6b", 0.2)}" stroke-opacity=".5" stroke-width="1.6"/>` +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(a + 3)}" ry="6.4" fill="${matt("#6db6ff", 0.85)}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(a - 1.5)}" ry="4.3" fill="${mix("#c9eeff", "#3a5ea6", strength)}"/>` +
    `<path d="M${n(x - a - 1)} ${n(rim + 5)}C${n(x - 0.8 * a)} ${n(rim + 0.62 * h)} ${n(x + 0.8 * a)} ${n(rim + 0.62 * h)} ${n(x + a + 1)} ${n(rim + 5)}" fill="none" stroke="${matt("#f4f4f0", 0.7)}" stroke-width="2.6"/>`
  );
}

/** Where a part of such a gun is, given in centimetres along and down it. */
export function onGun(
  { x, y, metre }: Spot,
  turn: number,
  along: number,
  down: number,
): Point {
  const cm = (metre * SIZE.gun) / 60;
  const [sin, cos] = [Math.sin, Math.cos].map((f) => f((turn * Math.PI) / 180));
  return {
    x: x + cm * (-along * cos - (down - 15) * sin),
    y: y + cm * (-along * sin + (down - 15) * cos),
  };
}

/**
 * A water gun from the side, as long as `long` metres, with its muzzle to the
 * left. It stands on its two handles, or is turned up by some degrees about the
 * end of it. Colours are for its body, its handles, its tank and its muzzle.
 */
export function gun(
  evening: Evening,
  { x, y, metre }: Spot,
  { turn = 0, long = SIZE.gun }: { turn?: number; long?: number },
  [body, grip, tank, tip]: [string, string, string, string],
): string {
  const { strength } = evening;
  const cm = (metre * long) / 60;
  const c = (color: string, lit = 0.6) => tone(evening, color, lit);
  const water = mix(tank, "#2b62b8", 0.35 * strength);
  const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
  const line = (d: string, color: string, wide: number, open = 1) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${wide}" stroke-opacity="${n(open)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dark = c(mix(body, "#2a1030", 0.35), 0.35);
  // It is darkest right below the two handles that it stands on.
  const feet = turn
    ? ""
    : `<path d="M${n(x - 8 * cm)} ${n(y + 0.8)}h${n(-7 * cm)}M${n(x - 32 * cm)} ${n(y + 0.8)}h${n(-7 * cm)}" stroke="#0b2a33" stroke-opacity=".5" stroke-width="3.4" stroke-linecap="round"/><path d="M${n(x - 4 * cm)} ${n(y - 5)}H${n(x - 42 * cm)}" stroke="${c(body, 0.6)}" stroke-opacity=".28" stroke-width="7" stroke-linecap="round"/>`;
  return `${feet}<g transform="translate(${n(x)} ${n(y)}) scale(${n(cm)}) rotate(${turn}) scale(-1 1) translate(0 -15)">${[
    // The handle, the trigger and its guard.
    line("M18.5 4Q19 10.6 24.4 10.2Q27.4 9.8 27 4", c(grip, 0.4), 1.7),
    line("M20.8 4Q22.6 6 21.6 8.2", c(tip, 0.5), 1.6),
    shape(
      "M9.6 2H18.8L15.8 13.4Q15.4 15 13.6 15H6.6Q5 15 5.4 13.4Z",
      c(grip, 0.5),
    ),
    line("M10.8 6H15.6M10 9H14.8M9.2 12H14", "#0c2a2c", 0.9, 0.3),
    // The barrel, and the part around it that is pulled to pump.
    shape("M38 -3H54V1.8H38Z", c(mix(body, "#ffffff", 0.35), 0.6)),
    shape("M38 0H54V1.8H38Z", dark),
    shape(
      "M29.6 1.6H42.4Q44 1.6 43.6 3.4L42.8 6.4Q42.4 7.8 41 7.8H39.6L38.6 13.8Q38.4 15 37 15H34Q32.6 15 32.4 13.8L31.6 7.8H30.6Q29.2 7.8 29 6.4L28.4 3.2Q28.2 1.6 29.6 1.6Z",
      c(grip, 0.55),
    ),
    line("M32 3.4V6M34.6 3.4V6M37.2 3.4V6M39.8 3.4V6", "#0c2a2c", 0.9, 0.3),
    shape("M52.6 -4H56L60 -5.4V4.2L56 2.8H52.6Z", c(tip, 0.7)),
    // The tank, with water in it and air over that.
    shape("M25 -11H30.4V-4H25Z", c(tip, 0.6)),
    shape(
      "M9.6 -18H22.4Q28 -18 28 -12.2Q28 -6 22.4 -6H9.6Q4 -6 4 -12.2Q4 -18 9.6 -18Z",
      mix(water, "#ffffff", 0.55 - 0.35 * strength),
    ),
    shape(
      "M4 -13.2H28Q28.4 -6 22.4 -6H9.6Q3.6 -6 4 -13.2Z",
      mix(water, "#1e6fd0", 0.15),
    ),
    line("M9.4 -15.8H21", "#ffffff", 1.7, 0.9 - 0.4 * strength),
    // The body, with its lower half in the shade.
    shape(
      "M0 -5.4Q0 -7.6 2.4 -7.6H27L31 -5.4H40.6Q42 -5.4 42 -4V2.4Q42 3.8 40.6 3.8H26L23.4 5H3Q0 5 0 2Z",
      c(body, 0.7),
    ),
    shape(
      "M0 0H42V2.4Q42 3.8 40.6 3.8H26L23.4 5H3Q0 5 0 2Z",
      c(mix(body, "#2a1030", 0.22), 0.45),
    ),
    shape("M4 -4.6H19L24 -1.6H37V0.2H22.6L17.6 -2.6H4Z", c(tip, 0.75)),
    line("M2.6 -6.2H26.6L30.6 -4.2H40", "#ffffff", 0.9, 0.6 - 0.3 * strength),
  ].join("")}</g>`;
}

/** A garland of jasmine and roses that hangs over the edge of the counter. */
export function garland(evening: Evening, { x, y, metre }: Spot): string {
  const half = 0.075 * metre;
  const deep = 0.13 * metre;
  const count = 21;
  const beads = Array.from({ length: count }, (_, i) => {
    const t = (i / (count - 1)) * Math.PI;
    const px = x - half * Math.cos(t) * (1 - 0.12 * Math.sin(t));
    const py = y - 3 + deep * Math.sin(t) ** 0.75;
    const isRose = i % 7 === 3;
    const color = isRose ? "#e8286f" : i % 2 ? "#fffdf2" : "#e9efd8";
    return `<circle cx="${n(px)}" cy="${n(py)}" r="${isRose ? 4.6 : 3.9}" fill="${tone(evening, color, 0.8)}"/>`;
  });
  const low = y - 3 + deep;
  const tail = (dx: number, long: number) =>
    `<path d="M${n(x)} ${n(low + 2)}Q${n(x + 0.4 * dx)} ${n(low + 0.5 * long)} ${n(x + dx)} ${n(low + long)}" stroke="${tone(evening, "#fffdf2", 0.8)}" stroke-width="4.4" stroke-linecap="round" stroke-dasharray=".1 4.6" fill="none"/><circle cx="${n(x + dx)}" cy="${n(low + long + 3)}" r="4.6" fill="${tone(evening, "#ff8a1f", 0.75)}"/>`;
  return `${tail(-8, 20)}${tail(8, 23)}${beads.join("")}<circle cx="${n(x)}" cy="${n(low + 2)}" r="6.6" fill="${tone(evening, "#d81e5f", 0.7)}"/><circle cx="${n(x - 1)}" cy="${n(low + 1)}" r="3" fill="${tone(evening, "#ff78a8", 0.8)}"/>`;
}
