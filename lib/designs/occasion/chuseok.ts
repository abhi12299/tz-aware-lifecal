import { hash } from "../land/canvas";
import { BENCH, type Court, court } from "../land/court";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree, type Point } from "./room";
import type { Festive } from "./scene";

/** Sizes in metres. */
const SIZE = {
  /** A silk lantern: across, down, and the tassel below it. */
  lantern: { wide: 0.33, tall: 0.46, tassel: 0.15 },
  /** A round table with bent legs, and the dish on it. */
  table: { wide: 0.5, tall: 0.25, dish: 0.4 },
  /** A rice cake in the shape of half a moon. */
  cake: { wide: 0.09, tall: 0.05 },
  fruit: 0.1,
  leaf: 0.13,
};
/** How far off the lanterns hang, and where the table stands. */
const HANG = 4.6;
const TABLE = { right: 1.5, away: 3.4 };

const BLUE = "#4069a8";
const RED = "#c44c46";
/** What the light of the lanterns looks like on a wall. */
const WARM = "#ffb873";

/** Chuseok: rice cakes on a table, silk lanterns and a persimmon tree. */
export const chuseok: Festive = {
  place: () => court,
  draw(scene) {
    const { evening, isFalling, onNear } = scene;
    return [
      {
        defs: silkDefs(evening),
        ...onNear(court, (evening, near) =>
          drawCorner(evening, near, isFalling),
        ),
      },
    ];
  },
};

const outline = (corners: [x: number, y: number][]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** A matt thing here. After dark the lanterns, which are to its left, light it. */
function toneOf(evening: Evening) {
  return (color: string, y: number, way = 0, by = 1) => {
    const day = paint(evening, color, y, { lit: lightOn(evening, way) * by });
    const glow = way < 0 ? 0.74 : way > 0 ? 0.3 : 0.52;
    return mix(day, mix(color, WARM, 0.3), evening.strength * glow * by);
  };
}

function drawCorner(evening: Evening, near: Court, isWet: boolean): string {
  const { k, horizon } = evening;
  const metre = 866 / HANG;
  const drop = dropOf(evening);
  const high = (up: number) => horizon - (up - drop) * k;
  const lanterns = [
    { x: 744, y: high(77), cord: 19, isBlue: true },
    { x: 818, y: high(86), cord: 13, isBlue: false },
  ];
  const hung = lanterns.map((one) => ({ ...one, top: one.y + one.cord * k }));
  return (
    drawLight(evening, near, hung, metre) +
    drawTree(evening, near, drop) +
    hung.map((one) => drawSilk(evening, one, metre)).join("") +
    (isWet ? "" : drawTable(evening, near))
  );
}

/** The branch that reaches over the wall: points across, and up from our eyes. */
const BRANCH = [
  [956, 96],
  [880, 98],
  [716, 74],
] as const;

/**
 * How much lower than usual the branch is, so that neither it nor the lanterns
 * on it are before the Sun, the Moon, a planet or a name.
 */
function dropOf({ taken, horizon, k }: Evening): number {
  const sky = { ...taken, stars: [], lines: [] };
  const points = [
    ...[716, 750, 790, 830, 870, 910, 945].map((x) => ({
      x,
      up: x > 850 ? 94 : 76 + (x - 716) * 0.12,
      reach: 5,
    })),
    { x: 744, up: 40, reach: 26 },
    { x: 818, up: 50, reach: 26 },
  ];
  const hidden = (drop: number) =>
    points.filter(
      ({ x, up, reach }) =>
        !isFree(sky, { x, y: horizon - (up - drop) * k }, reach),
    ).length;
  return [0, 9, 18, 27].reduce((best, drop) =>
    hidden(drop) < hidden(best) ? drop : best,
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
  const { uid, strength, k } = evening;
  if (strength === 0) return "";
  const middle = (one: Hung) => one.top + (SIZE.lantern.tall / 2) * metre * k;
  const pool = (x: number, y: number, rx: number, ry: number, share: number) =>
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry * k)}" fill="url(#${uid}warm)" fill-opacity="${n(share * strength)}"/>`;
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
    on("bench", pool(800, edge[1] - 40 * k, 250, 80, 0.8))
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
function drawSilk(evening: Evening, one: Hung, metre: number): string {
  const { uid, strength, k, seed } = evening;
  const { x, y, top, isBlue } = one;
  const { wide, tall, tassel } = SIZE.lantern;
  const tone = toneOf(evening);
  const up = metre * k;
  const [half, high] = [(wide / 2) * metre, (tall / 2) * up];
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
    `<path d="M${n(x - half)} ${n(y)}H${n(x + half)}" stroke="${color}" stroke-width="${n(thick * up)}"/>`;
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
  const end = low + (0.05 + tassel) * up;
  const threads = [-1, -0.4, 0.4, 1]
    .map(
      (t) =>
        `M${n(x + t * 0.01 * metre)} ${n(low + 0.06 * up)}L${n(x + sway + t * 0.03 * metre)} ${n(end)}`,
    )
    .join("");
  return (
    `<path d="M${n(x)} ${n(y - 3)}V${n(top)}" stroke="${dark}" stroke-width="${n(0.014 * metre)}"/>` +
    `<path d="${threads}" stroke="${tone(isBlue ? BLUE : RED, low)}" stroke-width="${n(0.02 * metre)}" stroke-linecap="round"/>` +
    part(top, over) +
    part(low, under) +
    round +
    `<path d="${ribs}" fill="none" stroke="#2b1026" stroke-opacity=".34" stroke-width="${n(0.008 * metre)}"/>` +
    lit +
    line(middle, half, gold, 0.018) +
    line(top, neck * 1.12, dark, 0.034) +
    line(low, neck * 1.12, dark, 0.034) +
    line(top + 0.026 * up, neck * 1.14, gold, 0.014) +
    line(low - 0.026 * up, neck * 1.14, gold, 0.014) +
    `<circle cx="${n(x)}" cy="${n(low + 0.05 * up)}" r="${n(0.022 * metre)}" fill="${gold}"/>`
  );
}

interface Twig {
  /** Where it begins and ends, and the two points that bend it. */
  bow: [Point, Point, Point, Point];
  thick: [from: number, to: number];
  leaves: number;
  /** Where along it fruit hangs, as shares. */
  fruit: number[];
}

/** A place on a bent line, from 0 to 1. */
function along([a, b, c, d]: Twig["bow"], t: number): Point {
  const s = 1 - t;
  const of = (key: "x" | "y") =>
    s ** 3 * a[key] +
    3 * s * s * t * b[key] +
    3 * s * t * t * c[key] +
    t ** 3 * d[key];
  return { x: of("x"), y: of("y") };
}

/** A persimmon tree behind the wall. One branch reaches over it, to the left. */
function drawTree(evening: Evening, { ridge }: Court, drop: number): string {
  const { k, horizon, taken, seed } = evening;
  const tone = toneOf(evening);
  const metre = 172;
  /** Nothing of it begins lower than the top of the wall. */
  const p = (x: number, up: number): Point => ({
    x,
    y: Math.min(ridge - 4 * k, horizon - (up - drop) * k),
  });
  const foot = { x: 962, y: ridge - 3 * k };
  const [a, b, c] = BRANCH.map(([x, up]) => p(x, up));
  const twigs: Twig[] = [
    {
      bow: [p(958, 62), p(975, 100), p(985, 120), p(1012, 142)],
      thick: [8, 3],
      leaves: 9,
      fruit: [0.45, 0.8],
    },
    {
      bow: [p(950, 82), p(945, 118), p(925, 140), p(892, 152)],
      thick: [7, 2],
      leaves: 12,
      fruit: [0.45, 0.7, 0.95],
    },
    {
      bow: [p(905, 92), p(880, 104), p(860, 118), p(832, 120)],
      thick: [5, 1.6],
      leaves: 9,
      fruit: [0.5, 0.9],
    },
    {
      bow: [foot, a, b, c],
      thick: [13, 2.4],
      leaves: 30,
      fruit: [0.36, 0.47, 0.545, 0.76, 0.98],
    },
  ];
  // Leaves have gaps, so none of them may be before a name or a planet.
  const isOpen = (at: Point, reach: number) =>
    isFree({ ...taken, lines: [] }, at, reach);
  const bark = (y: number) => tone("#6b4c3a", y);
  const limb = ({ bow, thick: [from, to] }: Twig) => {
    const steps = Array.from({ length: 11 }, (_, i) => i / 10);
    const sides = [-1, 1].map((way) =>
      steps.map((t): [number, number] => {
        const [a, b] = [along(bow, t - 0.01), along(bow, t + 0.01)];
        const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const half = (way * (from + (to - from) * t)) / 2;
        const { x, y } = along(bow, t);
        return [
          x - (half * (b.y - a.y)) / long,
          y + (half * (b.x - a.x)) / long,
        ];
      }),
    );
    return `<path d="${outline([...sides[0], ...sides[1].reverse()])}" fill="${bark(bow[3].y)}"/>`;
  };
  const leaf = (bow: Twig["bow"], t: number, i: number, own: number) => {
    const { x, y } = along(bow, t);
    const long = SIZE.leaf * metre * (0.8 + 0.4 * hash(i, own, seed + 31));
    const side = i % 2 ? 1 : -1;
    // Most hang, and some stand up from the branch.
    const isUp = hash(i, own, seed + 34) < (own === 3 ? 0.45 : 0.25);
    const turn = (isUp ? -90 : 90) + side * (30 + 50 * hash(i, own, seed + 32));
    const angle = (turn * Math.PI) / 180;
    const middle = {
      x: x + (Math.cos(angle) * long) / 2,
      y: y + (Math.sin(angle) * long) / 2,
    };
    if (!isOpen(middle, long / 2)) return "";
    const kind = hash(i, own, seed + 33);
    const color =
      kind < 0.5
        ? "#4f7a35"
        : kind < 0.74
          ? "#7f9a3a"
          : kind < 0.9
            ? "#d79a35"
            : "#c5562d";
    const wide = 0.34 * long;
    // The half that looks up is brighter.
    const half = (way: number, light: number) =>
      `<path d="M0 0Q${n(0.42 * long)} ${n(way * wide)} ${n(long)} 0Z" fill="${tone(color, middle.y, light, light < 0 ? 1.1 : 0.7)}"/>`;
    return `<g transform="translate(${n(x)} ${n(y)})rotate(${Math.round(turn)})">${half(1, Math.abs(turn) > 90 ? -1 : 1)}${half(-1, Math.abs(turn) > 90 ? 1 : -1)}</g>`;
  };
  const fruit = (bow: Twig["bow"], t: number) => {
    const { x, y } = along(bow, t);
    const r = (SIZE.fruit / 2) * metre;
    const middle = y + 0.05 * metre + r;
    if (!isOpen({ x, y: middle }, r)) return "";
    const dark = tone("#d95c14", middle, 0, 0.9);
    const light = tone("#ff8a22", middle, 0, 1.3);
    const cap = tone("#6f7a34", y);
    return (
      `<path d="M${n(x)} ${n(y)}V${n(middle - 0.7 * r)}" stroke="${bark(y)}" stroke-width="2"/>` +
      `<ellipse cx="${n(x)}" cy="${n(middle)}" rx="${n(1.08 * r)}" ry="${n(0.94 * r)}" fill="${dark}"/>` +
      `<ellipse cx="${n(x - 0.14 * r)}" cy="${n(middle - 0.12 * r)}" rx="${n(0.86 * r)}" ry="${n(0.74 * r)}" fill="${light}"/>` +
      `<ellipse cx="${n(x - 0.42 * r)}" cy="${n(middle - 0.3 * r)}" rx="${n(0.2 * r)}" ry="${n(0.15 * r)}" fill="${tone("#ffe0a8", middle, -1, 1.3)}"/>` +
      `<path d="M${n(x - 0.62 * r)} ${n(middle - 0.74 * r)}Q${n(x - 0.2 * r)} ${n(middle - 1.12 * r)} ${n(x)} ${n(middle - 0.98 * r)}Q${n(x + 0.2 * r)} ${n(middle - 1.12 * r)} ${n(x + 0.62 * r)} ${n(middle - 0.74 * r)}Q${n(x)} ${n(middle - 0.42 * r)} ${n(x - 0.62 * r)} ${n(middle - 0.74 * r)}Z" fill="${cap}"/>`
    );
  };
  return twigs
    .map((twig, own) => {
      const { bow, leaves, fruit: places } = twig;
      const high = own < 3;
      const isWhole = [0.3, 0.45, 0.6, 0.75, 0.9, 1].every((t) =>
        isOpen(along(bow, t), 4),
      );
      if (high && !isWhole) return "";
      const all = Array.from({ length: leaves }, (_, i) =>
        leaf(bow, 0.24 + (0.76 * (i + 0.5)) / leaves, i, own),
      );
      return (
        all.filter((_, i) => i % 3 === 0).join("") +
        limb(twig) +
        all.filter((_, i) => i % 3 !== 0).join("") +
        places.map((t) => fruit(bow, t)).join("")
      );
    })
    .join("");
}

/** A small table with bent legs, and half-moon rice cakes in a heap on a dish. */
function drawTable(evening: Evening, { at }: Court): string {
  const { k, strength } = evening;
  const tone = toneOf(evening);
  const metre = 866 / TABLE.away;
  const up = metre * k;
  const { wide, tall, dish } = SIZE.table;
  const [x, foot] = at(TABLE.right, BENCH.up, TABLE.away);
  const y = foot - tall * up;
  const half = (wide / 2) * metre;
  const flat = 5.5 * k;
  const wood = (color: string, at: number, way = 0, by = 1) =>
    tone(color, at, way, by);

  const shade = `<ellipse cx="${n(x + castOf(evening) * 0.3 * metre * (1 - strength) + 22 * strength)}" cy="${n(foot + 1)}" rx="${n(1.02 * half)}" ry="${n(12 * k)}" fill="#1d1016" fill-opacity=".34"/>`;
  /** A leg bends out below the table and in again above its foot. */
  const leg = (way: number, share: number, base: number, color: string) => {
    const [a, b, c] = [x + way * share * half, y + 4 * k, base];
    // Its outer line, and its inner one, which is where it gets its shape.
    const h = c - b;
    const line = (off: number, bend: number) =>
      [
        [a - way * off, b],
        [a - way * (off - bend), b + 0.34 * h],
        [a - way * (off + 0.1 * half), b + 0.62 * h],
        [a - way * (off * 0.7 + 0.03 * half), c - 2 * k],
      ].map(([x, y]) => `${n(x)} ${n(y)}`);
    const [p0, p1, p2, p3] = line(0, 0.12 * half);
    const [q0, q1, q2, q3] = line(0.17 * half, 0.1 * half);
    const toe = n(a + way * 0.05 * half);
    return `<path d="M${p0}C${p1} ${p2} ${p3}L${toe} ${n(c)}H${n(a - way * 0.13 * half)}L${q3}C${q2} ${q1} ${q0}Z" fill="${color}"/>`;
  };
  const low = foot + 5 * k;
  const legs =
    leg(-1, 0.55, foot - 6 * k, wood("#4c2415", foot, 1, 0.6)) +
    leg(1, 0.55, foot - 6 * k, wood("#4c2415", foot, 1, 0.6)) +
    `<path d="M${n(x - 0.8 * half)} ${n(low - 7 * k)}H${n(x + 0.8 * half)}" stroke="${wood("#6e3420", low)}" stroke-width="${n(0.016 * up)}"/>` +
    leg(-1, 0.86, low, wood("#8f4a2c", low - 20 * k, -1)) +
    leg(1, 0.86, low, wood("#7a3c24", low - 20 * k, 1));
  const apron = `<path d="M${n(x - 0.93 * half)} ${n(y + 2 * k)}H${n(x + 0.93 * half)}V${n(y + 12 * k)}Q${n(x + 0.72 * half)} ${n(y + 20 * k)} ${n(x + 0.6 * half)} ${n(y + 13 * k)}Q${n(x + 0.3 * half)} ${n(y + 11 * k)} ${n(x)} ${n(y + 17 * k)}Q${n(x - 0.3 * half)} ${n(y + 11 * k)} ${n(x - 0.6 * half)} ${n(y + 13 * k)}Q${n(x - 0.72 * half)} ${n(y + 20 * k)} ${n(x - 0.93 * half)} ${n(y + 12 * k)}Z" fill="${wood("#7a3c24", y)}"/>`;
  const board =
    `<path d="M${n(x - half)} ${n(y)}V${n(y + 5 * k)}A${n(half)} ${n(flat)} 0 0 0 ${n(x + half)} ${n(y + 5 * k)}V${n(y)}Z" fill="${wood("#8f4a2c", y, 0, 1.1)}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(half)}" ry="${n(flat)}" fill="${wood("#b8673c", y, 0, 1.3)}"/>`;

  // A dish of pale green glaze on a low foot.
  const rim = y - 0.045 * up;
  const reach = (dish / 2) * metre;
  const glaze = tone("#a9c9b8", rim, 0, 1.15);
  const plate =
    `<ellipse cx="${n(x + 3)}" cy="${n(y + 0.5)}" rx="${n(0.7 * reach)}" ry="${n(3 * k)}" fill="#1d1016" fill-opacity=".35"/>` +
    `<path d="M${n(x - reach)} ${n(rim)}Q${n(x - 0.7 * reach)} ${n(y - 2 * k)} ${n(x - 0.42 * reach)} ${n(y - 1 * k)}V${n(y + 1.5 * k)}H${n(x + 0.42 * reach)}V${n(y - 1 * k)}Q${n(x + 0.7 * reach)} ${n(y - 2 * k)} ${n(x + reach)} ${n(rim)}Z" fill="${glaze}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(reach)}" ry="${n(4 * k)}" fill="${tone("#d3e6d8", rim, -1, 1.1)}"/>`;
  return (
    shade + legs + apron + board + plate + drawCakes(evening, x, rim, metre)
  );
}

/** White, pink and green, on pine needles as they were steamed. */
function drawCakes(evening: Evening, x: number, y: number, metre: number) {
  const { k, seed, strength } = evening;
  const tone = toneOf(evening);
  const { wide, tall } = SIZE.cake;
  const [half, high] = [(wide / 2) * metre, tall * metre * k];
  const colors = ["#fff8ea", "#ff9fb0", "#9cb974"];
  /** They look up, so they get more of the light than a wall does. */
  const bright = (color: string, y: number, by: number) =>
    mix(
      paint(evening, color, y, { lit: lightOn(evening, 0) * by, open: 1.1 }),
      mix(color, WARM, 0.22),
      0.92 * strength,
    );
  const needles = Array.from({ length: 26 }, (_, i) => {
    const way = i % 2 ? 1 : -1;
    const from = x + way * (0.05 + 0.1 * hash(i, 1, 71)) * metre;
    const to = x + way * (0.15 + 0.075 * hash(i, 2, 71)) * metre;
    return `M${n(from)} ${n(y - 1)}L${n(to)} ${n(y + (4 - 11 * hash(i, 3, 71)) * k)}`;
  });
  const cake = (at: number, foot: number, i: number) => {
    const color = colors[(i + (hash(i, 5, seed + 9) < 0.25 ? 1 : 0)) % 3];
    const turn = Math.round((hash(i, 6, 72) - 0.5) * 22);
    // Half a moon with pointed ends. Its round edge is pressed thin.
    const moon = (share: number, low: number) =>
      `M${n(-half * share)} ${n(-low * high)}C${n(-0.78 * half * share)} ${n(-(low + 1.3 * share) * high)} ${n(0.78 * half * share)} ${n(-(low + 1.3 * share) * high)} ${n(half * share)} ${n(-low * high)}Q0 ${n((0.36 * share - low) * high)} ${n(-half * share)} ${n(-low * high)}Z`;
    return (
      `<g transform="translate(${n(at)} ${n(foot)})rotate(${turn})"><path d="${moon(1, 0)}" fill="${tone(mix(color, "#7d4a48", 0.4), foot, 1, 0.9)}"/>` +
      `<path d="${moon(0.93, 0.07)}" fill="${bright(color, foot, 1.25)}"/>` +
      `<path d="M${n(-0.66 * half)} ${n(-0.34 * high)}Q0 ${n(-1.12 * high)} ${n(0.66 * half)} ${n(-0.34 * high)}" fill="none" stroke="${tone(mix(color, "#7a4a4a", 0.34), foot, 0, 1)}" stroke-width="1.3" stroke-linecap="round"/></g>`
    );
  };
  // Those farther up are farther back, so the lowest row comes last.
  const rows = [5, 4, 4, 3, 2];
  const heap = rows
    .map((count, row) =>
      Array.from({ length: count }, (_, i) => {
        const aside = (i - (count - 1) / 2) * 1.72 * half;
        const off = (hash(i, row, 73) - 0.5) * 0.5 * half;
        return cake(x + aside + off, y + 1 - row * 0.72 * high, row * 7 + i);
      }).join(""),
    )
    .reverse();
  return `<path d="${needles.join("")}" stroke="${tone("#3f6b35", y, -1)}" stroke-width="1.7" stroke-linecap="round"/>${heap.join("")}`;
}
