import { hash } from "../land/canvas";
import { type Court, court, HANG } from "../land/court";
import { LENS, NEAR_SHADE } from "../land/near";
import { ease } from "../noise";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";
import { drawPersimmon } from "./persimmon";
import type { Point } from "./room";
import type { Festive } from "./scene";
import { toneOf, WARM } from "./silklight";
import { snowOn } from "./snow";
import { drawTable } from "./songpyeon";

/** A silk lantern in metres: across, down, the tassel below it, and its cords. */
const LANTERN = { wide: 0.33, tall: 0.46, tassel: 0.15, cords: [0.1, 0.07] };

const BLUE = "#4069a8";
const RED = "#c44c46";

/** Chuseok: rice cakes on a table, silk lanterns and a persimmon tree. */
export const chuseok: Festive = {
  place: () => court,
  draw(scene) {
    const { altitude, isFalling, onNear } = scene;
    // They are lit while the Sun is still a little above the horizon.
    const strength = Math.max(scene.evening.strength, ease(9, -2, altitude));
    const lit = { strength };
    return [
      {
        defs: silkDefs({ ...scene.nearby, ...lit }),
        ...onNear(court, (evening, near) =>
          drawCorner({ ...evening, ...lit }, near, isFalling),
        ),
      },
    ];
  },
};

const outline = (corners: [x: number, y: number][]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** All that is there. The table is taken in when anything falls. */
function drawCorner(evening: Evening, near: Court, isWet: boolean): string {
  const { tree, white, words } = near;
  const metre = (LENS * evening.k) / HANG.away;
  const lanterns = tree.holds.map(([x, y], i) => ({
    x,
    y,
    top: y + LANTERN.cords[i] * metre,
    isBlue: i === 0,
  }));
  return (
    drawLight(evening, near, lanterns, metre) +
    drawPersimmon(evening, tree, white, words) +
    lanterns.map((one) => drawSilk(evening, one, metre, white)).join("") +
    (isWet ? "" : drawTable(evening, near))
  );
}

interface Hung extends Point {
  /** Where its frame begins, below the branch it is tied to. */
  top: number;
  isBlue: boolean;
}

/** After dark their light falls on the wall, its tiles and the bench. */
function drawLight(
  evening: Evening,
  { plaster, tiles, bench }: Court,
  lanterns: Hung[],
  metre: number,
) {
  const { uid, strength, k, horizon } = evening;
  if (strength === 0) return "";
  // Below this there are words, and all of it is in the shade.
  const end = (horizon / 0.665) * NEAR_SHADE[1];
  const middle = (one: Hung) => one.top + (LANTERN.tall / 2) * metre;
  const pool = (x: number, y: number, rx: number, ry: number, share: number) =>
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(Math.min(ry * k, end - y))}" fill="url(#${uid}warm)" fill-opacity="${n(share * strength)}"/>`;
  const clip = (id: string, corners: [number, number][]) =>
    `<clipPath id="${uid}${id}"><path d="${outline(corners)}"/></clipPath>`;
  const on = (id: string, body: string) =>
    `<g clip-path="url(#${uid}${id})">${body}</g>`;
  const each = (draw: (one: Hung) => string) => lanterns.map(draw).join("");
  const [, , edge] = bench;
  return (
    clip("plaster", plaster) +
    clip("tiles", tiles) +
    clip("bench", bench) +
    on(
      "plaster",
      each((one) => pool(one.x + 6, middle(one) + 14, 190, 130, 0.85)),
    ) +
    on(
      "tiles",
      each((one) => pool(one.x, middle(one), 130, 80, 0.5)),
    ) +
    on(
      "bench",
      pool(800, Math.min(edge[1], end - 16 * k) - 40 * k, 250, 80, 0.8),
    )
  );
}

/** Silk of two colours, by day and with a light inside. */
function silkDefs(evening: Evening): string {
  const { uid, strength, horizon } = evening;
  const silk = (id: string, color: string, lit: string) => {
    const tone = (way: number, by: number) =>
      mix(
        paint(evening, color, horizon - 40, {
          lit: lightOn(evening, way) * by,
          open: 0.96,
        }),
        mix(lit, color, by < 1 ? 0.6 : 0),
        strength,
      );
    const stops = [
      tone(-1, 0.6),
      tone(-1, 1.3),
      tone(0, 1.25),
      tone(1, 1.3),
      tone(1, 0.6),
    ];
    return `<linearGradient id="${uid}${id}">${stops.map((stop, i) => `<stop offset="${[0, 0.25, 0.5, 0.75, 1][i]}" stop-color="${stop}"/>`).join("")}</linearGradient>`;
  };
  const fade = (id: string, stops: [number, string, number][]) =>
    `<radialGradient id="${uid}${id}">${stops.map(([at, color, share]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${share}"/>`).join("")}</radialGradient>`;
  return (
    silk("blue", BLUE, "#4d8cf5") +
    silk("red", RED, "#fb5a4a") +
    fade("warm", [
      [0, WARM, 0.72],
      [0.4, "#f59a58", 0.36],
      [1, "#e0713c", 0],
    ]) +
    fade("heart", [
      [0, "#fff4d6", 0.98],
      [0.3, "#ffe3b0", 0.72],
      [0.7, "#ffd09a", 0.2],
      [1, "#ffd09a", 0],
    ])
  );
}

/** One lantern, blue over red or red over blue, on a cord from the branch. */
function drawSilk(
  evening: Evening,
  one: Hung,
  metre: number,
  white: number,
): string {
  const { uid, strength, seed } = evening;
  const { x, y, top, isBlue } = one;
  const { wide, tall, tassel } = LANTERN;
  const tone = toneOf(evening);
  const [half, high] = [(wide / 2) * metre, (tall / 2) * metre];
  const neck = 0.66 * half;
  const middle = top + high;
  const low = middle + high;
  /** One side of its frame, from the top or the bottom to the middle. */
  const rib = (share: number, end: number) => {
    const bend = (end - middle) * 0.9;
    return `M${n(x + share * neck)} ${n(end)}C${n(x + share * (neck + 0.8 * (half - neck)))} ${n(end - 0.2 * (end - middle))} ${n(x + share * half)} ${n(middle + 0.6 * bend)} ${n(x + share * half)} ${n(middle)}`;
  };
  const back = (end: number) => {
    const bend = (end - middle) * 0.9;
    return `C${n(x - half)} ${n(middle + 0.6 * bend)} ${n(x - neck - 0.8 * (half - neck))} ${n(end - 0.2 * (end - middle))} ${n(x - neck)} ${n(end)}Z`;
  };
  const part = (end: number, id: string) =>
    `<path d="${rib(1, end)}H${n(x - half)}${back(end)}" fill="url(#${uid}${id})"/>`;
  const [over, under] = isBlue ? ["blue", "red"] : ["red", "blue"];
  const ribs = [-0.72, -0.27, 0.27, 0.72]
    .map((share) => rib(share, top) + rib(share, low))
    .join("");
  const gold = tone("#e6b84e", middle, 0, 1.1);
  const dark = tone("#5a2c22", middle);
  const line = (y: number, half: number, color: string, thick: number) =>
    `<path d="M${n(x - half)} ${n(y)}H${n(x + half)}" stroke="${color}" stroke-width="${n(thick * metre)}"/>`;
  const lit =
    strength > 0
      ? `<ellipse cx="${n(x)}" cy="${n(middle)}" rx="${n(0.86 * half)}" ry="${n(0.84 * high)}" fill="url(#${uid}heart)" fill-opacity="${n(strength)}"/>`
      : "";
  // By day its lower half is darker.
  const round =
    strength < 1
      ? `<path d="${rib(1, low)}H${n(x - half)}${back(low)}" fill="#1c0f2a" fill-opacity="${n(0.12 * (1 - strength))}"/>`
      : "";
  const sway = (hash(isBlue ? 1 : 2, 4, seed) - 0.3) * 0.05 * metre;
  const end = low + (0.05 + tassel) * metre;
  const threads = [-1, -0.4, 0.4, 1]
    .map(
      (t) =>
        `M${n(x + t * 0.01 * metre)} ${n(low + 0.06 * metre)}L${n(x + sway + t * 0.03 * metre)} ${n(end)}`,
    )
    .join("");
  return (
    `<path d="M${n(x)} ${n(y - 3)}V${n(top)}" stroke="${dark}" stroke-width="${n(0.014 * metre)}"/>` +
    `<path d="M${n(x)} ${n(low)}v${n(0.06 * metre)}" stroke="${gold}" stroke-width="${n(0.014 * metre)}"/>` +
    `<path d="${threads}" stroke="${tone(isBlue ? BLUE : RED, low)}" stroke-width="${n(0.02 * metre)}" stroke-linecap="round"/>` +
    part(top, over) +
    part(low, under) +
    round +
    `<path d="${ribs}" fill="none" stroke="#2b1026" stroke-opacity=".34" stroke-width="${n(0.008 * metre)}"/>` +
    lit +
    line(middle, half, gold, 0.018) +
    line(top, neck * 1.12, dark, 0.034) +
    line(low, neck * 1.12, dark, 0.034) +
    line(top + 0.026 * metre, neck * 1.14, gold, 0.014) +
    line(low - 0.026 * metre, neck * 1.14, gold, 0.014) +
    `<circle cx="${n(x)}" cy="${n(low + 0.05 * metre)}" r="${n(0.022 * metre)}" fill="${gold}"/>` +
    (white > 0 ? snowOn(evening, { x, y: top }, neck, 0.7 * metre) : "")
  );
}
