import { hash } from "../land/canvas";
import type { NearPlace, Outline } from "../land/near";
import { type Roof, roof } from "../land/roof";
import { ease } from "../noise";
import { clamp, mix, n } from "../svg";
import {
  type Along,
  type Carp,
  clothOf,
  drawCarp,
  halfAt,
  span,
  spot,
  strip,
} from "./carp";
import { drawEave } from "./eave";
import { type Evening, glowOf, light } from "./lights";
import { castOf, paint } from "./paint";
import { doorway, drawGlow, poolOf } from "./rooftop";
import { isFree, type Point, type Taken } from "./room";
import type { Festive } from "./scene";

/**
 * Children's Day in Japan: carp streamers on a tall pole at the house next door.
 * They are tubes of cloth that the wind blows up, so they lie in the wind of the
 * hour and sink when it is weak. When something falls, smaller ones hang dry
 * under the eave. All is drawn as if the roof was on the right.
 */

/** Sizes in metres. */
const METRES = {
  pole: 0.085,
  /** The wheel of arrows at its top, and the ball above it. */
  wheel: 0.62,
  ball: 0.13,
  /** From the pole to the mouth of a carp. */
  cord: 0.14,
  /** The long streamer: its ribbons, and its ring. */
  ribbons: { long: 2.3, ring: 0.34 },
};

interface Flown extends Carp {
  /** How far below the top of the pole its mouth is. */
  down: number;
}

const CARPS: Flown[] = [
  {
    ...{ long: 2.6, down: 1.4 },
    ...{ body: "#23262e", scale: "#aeb7c4", fin: "#d9a43a", warm: 0.03 },
  },
  {
    ...{ long: 2.1, down: 2.12 },
    ...{ body: "#d8281f", scale: "#ffd0a4", fin: "#f4b63c" },
  },
  {
    ...{ long: 1.6, down: 2.7 },
    ...{ body: "#1f62c4", scale: "#c4e0ff", fin: "#f08a3c" },
  },
];

/** How far below the top the ribbons are. */
const RIBBONS_DOWN = 0.72;
/** How much it matters that the ribbons and each of the carps are out. */
const WORTH = [2, 4, 3, 2];

const RIBBONS = ["#1f8a5f", "#f2b81f", "#d8281f", "#f6f1e6", "#5a3591"];

/** How far above the horizon the pole ends, the best height first. */
const HIGH = [196, 181, 166, 150, 128, 106];
/** Where it can stand if the carps fly to the left, and to the right. */
const PLACES = {
  left: [892, 912, 872, 932, 852, 832, 812, 792, 772],
  right: [742, 716, 770, 790, 810, 832],
};
/** The lowest pole whose carps stay above the door. */
const ABOVE_DOOR = 166;

/**
 * The roof next door on the side where the carps have room. The pole is thin and
 * finds its own place, so only the house and the carps count.
 */
const windyRoof: NearPlace<Roof> = {
  ...roof,
  heights: HIGH.map((high) => ({
    outline({ horizon, k }): Outline {
      const [house, carps, floor] = [30, high - 28, -40].map(
        (up) => horizon - up * k,
      );
      return [
        [664, house],
        [748, house],
        [748.1, carps],
        [884, carps],
        [884.1, floor],
        [1000, floor],
      ];
    },
    draw: roof.draw,
  })),
};

export const streamers: Festive = {
  place: () => windyRoof,
  draw({ evening, isDark, isFalling, altitude, onNear }) {
    // Under rain clouds it is gloomy early, so the lamp by the door is lit then.
    const least = isFalling ? 0.7 * ease(9, 1, altitude) : 0;
    const lit = (one: Evening): Evening =>
      one.strength < least ? { ...one, strength: least } : one;
    return [
      {
        defs:
          isDark || least > 0
            ? glowOf(evening, "#ffd9a0") + poolOf(evening)
            : "",
        ...onNear(windyRoof, (own, near) =>
          drawRoof(lit(own), near, isFalling),
        ),
      },
    ];
  },
};

/** Where the pole stands, how high it is, and which way the wind blows. */
interface Rig {
  x: number;
  top: number;
  way: 1 | -1;
}

/** How strong the wind of the hour is. A calm is rare, or nobody saw a carp. */
const windAt = ({ hour, seed }: Evening) =>
  0.45 + 0.55 * hash(Math.floor(hour), 3, seed + 811);

const STEPS = 24;

/** Bends a thing of that length, which is held at one end. */
function bend(
  from: Point,
  long: number,
  { way, wind, turn }: { way: number; wind: number; turn: number },
): Along {
  const sink = 0.62 * (1 - wind) ** 1.1 + 0.03;
  const line: (Point & { a: number })[] = [];
  let { x, y } = from;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    // It is steeper at the mouth, and a wave runs along it to the tail.
    const a =
      sink * (1.25 - 0.5 * t) +
      (0.1 + 0.2 * t) * Math.sin(2 * Math.PI * (0.95 * t + turn));
    line.push({ x, y, a });
    x += (way * Math.cos(a) * long) / STEPS;
    y += (Math.sin(a) * long) / STEPS;
  }
  return (at, side) => {
    const place = clamp(at, 0, 1) * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(place));
    const [p, q] = [line[i], line[i + 1]];
    const t = place - i;
    const a = p.a + (q.a - p.a) * t;
    const off = side * long;
    return {
      x: p.x + (q.x - p.x) * t - way * Math.sin(a) * off,
      y: p.y + (q.y - p.y) * t + Math.cos(a) * off,
    };
  };
}

function drawRoof(evening: Evening, near: Roof, isIn: boolean): string {
  const { strength } = evening;
  const { foot, metre } = near;
  const wind = windAt(evening);
  const lit = strength > 0 ? drawLight(evening, near) : "";
  const found = findRig(evening, near, wind, isIn);
  if (isIn)
    return (
      lit +
      drawEave(evening, near, CARPS) +
      (found ? drawPole(evening, near, found.rig) : "") +
      (found ? drawTop(evening, found.rig, metre) : "")
    );
  const { rig, isOut }: Found = found ?? {
    rig: {
      x: PLACES.left[0],
      top: evening.horizon - HIGH[0] * evening.k,
      way: -1,
    },
    isOut: [],
  };
  const { x, top, way } = rig;
  // A lamp on the kerb shines up at them.
  const lamp = { x: x + way * 0.95 * metre, y: foot - 0.13 * metre };
  const blow = (i: number) => ({
    ...{ metre, way, wind },
    turn: hash(i, 4, evening.seed + 812),
  });
  const at = (down: number) => ({ x, y: top + down * metre });
  const cloths = [
    ...CARPS.map((carp, i) =>
      isOut[i + 1] ? flyCarp(evening, at(carp.down), carp, blow(i)) : "",
    ),
    isOut[0] ? drawRibbons(evening, at(RIBBONS_DOWN), blow(9)) : "",
  ];
  return (
    lit +
    drawPole(evening, near, rig) +
    cloths.join("") +
    drawTop(evening, rig, metre) +
    (strength > 0 ? drawLamp(evening, lamp, metre) : "")
  );
}

/** The light on the house, which fades out before the words beside and below. */
function drawLight(evening: Evening, near: Roof): string {
  const { horizon, k } = evening;
  const { from, foot, metre, words } = near;
  // Without a line of weather the columns of words begin higher up.
  const end = horizon + (words ? 172 : 142) * k;
  return (
    drawGlow(evening, near, {
      deep: (end - foot) / metre,
      ...(words && words.right + 18 > from && { start: words.right + 18 }),
    }) + doorway(evening, near)
  );
}

/** A place for the pole, and which of the ribbons and the carps are out. */
interface Found {
  rig: Rig;
  isOut: boolean[];
}

type Reach = (Point & { half: number })[];

/** What the pole with its wheel covers, as places with half of the size there. */
const poleReach = ({ x, top }: Rig, metre: number): Reach => [
  { x, y: top - 0.32 * metre, half: 0.2 * metre },
  { x, y: top + 0.1 * metre, half: (METRES.wheel / 2) * metre },
  ...span(0.6, 3.6, 15).map((down) => ({
    ...{ x, y: top + down * metre },
    half: 0.06 * metre,
  })),
];

/** The same for something that flies from it. */
function clothReach(
  { x, top, way }: Rig,
  { long, down }: Pick<Flown, "long" | "down">,
  metre: number,
  wind: number,
): Reach {
  const from = { x: x + way * METRES.cord * metre, y: top + down * metre };
  const along = bend(from, long * metre, { way, wind, turn: 0.5 });
  return span(0, 1, 8).map((at) => ({
    ...along(at, 0),
    half: 0.13 * long * metre,
  }));
}

/** The sky without the stars that no line goes to. Those may be hidden. */
export function figuresOf(taken: Taken): Taken {
  const { stars, lines } = taken;
  const isDrawn = ({ x, y }: Point) =>
    lines.some((ends) =>
      ends.some((end) => Math.hypot(end.x - x, end.y - y) < 1),
    );
  return { ...taken, stars: stars.filter(isDrawn) };
}

/**
 * The first place for the pole where nothing in the sky is behind the carps. If
 * there is none, it is the one with most of them, and the others stay in. If it
 * can be, they do not hang before the door while there is light in it.
 */
function findRig(
  evening: Evening,
  near: Roof,
  wind: number,
  isIn: boolean,
): Found | null {
  const { taken, spots, horizon, k, strength } = evening;
  const { metre, room } = near;
  const { landmark } = spots;
  const [from, to] = !landmark
    ? [-1, -1]
    : spots.near?.isFlipped
      ? [1000 - landmark.to, 1000 - landmark.from]
      : [landmark.from, landmark.to];
  const isOpen = (reach: Reach, sky: Taken) =>
    reach.every(
      (p) =>
        p.x > 24 &&
        p.x < 976 &&
        isFree(sky, p, p.half) &&
        (p.x + p.half < from - 6 || p.x - p.half > to + 6),
    );
  const isBeforeDoor = (reach: Reach) =>
    strength > 0 &&
    reach.some(
      (p) =>
        p.x + p.half > room.door.from &&
        p.x - p.half < room.door.to &&
        p.y + 0.8 * p.half > room.door.top,
    );
  // When something falls only the pole is out here.
  const things = isIn
    ? []
    : [{ long: METRES.ribbons.long, down: RIBBONS_DOWN }, ...CARPS];
  // Then it stands beside the house, or it would hide the carps under the eave.
  const places = (side: keyof typeof PLACES) =>
    PLACES[side].filter((x) => !isIn || x > room.to + 6);
  const rigs = HIGH.flatMap((high) =>
    ([-1, 1] as const).flatMap((way) =>
      places(way < 0 ? "left" : "right").map((x) => {
        const rig: Rig = { x, top: horizon - high * k, way };
        const pole = poleReach(rig, metre);
        const cloths = things.map((one) => clothReach(rig, one, metre, wind));
        return { rig, high, pole, cloths };
      }),
    ),
  );
  const figures = figuresOf(taken);
  const tall = rigs.filter(({ high }) => high >= ABOVE_DOOR);
  const best = tall.find(({ pole, cloths }) =>
    [pole, ...cloths].every((reach) => isOpen(reach, figures)),
  );
  if (best) return { rig: best.rig, isOut: things.map(() => true) };
  // By day the only lines are the dotted ways of the Sun and the Moon.
  const discs: Taken = { ...taken, stars: [], lines: [] };
  const sky = strength > 0 ? figures : discs;
  const [first] = rigs
    .filter(({ pole }) => isOpen(pole, discs))
    .map(({ rig, cloths }) => {
      const isOut = cloths.map((reach) => isOpen(reach, sky));
      const worth = cloths.reduce(
        (sum, reach, i) =>
          sum + (isOut[i] ? WORTH[i] - (isBeforeDoor(reach) ? 0.6 : 0) : 0),
        0,
      );
      return { rig, isOut, worth };
    })
    .sort((a, b) => b.worth - a.worth);
  return first ?? null;
}

interface Wind {
  metre: number;
  way: 1 | -1;
  wind: number;
  turn: number;
}

/** The cords from the pole to the ring that keeps a mouth open. */
function drawCords(
  evening: Evening,
  pole: Point,
  along: Along,
  half: number,
): string {
  const color = clothOf(evening, pole.y)("#3d3a3c", 0.4);
  return `<path d="M${spot(along(0, -half))}L${spot(pole)}L${spot(along(0, half))}" fill="none" stroke="${color}" stroke-width="1"/>`;
}

/** One carp in the wind, on its cords at the pole. */
function flyCarp(
  evening: Evening,
  pole: Point,
  carp: Carp,
  { metre, way, wind, turn }: Wind,
): string {
  const size = carp.long * metre;
  const from = { x: pole.x + way * METRES.cord * metre, y: pole.y };
  const along = bend(from, size, { way, wind, turn });
  return (
    drawCords(evening, pole, along, halfAt(0)) +
    drawCarp(
      evening,
      along,
      size,
      carp,
      clothOf(evening, pole.y),
      0.3 * (1 - wind),
    )
  );
}

/** The long streamer above them: five ribbons on one ring. */
function drawRibbons(
  evening: Evening,
  pole: Point,
  { metre, way, wind, turn }: Wind,
): string {
  const { long, ring } = METRES.ribbons;
  const size = long * metre;
  const from = { x: pole.x + way * METRES.cord * metre, y: pole.y };
  const tone = clothOf(evening, pole.y);
  const wide = ring / long / RIBBONS.length;
  const ribbons = RIBBONS.map((color, i) => {
    // Each flutters in its own way, more so toward its end.
    const along = bend(from, size * (0.92 + 0.08 * hash(i, 6, 5)), {
      ...{ way, wind },
      turn: turn + 0.035 * i,
    });
    const v = (i - 2) * wide;
    const middle = (at: number) =>
      v * (1 + 0.9 * at) + 0.01 * at * Math.sin(9 * at + 2.4 * i);
    const d = strip(
      along,
      [0, 1],
      (at) => middle(at) - 0.52 * wide,
      (at) => middle(at) + 0.52 * wide,
    );
    return `<path d="${d}" fill="${tone(color)}"/>`;
  });
  const along = bend(from, size, { way, wind, turn });
  const [a, b] = [along(0, -2.6 * wide), along(0, 2.6 * wide)];
  const ringed = `<path d="M${spot(a)}L${spot(b)}" stroke="${tone("#d9a43a")}" stroke-width="${n(0.06 * metre)}" stroke-linecap="round"/>`;
  return (
    drawCords(evening, pole, along, 2.6 * wide) + ribbons.join("") + ringed
  );
}

/** The pole before the house, and the two holds that fix it to its wall. */
function drawPole(
  evening: Evening,
  { foot, metre }: Roof,
  { x, top }: Rig,
): string {
  const { strength } = evening;
  const wide = METRES.pole * metre;
  const end = foot + 0.74 * metre;
  const tone = (color: string, y: number, lit = 0.55) =>
    mix(paint(evening, color, y, { lit }), "#a98a63", 0.35 * strength);
  const aside = clamp(castOf(evening), -0.4, 0.4) * 0.35 * metre;
  const shadow = `<path d="M${n(x + aside)} ${n(foot + 0.1 * metre)}V${n(end)}" stroke="#141a24" stroke-opacity="${n(0.28 * (1 - strength))}" stroke-width="${n(wide)}"/>`;
  const stem = (at: number, thick: number, color: string) =>
    [
      [top, foot],
      [foot, end],
    ]
      .map(
        ([a, b]) =>
          `<path d="M${n(at)} ${n(a)}V${n(b)}" stroke="${tone(color, (a + b) / 2)}" stroke-width="${n(thick)}"/>`,
      )
      .join("");
  const holds = [0.03, 0.62]
    .map((down) => {
      const y = foot + down * metre;
      return `<path d="M${n(x - 0.15 * metre)} ${n(y)}h${n(0.3 * metre)}" stroke="${tone("#2f3238", y - 20)}" stroke-width="${n(0.09 * metre)}"/>`;
    })
    .join("");
  const bright = evening.spots.lamp.right < 0 ? -1 : 1;
  return (
    shadow +
    stem(x, wide, "#8b6a45") +
    stem(x + bright * 0.25 * wide, 0.3 * wide, "#d8b98c") +
    holds
  );
}

const drawTop = (evening: Evening, { x, top }: Rig, metre: number) =>
  drawWheel(evening, { x, y: top + 0.1 * metre }, metre);

/** Arrows around a hub, which turn in the wind, and a golden ball on top. */
function drawWheel(evening: Evening, at: Point, metre: number): string {
  const tone = clothOf(evening, at.y);
  const r = (METRES.wheel / 2) * metre;
  const turn = 45 * hash(Math.floor(evening.hour), 8, evening.seed);
  const arrow = `M0 0V${n(-0.55 * r)}`;
  const feather = `M${n(-0.13 * r)} ${n(-0.5 * r)}L0 ${n(-0.62 * r)}L${n(0.13 * r)} ${n(-0.5 * r)}L${n(0.17 * r)} ${n(-0.94 * r)}L0 ${n(-r)}L${n(-0.17 * r)} ${n(-0.94 * r)}Z`;
  const arrows = Array.from(
    { length: 8 },
    (_, i) =>
      `<g transform="rotate(${45 * i})"><path d="${arrow}" stroke="${tone("#c08a2e")}" stroke-width="${n(0.09 * r)}"/><path d="${feather}" fill="${tone(i % 2 ? "#fbf4e4" : "#d8281f")}"/></g>`,
  ).join("");
  const ball = METRES.ball * metre;
  return (
    `<circle cx="${n(at.x)}" cy="${n(at.y - 0.42 * metre)}" r="${n(ball / 2)}" fill="${tone("#e6b23c")}"/>` +
    `<path d="M${n(at.x)} ${n(at.y - 0.38 * metre)}V${n(at.y)}" stroke="${tone("#8b6a45", 0.4)}" stroke-width="${n(METRES.pole * metre)}"/>` +
    `<g transform="translate(${spot(at)})rotate(${n(turn)})">${arrows}<circle r="${n(0.17 * r)}" fill="${tone("#e6b23c")}"/></g>`
  );
}

/** A small lamp on the kerb that shines up. */
function drawLamp(evening: Evening, at: Point, metre: number): string {
  const { strength } = evening;
  const case_ = mix(paint(evening, "#3a3d44", at.y), "#5a4a3c", 0.5 * strength);
  return (
    `<path d="M${n(at.x - 0.11 * metre)} ${n(at.y + 0.13 * metre)}v${n(-0.14 * metre)}h${n(0.22 * metre)}v${n(0.14 * metre)}Z" fill="${case_}"/>` +
    light(
      evening,
      { x: at.x, y: at.y - 0.03 * metre },
      {
        ...{ color: "#fff0cc", wide: 0.1 * metre, tall: 0.05 * metre },
        glow: 0.55 * metre,
      },
    )
  );
}
