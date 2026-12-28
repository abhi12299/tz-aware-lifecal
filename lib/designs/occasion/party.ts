import { hash } from "../land/canvas";
import type { Roof } from "../land/roof";
import { mix, n } from "../svg";
import { type Evening, isSeen, light, stringColor } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree, type Point } from "./room";
import { METRES } from "./sizes";

/** Plain paper in the colours that such things are sold in. */
const PAPERS = [
  "#cf3f34",
  "#eaa92a",
  "#1f8f8a",
  "#d9622b",
  "#b83f7c",
  "#3a6fb8",
];
/** Small bulbs that all have one colour. */
const FAIRY = "#ffdc9a";

/** Along a string that hangs between two places, after a share of its way. */
function hang(from: Point, to: Point, sag: number, t: number): Point {
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t + sag * 4 * t * (1 - t),
  };
}

/** The line of such a string. */
const line = (from: Point, to: Point, sag: number, look: string) =>
  `<path d="M${n(from.x)} ${n(from.y)}Q${n((from.x + to.x) / 2)} ${n((from.y + to.y) / 2 + 2 * sag)} ${n(to.x)} ${n(to.y)}" fill="none" ${look}/>`;

/** The string over the roof, between two poles on its kerb. */
function rig(evening: Evening, { from, foot, metre, room }: Roof) {
  const { strength, taken } = evening;
  const y = foot - METRES.pole.tall * metre;
  const a = { x: from + 0.95 * metre, y };
  // The second pole keeps clear of all that is low in the sky there. Without
  // room for one the string ends at the wall.
  const isOpen = (x: number) =>
    Array.from({ length: 12 }, (_, i) => i / 11).every(
      (t) =>
        isFree(taken, { x, y: y + (foot - y) * t }, 4, 5) &&
        isFree(taken, { x: room.to + (x - room.to) * t, y: y + 8 }, 14, 16),
    );
  const end = [958, 940, 922, 904].find(isOpen);
  const b = end
    ? { x: end, y }
    : { x: room.to - 0.06 * metre, y: room.top + 0.34 * metre };
  const sag = METRES.sag * (b.x - a.x);
  const wide = METRES.pole.wide * metre;
  const tone = (color: string, at: number) =>
    mix(paint(evening, color, at), "#a08a6c", 0.3 * strength);
  const pole = (end ? [a, b] : [a])
    .map(
      ({ x }) =>
        `<path d="M${n(x - 1.6 * wide)} ${n(foot + 0.02 * metre)}h${n(3.2 * wide)}" stroke="${tone("#3b3a3c", foot)}" stroke-width="${n(0.09 * metre)}"/>` +
        `<path d="M${n(x)} ${n(y - 0.12 * metre)}V${n(foot)}" stroke="${tone("#a58a62", y + 14)}" stroke-width="${n(wide)}" stroke-linecap="round"/>`,
    )
    .join("");
  const cord = mix(paint(evening, "#4b4238", y), "#6f6a72", 0.4 * strength);
  const string = line(
    a,
    b,
    sag,
    `stroke="${cord}" stroke-width="${n(0.03 * metre)}"`,
  );
  return {
    at: (t: number) => hang(a, b, sag, t),
    long: b.x - a.x,
    pole,
    string,
  };
}

/** Paper flags on the string. After dark the bulbs above them light them. */
function flags(
  evening: Evening,
  { metre, room }: Roof,
  { at, long }: Pick<ReturnType<typeof rig>, "at" | "long">,
): string {
  const { seed, strength } = evening;
  const { wide, tall, gap } = METRES.flag;
  const count = Math.floor(long / (gap * metre));
  const half = (wide / 2) * metre;
  const aside = castOf(evening) * 0.7 * metre;
  return Array.from({ length: count }, (_, i) => {
    const { x, y } = at((i + 0.5) / count);
    const pick = hash(i, 5, seed);
    // A light wind lifts them, and turns some of them from the light.
    const tip = x + half * (0.15 + 0.7 * pick);
    const end = y + tall * metre * (0.92 + 0.12 * pick);
    const flag = (dx: number, dy: number, look: string) =>
      `<path d="M${n(x - half + dx)} ${n(y + dy)}H${n(x + half + dx)}L${n(tip + dx)} ${n(end + dy)}Z" ${look}/>`;
    const paper = PAPERS[i % PAPERS.length];
    const lit = lightOn(evening, 0) * (0.75 + 0.5 * pick);
    const fill = mix(
      paint(evening, paper, y, { lit }),
      mix(paper, "#2b1c22", 0.34),
      strength,
    );
    const face = flag(0, 0, `fill="${fill}"`);
    const shade = x + aside;
    if (shade - half < room.from || shade + half > room.to) return face;
    const dark = `fill="#22303c" fill-opacity="${n(0.15 * (1 - 0.6 * strength))}"`;
    return flag(aside, 0.4 * metre, dark) + face;
  }).join("");
}

/** The places of what hangs in bows along the kerb, on the wall below it. */
function bows({ from, to, foot, metre, words }: Roof, gap: number): Point[] {
  const { wide, deep } = METRES.bow;
  // The plant at the corner has the first metre. Where words reach as far, the
  // first whole bow comes after them.
  const isBeside = words && foot + (0.24 + deep) * metre > words.top;
  const start = Math.max(from + 1.05 * metre, isBeside ? words.right + 18 : 0);
  const count = Math.ceil((to - start) / (wide * metre));
  const each = Math.round((wide * 1.12) / gap);
  return Array.from({ length: count * each }, (_, i) => {
    const x = start + (Math.floor(i / each) + (i % each) / each) * wide * metre;
    const t = (i % each) / each;
    return { x, y: foot + (0.16 + deep * 4 * t * (1 - t)) * metre };
  }).filter(({ x }) => x < 1004);
}

/** New Year by day: flags on the string, and a paper chain. */
export function drawPaper(evening: Evening, roof: Roof): string {
  const { metre } = roof;
  const { pole, string, ...rest } = rig(evening, roof);
  const { wide, tall } = METRES.link;
  const chain = bows(roof, wide * 0.8).map(({ x, y }, i) => {
    // It hangs before a wall in the shade, so it has to be paler than that.
    const paper = mix(PAPERS[(i * 5) % PAPERS.length], "#ffffff", 0.28);
    const color = paint(evening, paper, y, { open: 1.2 });
    const flat = i % 2 === 0;
    const [rx, ry] = flat ? [wide / 2, tall / 2] : [wide * 0.26, tall * 0.56];
    return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx * metre)}" ry="${n(ry * metre)}" fill="none" stroke="${color}" stroke-width="${n(0.05 * metre)}"/>`;
  });
  return string + flags(evening, roof, rest) + pole + chain.join("");
}

/** One soft oval of warm light on something that is there already. */
const pool = (
  { uid, strength }: Evening,
  [cx, cy]: [x: number, y: number],
  [rx, ry]: [across: number, up: number],
  share: number,
  clip = "",
) =>
  `<ellipse ${clip && `clip-path="url(#${uid}${clip})" `}cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}pool)" fill-opacity="${n(share * strength)}"/>`;

/** New Year after dark: bulbs on every edge, and the warm light they give. */
export function drawBulbs(evening: Evening, roof: Roof): string {
  const { seed, uid } = evening;
  const { from, to, foot, metre, room, floor } = roof;
  const { pole, string, ...rest } = rig(evening, roof);
  const { gap, wide } = METRES.bulb;
  const count = Math.floor(rest.long / (gap * metre));
  const bulbs = Array.from({ length: count }, (_, i) => {
    const { x, y } = rest.at((i + 0.5) / count);
    return light(
      evening,
      { x, y: y + 0.05 * metre },
      {
        color: stringColor(i),
        wide: wide * metre * 0.72,
        glow: 0.5 * metre,
        dim: 0.9 + 0.1 * hash(i, 4, seed),
      },
    );
  });
  const fairy = (p: Point, i: number) =>
    light(evening, p, {
      color: FAIRY,
      wide: METRES.fairy.wide * metre * 0.54,
      // In haze their glows would run into one bright line.
      glow: (0.14 * metre) / (1 + 0.9 * evening.haze),
      dim: (0.82 + 0.18 * hash(i, 6, seed)) * (1 - 0.35 * evening.haze),
    });
  const step = METRES.fairy.gap * room.metre;
  const across = Math.round((room.to - room.from) / step);
  const down = Math.floor((room.foot - room.top) / step);
  const edges = [
    ...Array.from({ length: across + 1 }, (_, i) => ({
      x: room.from + ((room.to - room.from) * i) / across,
      y: room.top - 0.07 * room.metre,
    })),
    ...[room.from, room.to].flatMap((x) =>
      Array.from({ length: down }, (_, i) => ({
        x,
        y: room.top + (i + 0.8) * step,
      })),
    ),
  ];
  const middle = (room.from + room.to) / 2;
  const half = (room.to - room.from) / 2;
  const outline = (id: string, corners: [number, number][]) =>
    `<clipPath id="${uid}${id}"><path d="M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z"/></clipPath>`;
  const wall = [
    outline("wall", [
      [room.from, room.top],
      [room.to, room.top],
      [room.to, room.foot],
      [room.from, room.foot],
    ]),
    pool(
      evening,
      [middle, room.top + 0.6 * metre],
      [half * 1.9, 1.9 * metre],
      1,
      "wall",
    ),
    pool(
      evening,
      [middle, room.top + 0.4 * metre],
      [half * 1.7, metre],
      0.8,
      "wall",
    ),
  ];
  return (
    outline("floor", floor) +
    outline("front", [
      [from, foot],
      [to, foot],
      [to, foot + 3 * metre],
      [from, foot + 3 * metre],
    ]) +
    pool(evening, [middle + 40, foot], [330, 1.7 * metre], 1.25, "floor") +
    pool(evening, [middle + 10, foot], [430, 2.3 * metre], 1.25, "front") +
    kerbs(evening, roof) +
    wall.join("") +
    doorway(evening, roof) +
    edges.map(fairy).join("") +
    string +
    flags(evening, roof, rest) +
    pole +
    bulbs.join("") +
    bows(roof, 0.19).map(fairy).join("")
  );
}

/** The kerb around the roof in the light of the bulbs, which shows its shape. */
function kerbs({ strength }: Evening, { floor, metre, room }: Roof): string {
  const [farLeft, farRight, right, left] = floor.map(
    ([x, y]) => `${n(x)} ${n(y)}`,
  );
  // The room hides a part of the one at the back.
  const back = `${farLeft}H${n(room.side)}M${n(room.to)} ${n(floor[1][1])}L${farRight}`;
  const edge = (d: string, wide: number, share: number) =>
    `<path d="${d}" fill="none" stroke="#e9b98a" stroke-width="${n(wide * metre)}" stroke-opacity="${n(share * strength)}"/>`;
  return (
    edge(`M${left}L${back}`, 0.09, 0.3) + edge(`M${left}L${right}`, 0.15, 0.62)
  );
}

/** The door is open, and there is a party inside. */
function doorway(evening: Evening, roof: Roof): string {
  const { room } = roof;
  const { strength } = evening;
  const { door, foot, metre } = room;
  const [wide, tall] = [door.to - door.from, foot - door.top];
  const box = (color: string, share: number, inset = 0) =>
    `<path d="M${n(door.from + inset)} ${n(door.top + inset)}H${n(door.to - inset)}V${n(foot)}H${n(door.from + inset)}Z" fill="${color}" fill-opacity="${n(share * strength)}"/>`;
  // On the floor before it, as far as the kerb, lies the light that comes out.
  const end = Math.min(foot + 0.36 * metre, roof.foot - 0.08 * roof.metre);
  const spill = `<path d="M${n(door.from)} ${n(foot)}H${n(door.to)}L${n(door.to + 0.3 * wide)} ${n(end)}H${n(door.from - 0.3 * wide)}Z" fill="#ffd08c" fill-opacity="${n(0.34 * strength)}"/>`;
  return box("#e39a4e", 0.92) + box("#ffd590", 0.75, 0.06 * tall) + spill;
}

/** Warm light where it falls on something. */
export const poolOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}pool"><stop offset="0" stop-color="#ffc583" stop-opacity=".5"/><stop offset=".5" stop-color="#ffb870" stop-opacity=".22"/><stop offset="1" stop-color="#ffb870" stop-opacity="0"/></radialGradient>`;

/** Whether the roof next to ours stands before a point of the land. */
function isBehind({ from, foot, room, isFlipped }: Roof, { x, y }: Point) {
  const at = isFlipped ? 1000 - x : x;
  return (
    (at > from - 34 && y > foot - 34) ||
    (at > room.from - 30 && at < room.to + 12 && y > room.top - 14)
  );
}

/** Rows of small bulbs on a few of the other roofs, each in one colour. */
export function drawRoofLines(evening: Evening): string {
  const { spots, seed, k } = evening;
  const { houses, roof, landmark, clear } = spots;
  const colors = [FAIRY, "#ff9a8a", "#9fd0ff", FAIRY, "#a6e6b0", "#ffc2ec"];
  const rows = houses
    .map((house, i) => ({ house, i, pick: hash(i, 9, seed + 62) }))
    .filter(
      ({ house: { left, right, isFlat, air } }) =>
        isFlat && air < 0.62 && right - left > 9 && left > 4 && right < 996,
    )
    .sort((a, b) => a.pick - b.pick);
  const lit: { x: number; row: string }[] = [];
  for (const { house, i } of rows) {
    if (lit.length === 7) break;
    const { left, right, top, air } = house;
    const middle = (left + right) / 2;
    if (lit.some(({ x }) => Math.abs(x - middle) < 58)) continue;
    const count = Math.max(3, Math.round((right - left) / 5.4));
    const points = Array.from(
      { length: count },
      (_, j): Point => ({
        x: left + 1 + ((right - left - 2) * j) / (count - 1),
        y: top + 1.2 * k,
      }),
    );
    const isOpen = points.every(
      (p) =>
        isSeen(houses, i, p) &&
        // Trees and tracks before the houses reach up to there.
        p.y < clear &&
        !(roof && isBehind(roof, p)) &&
        !(landmark && p.x > landmark.from - 4 && p.x < landmark.to + 4),
    );
    if (!isOpen) continue;
    const color = colors[lit.length % colors.length];
    const look = { color, wide: 0.85, glow: 4.4, far: air };
    lit.push({
      x: middle,
      row: points.map((p) => light(evening, p, look)).join(""),
    });
  }
  return lit.map(({ row }) => row).join("");
}
