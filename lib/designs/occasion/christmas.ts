import { hash } from "../land/canvas";
import type { NearPlace } from "../land/near";
import { type Roof, roof, spotOn } from "../land/roof";
import { mix, n } from "../svg";
import { drawFir, type Lamp, reachAt } from "./fir";
import { type Evening, glowOf, light } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { fairyLight, poolOf } from "./rooftop";
import { isFree, type Point } from "./room";
import type { Festive } from "./scene";

/** How big all of it is, in metres. */
const SIZE = {
  /** The tree with its tub, and smaller ones for where that has no room. */
  tree: { tall: [2.9, 2.6, 2.3, 2.05], wide: 0.56, across: 3.2, back: 4.45 },
  tub: { wide: 0.5, tall: 0.34 },
  bauble: 0.13,
  /** A small lamp, and from one to the next. */
  lamp: { wide: 0.082, gap: 0.175 },
  peak: 0.17,
  wreath: { wide: 0.6, high: 1.42 },
  garland: { bows: 4, deep: 0.17, thick: 0.13, gap: 0.24 },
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

/** What is matt, in the light of the hour and after dark in that of the tree. */
function tone(
  evening: Evening,
  color: string,
  y: number,
  { lit = lightOn(evening, 0), warm = 0.6 } = {},
): string {
  const plain = paint(evening, color, y, { lit, open: 1.12 });
  return mix(plain, mix(color, "#c06a2c", 0.22), warm * evening.strength);
}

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

function drawAll(evening: Evening, near: Stand): string {
  const { isRaining, strength } = evening;
  const { room, white, scale } = near;
  const spot = placeTree(evening, near);
  const { x, foot, metre } = spot;
  const high = spot.tall - SIZE.tub.tall;
  const wide = SIZE.tree.wide * spot.tall;
  const crown = { high, wide };
  const lamps = lampsOn(crown);
  const low = foot - SIZE.tub.tall * metre;
  const top = low - high * metre;
  const fir = drawFir(evening, {
    ...{ x, foot: low, metre, scale, white, lamps },
    tall: high,
    wide,
  });
  const at = (p: Point) => ({ x: x + p.x * metre, y: top + p.y * metre });
  // The tree itself hides the sky behind its lamps.
  const onTree: Evening = {
    ...evening,
    spots: { ...evening.spots, isSolid: () => true },
  };
  const { haze, uid } = evening;
  const bulbs = lamps.map((lamp, i) => {
    const { x, y } = at(lamp);
    const r = SIZE.lamp.wide * 1.75 * (1 + 0.25 * haze) * metre;
    const seen = strength * (0.84 + 0.16 * hash(i, 4, 9));
    return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="url(#${uid}${lamp.name})" fill-opacity="${n(seen)}"/>`;
  });
  const clip = `<clipPath id="${evening.uid}plaster"><path d="M${n(room.from)} ${n(room.top)}H${n(room.to)}V${n(room.foot)}H${n(room.from)}Z"/></clipPath>`;
  return [
    clip,
    strength > 0 ? shine(evening, near, at) : "",
    shadowOn(evening, spot, fir.outline),
    garland(evening, near),
    wreath(evening, near),
    under(evening, spot),
    tub(evening, spot, white),
    fir.tree,
    ribbons(evening, crown, at, metre),
    baubles(crown, at, metre, evening.uid),
    ...(strength > 0 ? bulbs : []),
    peak(onTree, { x, y: top }, metre),
    isRaining ? "" : presents(evening, spot, white),
  ].join("");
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

/** The light of the tree on the wall, the floor, and the front of the house. */
function shine({ uid, strength }: Evening, near: Stand, at: At): string {
  const { room, floor, from, to, foot, metre } = near;
  const { x, y } = at({ x: 0, y: 1.5 });
  const [farLeft, farRight, right, left] = floor.map(
    ([x, y]) => `${n(x)} ${n(y)}`,
  );
  // The room stands on the floor, and has light of its own.
  const back = spotOn(near, 2.1, 7.6);
  const hole = `M${n(room.side)} ${n(floor[0][1])}H${n(room.to)}V${n(room.foot)}H${n(room.from)}L${n(room.side)} ${n(back.foot)}Z`;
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
  return (
    clip("floor", `M${farLeft}L${farRight}L${right}L${left}Z${hole}`) +
    clip(
      "front",
      `M${n(from)} ${n(foot)}H${n(to)}V${n(foot + 3 * metre)}H${n(from)}Z`,
    ) +
    oval("floor", foot, [5.6, 1.7], 1) +
    oval("front", foot, [5.4, 2], 1) +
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

/** Its shadow on that wall by day, on the side without the Sun. */
function shadowOn(evening: Evening, { metre }: Spot, outline: string): string {
  const { uid, strength } = evening;
  const aside = castOf(evening) * 0.85 * metre;
  return `<g clip-path="url(#${uid}plaster)"><path transform="translate(${n(aside)} ${n(0.2 * metre)})" d="${outline}" fill="#22303c" fill-opacity="${n(0.19 * (1 - strength))}"/></g>`;
}

/** Where it and the presents touch the floor. */
const under = (_: Evening, { x, foot, metre }: Spot) =>
  `<ellipse cx="${n(x)}" cy="${n(foot)}" rx="${n(1.05 * metre)}" ry="${n(0.06 * metre)}" fill="#0b1418" fill-opacity=".34"/>`;

/** A wooden tub with two hoops. */
function tub(evening: Evening, { x, foot, metre }: Spot, white: number) {
  const { wide, tall } = SIZE.tub;
  const [half, top] = [(wide / 2) * metre, foot - tall * metre];
  const wood = tone(evening, "#a9713f", foot);
  const hoop = (share: number) =>
    `<path d="M${n(x - half * (0.84 + 0.16 * share))} ${n(foot - tall * share * metre)}H${n(x + half * (0.84 + 0.16 * share))}" stroke="${tone(evening, "#5b4636", foot)}" stroke-width="${n(0.035 * metre)}"/>`;
  const stem = `<path d="M${n(x)} ${n(top - 0.25 * metre)}V${n(top + 1)}" stroke="${tone(evening, "#6a4c36", top)}" stroke-width="${n(0.1 * metre)}"/>`;
  const snow =
    white > 0
      ? `<path d="M${n(x - half)} ${n(top)}H${n(x + half)}" stroke="${tone(evening, "#eef3fa", top)}" stroke-width="${n(0.06 * metre)}" stroke-linecap="round"/>`
      : "";
  return `${stem}<path d="M${n(x - half)} ${n(top)}H${n(x + half)}L${n(x + half * 0.84)} ${n(foot)}H${n(x - half * 0.84)}Z" fill="${wood}"/>${hoop(0.24)}${hoop(0.76)}${snow}`;
}

/** From the trunk, how far before it, across and up in metres. */
const PRESENTS = [
  { at: -0.86, wide: 0.42, tall: 0.5, paper: "#2f6f8f", ribbon: PEARL },
  { at: 0.84, wide: 0.46, tall: 0.36, paper: "#2f7a58", ribbon: GOLD },
  { at: -0.45, wide: 0.52, tall: 0.34, paper: RED, ribbon: GOLD },
  { at: 0.44, wide: 0.4, tall: 0.5, paper: GOLD, ribbon: RED },
  { at: 0.02, wide: 0.36, tall: 0.26, paper: PEARL, ribbon: RED },
];

/** Presents around its foot, each with a ribbon and a bow. */
function presents(evening: Evening, { x, foot, metre }: Spot, white: number) {
  const { lamp } = evening.spots;
  return PRESENTS.map(({ at, wide, tall, paper, ribbon }) => {
    const [w, h] = [wide * metre, tall * metre];
    const [left, top] = [x + at * metre - w / 2, foot + 0.02 * metre - h];
    const middle = left + w / 2;
    const box = (x0: number, y0: number, x1: number, y1: number, c: string) =>
      `<path d="M${n(x0)} ${n(y0)}H${n(x1)}V${n(y1)}H${n(x0)}Z" fill="${c}"/>`;
    const face = tone(evening, paper, top);
    const lid = tone(evening, mix(paper, "#ffffff", 0.3), top, {
      lit: lightOn(evening, 0) + 0.4 * lamp.up,
    });
    const band = tone(evening, ribbon, top);
    const thin = 0.036 * metre;
    // The side without the Sun is a little darker.
    const shade =
      lamp.right > 0 ? [left, left + 0.26 * w] : [left + 0.74 * w, left + w];
    const loop = (way: number) =>
      `<path d="M${n(middle)} ${n(top)}q${n(way * 0.05 * metre)} ${n(-0.15 * metre)} ${n(way * 0.13 * metre)} ${n(-0.09 * metre)}q${n(way * 0.02 * metre)} ${n(0.07 * metre)} ${n(-way * 0.13 * metre)} ${n(0.09 * metre)}Z" fill="${band}"/>`;
    const snow =
      white > 0
        ? `<path d="M${n(left + 1)} ${n(top)}H${n(left + w - 1)}" stroke="${tone(evening, "#eef3fa", top)}" stroke-width="${n(0.055 * metre)}" stroke-linecap="round"/>`
        : "";
    return (
      box(left, top, left + w, top + h, face) +
      `<path d="M${n(shade[0])} ${n(top)}H${n(shade[1])}V${n(top + h)}H${n(shade[0])}Z" fill="#10141c" fill-opacity=".13"/>` +
      box(left, top, left + w, top + 0.045 * metre, lid) +
      box(middle - thin, top, middle + thin, top + h, band) +
      box(left, top + 0.45 * h, left + w, top + 0.45 * h + 1.6 * thin, band) +
      snow +
      loop(-1) +
      loop(1)
    );
  }).join("");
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
function garland(evening: Evening, { room }: Stand): string {
  const { strength } = evening;
  const { bows, deep, thick, gap } = SIZE.garland;
  const { metre } = room;
  const y = room.top + 0.07 * metre;
  const wide = (room.to - room.from - 0.1 * metre) / bows;
  const start = room.from + 0.05 * metre;
  const line = Array.from(
    { length: bows },
    (_, i) =>
      `M${n(start + i * wide)} ${n(y)}q${n(wide / 2)} ${n(2 * deep * metre)} ${n(wide)} 0`,
  ).join("");
  const rope = (color: string, share: number, dash = "") =>
    `<path d="${line}" fill="none" stroke="${tone(evening, color, y, { warm: 0.3 })}" stroke-width="${n(share * thick * metre)}"${dash && ` stroke-dasharray="${dash}"`}/>`;
  const each = Math.round((wide / metre) * (1 / gap));
  const lamps = Array.from({ length: bows * each }, (_, i): Point => {
    const t = ((i % each) + 0.5) / each;
    return {
      x: start + (Math.floor(i / each) + t) * wide,
      y: y + deep * 4 * t * (1 - t) * metre,
    };
  });
  const knots = Array.from({ length: bows + 1 }, (_, i) =>
    bow(evening, { x: start + i * wide, y }, 0.11 * metre),
  );
  return (
    rope("#24573a", 0.8) +
    rope("#2a6440", 1.3, ".6 1.1 .8 1.7 .5 .9") +
    rope("#3f8450", 0.95, ".9 .7 1.3 1.1 .6 1.5") +
    rope("#76ac62", 0.6, ".6 2.3 .7 1.6 .5 2.9") +
    (strength > 0
      ? lamps.map(fairyLight(evening, 1.15 * metre)).join("")
      : "") +
    knots.join("")
  );
}

/** A wreath on the closed door. */
function wreath(evening: Evening, { room }: Stand): string {
  const { metre, door, foot } = room;
  const x = (door.from + door.to) / 2;
  const y = foot - SIZE.wreath.high * metre;
  const r = (SIZE.wreath.wide / 2) * metre * 0.76;
  const ring = (color: string, wide: number, dash = "") =>
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="none" stroke="${tone(evening, color, y, { warm: 0.45 })}" stroke-width="${n(wide * metre)}"${dash && ` stroke-dasharray="${dash}"`}/>`;
  const berries = Array.from({ length: 7 }, (_, i) => {
    const turn = (i / 7) * 2 * Math.PI + 0.45;
    return `<circle cx="${n(x + Math.sin(turn) * r)}" cy="${n(y - Math.cos(turn) * r)}" r="${n(0.034 * metre)}" fill="${tone(evening, i % 2 ? GOLD : RED, y, { warm: 0.6 })}"/>`;
  });
  return (
    ring("#2f7046", 0.13) +
    ring("#3d8152", 0.21, ".7 1 .9 1.5 .5 .8") +
    ring("#6fb06d", 0.14, ".9 1 1.2 1.6 .6 1.1") +
    berries.join("") +
    bow(evening, { x, y: y + r }, 0.13 * metre)
  );
}
