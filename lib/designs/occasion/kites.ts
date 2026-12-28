import { type Roof, roof } from "../land/roof";
import { mix, n } from "../svg";
import {
  drawFlying,
  drawThread,
  type Flight,
  type Flying,
  facing,
  pathOf,
  placeKites,
  threadsOf,
} from "./flight";
import {
  BLUE,
  CREAM,
  depthOf,
  drawKite,
  GREEN,
  ORANGE,
  outline,
  type Paper,
  PINK,
  paper,
  RED,
  TEAL,
  VIOLET,
  YELLOW,
} from "./kite";
import { type Evening, glowOf, light } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { doorway, drawGlow, FAIRY, poolOf } from "./rooftop";
import type { Point } from "./room";
import type { Festive, Layer, Scene } from "./scene";
import { drawRow, lanternsOf, placeRows, type Row } from "./tukkal";

/**
 * Paper kites as they are flown from the roofs of India. The nearest one is on a
 * line from the roof next to ours, where its reel and some more kites are.
 */

/** A reel in metres: its drum, its rims across, and the rod with its ends. */
const REEL = { drum: 0.2, rim: 0.22, rod: 0.46 } as const;
/** Where it lies on the kerb, in metres from the corner. */
const REEL_AT = 4.3;
/** One of the small lights at night, and from one to the next. */
const BULB = { wide: 0.085, gap: 0.42 } as const;

/** Few and large ones. No green, or orange and white beside it would be a flag. */
const GRAND: Flight[] = [
  { wide: 0.8, far: 7.2, paper: paper(PINK, YELLOW, "lower") },
  { wide: 0.7, far: 13, paper: paper(BLUE, YELLOW, "disc") },
  { wide: 0.66, far: 20, paper: paper(RED, CREAM, "front") },
  { wide: 0.64, far: 29, paper: paper(VIOLET, PINK, "half") },
];

/** A sky full of them. */
const MANY: Flight[] = [
  { wide: 0.8, far: 7.5, paper: paper(RED, YELLOW, "front") },
  { wide: 0.7, far: 12, paper: paper(TEAL, PINK, "lower") },
  { wide: 0.68, far: 15, paper: paper(VIOLET, YELLOW, "disc") },
  { wide: 0.64, far: 18, paper: paper(PINK, CREAM, "half") },
  { wide: 0.66, far: 21, paper: paper(BLUE, ORANGE, "foot") },
  { wide: 0.62, far: 24, paper: paper(YELLOW, RED, "wings") },
  { wide: 0.62, far: 27, paper: paper(GREEN, YELLOW, "quarters") },
  { wide: 0.64, far: 30, paper: paper(ORANGE, VIOLET, "lower") },
  { wide: 0.62, far: 33, paper: paper(PINK, BLUE, "front") },
  { wide: 0.62, far: 36, paper: paper(BLUE, CREAM, "half") },
  { wide: 0.62, far: 40, paper: paper(RED, YELLOW, "foot") },
  { wide: 0.62, far: 44, paper: paper(VIOLET, PINK, "lower") },
  { wide: 0.62, far: 48, paper: paper(TEAL, YELLOW, "half") },
];

/** Lines with lanterns: one from the roof next door, and two from farther off. */
const ROWS: Row[] = [
  { ...MANY[0], from: 16, bare: 4.1, count: 7, best: [385, 0.535] },
  { ...MANY[1], far: 25, from: 25, bare: 2, count: 6, best: [220, 0.55] },
  { ...MANY[2], far: 38, from: 38, bare: 2, count: 5, best: [640, 0.53] },
];

/** A kite that leans on the wall: how far from its left end, and how much. */
interface Spare {
  paper: Paper;
  wide: number;
  across: number;
  turn: number;
}

/** Those that wait at the wall. It is pale, so none of them is. */
const SPARES: Spare[] = [
  { paper: paper(BLUE, YELLOW, "disc"), wide: 0.7, across: 0.5, turn: -17 },
  { paper: paper(RED, YELLOW, "lower"), wide: 0.62, across: 1.56, turn: 27 },
  { paper: paper(PINK, BLUE, "front"), wide: 0.68, across: 1.0, turn: 7 },
];

/** The same at night, when the one that flew by day is back in front of them. */
const asleep = (paper: Paper): Spare[] => [
  { ...SPARES[2], across: 1.45, turn: 13 },
  { ...SPARES[0], across: 0.42 },
  { ...SPARES[1], across: 2.0, turn: 24 },
  { paper, wide: 0.8, across: 0.95, turn: -5 },
];

/** Behind the open door when it rains, from the back to the front. */
const DRY = [
  { paper: SPARES[0].paper, across: 0.2, up: 0.98, turn: -14 },
  { paper: SPARES[1].paper, across: 0.72, up: 0.74, turn: 12 },
  { paper: SPARES[2].paper, across: 0.42, up: 0.36, turn: -4 },
];

/** Paper on the roof, in the light of the hour or in that of the lamps. */
const matt =
  (evening: Evening, y: number, by = evening.strength, lit?: number) =>
  (color: string) =>
    mix(
      paint(evening, color, y, { lit: lit ?? lightOn(evening, 0) }),
      mix(color, "#4a2418", 0.26),
      by,
    );

/** The reel on the kerb: a drum with thread between two rims on a rod. */
function drawReel(evening: Evening, { x, y }: Point, metre: number): string {
  const by = 0.7 * evening.strength;
  const tone = matt(evening, y, by);
  const m = (value: number) => n(value * metre);
  const [d, r] = [REEL.drum / 2, REEL.rim / 2];
  const rims = [-1, 1].map(
    (way) =>
      `<ellipse cx="${m(way * d)}" cy="0" rx="${m(0.035)}" ry="${m(r)}" fill="${matt(evening, y, by, 0.8)("#d9a262")}"/>`,
  );
  return (
    `<g transform="translate(${n(x)} ${n(y - r * metre)})rotate(-4)">` +
    `<ellipse cx="0" cy="${m(r)}" rx="${m(REEL.rod * 0.42)}" ry="${m(0.035)}" fill="#1a1418" fill-opacity=".4"/>` +
    `<path d="M${m(-REEL.rod / 2)} 0H${m(REEL.rod / 2)}" stroke="${tone("#c08a4e")}" stroke-width="${m(0.045)}" stroke-linecap="round"/>` +
    `<path d="M${m(-d)} ${m(-r * 0.78)}H${m(d)}V${m(r * 0.78)}H${m(-d)}Z" fill="${tone("#e0286f")}"/>` +
    `<path d="M${m(-d)} ${m(r * 0.2)}H${m(d)}V${m(r * 0.78)}H${m(-d)}Z" fill="#2a0d22" fill-opacity=".28"/>` +
    `${rims.join("")}</g>`
  );
}

/** Kites that lean on the wall of the room, each with its foot on the floor. */
function drawSpares(evening: Evening, { room }: Roof, spares: Spare[]): string {
  const { metre } = room;
  const { strength } = evening;
  const aside = (castOf(evening) || 0.2) * 0.17 * metre;
  return spares
    .map(({ paper, wide, across, turn }, i) => {
      const half = (wide / 2) * metre;
      const x = room.from + across * metre;
      const y = room.foot + (0.03 + 0.02 * i) * metre - depthOf(turn) * half;
      const at = (dx: number, inside: string) =>
        `<g transform="translate(${n(x + dx)} ${n(y)})rotate(${turn})">${inside}</g>`;
      const shadow = `<path d="${outline(half)}" fill="#22303c" fill-opacity="${n(0.24 * (1 - 0.3 * strength))}"/>`;
      return at(aside, shadow) + at(0, drawKite(paper, half, matt(evening, y)));
    })
    .join("");
}

/** In rain the door is open, and the kites wait inside where it is dry. */
function drawInside(evening: Evening, roof: Roof): string {
  const { uid } = evening;
  const { door, foot, metre } = roof.room;
  // Somebody has the light on, also by day.
  const lit = { ...evening, strength: Math.max(0.82, evening.strength) };
  const waiting = DRY.map(({ paper, across, up, turn }) => {
    const [x, y] = [door.from + across * metre, foot - up * metre];
    const tone = (color: string) => mix(color, "#7a3d1c", 0.16);
    return `<g transform="translate(${n(x)} ${n(y)})rotate(${turn})">${drawKite(paper, 0.31 * metre, tone)}</g>`;
  });
  return (
    doorway(lit, roof) +
    `<clipPath id="${uid}door"><path d="M${n(door.from)} ${n(door.top)}H${n(door.to)}V${n(foot)}H${n(door.from)}Z"/></clipPath>` +
    `<g clip-path="url(#${uid}door)">${waiting.join("")}</g>`
  );
}

/** One lamp on the wall of the room, which the light on it comes from. */
function wallLamp(evening: Evening, { room }: Roof): string {
  const { from, to, top, metre } = room;
  const at = { x: (from + to) / 2, y: top + 0.42 * metre };
  const arm = `<path d="M${n(at.x)} ${n(top + 0.2 * metre)}V${n(at.y)}" stroke="#3a2a24" stroke-width="${n(0.05 * metre)}"/>`;
  const look = { color: "#ffe9bd", wide: 0.075 * metre, glow: 0.7 * metre };
  return arm + light(evening, at, look);
}

/** Its light on the roof, and on the house below as far as the words. */
function drawLight(evening: Evening, roof: Roof): string {
  const end = (roof.words?.right ?? 0) + 14;
  const start = end > roof.from ? end : undefined;
  // On a short screen the next words are close below.
  const deep = evening.k < 0.9 ? 1.1 : 1.6;
  return drawGlow(evening, roof, { start, deep }) + wallLamp(evening, roof);
}

/** Small warm lights in a row over the room, and below the edge of the roof. */
function drawRowsOfLight(evening: Evening, roof: Roof): string {
  const { from, foot, metre, room, words } = roof;
  const row = (start: number, end: number, y: number) => {
    const count = Math.round((end - start) / (BULB.gap * metre));
    return Array.from({ length: count + 1 }, (_, i) => ({
      x: start + ((end - start) * i) / count,
      y,
    }));
  };
  // Below they begin after the words, as the wall does.
  const start = Math.max(from + 0.15 * metre, words ? words.right + 34 : 0);
  const look = {
    color: FAIRY,
    wide: (BULB.wide / 2) * metre,
    glow: 0.2 * metre,
  };
  return [
    ...row(room.from, room.to, room.top - 0.07 * room.metre),
    // Before the shade under the kerb they can be seen best.
    ...row(start, 994, foot + 0.15 * metre),
  ]
    .map((p) => light(evening, p, look))
    .join("");
}

/** What a holiday has besides its kites. */
interface Extras {
  flights: Flight[];
  /** Lines with lanterns after dark, or small lights on the roof. */
  rows: Row[];
  hasLights: boolean;
}

/** Until then lanterns go up, in minutes since midnight. */
const LATE = 23 * 60;

/** What is in the air, and what is on the roof. */
function drawAll(scene: Scene, { flights, rows, hasLights }: Extras): Layer[] {
  const { evening, onNear, altitude, minute, isDry, isDark, isFalling } = scene;
  const { near } = evening.spots;
  if (!near) return [];
  const { from, foot, metre } = near.near;
  const reel = { x: from + REEL_AT * metre, y: foot - 0.06 * metre };
  const view = facing(evening);
  const isMorning = minute < 12 * 60;
  // They fly from soon after sunrise until the Sun is just gone.
  const isUp = isDry && altitude > (isMorning ? 1 : -2);
  const isLate = isMorning || minute >= LATE;
  const kites = isUp ? placeKites(view, near.near as Roof, flights, reel) : [];
  const lines = isDry && !isUp && !isLate ? placeRows(view, rows, reel) : [];
  const air = [
    ...kites.map((kite) => ({
      isOurs: kite.i === 0,
      body: kite.i === 0 ? drawOurs(view, kite) : drawOther(view, kite),
    })),
    ...lines.map((row) => ({ isOurs: row.i === 0, body: drawRow(view, row) })),
  ].reverse();
  // Those from our roof are before the land, all others behind it.
  const inAir = (isOurs: boolean) =>
    air.map((one) => (one.isOurs === isOurs ? one.body : "")).join("");
  const far = inAir(false);
  const spares = isUp || lines.length > 0 ? SPARES : asleep(flights[0].paper);
  return [
    {
      defs:
        threadsOf(evening) +
        (isDark ? poolOf(evening) + glowOf(evening) : "") +
        (lines.length > 0 ? lanternsOf(evening) : ""),
      sky: near.isFlipped
        ? `<g transform="matrix(-1 0 0 1 1000 0)">${far}</g>`
        : far,
    },
    onNear(
      roof,
      (evening, roof) =>
        (isDark ? drawLight(evening, roof) : "") +
        (isDark && hasLights ? drawRowsOfLight(evening, roof) : "") +
        (isFalling
          ? drawInside(evening, roof)
          : (isDark ? doorway(evening, roof) : "") +
            drawSpares(evening, roof, spares) +
            drawReel(evening, reel, roof.metre)) +
        inAir(true),
    ),
  ];
}

/** One that somebody else flies. */
const drawOther = (evening: Evening, kite: Flying) =>
  drawThread(evening, kite) + drawFlying(evening, kite);

/** The nearest one, with its pink line down to the reel. */
function drawOurs(evening: Evening, kite: Flying): string {
  const color = paint(evening, "#a01c50", kite.y, { lit: 0.6 });
  const thread = kite.line
    ? `<path d="${pathOf(kite.line)}" fill="none" stroke="${color}" stroke-width="1.1" stroke-opacity=".8"/>`
    : "";
  return thread + drawFlying(evening, kite);
}

/** Independence Day of India: a few large kites, and small lights at night. */
export const kites: Festive = {
  place: () => roof,
  draw: (scene) =>
    drawAll(scene, { flights: GRAND, rows: [], hasLights: true }),
};

/** Makar Sankranti: kites from every roof, and lanterns on their lines later. */
export const kitefest: Festive = {
  place: () => roof,
  draw: (scene) =>
    drawAll(scene, { flights: MANY, rows: ROWS, hasLights: false }),
};
