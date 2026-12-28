import { hash } from "../land/canvas";
import type { NearPlace, Outline } from "../land/near";
import { type Roof, roof } from "../land/roof";
import { clamp, mix, n } from "../svg";
import { type Evening, glowOf, light } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { doorway, drawGlow, poolOf } from "./rooftop";
import { isFree, type Point, type Taken } from "./room";
import type { Festive } from "./scene";

/**
 * Children's Day in Japan: carp streamers on a tall pole at the house next door.
 * They are tubes of cloth that the wind blows up, so they lie in the wind of the
 * hour and sink when it is weak. All is drawn as if the roof was on the right.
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

interface Carp {
  long: number;
  /** How far below the top of the pole its mouth is. */
  down: number;
  body: string;
  scale: string;
  fin: string;
  /** How much warmth it takes from the lamp. Black cloth gives little back. */
  warm?: number;
}

const CARPS: Carp[] = [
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

/** Half as high as a carp is there, from its mouth to its tail, by its length. */
const SHAPE: [at: number, half: number][] = [
  [0, 0.084],
  [0.1, 0.106],
  [0.28, 0.114],
  [0.5, 0.099],
  [0.72, 0.068],
  [0.85, 0.05],
  [1, 0.118],
];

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
  draw({ evening, isDark, isFalling, onNear }) {
    return [
      {
        defs: isDark ? glowOf(evening, "#ffd9a0") + poolOf(evening) : "",
        ...onNear(windyRoof, (own, near) => drawRoof(own, near, isFalling)),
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

/** A line along the middle of a thing in the wind, and places beside it. */
type Along = (at: number, side: number) => Point;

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

function halfAt(at: number): number {
  const i = Math.max(
    1,
    SHAPE.findIndex(([to]) => to >= at),
  );
  const [[a, from], [b, to]] = [SHAPE[i - 1], SHAPE[i]];
  const t = (at - a) / (b - a);
  return from + (to - from) * t * t * (3 - 2 * t);
}

const spot = ({ x, y }: Point) => `${n(x)} ${n(y)}`;
const span = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

/** A smooth line through the middles between points. */
function smooth(points: Point[]): string {
  const middle = (a: Point, b: Point) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const last = points.length - 1;
  return `${spot(points[0])}${points
    .slice(1, last)
    .map(
      (p, i) =>
        `Q${spot(p)} ${spot(i === last - 2 ? points[last] : middle(p, points[i + 2]))}`,
    )
    .join("")}`;
}

/** A strip along a thing, between two lines beside its middle. */
function strip(
  along: Along,
  [from, to]: [number, number],
  upper: (at: number) => number,
  lower: (at: number) => number,
): string {
  const ats = span(from, to, 10);
  const back = [...ats].reverse();
  return `M${smooth(ats.map((at) => along(at, upper(at))))}L${smooth(back.map((at) => along(at, lower(at))))}Z`;
}

function drawRoof(evening: Evening, near: Roof, isIn: boolean): string {
  const { strength } = evening;
  const { foot, metre } = near;
  const wind = windAt(evening);
  const { rig, isOut } = findRig(evening, near, wind, isIn);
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
      isOut[i + 1] ? drawCarp(evening, at(carp.down), carp, blow(i)) : "",
    ),
    isOut[0] ? drawRibbons(evening, at(RIBBONS_DOWN), blow(9)) : "",
  ];
  return (
    (strength > 0 ? drawLight(evening, near) : "") +
    drawPole(evening, near, rig) +
    (isIn ? "" : cloths.join("")) +
    drawWheel(evening, at(0.1), metre) +
    (strength > 0 && !isIn ? drawLamp(evening, lamp, metre) : "")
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
  { long, down }: Pick<Carp, "long" | "down">,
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
function findRig(evening: Evening, near: Roof, wind: number, isIn: boolean) {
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
  // In the rain there is only the pole.
  const things = isIn
    ? []
    : [{ long: METRES.ribbons.long, down: RIBBONS_DOWN }, ...CARPS];
  const rigs = HIGH.flatMap((high) =>
    ([-1, 1] as const).flatMap((way) =>
      PLACES[way < 0 ? "left" : "right"].map((x) => {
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
  return first ?? { rig: rigs[0].rig, isOut: things.map(() => false) };
}

/** The colour of cloth in the air: by day in the Sun, after dark in the lamp. */
function clothOf(evening: Evening, y: number) {
  const lit = 0.25 + 0.75 * lightOn(evening, 0);
  return (color: string, glow = 0.94, warm = 0.16) =>
    mix(
      paint(evening, color, y, { lit, open: 1.02 }),
      mix(color, "#ffc27a", warm),
      glow * evening.strength,
    );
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

/** One carp, from the open mouth at the pole to the tail. */
function drawCarp(
  evening: Evening,
  pole: Point,
  { long, body, scale, fin, warm }: Carp,
  { metre, way, wind, turn }: Wind,
): string {
  const { strength } = evening;
  const size = long * metre;
  const from = { x: pole.x + way * METRES.cord * metre, y: pole.y };
  const along = bend(from, size, { way, wind, turn });
  const tone = clothOf(evening, pole.y);
  // Without wind the cloth falls in behind the mouth.
  const half = (at: number) =>
    halfAt(at) * (1 - 0.3 * (1 - wind) * Math.min(1, 3 * at));
  const fill = (d: string, color: string, share = 1) =>
    `<path d="${d}" fill="${color}"${share < 1 ? ` fill-opacity="${n(share)}"` : ""}/>`;
  const line = (d: string, color: string, wide: number) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(wide * size)}" stroke-linecap="round"/>`;

  const ats = span(0, 1, 15);
  const top = ats.map((at) => along(at, -half(at)));
  const low = ats.map((at) => along(at, half(at))).reverse();
  const outline = `M${smooth(top)}L${spot(along(0.92, 0))}L${smooth(low)}Z`;

  const dorsal = `M${spot(along(0.27, -0.9 * half(0.27)))}Q${spot(along(0.37, -half(0.37) - 0.075))} ${spot(along(0.5, -half(0.5) - 0.045))}L${spot(along(0.49, -0.9 * half(0.49)))}Z`;
  const belly = strip(
    along,
    [0.02, 0.82],
    (at) => half(at) * (0.5 + 0.45 * Math.max(0, (at - 0.55) / 0.27)),
    half,
  );
  const scales = span(0.27, 0.79, 7)
    .map((at, i) => {
      const rows = i % 2 === 0 ? [-0.62, -0.02] : [-0.92, -0.32, 0.28];
      const h = half(at);
      return rows
        .map((row) => {
          const [a, b] = [row * h - 0.3 * h, row * h + 0.3 * h];
          return `M${spot(along(at, Math.max(a, -0.95 * h)))}Q${spot(along(at + 0.115, row * h))} ${spot(along(at, b))}`;
        })
        .join("");
    })
    .join("");
  const gill = `M${spot(along(0.2, -0.94 * half(0.2)))}Q${spot(along(0.265, 0))} ${spot(along(0.2, 0.94 * half(0.2)))}`;
  const side = `M${spot(along(0.23, 0.35 * half(0.23)))}Q${spot(along(0.33, 0.35 * half(0.3)))} ${spot(along(0.4, 1.05 * half(0.4)))}Q${spot(along(0.29, 1.1 * half(0.29)))} ${spot(along(0.23, 0.35 * half(0.23)))}Z`;
  const rays = [-0.5, 0, 0.5]
    .map((v) => {
      const end = v === 0 ? 0.905 : 0.965;
      return `M${spot(along(0.86, v * half(0.86)))}L${spot(along(end, v * 1.25 * half(end)))}`;
    })
    .join("");

  const eye = along(0.105, -0.028);
  const ring = along(0, 0);
  const tip = along(0.04, 0);
  const turned = (Math.atan2(tip.y - ring.y, tip.x - ring.x) * 180) / Math.PI;
  const dot = (r: number, color: string) =>
    `<circle cx="${n(eye.x)}" cy="${n(eye.y)}" r="${n(r * size)}" fill="${color}"/>`;
  const mouth = `<ellipse cx="${n(ring.x)}" cy="${n(ring.y)}" rx="${n(0.03 * size)}" ry="${n(half(0) * size)}" transform="rotate(${n(turned)} ${spot(ring)})" fill="${tone("#5b2a2a", 0.5)}" stroke="${tone("#f7f1e4")}" stroke-width="${n(0.017 * size)}"/>`;
  // The Sun is above and the lamp is below, so the shade changes its side.
  const under = strip(along, [0, 0.9], (at) => 0.3 * half(at), half);
  const over = strip(
    along,
    [0, 0.9],
    (at) => -half(at),
    (at) => -0.35 * half(at),
  );
  const shade =
    fill(under, "#141029", 0.2 * (1 - strength)) +
    fill(over, "#fff", 0.13 * (1 - strength)) +
    (strength > 0 ? fill(over, "#0a0a1c", 0.16 * strength) : "");
  return (
    drawCords(evening, pole, along, half(0)) +
    fill(dorsal, tone(fin)) +
    fill(outline, tone(body, 0.94, warm)) +
    fill(belly, tone("#f7eedd"), 0.94) +
    line(scales, tone(scale), 0.0105) +
    shade +
    line(rays, tone(scale), 0.012) +
    line(gill, tone(fin), 0.02) +
    fill(side, tone(fin)) +
    dot(0.05, tone("#fffaf0", 0.9)) +
    dot(0.034, tone(fin)) +
    dot(0.025, tone("#14141a", 0.5)) +
    mouth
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
