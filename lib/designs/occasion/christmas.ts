import { hash } from "../land/canvas";
import type { NearPlace } from "../land/near";
import { type Roof, roof, spotOn } from "../land/roof";
import { mix, n } from "../svg";
import { drawFir, drawRope, EDGE, type Lamp, reachAt, shadeOfFir } from "./fir";
import { type Evening, glowOf, light } from "./lights";
import { castOf, lightOn } from "./paint";
import { drawRoofLines, FAIRY, fairyLight, poolOf } from "./rooftop";
import { isFree, type Point } from "./room";
import type { Festive } from "./scene";
import { fadeIn } from "./shade";
import {
  snowman,
  snowOf,
  snowOn,
  snowyFloor,
  snowyKerb,
  snowyTop,
} from "./snow";
import { tone } from "./warm";

/** How big all of it is, in metres. */
const SIZE = {
  /** The tree with its tub, and smaller ones for where that has no room. */
  tree: { tall: [2.9, 2.6, 2.3, 2.05], wide: 0.56, across: 3.2, back: 4.45 },
  tub: { wide: 0.5, tall: 0.34 },
  bauble: 0.13,
  /** A small lamp, and from one to the next. */
  lamp: { wide: 0.082, gap: 0.175 },
  peak: 0.17,
  wreath: { wide: 0.62, thick: 0.18, high: 1.42 },
  garland: { bows: 4, deep: 0.17, thick: 0.17, gap: 0.24 },
} as const;

/** The roof next door, and what the tree on it has to know besides. */
interface Stand extends Roof {
  /** Dots for a unit, and how much snow lies, from 0 to 1. */
  scale: number;
  white: number;
}
const stand: NearPlace<Stand> = {
  busy: roof.busy,
  draw: (view, words) => ({
    ...roof.draw(view, words),
    scale: view.canvas.scale,
    white: view.look.white,
  }),
};

const RED = "#c9252b";
const GOLD = "#eab145";
const PEARL = "#f3ead8";
const BALLS = { red: RED, gold: GOLD, pearl: PEARL };
type Ball = keyof typeof BALLS;

/** Christmas: a fir on the roof next door with presents under it. */
export const christmas: Festive = {
  place: () => stand,
  draw: (scene) => [
    { land: scene.isDark ? townLights(scene.evening) : "" },
    {
      defs:
        glowOf(scene.evening) +
        poolOf(scene.evening) +
        ballsOf(scene.evening) +
        lampsOf(scene.evening),
    },
    scene.onNear(stand, (evening, near) => drawAll(evening, near)),
  ],
};

/** Round and shiny, with the bright spot on the side of the light. */
function ballsOf(evening: Evening): string {
  const { uid, horizon, strength } = evening;
  return Object.entries(BALLS)
    .map(([name, color]) => {
      const base = tone(evening, color, horizon, { lit: 0.62, warm: 0.85 });
      const [bright, dark] = [
        mix(base, "#ffffff", 0.75 - 0.2 * strength),
        mix(base, "#1a0c14", 0.42),
      ];
      return `<radialGradient id="${uid}${name}" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="${bright}"/><stop offset=".28" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;
    })
    .join("");
}

/** Where the tree stands, and how tall the one is that has room there. */
function placeTree({ taken }: Evening, near: Stand) {
  const { tall: sizes, across, back } = SIZE.tree;
  const spot = spotOn(near, across, back);
  const sky = { ...taken, stars: [] };
  // What is above the wall is in the sky, and hides nothing with a name there.
  const isOpen = (tall: number) => {
    const top = spot.foot - (tall + SIZE.peak) * spot.metre;
    return [0, 0.5, 1].every((t) =>
      isFree(sky, { x: spot.x, y: top + (near.room.top - top) * t }, 8, 12),
    );
  };
  const tall = sizes.find(isOpen) ?? sizes[sizes.length - 1];
  return { ...spot, tall };
}

/**
 * A few warm rows far off, along flat roofs and eaves, or a fir with lights where
 * nobody lives in sight. None right behind our tree, which would lose by it.
 */
function townLights(evening: Evening): string {
  const { spots, horizon, k } = evening;
  const { near } = spots;
  const isBehind = (x: number) =>
    near !== null && Math.abs((near.isFlipped ? 1000 - x : x) - 745) < 110;
  const rows = drawRoofLines(evening, {
    most: 4,
    colors: [FAIRY],
    takes: ({ left, right, top }) =>
      !isBehind(left) &&
      !isBehind(right) &&
      // At both sides the trees next to us hide what is not high above them.
      (top < horizon - 36 * k || (left > 330 && right < 670)),
  });
  return rows || farFir(evening);
}

function drawAll(evening: Evening, near: Stand): string {
  const { isRaining, strength, uid } = evening;
  const { room, white, scale } = near;
  const spot = placeTree(evening, near);
  const { x, foot, metre } = spot;
  const high = spot.tall - SIZE.tub.tall;
  const crown = { high, wide: SIZE.tree.wide * spot.tall };
  const lamps = lampsOn(crown);
  const top = foot - spot.tall * metre;
  const at = (p: Point) => ({ x: x + p.x * metre, y: top + p.y * metre });
  const corner = at({ x: -crown.wide / 2 - EDGE, y: -EDGE });
  const inPicture = lamps.map((lamp) => ({
    ...lamp,
    x: lamp.x + crown.wide / 2 + EDGE,
    y: lamp.y + EDGE,
  }));
  const size = { tall: high, wide: crown.wide };
  const place = { ...corner, metre, scale };
  // The tree itself hides the sky behind its lamps.
  const onTree: Evening = {
    ...evening,
    spots: { ...evening.spots, isSolid: () => true },
  };
  const hole = holeOf(near);
  const clip = `<clipPath id="${uid}plaster"><path d="M${n(room.from)} ${n(room.top)}H${n(room.to)}V${n(room.foot)}H${n(room.from)}Z"/></clipPath>`;
  const isLit = strength > 0;
  const isSnowy = white > 0;
  return [
    clip,
    isSnowy
      ? snowOf(evening, spot, foot) + snowyFloor(evening, near, hole)
      : "",
    isLit ? shine(evening, near, hole, at) : "",
    strength < 1
      ? `<g clip-path="url(#${uid}plaster)">${shadeOfFir({ ...place, ...castFrom(evening, corner, metre) }, size, 0.26 * (1 - strength))}</g>`
      : "",
    garland(evening, near),
    isSnowy ? snowyTop(evening, near) : "",
    wreath(evening, near),
    under(spot),
    isRaining ? "" : presents(evening, spot, white, BEHIND),
    tub(evening, spot, white),
    drawFir(evening, { ...place, white, lamps: inPicture }, size),
    ribbons(evening, crown, at, metre),
    baubles(crown, at, metre, uid),
    isLit ? bulbs(evening, lamps, at, metre) : "",
    peak(onTree, { x, y: top }, metre),
    isRaining ? "" : presents(evening, spot, white, BEFORE),
    isSnowy ? snowman(evening, near) + snowyKerb(evening, near) : "",
  ].join("");
}

/** Where its shadow falls on the wall behind it, on the side without the Sun. */
const castFrom = (evening: Evening, { x, y }: Point, metre: number): Point => ({
  x: x + castOf(evening) * 0.8 * metre,
  y: y + 0.24 * metre,
});

/** The lamps on the tree, each with its glow. */
function bulbs(
  { haze, uid, strength }: Evening,
  lamps: (Lamp & { name: Color })[],
  at: At,
  metre: number,
): string {
  const r = SIZE.lamp.wide * 1.75 * (1 + 0.25 * haze) * metre;
  return lamps
    .map((lamp, i) => {
      const { x, y } = at(lamp);
      const seen = strength * (0.84 + 0.16 * hash(i, 4, 9));
      return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#${uid}${lamp.name})" fill-opacity="${n(seen)}"/>`;
    })
    .join("");
}

type Spot = ReturnType<typeof placeTree>;
interface Crown {
  high: number;
  wide: number;
}
type At = (p: Point) => Point;

/** Turns that a string makes around the tree, seen from the front. */
const TURNS = 7;

/** A point on such a turn: from the left side at 0 to the right one at 1. */
function around({ high, wide }: Crown, turn: number, share: number): Point {
  const angle = (share - 0.5) * Math.PI * 0.94;
  const t = 0.12 + 0.86 * ((turn + 0.72 * share) / TURNS) ** 0.86;
  const half = (wide / 2) * reachAt(t) * 0.9;
  return {
    x: Math.sin(angle) * half,
    // It sinks between the branches in front.
    y: t * high * 0.96 + 0.2 * half * Math.cos(angle),
  };
}

/** Mostly warm white, and here and there a coloured one. */
const COLORS = {
  warm: "#ffc061",
  ruby: "#ff3b2c",
  leaf: "#3fcf74",
  ice: "#5aa2ff",
};
type Color = keyof typeof COLORS;
const ORDER: Color[] = [
  "warm",
  "ruby",
  "warm",
  "warm",
  "leaf",
  "warm",
  "ruby",
  "warm",
  "warm",
  "ice",
];

/** A lamp with its glow in one: nearly white in the middle, then its colour. */
const lampsOf = ({ uid }: Evening) =>
  Object.entries(COLORS)
    .map(
      ([name, color]) =>
        `<radialGradient id="${uid}${name}"><stop offset="0" stop-color="${mix(color, "#fffaf0", 0.86)}"/><stop offset=".22" stop-color="${mix(color, "#fff2dc", 0.5)}"/><stop offset=".34" stop-color="${color}" stop-opacity=".72"/><stop offset=".6" stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
    )
    .join("");

function lampsOn(crown: Crown): (Lamp & { name: Color })[] {
  const places = Array.from({ length: TURNS }, (_, turn) => {
    const { x: right } = around(crown, turn, 1);
    const count = Math.max(2, Math.round((right * Math.PI) / SIZE.lamp.gap));
    return Array.from({ length: count }, (_, i) =>
      around(crown, turn, (i + 0.3 + 0.4 * hash(i, turn, 5)) / count),
    );
  });
  return places.flat().map((place, i) => {
    const name = ORDER[i % ORDER.length];
    return { ...place, name, color: COLORS[name] };
  });
}

/** Golden tinsel on the same turns. */
function ribbons(evening: Evening, crown: Crown, at: At, metre: number) {
  const color = tone(evening, GOLD, evening.horizon, { lit: 0.7, warm: 0.3 });
  const lines = Array.from({ length: TURNS }, (_, turn) => {
    const points = Array.from({ length: 9 }, (_, i) =>
      at(around(crown, turn, i / 8)),
    );
    return `M${points.map(({ x, y }) => `${n(x)} ${n(y)}`).join("L")}`;
  });
  const line = (look: string) =>
    `<path d="${lines.join("")}" fill="none" stroke-linejoin="round" ${look}/>`;
  return (
    line(
      `stroke="${mix(color, "#3a2408", 0.45)}" stroke-width="${n(0.05 * metre)}"`,
    ) +
    line(
      `stroke="${mix(color, "#ffffff", 0.18)}" stroke-width="${n(0.036 * metre)}" stroke-dasharray="1.5 1.1"`,
    )
  );
}

/** Baubles that hang between the turns, the larger ones lower down. */
function baubles(crown: Crown, at: At, metre: number, uid: string): string {
  const names: Ball[] = ["red", "gold", "red", "pearl", "red", "gold", "red"];
  return Array.from({ length: TURNS - 1 }, (_, turn) => {
    const { x: right } = around(crown, turn + 0.5, 1);
    const count = Math.max(1, Math.round(right / 0.13));
    return Array.from({ length: count }, (_, i) => {
      const share = (i + 0.5 + 0.34 * (hash(i, turn, 7) - 0.5)) / count;
      const { x, y } = at(around(crown, turn + 0.52, 0.06 + 0.88 * share));
      const r = (SIZE.bauble / 2) * metre * (0.78 + 0.06 * turn);
      const name = names[(turn * 2 + i * 3) % names.length];
      return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#${uid}${name})"/>`;
    }).join("");
  }).join("");
}

/** A golden ball at the very top, which is the brightest light after dark. */
function peak(evening: Evening, { x, y }: Point, metre: number): string {
  const { uid, strength } = evening;
  const r = (SIZE.peak / 2) * metre;
  const middle = y - 0.4 * r;
  const ball = `<path d="M${n(x - 0.3 * r)} ${n(middle)}L${n(x)} ${n(middle - 2.7 * r)}L${n(x + 0.3 * r)} ${n(middle)}Z" fill="${tone(evening, GOLD, y)}"/><circle cx="${n(x)}" cy="${n(middle)}" r="${n(r)}" fill="url(#${uid}gold)"/>`;
  if (strength === 0) return ball;
  const [long, thin] = [n(3.4 * r), n(0.3 * r)];
  return `${ball}${light(
    evening,
    { x, y: middle },
    { color: "#fff3d2", wide: 0.95 * r, glow: 5.2 * r },
  )}<path transform="translate(${n(x)} ${n(middle)})" d="M0 -${long}L${thin} -${thin}L${long} 0L${thin} ${thin}L0 ${long}L-${thin} ${thin}L-${long} 0L-${thin} -${thin}Z" fill="#fff4d6" fill-opacity="${n(0.8 * strength)}"/>`;
}

/** The part of the floor that the room stands on. */
function holeOf(near: Stand): string {
  const { room, floor } = near;
  const back = spotOn(near, 2.1, 7.6);
  return `M${n(room.side)} ${n(floor[0][1])}H${n(room.to)}V${n(room.foot)}H${n(room.from)}L${n(room.side)} ${n(back.foot)}Z`;
}

/** The light of the tree on the wall, the floor, and the front of the house. */
function shine(
  { uid, strength, horizon, k }: Evening,
  near: Stand,
  hole: string,
  at: At,
): string {
  const { room, floor, from, to, foot, metre, words } = near;
  const { x, y } = at({ x: 0, y: 1.5 });
  const [farLeft, farRight, right, left] = floor.map(
    ([x, y]) => `${n(x)} ${n(y)}`,
  );
  const clip = (id: string, d: string) =>
    `<clipPath id="${uid}${id}"><path clip-rule="evenodd" d="${d}"/></clipPath>`;
  const oval = (
    id: string,
    cy: number,
    [rx, ry]: [number, number],
    share: number,
  ) =>
    `<ellipse clip-path="url(#${uid}${id})" cx="${n(x)}" cy="${n(cy)}" rx="${n(rx * metre)}" ry="${n(ry * metre)}" fill="url(#${uid}pool)" fill-opacity="${n(share * strength)}"/>`;
  const edge = (d: string, wide: number, share: number) =>
    `<path d="${d}" fill="none" stroke="#e9b98a" stroke-width="${n(wide * metre)}" stroke-opacity="${n(share * strength)}"/>`;
  // On a short screen the next lines of words begin soon below the roof.
  const low = ((k < 0.9 ? 0.73 : 0.76) * horizon) / 0.665 - foot;
  const rx = 5.4 * metre;
  const ry = Math.min(2 * metre, low);
  // Beside words the wall goes into the shade, and so does the light on it.
  const start = words ? words.right + 18 : 0;
  const onFront =
    start + 56 > from
      ? `<radialGradient id="${uid}poolfront" href="#${uid}pool" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${n(x)} ${n(foot)}) scale(${n(rx)} ${n(ry)})"/><g clip-path="url(#${uid}front)" fill="url(#${uid}poolfront)">${fadeIn(
          [
            { x: start, y: foot },
            { x: start + 56, y: foot },
          ],
          { top: foot, low: foot + ry, start: from, end: to },
          strength,
        )}</g>`
      : oval("front", foot, [5.4, ry / metre], 1);
  return (
    clip("floor", `M${farLeft}L${farRight}L${right}L${left}Z${hole}`) +
    clip(
      "front",
      // Its bottom slants a little, as `fadeIn` needs it.
      `M${n(from)} ${n(foot)}H${n(to)}V${n(foot + 3 * metre)}L${n(from)} ${n(foot + 3 * metre + 1)}Z`,
    ) +
    oval("floor", foot, [5.6, 1.7], 1) +
    onFront +
    edge(
      `M${left}L${farLeft}H${n(room.side)}M${n(room.to)} ${n(floor[1][1])}L${farRight}`,
      0.09,
      0.26,
    ) +
    edge(`M${left}L${right}`, 0.15, 0.5) +
    oval("plaster", y, [3.8, 2.8], 1) +
    oval("plaster", y, [3.2, 2.4], 0.9) +
    oval("plaster", y, [2.2, 1.9], 1)
  );
}

/** Where it and the presents touch the floor. */
const under = ({ x, foot, metre }: Spot) =>
  `<ellipse cx="${n(x)}" cy="${n(foot)}" rx="${n(1.15 * metre)}" ry="${n(0.06 * metre)}" fill="#0b1418" fill-opacity=".34"/>`;

/** A wooden tub with two hoops. */
function tub(evening: Evening, { x, foot, metre }: Spot, white: number) {
  const { wide, tall } = SIZE.tub;
  const [half, top] = [(wide / 2) * metre, foot - tall * metre];
  const wood = tone(evening, "#a9713f", foot);
  const hoop = (share: number) =>
    `<path d="M${n(x - half * (0.84 + 0.16 * share))} ${n(foot - tall * share * metre)}H${n(x + half * (0.84 + 0.16 * share))}" stroke="${tone(evening, "#5b4636", foot)}" stroke-width="${n(0.035 * metre)}"/>`;
  const stem = `<path d="M${n(x)} ${n(top - 0.25 * metre)}V${n(top + 1)}" stroke="${tone(evening, "#6a4c36", top)}" stroke-width="${n(0.1 * metre)}"/>`;
  const snow = white > 0 ? snowOn(evening, { x, y: top }, half, metre) : "";
  return `${stem}<path d="M${n(x - half)} ${n(top)}H${n(x + half)}L${n(x + half * 0.84)} ${n(foot)}H${n(x - half * 0.84)}Z" fill="${wood}"/>${hoop(0.24)}${hoop(0.76)}${snow}`;
}

/** A present: how far beside the trunk its middle is, and its size, in metres. */
interface Present {
  at: number;
  /** How far behind the ones in front, which is a little higher up. */
  back?: number;
  wide: number;
  tall: number;
  paper: string;
  ribbon: string;
  /** How far it leans to the left, in degrees, on its lower left corner. */
  lean?: number;
}

const TEAL = "#2f6f8f";
const MOSS = "#2f7a58";

/** Two large ones at the wall on both sides of the tree. */
const BEHIND: Present[] = [
  { at: -0.79, back: 1, wide: 0.46, tall: 0.62, paper: TEAL, ribbon: PEARL },
  { at: 0.66, back: 1, wide: 0.44, tall: 0.56, paper: GOLD, ribbon: RED },
];
/** Before them small ones. One leans on the large one on the right. */
const BEFORE: Present[] = [
  { at: -0.48, wide: 0.56, tall: 0.27, paper: RED, ribbon: GOLD },
  { at: -0.56, back: 11, wide: 0.26, tall: 0.19, paper: PEARL, ribbon: RED },
  { at: 0.3, wide: 0.3, tall: 0.24, paper: PEARL, ribbon: TEAL },
  { at: 1.14, wide: 0.3, tall: 0.46, paper: MOSS, ribbon: GOLD, lean: 14 },
];

/** Presents around its foot, each with a ribbon and a bow. */
function presents(
  evening: Evening,
  { x, foot, metre }: Spot,
  white: number,
  all: Present[],
): string {
  const { lamp } = evening.spots;
  return all
    .map(({ at, back = 0, wide, tall, paper, ribbon, lean = 0 }) => {
      const [w, h] = [wide * metre, tall * metre];
      const low = foot + (0.03 - 0.025 * back) * metre;
      const [left, top] = [x + at * metre - w / 2, low - h];
      const middle = left + w / 2;
      const box = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        look: string,
      ) => `<path d="M${n(x0)} ${n(y0)}H${n(x1)}V${n(y1)}H${n(x0)}Z" ${look}/>`;
      const fill = (color: string, lit?: number) =>
        `fill="${tone(evening, color, top, { lit })}"`;
      const thin = 0.036 * metre;
      // The side without the Sun is a little darker.
      const dark = lamp.right > 0 ? left : left + 0.74 * w;
      const loop = (way: number) =>
        `<path d="M${n(middle)} ${n(top)}q${n(way * 0.05 * metre)} ${n(-0.15 * metre)} ${n(way * 0.13 * metre)} ${n(-0.09 * metre)}q${n(way * 0.02 * metre)} ${n(0.07 * metre)} ${n(-way * 0.13 * metre)} ${n(0.09 * metre)}Z" ${fill(ribbon)}/>`;
      const drawn =
        box(left, top, left + w, low, fill(paper)) +
        box(
          dark,
          top,
          dark + 0.26 * w,
          low,
          'fill="#10141c" fill-opacity=".13"',
        ) +
        box(
          left,
          top,
          left + w,
          top + 0.045 * metre,
          fill(mix(paper, "#ffffff", 0.3), lightOn(evening, 0) + 0.4 * lamp.up),
        ) +
        box(middle - thin, top, middle + thin, low, fill(ribbon)) +
        box(
          left,
          top + 0.42 * h,
          left + w,
          top + 0.42 * h + 1.7 * thin,
          fill(ribbon),
        ) +
        (white > 0
          ? snowOn(evening, { x: middle, y: top }, 0.47 * w, metre)
          : "") +
        loop(-1) +
        loop(1);
      return lean === 0
        ? drawn
        : `<g transform="rotate(${-lean} ${n(left)} ${n(low)})">${drawn}</g>`;
    })
    .join("");
}

/** A bow of red ribbon with two ends. */
function bow(evening: Evening, { x, y }: Point, size: number): string {
  const color = tone(evening, RED, y, { warm: 0.6 });
  const wing = (way: number) =>
    `L${n(x + way * size)} ${n(y - 0.55 * size)}V${n(y + 0.5 * size)}Z`;
  const tail = (way: number) =>
    `M${n(x)} ${n(y)}L${n(x + way * 0.3 * size)} ${n(y + 1.5 * size)}H${n(x + way * 0.75 * size)}Z`;
  return `<path d="M${n(x)} ${n(y)}${wing(-1)}M${n(x)} ${n(y)}${wing(1)}${tail(-1)}${tail(1)}" fill="${color}"/>`;
}

/** A garland of fir along the top of the wall, with small lamps in it. */
function garland(evening: Evening, { room, scale, white }: Stand): string {
  const { strength } = evening;
  const { bows, deep, thick, gap } = SIZE.garland;
  const { metre } = room;
  const y = room.top + 0.07 * metre;
  const wide = (room.to - room.from) / metre / bows - 0.03;
  const start = room.from + 0.06 * metre;
  /** Along the bows, in metres from where the first of them begins. */
  const along = (each: number, shift: number) =>
    Array.from({ length: bows * each }, (_, i): Point => {
      const t = ((i % each) + shift) / each;
      return {
        x: (Math.floor(i / each) + t) * wide,
        y: deep * 4 * t * (1 - t),
      };
    });
  const lamps = along(Math.round(wide / gap), 0.5);
  const size: [number, number] = [bows * wide + 2 * thick, deep + 2 * thick];
  const inPicture = (p: Point) => ({ x: p.x + thick, y: p.y + thick });
  const needles = drawRope(
    evening,
    {
      ...{
        x: start - thick * metre,
        y: y - thick * metre,
        metre,
        scale,
        white,
      },
      lamps: lamps.map((p) => ({ ...inPicture(p), color: "#b3813f" })),
    },
    {
      name: "garland",
      size,
      line: [...along(8, 0), { x: bows * wide, y: 0 }].map(inPicture),
      thick,
    },
  );
  const lit = lamps
    .map((p) => ({ x: start + p.x * metre, y: y + p.y * metre }))
    .map(fairyLight(evening, 1.15 * metre));
  const knots = Array.from({ length: bows + 1 }, (_, i) =>
    bow(evening, { x: start + i * wide * metre, y }, 0.11 * metre),
  );
  return needles + (strength > 0 ? lit.join("") : "") + knots.join("");
}

/** A wreath on the closed door. */
function wreath(evening: Evening, { room, scale, white }: Stand): string {
  const { metre, door, foot } = room;
  const { wide, thick, high } = SIZE.wreath;
  const x = (door.from + door.to) / 2;
  const y = foot - high * metre;
  const [half, r] = [0.6 * wide, (wide - thick) / 2];
  /** A share of the way around, from its top. */
  const around = (share: number, reach: number): Point => ({
    x: Math.sin(share * 2 * Math.PI) * reach,
    y: -Math.cos(share * 2 * Math.PI) * reach,
  });
  const line = Array.from({ length: 25 }, (_, i) => {
    const p = around(i / 24, r);
    return { x: p.x + half, y: p.y + half };
  });
  const needles = drawRope(
    evening,
    {
      ...{ x: x - half * metre, y: y - half * metre, metre, scale, white },
      // It has none of its own, but the light of the tree reaches it.
      lamps: line.slice(1).map((p) => ({ ...p, color: "#3f2d1c" })),
    },
    { name: "wreath", size: [2 * half, 2 * half], line, thick, pale: 1.55 },
  );
  const berries = Array.from({ length: 8 }, (_, i) => {
    const p = around((i + 0.5) / 8, r * (i % 2 ? 1.08 : 0.94));
    return `<circle cx="${n(x + p.x * metre)}" cy="${n(y + p.y * metre)}" r="${n(0.034 * metre)}" fill="${tone(evening, i % 3 ? RED : GOLD, y, { warm: 0.6 })}"/>`;
  });
  return (
    needles +
    berries.join("") +
    bow(evening, { x, y: y + r * metre }, 0.13 * metre)
  );
}

/** The one fir of a wood that can be seen best, with warm lights on it. */
function farFir(evening: Evening): string {
  const { spots, k, horizon } = evening;
  const firs = spots.trees.filter(({ kind }) => kind === "fir");
  // Neither at the side nor behind the house next door.
  const [from, to] = spots.near?.isFlipped ? [400, 870] : [130, 600];
  const costs = firs.flatMap((fir, i) => {
    const tall = fir.foot - fir.top;
    if (tall < 22 * k || tall > 52 * k || fir.foot > horizon + 56 * k)
      return [];
    if (fir.x < from || fir.x > to) return [];
    // Later ones stand before it.
    let hidden = 0;
    for (const { x, wide, top } of firs.slice(i + 1)) {
      const near = 1 - Math.abs(x - fir.x) / (0.5 * (fir.wide + wide));
      if (near > 0) hidden += near * Math.max(0, fir.foot - top);
    }
    const aside = Math.abs(fir.x - (from + to) / 2) / 1500;
    const cost = hidden / tall + Math.abs(tall / k - 36) / 40 + aside;
    return cost < 1.2 ? [{ fir, cost }] : [];
  });
  const [best] = costs.sort((a, b) => a.cost - b.cost);
  if (!best) return "";
  const { x, top, foot, wide, air } = best.fir;
  const count = 15;
  return Array.from({ length: count }, (_, i) => {
    const t = ((i + 0.35) / count) ** 0.72;
    const at = {
      x: x + Math.sin(i * 2.25) * wide * 0.42 * t,
      y: top + 1 + t * 0.8 * (foot - top),
    };
    return light(evening, at, {
      color: FAIRY,
      wide: 0.95,
      glow: 4.4,
      far: air,
    });
  }).join("");
}
