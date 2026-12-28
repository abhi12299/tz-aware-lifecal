import { hash } from "../land/canvas";
import { type Part, type Porch, porch } from "../land/porch";
import { mix, n } from "../svg";
import { drawLantern, type LanternKind, lanternDefs } from "./lantern";
import type { Evening } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import type { Point } from "./room";
import type { Festive } from "./scene";

/** Sizes in metres. */
const SIZE = {
  /** Firecrackers on a string: the string, and one of them. */
  crackers: { long: 0.98, each: 0.085, thick: 0.03, gap: 0.052 },
  /** A mandarin tree in its pot, and one fruit. */
  tree: { tall: 1.36, wide: 0.64, pot: 0.42, fruit: 0.07 },
};

/** Red silk over a round frame, a little flat, with golden caps. */
const RED_SILK: LanternKind = {
  id: "silk",
  wide: 0.56,
  tall: 0.43,
  full: 0.24,
  cord: 0.1,
  tassel: 0.34,
  skin: "#d3261f",
  heart: "#ffc873",
  glow: "#f0402a",
  edge: "#b01218",
  trim: "#e8b23e",
  thread: "#cf2a20",
};

/** Lunar New Year: red lanterns on the porch next door. */
export const lunar: Festive = {
  place: () => porch,
  isLate: true,
  draw(scene) {
    const { evening, isDay, isEve, minute } = scene;
    // The porch is there from noon of the day before, so its lanterns are too.
    return [
      scene.fireworks(fireworksAt(minute, isDay, isEve), RED_AND_GOLD),
      {
        defs: lanternDefs(evening, RED_SILK) + washOf(evening),
        ...scene.onNear(porch, drawPorch),
      },
    ];
  },
};

/** The colours of its fireworks. */
const RED_AND_GOLD = ["#ff7d70", "#ffc873"];

/** Most of them go up as the year begins. */
function fireworksAt(minute: number, isDay: boolean, isEve: boolean): number {
  if (isEve && minute >= 23 * 60 + 50) return 6;
  if (isDay && minute < 60) return 6;
  if (isDay && minute < 120) return 4;
  return minute >= 18 * 60 ? 4 : 0;
}

const boxPath = ({ from, to, top, foot }: Part) =>
  `M${n(from)} ${n(top)}H${n(to)}V${n(foot)}H${n(from)}Z`;

/** All that people have put out there, by day and after dark. */
function drawPorch(evening: Evening, near: Porch): string {
  const { uid, strength, seed } = evening;
  const { beam, posts, rail, bars, gaps, metre } = near;
  const [first, last] = posts;
  const inside = { from: first.to, to: last.from };
  const wide = inside.to - inside.from;
  // Three lanterns, and the firecrackers next to the right post.
  const step = (wide - 0.22 * metre) / 3;
  const lanterns = [0, 1, 2].map(
    (i): Point => ({ x: inside.from + (i + 0.5) * step, y: beam.foot }),
  );
  // What is behind the rail is only seen between its bars.
  const clip = (id: string, parts: Part[]) =>
    `<clipPath id="${uid}${id}"><path d="${parts.map(boxPath).join("")}"/></clipPath>`;
  const clips =
    clip("gaps", gaps) +
    (strength > 0 ? clip("wood", [beam, ...posts, rail, ...bars]) : "");
  const sway = 0.03 + 0.05 * hash(3, 1, seed);
  const back =
    drawShadows(evening, near, lanterns) +
    (strength > 0 ? drawWarmth(evening, near, lanterns) : "") +
    drawTree(evening, near, inside.from + 0.44 * metre);
  return (
    clips +
    `<g clip-path="url(#${uid}gaps)">${back}</g>` +
    (strength > 0 ? drawWoodlight(evening, near, lanterns) : "") +
    drawCrackers(evening, { x: inside.to - 0.2 * metre, y: beam.foot }, metre) +
    lanterns
      .map((p, i) =>
        drawLantern(evening, p, metre, RED_SILK, sway * (0.8 + 0.2 * i)),
      )
      .join("")
  );
}

/** By day each lantern throws a soft shadow on the wall behind it. */
function drawShadows(evening: Evening, near: Porch, lanterns: Point[]) {
  const { strength, spots, horizon } = evening;
  if (strength >= 1) return "";
  const { wall } = near;
  const { metre } = wall;
  const share = metre / near.metre;
  const aside = castOf(evening) * 0.8 * metre;
  const down = (0.12 + 0.3 * Math.max(0, spots.lamp.up)) * metre;
  const { cord, tall, wide, tassel } = RED_SILK;
  return lanterns
    .map(({ x, y }) => {
      const at = 500 + (x - 500) * share + aside;
      const top = horizon + (y - horizon) * share + down + cord * metre;
      const middle = top + (0.05 + tall / 2) * metre;
      const end = middle + (tall / 2 + 0.08) * metre;
      return (
        `<g fill="#3a3340" fill-opacity="${n(0.13 * (1 - strength))}"><ellipse cx="${n(at)}" cy="${n(middle)}" rx="${n((wide / 2) * metre)}" ry="${n((tall / 2) * metre)}"/>` +
        `<path d="M${n(at - 0.02 * metre)} ${n(end)}h${n(0.04 * metre)}l${n(0.05 * metre)} ${n(0.8 * tassel * metre)}h${n(-0.1 * metre)}Z"/></g>`
      );
    })
    .join("");
}

/** Light of the lanterns where it falls on something. */
const washOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}wash"><stop offset="0" stop-color="#ff9a5e" stop-opacity=".78"/><stop offset=".4" stop-color="#f8703f" stop-opacity=".4"/><stop offset="1" stop-color="#e0502e" stop-opacity="0"/></radialGradient>`;

/** After dark the wall and the floor are lit, and there is light inside. */
function drawWarmth(evening: Evening, near: Porch, lanterns: Point[]) {
  const { uid, strength, horizon } = evening;
  const { wall, panes, floor } = near;
  const { metre } = wall;
  const share = metre / near.metre;
  const all = { ...wall, foot: floor };
  const base = `<path d="${boxPath(all)}" fill="#b4532f" fill-opacity="${n(0.34 * strength)}"/>`;
  // Seen from here it is a little to the side, but it has to belong to them.
  const pools = lanterns.map(({ x, y }) => {
    const at = horizon + (y - horizon) * share + 0.42 * metre;
    return `<ellipse cx="${n(x)}" cy="${n(at)}" rx="${n(0.92 * metre)}" ry="${n(1.15 * metre)}" fill="url(#${uid}wash)" fill-opacity="${n(0.85 * strength)}"/>`;
  });
  const glass = `<path d="${panes.map(boxPath).join("")}" fill="#f9bb68" fill-opacity="${n(0.84 * strength)}"/>`;
  return base + pools.join("") + glass;
}

/** The light on the beam, the posts and the rail. */
function drawWoodlight(
  { uid, strength }: Evening,
  { beam, rail, metre }: Porch,
  lanterns: Point[],
) {
  const pools = lanterns.map(
    ({ x, y }) =>
      `<ellipse cx="${n(x)}" cy="${n(y + 0.3 * metre)}" rx="${n(0.7 * metre)}" ry="${n(1.05 * metre)}" fill="url(#${uid}wash)" fill-opacity="${n(0.62 * strength)}"/>`,
  );
  const edge = (y: number, from: number, to: number, share: number) =>
    `<path d="M${n(from)} ${n(y)}H${n(to)}" stroke="#ffb27c" stroke-width="${n(0.022 * metre)}" stroke-opacity="${n(share * strength)}"/>`;
  return (
    `<g clip-path="url(#${uid}wood)">${pools.join("")}</g>` +
    edge(beam.foot - 0.011 * metre, beam.from, beam.to, 0.55) +
    edge(rail.top + 0.011 * metre, rail.from, rail.to, 0.6)
  );
}

/** Red firecrackers, tied in pairs to a string that hangs from the beam. */
function drawCrackers(evening: Evening, { x, y }: Point, metre: number) {
  const { seed, strength } = evening;
  const { long, each, thick, gap } = SIZE.crackers;
  const tone = (color: string, way: number, at: number) =>
    mix(
      paint(evening, color, at, { lit: lightOn(evening, way) }),
      mix(color, "#3a0c10", 0.2),
      strength,
    );
  const count = Math.floor((long - 0.14) / gap);
  const parts = Array.from({ length: count * 2 }, (_, i) => {
    const way = i % 2 ? 1 : -1;
    const at = y + (0.1 + Math.floor(i / 2) * gap) * metre;
    const turn = 0.62 + 0.3 * hash(i, 8, seed);
    const [dx, dy] = [way * Math.cos(turn) * each, Math.sin(turn) * each];
    const [a, b] = [x + way * 0.008 * metre, at];
    const end = [a + dx * metre, b + dy * metre];
    const wide = n(thick * metre);
    const red = tone(i % 4 < 2 ? "#d8281f" : "#c01d1c", way, at);
    return (
      `<path d="M${n(a)} ${n(b)}L${n(end[0])} ${n(end[1])}" stroke="${red}" stroke-width="${wide}"/>` +
      `<path d="M${n(end[0])} ${n(end[1])}l${n(dx * 0.16 * metre)} ${n(dy * 0.16 * metre)}" stroke="${tone("#efbf52", way, at)}" stroke-width="${wide}"/>`
    );
  });
  const string = `<path d="M${n(x)} ${n(y)}V${n(y + long * metre)}" stroke="${tone("#e0a93c", 0, y)}" stroke-width="${n(0.016 * metre)}"/>`;
  const knot = `<circle cx="${n(x)}" cy="${n(y + 0.06 * metre)}" r="${n(0.034 * metre)}" fill="${tone("#efbf52", 0, y)}"/>`;
  return string + parts.join("") + knot;
}

/** A small mandarin tree full of fruit, in a pot on the floor. */
function drawTree(evening: Evening, near: Porch, x: number) {
  const { seed, strength, horizon } = evening;
  const { tall, wide, pot, fruit } = SIZE.tree;
  // It stands half way between the rail and the wall.
  const share = (1 + near.wall.metre / near.metre) / 2;
  const metre = near.metre * share;
  const at = 500 + (x - 500) * share;
  const foot = horizon + (near.floor - horizon) * share;
  const tone = (color: string, way: number, y: number, by = 1) =>
    mix(
      paint(evening, color, y, { lit: lightOn(evening, way) * by }),
      mix(mix(color, "#ff9a50", 0.2), "#2b1418", 0.2),
      strength,
    );
  const middle = foot - (tall - wide * 0.52) * metre;
  const [rx, ry] = [(wide / 2) * metre, 0.6 * wide * metre];
  const crown = Array.from({ length: 96 }, (_, i) => {
    const angle = 2 * Math.PI * hash(i, 1, seed + 5);
    const out = Math.sqrt(hash(i, 2, seed + 5));
    const [dx, dy] = [Math.cos(angle) * out, Math.sin(angle) * out];
    // It is widest a little below its middle.
    const lean = 0.95 + 0.12 * dy;
    const lit = 0.5 - 0.5 * dy - 0.25 * out + 0.5 * hash(i, 3, seed);
    return { x: at + dx * lean * rx, y: middle + dy * ry, way: dx, lit };
  }).sort((a, b) => a.lit - b.lit);
  const heart = `<ellipse cx="${n(at)}" cy="${n(middle)}" rx="${n(0.93 * rx)}" ry="${n(0.93 * ry)}" fill="${tone("#1d4024", 0, middle)}"/>`;
  const leaves = crown.map(({ x, y, way, lit }, i) => {
    const green = mix("#214a29", "#6d9c44", Math.min(1, Math.max(0, lit)));
    const long = (0.045 + 0.02 * hash(i, 4, seed)) * metre;
    const turn = Math.round(way * 60 + 50 * (hash(i, 5, seed) - 0.5));
    return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(0.55 * long)}" ry="${n(long)}" transform="rotate(${turn} ${n(x)} ${n(y)})" fill="${tone(green, Math.sign(way), y)}"/>`;
  });
  const fruits = Array.from({ length: 19 }, (_, i): Point => {
    const angle = i * 2.4;
    const out = Math.sqrt((i + 0.6) / 19) * 0.9;
    return {
      x: at + Math.cos(angle) * out * rx,
      y: middle + Math.sin(angle) * out * ry,
    };
  }).map(({ x, y }) => {
    const r = (fruit / 2) * metre;
    return (
      `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${tone("#ff8c1a", 0, y, 1.6)}"/>` +
      `<circle cx="${n(x - 0.28 * r)}" cy="${n(y - 0.32 * r)}" r="${n(0.42 * r)}" fill="${tone("#ffc25a", 0, y, 1.9)}"/>`
    );
  });
  const rim = foot - pot * metre;
  const half = 0.21 * metre;
  const stem = `<path d="M${n(at)} ${n(rim)}V${n(middle)}" stroke="${tone("#6d4a2e", 0, rim)}" stroke-width="${n(0.04 * metre)}"/>`;
  const vessel =
    `<path d="M${n(at - half)} ${n(rim)}H${n(at + half)}Q${n(at + 0.96 * half)} ${n(foot - 0.08 * metre)} ${n(at + 0.62 * half)} ${n(foot)}H${n(at - 0.62 * half)}Q${n(at - 0.96 * half)} ${n(foot - 0.08 * metre)} ${n(at - half)} ${n(rim)}Z" fill="${tone("#c9d3c6", 0, rim)}"/>` +
    `<path d="M${n(at - 1.08 * half)} ${n(rim)}H${n(at + 1.08 * half)}" stroke="${tone("#e9ece2", 0, rim)}" stroke-width="${n(0.045 * metre)}"/>`;
  const shade = `<ellipse cx="${n(at)}" cy="${n(foot)}" rx="${n(1.2 * half)}" ry="${n(0.04 * metre)}" fill="#120c14" fill-opacity=".4"/>`;
  return shade + stem + vessel + heart + leaves.join("") + fruits.join("");
}
