import type { Rgb } from "../land/canvas";
import { hash } from "../land/canvas";
import {
  type Glow,
  type Meadow,
  meadow,
  type Spot,
  TENTS,
} from "../land/meadow";
import { channels, clamp, n as fine, mix } from "../svg";
import { type Evening, glowOf, light } from "./lights";
import { lightOn, paint } from "./paint";
import { isFree, type Point } from "./room";
import type { Festive, Layer } from "./scene";
import { type Bulb, drawYurt, shadeOf, TILT, type Yurt } from "./yurt";

/** A tenth of a unit is an eighth of a dot, and there are many numbers here. */
const n = (value: number) => String(Math.round(value * 10) / 10);

/** Sizes in metres. */
const SIZE = {
  pole: { tall: 3.7, thick: 0.13 },
  bulb: { gap: 1.2, wide: 0.14 },
  /** The swing of the feast: two times three poles, and a beam between them. */
  swing: { beam: 4.7, tall: 4.7, spread: 1.25, thick: 0.17, seat: 0.75 },
  table: { long: 5, tall: 0.32, deep: 1.3 },
  pot: { wide: 1.05, up: 0.42 },
};

/** The swing stands at an angle, and is up on its way toward us, in radians. */
const SWING = { turn: 0.55, up: 0.5 };

const LARGE: Yurt = {
  radius: TENTS.large.radius,
  wall: 2.15,
  tall: TENTS.large.tall,
  ring: 0.95,
  band: [182, 38, 34],
  count: 14,
  door: -0.2,
};
const SMALL: Yurt = {
  radius: TENTS.small.radius,
  wall: 1.85,
  tall: TENTS.small.tall,
  ring: 0.7,
  band: [30, 112, 128],
  count: 10,
  door: -0.42,
};

/** Where things are: across, and units below the horizon. */
const PLACE = {
  large: [TENTS.large.x, TENTS.large.down],
  small: [TENTS.small.x, TENTS.small.down],
  swing: [752, 99],
  left: [797, 113],
  middle: [932, 113],
  table: [936, 133],
  pot: [806, 134],
} as const;

const WARM: Rgb = [1.18, 0.78, 0.42];

/** Nauryz: tents of felt on the first green grass, and a feast before them. */
export const nauryz: Festive = {
  place: () => meadow,
  draw(scene) {
    const { evening, isFalling, minute } = scene;
    // Nobody eats outdoors in the rain, or before the morning.
    const isFeast = !isFalling && (minute < 60 || minute >= 6.5 * 60);
    const { land } = scene.onNear(meadow, (own, near) =>
      drawFeast(own, near, isFeast),
    );
    return [
      { defs: glowOf(evening, "#ffc46e") + steamOf(evening) },
      above({ land }),
    ];
  },
};

/** The shade behind the words would make felt and gold grey. */
const above = ({ land }: Layer): Layer => ({ over: land });

const steamOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}steam"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".55" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;

/** All of it, from behind to the front. */
function drawFeast(evening: Evening, near: Meadow, isFeast: boolean): string {
  const { strength } = evening;
  const at = ([x, down]: readonly [number, number]) => near.spot(x, down);
  const large = at(PLACE.large);
  const small = at(PLACE.small);
  const swing = at(PLACE.swing);
  const [left, middle] = [PLACE.left, PLACE.middle].map(at);
  const topOf = ({ x, foot, metre }: Spot): Point => ({
    x,
    y: foot - SIZE.pole.tall * metre,
  });
  const ringOf = ({ x, foot, metre }: Spot, { tall }: Yurt): Point => ({
    x,
    y: foot - (tall + 0.3) * metre,
  });
  const beamEnd = (side: number) =>
    swingAt(swing, (side * SIZE.swing.beam) / 2, 0, SIZE.swing.tall);
  const strings: [Point, Point][] = [
    [beamEnd(-1), beamEnd(1)],
    [beamEnd(1), topOf(left)],
    [topOf(left), ringOf(large, LARGE)],
    [ringOf(large, LARGE), topOf(middle)],
    [topOf(middle), ringOf(small, SMALL)],
  ];
  const tents = [
    [SMALL, small],
    [LARGE, large],
  ] as const;
  const shades = tents.map(([yurt, spot]) => shadeOf(evening, yurt, spot));
  const picture = near.picture({
    glows: strength > 0 ? glowsOf(evening, isFeast) : [],
    shade: (x, y) => shades.reduce((left, one) => left * one(x, y), 1),
    stand(canvas) {
      for (const [yurt, spot] of tents)
        drawYurt(canvas, evening, yurt, spot, bulbsFor(yurt, spot, near));
    },
  });
  return (
    picture +
    tents.map(([yurt, spot]) => drawRing(evening, yurt, spot)).join("") +
    drawSwing(evening, swing) +
    drawSmoke(evening, ringOf(large, LARGE), large.metre) +
    [left, middle].map((spot) => drawPole(evening, spot)).join("") +
    strings.map(([a, b]) => drawString(evening, a, b, large.metre)).join("") +
    (isFeast
      ? drawPot(evening, at(PLACE.pot)) + drawTable(evening, at(PLACE.table))
      : "")
  );
}

/** What shines on the grass: the doors, the bulbs and the fire. */
function glowsOf({ strength }: Evening, isFeast: boolean): Glow[] {
  const warm = (by: number) => WARM.map((v) => v * by * strength) as Rgb;
  const [large, small] = [PLACE.large, PLACE.small];
  const door = (
    { radius, door }: Yurt,
    [x, down]: readonly [number, number],
  ) => ({
    x: x + Math.sin(door) * radius * (down / 9),
    down: down + Math.cos(door) * radius * TILT * (down / 9),
  });
  return [
    { ...door(LARGE, large), color: warm(1.25), reach: 5.5, door: LARGE.door },
    { ...door(SMALL, small), color: warm(0.8), reach: 3.5, door: SMALL.door },
    ...[PLACE.left, PLACE.middle, PLACE.swing].map(([x, down]) => ({
      x,
      down,
      color: warm(0.34),
      reach: 3.6,
    })),
    ...(isFeast
      ? [
          {
            x: PLACE.pot[0],
            down: PLACE.pot[1],
            color: [1.2, 0.56, 0.2].map((v) => v * strength) as Rgb,
            reach: 1.8,
          },
        ]
      : []),
  ];
}

/** The bulbs on their strings, as a tent sees them. */
function bulbsFor(yurt: Yurt, own: Spot, near: Meadow): Bulb[] {
  const poles = [PLACE.left, PLACE.middle, PLACE.swing].map(([x, down]) => {
    const spot = near.spot(x, down);
    return {
      right: (spot.x - own.x) / own.metre,
      toUs: Math.min(6, (spot.foot - own.foot) / own.metre / TILT + 1.5),
      up: SIZE.pole.tall,
      color: WARM.map((v) => v * 0.8) as Rgb,
      reach: 2.6,
    };
  });
  // Those that run up to the ring light the roof below them.
  const side = yurt.radius * 0.62;
  const up = yurt.tall - 0.1;
  const roof = [-side, side].map((right) => ({
    right,
    toUs: 2.4,
    up,
    color: WARM.map((v) => v * 0.62) as Rgb,
    reach: 2.2,
  }));
  return [...poles, ...roof];
}

/** The wooden ring that holds the roof, with bent laths across it. */
function drawRing(evening: Evening, yurt: Yurt, { x, foot, metre }: Spot) {
  const { strength } = evening;
  const y = foot - yurt.tall * metre;
  const [rx, ry] = [yurt.ring * metre, yurt.ring * 0.16 * metre];
  const wood = paint(evening, "#a8322a", y);
  const dark = paint(evening, "#4a1c18", y);
  const inside = mix(dark, "#ffc873", 0.92 * strength);
  const rise = 0.42 * metre;
  const arcs = [-0.62, -0.2, 0.2, 0.62]
    .map(
      (at) =>
        `M${n(x + at * rx)} ${n(y + ry * 0.7)}Q${n(x + at * rx * 0.9)} ${n(y - rise * 1.1)} ${n(x + at * rx * 0.3)} ${n(y - rise * 0.98)}`,
    )
    .join("");
  const lamp = { x, y: y - 0.1 * metre };
  return (
    `<path d="M${n(x - rx)} ${n(y)}Q${n(x)} ${n(y - 2 * rise)} ${n(x + rx)} ${n(y)}Z" fill="${inside}"/>` +
    `<path d="M${n(x - rx)} ${n(y)}Q${n(x)} ${n(y - 2 * rise)} ${n(x + rx)} ${n(y)}${arcs}" fill="none" stroke="${wood}" stroke-width="${fine(0.11 * metre)}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx * 1.04)}" ry="${n(ry * 1.3)}" fill="${wood}"/>` +
    (strength > 0
      ? light(evening, lamp, { wide: 0.1, glow: 2.1 * metre, dim: 0.8 })
      : "")
  );
}

/** A little smoke out of the ring, thinner as it rises. */
function drawSmoke(evening: Evening, from: Point, metre: number): string {
  const { uid, strength, taken, seed } = evening;
  return Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const p = {
      x:
        from.x +
        (0.3 + 2.2 * t * t + 0.5 * (hash(i, 1, seed + 5) - 0.5)) * metre,
      y: from.y - (0.2 + 4 * t) * metre,
    };
    const r = (0.42 + 0.85 * t) * metre;
    if (!isFree(taken, p, r)) return "";
    return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(r)}" fill="url(#${uid}steam)" fill-opacity="${fine((0.8 - 0.62 * t) * (1 - 0.62 * strength))}"/>`;
  }).join("");
}

/** A round pole: bright on one side, with its shadow on the other. After dark it has the light of the bulbs. */
function pole(
  evening: Evening,
  a: Point,
  b: Point,
  wide: number,
  color: string,
) {
  const { lamp } = evening.spots;
  const way = lamp.right >= 0 ? 1 : -1;
  const warm = (seen: string, by: number) =>
    mix(seen, mix(color, "#ff9a3c", 0.3), by * evening.strength);
  const lit = (way: number) => ({ lit: lightOn(evening, way) });
  const shade = warm(paint(evening, color, a.y, lit(-way)), 0.22);
  const bright = warm(paint(evening, color, a.y, lit(way)), 0.6);
  const line = `M${n(a.x)} ${n(a.y)}L${n(b.x)} ${n(b.y)}`;
  return `<path d="${line}" stroke="${shade}" stroke-width="${fine(wide)}"/><path d="${line}" transform="translate(${fine(0.22 * way * wide)} 0)" stroke="${bright}" stroke-width="${fine(0.5 * wide)}"/>`;
}

const footShade = (x: number, y: number, metre: number, wide: number) =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(wide * metre)}" ry="${n(wide * 0.2 * metre)}" fill="#16202a" fill-opacity=".34"/>`;

function drawPole(evening: Evening, { x, foot, metre }: Spot): string {
  const { tall, thick } = SIZE.pole;
  return (
    footShade(x, foot, metre, 0.32) +
    pole(
      evening,
      { x, y: foot },
      { x, y: foot - tall * metre },
      thick * metre,
      "#a07e56",
    )
  );
}

/** A cord with bulbs that are lit after dark. */
function drawString(
  evening: Evening,
  a: Point,
  b: Point,
  metre: number,
): string {
  const { gap, wide } = SIZE.bulb;
  const long = Math.hypot(b.x - a.x, b.y - a.y);
  const sag = 0.075 * long;
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 2 * sag };
  const count = Math.max(3, Math.round(long / metre / gap) + 1);
  const bulbs = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const p = {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t + 4 * sag * t * (1 - t),
    };
    const look = { wide: wide * metre, glow: 0.85 * metre };
    return light(evening, p, { color: "#ffe2a8", ...look });
  });
  return `<path d="M${n(a.x)} ${n(a.y)}Q${n(middle.x)} ${n(middle.y)} ${n(b.x)} ${n(b.y)}" fill="none" stroke="${paint(evening, "#5a4a40", a.y)}" stroke-width=".7"/>${bulbs.join("")}`;
}

/**
 * A point of the swing: metres along its beam, out toward us and up. It stands at
 * an angle, so that one sees it move.
 */
function swingAt(
  { x, foot, metre }: Spot,
  along: number,
  out: number,
  up: number,
): Point {
  const [cos, sin] = [Math.cos(SWING.turn), Math.sin(SWING.turn)];
  const toUs = out * cos - along * sin;
  return {
    x: x + (along * cos + out * sin) * metre,
    y: foot + (toUs * TILT - up) * metre,
  };
}

/** Three poles at each end that meet at the top, a beam, and a seat on ropes. */
function drawSwing(evening: Evening, spot: Spot): string {
  const { beam, tall, spread, thick, seat } = SIZE.swing;
  const { metre } = spot;
  const at = (along: number, out: number, up: number) =>
    swingAt(spot, along, out, up);
  const wood = "#b8925e";
  const wide = thick * metre;
  // The end on the right is farther from us.
  const [far, near] = [1, -1].map((side) => {
    const end = (side * beam) / 2;
    return [
      [end - 0.15 * side, -spread],
      [end + 0.9 * side, 0],
      [end - 0.15 * side, spread],
    ]
      .map(([along, out]) => {
        const from = at(along, out, 0);
        // They go on a little above the beam, where they cross.
        const past = 1.1;
        const to = at(
          along + (end - along) * past,
          out * (1 - past),
          tall * past,
        );
        return (
          footShade(from.x, from.y, metre, 0.26) +
          pole(evening, from, to, wide, wood)
        );
      })
      .join("");
  });
  const long = tall - seat;
  const [out, up] = [
    long * Math.sin(SWING.up),
    tall - long * Math.cos(SWING.up),
  ];
  const line = (a: Point, b: Point) =>
    `M${n(a.x)} ${n(a.y)}L${n(b.x)} ${n(b.y)}`;
  const [left, right] = [at(-1, out, up), at(1, out, up)];
  const rope = paint(evening, "#e8d9ba", left.y);
  const ropes = line(at(-1, 0, tall), left) + line(at(1, 0, tall), right);
  const cloth = dish(evening, "#c8322c", left.y);
  const trim = dish(evening, "#efc04e", left.y);
  const shadow = at(0, out, 0);
  return (
    `<ellipse cx="${n(shadow.x)}" cy="${n(shadow.y)}" rx="${n(0.95 * metre)}" ry="${n(0.15 * metre)}" fill="#16202a" fill-opacity=".26"/>` +
    far +
    pole(evening, at(-beam / 2, 0, tall), at(beam / 2, 0, tall), wide, wood) +
    `<path d="${ropes}" fill="none" stroke="${rope}" stroke-width="${fine(0.08 * metre)}"/>` +
    `<path d="${line(left, right)}" stroke="${cloth}" stroke-width="${fine(0.24 * metre)}"/>` +
    `<path d="${line(left, right)}" transform="translate(0 ${fine(0.13 * metre)})" stroke="${trim}" stroke-width="${fine(0.08 * metre)}"/>` +
    near +
    [-1, 1]
      .map((side) =>
        drawRibbons(evening, at((side * beam) / 2, 0, tall), metre),
      )
      .join("")
  );
}

/** Bright cloth where the poles meet. It blows the same way as the smoke. */
function drawRibbons(evening: Evening, { x, y }: Point, m: number): string {
  const ribbon = (hex: string, long: number, fall: number) =>
    `<path d="M${n(x)} ${n(y)}q${n(0.3 * long * m)} ${n((fall - 0.35) * m)} ${n(0.55 * long * m)} ${n(0.6 * fall * m)}t${n(0.45 * long * m)} ${n(0.4 * fall * m)}" fill="none" stroke="${dish(evening, hex, y, 0.6)}" stroke-width="${fine(0.17 * m)}"/>`;
  const knot = dish(evening, "#c8322c", y, 0.6);
  return (
    ribbon("#2f94a4", 1.25, 1) +
    ribbon("#efc04e", 1.5, 0.62) +
    ribbon("#c8322c", 1.6, 0.2) +
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.2 * m)}" fill="${knot}"/>`
  );
}

/** A colour of the feast. After dark it has the warm light of the lamps. */
function dish(evening: Evening, color: string, y: number, lit = 0.62): string {
  const seen = paint(evening, color, y - 26, { lit });
  const share = 0.5 + 0.7 * lit;
  const warm = channels(color).map((v, c) => v * LAMPLIGHT[c] * share) as Rgb;
  return mix(seen, hexOf(warm), 0.85 * evening.strength);
}
const LAMPLIGHT = [1, 0.82, 0.6];
const hexOf = (color: Rgb) =>
  `#${color
    .map((v) =>
      Math.round(clamp(v, 0, 255))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** What is on the table, from left to right: behind, and closer to us. */
const DISHES: [back: Dish, front: Dish][] = [
  ["bread", "bowl"],
  ["sweets", "apples"],
  ["apples", "bowl"],
  ["bread", "bowl"],
  ["sweets", "apples"],
  ["bread", "bowl"],
];
type Dish = "bread" | "bowl" | "apples" | "sweets";
const HEAPS = {
  bread: { color: "#e2a243", wide: 0.6, tall: 0.36 },
  apples: { color: "#cf3a2e", wide: 0.44, tall: 0.26 },
  sweets: { color: "#f6ead0", wide: 0.5, tall: 0.28 },
};

/** A low table on a rug, with quilts to sit on and many small dishes. */
function drawTable(evening: Evening, { x, foot, metre: m }: Spot): string {
  const { long, tall, deep } = SIZE.table;
  const color = (hex: string, lit?: number) => dish(evening, hex, foot, lit);
  /** A point so many metres to the right, toward us and up. */
  const at = (right: number, toUs: number, up = 0) =>
    `${n(x + right * m * (1 + 0.012 * toUs))} ${n(foot + (toUs * 0.155 - up) * m)}`;
  const flat = (half: number, back: number, front: number, up = 0) =>
    `M${at(-half, back, up)}L${at(half, back, up)}L${at(half, front, up)}L${at(-half, front, up)}Z`;
  const rug =
    `<path d="${flat(3.15, -1.5, 1.75, -0.03)}" fill="#16202a" fill-opacity=".3"/>` +
    `<path d="${flat(3, -1.4, 1.6)}" fill="${color("#d3a048")}"/>` +
    `<path d="${flat(2.9, -1.25, 1.42)}" fill="${color("#8c2528")}"/>`;
  const quilts = ["#c9973c", "#a8442f", "#c9973c", "#a8442f"]
    .map((hex, i) => {
      const [a, b] = [1.42 * i - 2.7, 1.42 * i - 1.56];
      return (
        `<path d="M${at(a, 0.8, 0.12)}L${at(b, 0.8, 0.12)}L${at(b, 1.3, 0.12)}L${at(a, 1.3, 0.12)}Z" fill="${color(hex, 0.8)}"/>` +
        `<path d="M${at(a, 1.3, 0.12)}L${at(b, 1.3, 0.12)}L${at(b, 1.3)}L${at(a, 1.3)}Z" fill="${color(mix(hex, "#1c1418", 0.35), 0.4)}"/>`
      );
    })
    .join("");
  const half = long / 2;
  // The cloth hangs down in folds.
  const folds = Array.from({ length: 7 }, (_, i) => {
    const right = -half + (long * (i + 0.6)) / 7;
    return `M${at(right, deep / 2, tall)}L${at(right + 0.17, deep / 2, 0.09)}L${at(right - 0.05, deep / 2, 0.09)}Z`;
  }).join("");
  const cloth =
    `<path d="M${at(-half, deep / 2, tall)}L${at(half, deep / 2, tall)}L${at(half, deep / 2, 0.09)}L${at(-half, deep / 2, 0.09)}Z" fill="${color("#23707f", 0.5)}"/>` +
    `<path d="${folds}" fill="${color("#17505d", 0.4)}"/>` +
    `<path d="M${at(-half, deep / 2, 0.13)}L${at(half, deep / 2, 0.13)}" stroke="${color("#e6b24a", 0.6)}" stroke-width="${fine(0.07 * m)}"/>` +
    `<path d="${flat(half, -deep / 2, deep / 2, tall)}" fill="${color("#3a93a2", 0.75)}"/>`;
  const put = (kind: Dish, right: number, toUs: number) => {
    if (kind === "bowl")
      return `<path d="M${at(right - 0.17, toUs, tall + 0.17)}Q${at(right - 0.13, toUs, tall)} ${at(right, toUs, tall)}T${at(right + 0.17, toUs, tall + 0.17)}Z" fill="${color("#f6f0e2", 0.75)}"/>`;
    const { color: hex, wide, tall: high } = HEAPS[kind];
    const [a, b] = [right - wide / 2, right + wide / 2];
    return (
      `<path d="M${at(a, toUs, tall + 0.03)}Q${at(a + 0.04, toUs, tall + high)} ${at(right, toUs, tall + high)}T${at(b, toUs, tall + 0.03)}Z" fill="${color(hex, 0.75)}"/>` +
      `<path d="M${at(a - 0.05, toUs, tall + 0.03)}L${at(b + 0.05, toUs, tall + 0.03)}" stroke="${color("#efe7d6", 0.6)}" stroke-width="${fine(0.05 * m)}"/>`
    );
  };
  const rows = [0, 1].map((row) =>
    DISHES.map((pair, i) =>
      put(
        pair[row],
        -half + 0.42 + i * 0.8 + 0.18 * row,
        row === 0 ? -0.4 : 0.35,
      ),
    ).join(""),
  );
  const urn = { x: x + 0.12 * m, y: foot - (tall + 0.03) * m };
  return (
    rug + quilts + cloth + rows[0] + drawSamovar(evening, urn, m) + rows[1]
  );
}

/** The brass urn that the tea comes from. */
function drawSamovar(evening: Evening, { x, y }: Point, m: number): string {
  const color = (hex: string, lit: number) => dish(evening, hex, y, lit);
  const [body, bright] = [color("#c98f34", 0.55), color("#ffe39a", 0.95)];
  return (
    `<path d="M${n(x - 0.16 * m)} ${n(y)}h${n(0.32 * m)}l${n(-0.06 * m)} ${n(-0.14 * m)}q${n(0.2 * m)} ${n(-0.12 * m)} ${n(0.14 * m)} ${n(-0.46 * m)}h${n(-0.48 * m)}q${n(-0.06 * m)} ${n(0.34 * m)} ${n(0.14 * m)} ${n(0.46 * m)}Z" fill="${body}"/>` +
    `<path d="M${n(x - 0.1 * m)} ${n(y - 0.6 * m)}h${n(0.2 * m)}v${n(-0.18 * m)}h${n(-0.2 * m)}Z" fill="${body}"/>` +
    `<path d="M${n(x - 0.12 * m)} ${n(y - 0.54 * m)}q${n(-0.02 * m)} ${n(0.24 * m)} ${n(0.06 * m)} ${n(0.34 * m)}" fill="none" stroke="${bright}" stroke-width="${fine(0.08 * m)}"/>`
  );
}

/** A black pot on three legs over a small fire, with steam. */
function drawPot(evening: Evening, { x, foot, metre: m }: Spot): string {
  const { uid, strength, taken, seed } = evening;
  const { wide, up } = SIZE.pot;
  const half = (wide / 2) * m;
  const rim = foot - (up + 0.5) * m;
  const color = (hex: string, lit?: number) => dish(evening, hex, foot, lit);
  const iron = paint(evening, "#3c3a40", foot - 26, { lit: 0.4 });
  const bright = paint(evening, "#8b8a94", foot - 26, { lit: 0.8 });
  const legs = [-0.8, 0.05, 0.8]
    .map(
      (at) =>
        `M${n(x + at * half)} ${n(rim + 0.3 * m)}L${n(x + 1.15 * at * half)} ${n(foot + (at === 0.05 ? 0.1 : 0) * m)}`,
    )
    .join("");
  const tongue = (at: number, high: number, hex: string) =>
    `<path d="M${n(x + (at - 0.13) * m)} ${n(foot)}q${n(-0.05 * m)} ${n(-0.5 * high * m)} ${n(0.15 * m)} ${n(-high * m)}q${n(0.16 * m)} ${n(0.5 * high * m)} ${n(0.1 * m)} ${n(high * m)}Z" fill="${hex}"/>`;
  const fire =
    [-0.26, 0, 0.27]
      .map((at, i) => tongue(at, i === 1 ? 0.5 : 0.4, "#f07a22"))
      .join("") +
    [-0.2, 0.06, 0.24].map((at) => tongue(at, 0.26, "#ffd267")).join("");
  const steam = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    const p = {
      x: x + (0.12 + 0.9 * t * t + 0.3 * (hash(i, 2, seed + 8) - 0.5)) * m,
      y: rim - (0.15 + 1.9 * t) * m,
    };
    const r = (0.36 + 0.42 * t) * m;
    if (!isFree(taken, p, r)) return "";
    return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(r)}" fill="url(#${uid}steam)" fill-opacity="${fine((0.95 - 0.7 * t) * (1 - 0.5 * strength))}"/>`;
  }).join("");
  return (
    footShade(x, foot + 0.04 * m, m, 0.8) +
    light(
      evening,
      { x, y: foot - 0.2 * m },
      { color: "#ffb55a", wide: 0.2, glow: 1.5 * m },
    ) +
    fire +
    `<path d="${legs}" stroke="${iron}" stroke-width="${fine(0.09 * m)}"/>` +
    `<path d="M${n(x - half)} ${n(rim)}q${n(0.04 * m)} ${n(0.52 * m)} ${n(half)} ${n(0.52 * m)}t${n(half)} ${n(-0.52 * m)}Z" fill="${iron}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(half * 1.06)}" ry="${n(0.13 * m)}" fill="${bright}"/><ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(half * 0.9)}" ry="${n(0.085 * m)}" fill="${color("#f3ecda", 0.8)}"/>` +
    steam
  );
}
