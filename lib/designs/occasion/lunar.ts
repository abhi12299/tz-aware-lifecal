import { hash } from "../land/canvas";
import { NEAR_SHADE } from "../land/near";
import { type Part, type Porch, porch } from "../land/porch";
import { ease } from "../noise";
import { mix, n } from "../svg";
import { drawLantern, type LanternKind, lanternDefs } from "./lantern";
import type { Evening } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import type { Point } from "./room";
import type { Festive, Scene } from "./scene";

/** Sizes in metres. */
const SIZE = {
  /** Firecrackers on a string: the string, and one of them. */
  crackers: { long: 0.98, each: 0.085, thick: 0.03, gap: 0.052 },
  /** A plant in its pot on a wooden stool. */
  stool: { tall: 0.42, wide: 0.46 },
  pot: { tall: 0.29, wide: 0.4 },
  /** A small mandarin tree without its pot, and one fruit. */
  tree: { tall: 0.66, wide: 0.64, fruit: 0.07 },
  /** The branch of a peach or an apricot tree, and one flower. */
  branch: { flower: 0.076 },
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
    const { evening, nearby, isDark } = scene;
    const plant = plantOf(scene);
    const lanterns = scene.onNear(porch, hangLanterns);
    // On a house that stands low they shine in the shade beside the words.
    const roof = evening.spots.near?.near.high.top ?? 0;
    const isLow = isDark && roof > evening.horizon - 100 * evening.k;
    return [
      scene.fireworks(fireworksAt(scene), RED_AND_GOLD),
      {
        defs: lanternDefs(nearby, RED_SILK) + washOf(evening),
        ...scene.onNear(porch, (evening, near) =>
          drawBehind(evening, near, plant),
        ),
      },
      isLow ? { over: lanterns.land } : lanterns,
    ];
  },
};

/** The colours of its fireworks. */
const RED_AND_GOLD = ["#ff7d70", "#ffc873"];

/** Most of them go up as the year begins, and a few on the evening after. */
function fireworksAt({ minute, isDay, isEve, isAfter }: Scene): number {
  if (isAfter) return minute >= 18 * 60 ? 2 : 0;
  if (isEve && minute >= 23 * 60 + 50) return 6;
  if (isDay && minute < 60) return 6;
  if (isDay && minute < 120) return 4;
  return minute >= 18 * 60 ? 4 : 0;
}

type Plant = "mandarin" | "peach" | "apricot";

/** Vietnam has blossom: pink peach in the north, yellow apricot in the south. */
function plantOf({ timezone, latitude }: Scene): Plant {
  if (!/^Asia\/(Ho_Chi_Minh|Saigon)$/.test(timezone)) return "mandarin";
  return latitude > 16.3 ? "peach" : "apricot";
}

const boxPath = ({ from, to, top, foot }: Part) =>
  `M${n(from)} ${n(top)}H${n(to)}V${n(foot)}H${n(from)}Z`;

/** Where the walls go into the shade below, and everything on them with them. */
const shadeOf = ({ horizon }: Evening) =>
  NEAR_SHADE.map((share) => (share / 0.665) * horizon);
const sunkAt = (evening: Evening, y: number) => {
  const [from, to] = shadeOf(evening);
  return ease(from, to, y);
};

/** A colour by day, and in the red light after dark. */
function toneOf(evening: Evening, dim: number) {
  const { strength, near } = evening;
  return (color: string, way: number, y: number, by = 1) => {
    const day = paint(evening, color, y, { lit: lightOn(evening, way) * by });
    const lit = mix(mix(color, "#ff9a50", 0.2), "#2b1418", dim);
    return mix(day, mix(lit, near, sunkAt(evening, y)), strength);
  };
}

/** Three lanterns next to each other, or two if long words need the room. */
function spotsOf({ beam, posts: [first, last], metre }: Porch) {
  const [from, to] = [first.to, last.from];
  const wide = to - from - 0.22 * metre;
  const count = Math.min(3, Math.floor(wide / (0.62 * metre)));
  const step = wide / count;
  return {
    lanterns: Array.from(
      { length: count },
      (_, i): Point => ({ x: from + (i + 0.5) * step, y: beam.foot }),
    ),
    crackers: { x: to - 0.2 * metre, y: beam.foot },
    plant: from + 0.44 * metre,
  };
}

/** What is behind the rail, and the light on the house. */
function drawBehind(evening: Evening, near: Porch, plant: Plant): string {
  const { uid, strength } = evening;
  const { beam, posts, rail, bars, gaps, wall } = near;
  const spots = spotsOf(near);
  const [dim, end] = shadeOf(evening);
  // Things on the floor are only seen between the bars, and light ends just
  // above the end of the shade, or it would show there as a thin line.
  const clip = (id: string, parts: Part[]) =>
    `<clipPath id="${uid}${id}"><path d="${parts
      .filter(({ top }) => top < end)
      .map((part) => boxPath({ ...part, foot: Math.min(part.foot, end - 2) }))
      .join("")}"/></clipPath>`;
  const isLit = strength > 0;
  return (
    clip("gaps", gaps) +
    (isLit ? clip("wood", [beam, ...posts, rail, ...bars]) : "") +
    `<g clip-path="url(#${uid}gaps)">` +
    drawShadows(evening, near, spots.lanterns) +
    (isLit ? drawWarmth(evening, near, spots.lanterns) : "") +
    drawPlant(evening, near, spots.plant, plant) +
    "</g>" +
    (isLit
      ? drawWoodlight(evening, near, spots.lanterns) +
        `<rect x="${n(wall.from)}" y="${n(dim)}" width="${n(1000 - wall.from)}" height="${n(end - dim)}" fill="url(#${uid}sink)" fill-opacity="${n(strength)}"/>`
      : "")
  );
}

/** What hangs from the beam. A light wind moves the tassels. */
function hangLanterns(evening: Evening, near: Porch): string {
  const { metre } = near;
  const { lanterns, crackers } = spotsOf(near);
  const sway = 0.03 + 0.05 * hash(3, 1, evening.seed);
  return (
    drawCrackers(evening, crackers, metre) +
    lanterns
      .map((p, i) =>
        drawLantern(evening, p, metre, RED_SILK, sway * (0.8 + 0.2 * i)),
      )
      .join("")
  );
}

/**
 * By day each lantern throws a soft shadow on the wall behind it, on the side
 * away from the Sun, and hardly any under a grey sky.
 */
function drawShadows(evening: Evening, near: Porch, lanterns: Point[]) {
  const { strength, spots, horizon } = evening;
  const { direct, up } = spots.lamp;
  const sunny = Math.min(1, Math.max(...direct) / 0.6) * (1 - strength);
  if (sunny < 0.05) return "";
  const { metre } = near.wall;
  const share = metre / near.metre;
  const aside = castOf(evening) * 0.75 * metre;
  const down = (0.1 + 0.32 * Math.max(0, up)) * metre;
  const { cord, tall, wide } = RED_SILK;
  return lanterns
    .map(({ x, y }) => {
      const at = 500 + (x - 500) * share + aside;
      const top = horizon + (y - horizon) * share + down;
      const middle = top + (cord + 0.05 + tall / 2) * metre;
      return `<ellipse cx="${n(at)}" cy="${n(middle)}" rx="${n(0.66 * wide * metre)}" ry="${n(0.68 * tall * metre)}" fill="url(#${evening.uid}cast)" fill-opacity="${n(sunny)}"/>`;
    })
    .join("");
}

/** The soft shadow of a lantern, and its light where that falls on something. */
const washOf = ({ uid, near }: Evening) =>
  `<linearGradient id="${uid}sink" x2="0" y2="1"><stop offset="0" stop-color="${near}" stop-opacity="0"/><stop offset=".5" stop-color="${near}" stop-opacity=".5"/><stop offset="1" stop-color="${near}"/></linearGradient>` +
  `<radialGradient id="${uid}cast"><stop offset="0" stop-color="#5a5560" stop-opacity=".2"/><stop offset=".5" stop-color="#5a5560" stop-opacity=".15"/><stop offset="1" stop-color="#5a5560" stop-opacity="0"/></radialGradient>` +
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
  evening: Evening,
  { beam, rail, metre }: Porch,
  lanterns: Point[],
) {
  const { uid, strength } = evening;
  const pools = lanterns.map(
    ({ x, y }) =>
      `<ellipse cx="${n(x)}" cy="${n(y + 0.3 * metre)}" rx="${n(0.7 * metre)}" ry="${n(1.05 * metre)}" fill="url(#${uid}wash)" fill-opacity="${n(0.62 * strength)}"/>`,
  );
  const edge = (y: number, from: number, to: number, share: number) =>
    `<path d="M${n(from)} ${n(y)}H${n(to)}" stroke="#ffb27c" stroke-width="${n(0.022 * metre)}" stroke-opacity="${n(share * strength)}"/>`;
  return (
    `<g clip-path="url(#${uid}wood)">${pools.join("")}</g>` +
    edge(beam.foot - 0.011 * metre, beam.from, beam.to, 0.55) +
    // A rail as low as the words is in the dark.
    edge(
      rail.top + 0.011 * metre,
      rail.from,
      rail.to,
      0.6 * (1 - sunkAt(evening, rail.top)),
    )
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

/** A plant for the new year, in a pot on a stool between the rail and the wall. */
function drawPlant(evening: Evening, near: Porch, x: number, plant: Plant) {
  const { horizon } = evening;
  const share = (1 + near.wall.metre / near.metre) / 2;
  const metre = near.metre * share;
  const at = 500 + (x - 500) * share;
  const floor = horizon + (near.floor - horizon) * share;
  const tone = toneOf(evening, 0.2);
  const seat = floor - SIZE.stool.tall * metre;
  const half = (SIZE.stool.wide / 2) * metre;
  const wood = tone("#8a5636", 0, seat);
  const stool =
    `<ellipse cx="${n(at)}" cy="${n(floor)}" rx="${n(1.1 * half)}" ry="${n(0.035 * metre)}" fill="#120c14" fill-opacity=".35"/>` +
    `<path d="M${n(at - 0.78 * half)} ${n(seat)}L${n(at - 0.9 * half)} ${n(floor)}M${n(at + 0.78 * half)} ${n(seat)}L${n(at + 0.9 * half)} ${n(floor)}M${n(at - 0.84 * half)} ${n(seat + 0.24 * metre)}H${n(at + 0.84 * half)}" stroke="${tone("#6e4229", 0, floor)}" stroke-width="${n(0.035 * metre)}"/>` +
    `<path d="M${n(at - half)} ${n(seat + 0.02 * metre)}H${n(at + half)}" stroke="${wood}" stroke-width="${n(0.045 * metre)}"/>`;
  const rim = seat - SIZE.pot.tall * metre;
  const wide = (SIZE.pot.wide / 2) * metre;
  // Warm clay, which stays apart from the blue shade below.
  const clay = "#c9683c";
  const pot =
    `<path d="M${n(at - wide)} ${n(rim)}H${n(at + wide)}Q${n(at + 0.96 * wide)} ${n(seat - 0.08 * metre)} ${n(at + 0.62 * wide)} ${n(seat)}H${n(at - 0.62 * wide)}Q${n(at - 0.96 * wide)} ${n(seat - 0.08 * metre)} ${n(at - wide)} ${n(rim)}Z" fill="${tone(clay, 0, rim)}"/>` +
    `<path d="M${n(at + 0.3 * wide)} ${n(rim)}H${n(at + wide)}Q${n(at + 0.96 * wide)} ${n(seat - 0.08 * metre)} ${n(at + 0.62 * wide)} ${n(seat)}H${n(at + 0.2 * wide)}Z" fill="#3a1208" fill-opacity=".16"/>` +
    `<path d="M${n(at - 1.08 * wide)} ${n(rim)}H${n(at + 1.08 * wide)}" stroke="${tone("#dd8250", 0, rim)}" stroke-width="${n(0.045 * metre)}"/>`;
  const grown =
    plant === "mandarin"
      ? drawMandarin(evening, { x: at, y: rim }, metre)
      : drawBlossom(evening, { x: at, y: rim }, metre, plant);
  return stool + grown + pot;
}

/** A small mandarin tree full of fruit. */
function drawMandarin(evening: Evening, { x, y }: Point, metre: number) {
  const { seed } = evening;
  const { tall, wide, fruit } = SIZE.tree;
  const tone = toneOf(evening, 0.2);
  const [rx, ry] = [(wide / 2) * metre, 0.46 * tall * metre];
  const middle = y - tall * metre + ry;
  const crown = Array.from({ length: 84 }, (_, i) => {
    const angle = 2 * Math.PI * hash(i, 1, seed + 5);
    const out = Math.sqrt(hash(i, 2, seed + 5));
    const [dx, dy] = [Math.cos(angle) * out, Math.sin(angle) * out];
    // It is widest a little below its middle.
    const lean = 0.95 + 0.12 * dy;
    const lit = 0.5 - 0.5 * dy - 0.25 * out + 0.5 * hash(i, 3, seed);
    return { x: x + dx * lean * rx, y: middle + dy * ry, way: dx, lit };
  }).sort((a, b) => a.lit - b.lit);
  const heart = `<ellipse cx="${n(x)}" cy="${n(middle)}" rx="${n(0.93 * rx)}" ry="${n(0.93 * ry)}" fill="${tone("#1d4024", 0, middle)}"/>`;
  const leaves = crown.map(({ x, y, way, lit }, i) => {
    const green = mix("#214a29", "#6d9c44", Math.min(1, Math.max(0, lit)));
    const long = (0.045 + 0.02 * hash(i, 4, seed)) * metre;
    const turn = Math.round(way * 60 + 50 * (hash(i, 5, seed) - 0.5));
    return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(0.55 * long)}" ry="${n(long)}" transform="rotate(${turn} ${n(x)} ${n(y)})" fill="${tone(green, Math.sign(way), y)}"/>`;
  });
  const count = 18;
  const fruits = Array.from({ length: count }, (_, i): Point => {
    const angle = i * 2.4;
    const out = Math.sqrt((i + 0.6) / count) * 0.9;
    return {
      x: x + Math.cos(angle) * out * rx,
      y: middle + Math.sin(angle) * out * ry,
    };
  }).map(({ x, y }) => {
    const r = (fruit / 2) * metre;
    return (
      `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${tone("#ff8c1a", 0, y, 1.6)}"/>` +
      `<circle cx="${n(x - 0.28 * r)}" cy="${n(y - 0.32 * r)}" r="${n(0.42 * r)}" fill="${tone("#ffc25a", 0, y, 1.9)}"/>`
    );
  });
  const stem = `<path d="M${n(x)} ${n(y)}V${n(middle)}" stroke="${tone("#6d4a2e", 0, y)}" stroke-width="${n(0.04 * metre)}"/>`;
  return stem + heart + leaves.join("") + fruits.join("");
}

/** Petals of two flowers next to each other, and their hearts. */
const PETALS = {
  peach: ["#f08cb0", "#ffc9da", "#b52f5c"],
  apricot: ["#f5b916", "#ffdc5e", "#b85f10"],
};
/** Bare branches in metres from the pot: from, bend and end, and how thick. */
const BRANCHES: [number, number, number, number, number, number, number][] = [
  [0, 0, -0.02, 0.16, 0.05, 0.36, 0.034],
  [0.05, 0.36, 0.08, 0.5, 0.02, 0.66, 0.02],
  [0.01, 0.17, -0.12, 0.26, -0.2, 0.46, 0.022],
  [-0.12, 0.3, -0.24, 0.32, -0.33, 0.29, 0.014],
  [0.03, 0.26, 0.16, 0.32, 0.23, 0.5, 0.02],
  [0.14, 0.33, 0.26, 0.32, 0.35, 0.34, 0.014],
  [0.06, 0.44, -0.04, 0.5, -0.1, 0.62, 0.013],
];

/** A branch in flower, without leaves but for a few that are new. */
function drawBlossom(
  evening: Evening,
  { x, y }: Point,
  metre: number,
  plant: "peach" | "apricot",
) {
  const { seed } = evening;
  const tone = toneOf(evening, 0.08);
  const at = (across: number, up: number) =>
    `${n(x + across * metre)} ${n(y - up * metre)}`;
  const bark = tone("#5b3a2c", 0, y - 0.3 * metre);
  const wood = BRANCHES.map(
    ([a, b, c, d, e, f, wide]) =>
      `<path d="M${at(a, b)}Q${at(c, d)} ${at(e, f)}" stroke="${bark}" stroke-width="${n(wide * metre)}"/>`,
  );
  const [petal, pale, heart] = PETALS[plant];
  const flowers = BRANCHES.slice(1).flatMap(([a, b, c, d, e, f], i) =>
    Array.from({ length: 8 }, (_, j) => {
      const pick = (salt: number) => hash(9 * i + j, salt, seed + 11);
      const t = 0.16 + (0.84 * (j + 0.5 * pick(1))) / 7.5;
      const along = (p: number, q: number, r: number) =>
        p * (1 - t) * (1 - t) + 2 * q * t * (1 - t) + r * t * t;
      const px = x + (along(a, c, e) + 0.08 * (pick(2) - 0.5)) * metre;
      const py = y - (along(b, d, f) + 0.08 * (pick(3) - 0.5)) * metre;
      const r = (SIZE.branch.flower / 2) * metre * (0.8 + 0.4 * pick(4));
      const at = `cx="${n(px)}" cy="${n(py)}"`;
      const paint = (color: string) => tone(color, 0, py, 1.5);
      if (pick(5) > 0.86)
        return `<circle ${at} r="${n(0.4 * r)}" fill="${paint(plant === "peach" ? "#7fa046" : "#8fae3c")}"/>`;
      // Five round dashes on a small ring are its petals.
      const ring = 0.52 * r;
      const gap = (2 * Math.PI * ring) / 5;
      return (
        `<circle ${at} r="${n(ring)}" fill="${paint(petal)}" stroke="${paint(pick(6) < 0.5 ? petal : pale)}" stroke-width="${n(0.92 * r)}" stroke-dasharray="0 ${gap.toFixed(2)}"/>` +
        `<circle ${at} r="${n(0.24 * r)}" fill="${paint(heart)}"/>`
      );
    }),
  );
  return `<g fill="none" stroke-linecap="round">${wood.join("")}</g><g stroke-linecap="round">${flowers.join("")}</g>`;
}
