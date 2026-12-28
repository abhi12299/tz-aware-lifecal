import type { Rgb } from "../land/canvas";
import { hash } from "../land/canvas";
import { type Glow, type Meadow, meadow, type Spot } from "../land/meadow";
import { mix, n } from "../svg";
import { type Evening, glowOf, light } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree, type Point } from "./room";
import type { Festive, Layer } from "./scene";
import { type Bulb, drawYurt, drawYurtShadow, TILT, type Yurt } from "./yurt";

/** Sizes in metres. */
const SIZE = {
  pole: { tall: 3.7, thick: 0.13 },
  bulb: { gap: 1.05, wide: 0.13 },
  /** The swing of the feast: two times three poles, and a beam between them. */
  swing: { beam: 4.5, tall: 4.7, spread: 1.15, thick: 0.17, seat: 0.75 },
  table: { long: 5, tall: 0.36, deep: 1.7 },
  pot: { wide: 1.05, up: 0.42 },
};

const RED: Rgb = [182, 38, 34];
const GOLD: Rgb = [230, 178, 74];

const LARGE: Yurt = {
  radius: 5,
  wall: 2.15,
  tall: 5,
  ring: 0.95,
  band: RED,
  gold: GOLD,
  count: 14,
  door: -0.2,
};
const SMALL: Yurt = {
  radius: 3.1,
  wall: 1.85,
  tall: 3.7,
  ring: 0.7,
  band: [30, 112, 128],
  gold: GOLD,
  count: 10,
  door: -0.42,
};

/** Where things are: across, and units below the horizon. */
const PLACE = {
  large: [868, 109],
  small: [962, 97],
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
  const beamEnd = (side: number) => ({
    x: swing.x + side * (SIZE.swing.beam / 2) * swing.metre,
    y: swing.foot - SIZE.swing.tall * swing.metre,
  });
  const strings: [Point, Point][] = [
    [beamEnd(-1), beamEnd(1)],
    [beamEnd(1), topOf(left)],
    [topOf(left), ringOf(large, LARGE)],
    [ringOf(large, LARGE), topOf(middle)],
    [topOf(middle), ringOf(small, SMALL)],
  ];
  const { scale } = near;
  return (
    near.lift(strength > 0 ? glowsOf(evening, isFeast) : []) +
    drawYurtShadow(evening, SMALL, small) +
    drawYurt(evening, SMALL, small, scale, bulbsFor(SMALL, small, near)) +
    drawRing(evening, SMALL, small) +
    drawSwing(evening, swing) +
    drawYurtShadow(evening, LARGE, large) +
    drawYurt(evening, LARGE, large, scale, bulbsFor(LARGE, large, near)) +
    drawRing(evening, LARGE, large) +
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
    `<path d="M${n(x - rx)} ${n(y)}Q${n(x)} ${n(y - 2 * rise)} ${n(x + rx)} ${n(y)}${arcs}" fill="none" stroke="${wood}" stroke-width="${n(0.11 * metre)}"/>` +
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
    return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(r)}" fill="url(#${uid}steam)" fill-opacity="${n((0.8 - 0.62 * t) * (1 - 0.62 * strength))}"/>`;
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
  return `<path d="${line}" stroke="${shade}" stroke-width="${n(wide)}"/><path d="${line}" transform="translate(${n(0.22 * way * wide)} 0)" stroke="${bright}" stroke-width="${n(0.5 * wide)}"/>`;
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

/** Three poles at each end that meet at the top, a beam, and a seat on ropes. */
function drawSwing(evening: Evening, { x, foot, metre }: Spot): string {
  const { beam, tall, spread, thick, seat } = SIZE.swing;
  const wood = "#b8925e";
  const wide = thick * metre;
  const top = foot - tall * metre;
  const [lean, high] = [0.1, 0.42 * metre];
  const legs = [-1, 1].flatMap((side) => {
    const end = x + side * (beam / 2) * metre;
    return [
      [-spread, -0.9],
      [spread, -0.5],
      [0.1, 1.3],
    ].map(([aside, toUs]) => {
      const from = {
        x: end + aside * metre,
        y: foot + toUs * TILT * metre,
      };
      const to = { x: end - aside * lean * metre, y: top - high };
      return (
        footShade(from.x, from.y, metre, 0.26) +
        pole(evening, from, to, wide, wood)
      );
    });
  });
  const [a, b] = [-1, 1].map((side) => ({
    x: x + side * (beam / 2 + 0.3) * metre,
    y: top,
  }));
  const low = foot - seat * metre;
  const rope = paint(evening, "#f0e2c4", low);
  const ropes = [-1, 1]
    .map(
      (side) =>
        `M${n(x + side * 1.05 * metre)} ${n(top)}L${n(x + side * 0.85 * metre)} ${n(low)}`,
    )
    .join("");
  const cloth = paint(evening, "#c8322c", low, { lit: 0.6 });
  const trim = paint(evening, "#efc04e", low, { lit: 0.6 });
  // Bright cloth is tied around the poles where they meet.
  const knots = [-1, 1]
    .map((side) => {
      const at = x + side * (beam / 2) * metre;
      const m = metre;
      return `<path d="M${n(at - 0.24 * m)} ${n(top - 0.2 * m)}h${n(0.48 * m)}v${n(0.4 * m)}h${n(-0.48 * m)}Z" fill="${cloth}"/><path d="M${n(at)} ${n(top + 0.15 * m)}l${n(0.42 * m)} ${n(0.95 * m)}l${n(-0.3 * m)} ${n(0.1 * m)}Z" fill="${trim}"/><path d="M${n(at)} ${n(top + 0.15 * m)}l${n(-0.12 * m)} ${n(1.1 * m)}l${n(-0.28 * m)} ${n(-0.12 * m)}Z" fill="${cloth}"/>`;
    })
    .join("");
  return (
    `<ellipse cx="${n(x + castOf(evening) * metre)}" cy="${n(foot)}" rx="${n(1.1 * metre)}" ry="${n(0.16 * metre)}" fill="#16202a" fill-opacity=".26"/>` +
    legs.join("") +
    pole(evening, a, b, 1.1 * wide, wood) +
    `<path d="${ropes}" fill="none" stroke="${rope}" stroke-width="${n(0.075 * metre)}"/>` +
    `<path d="M${n(x - 1 * metre)} ${n(low)}h${n(2 * metre)}v${n(0.2 * metre)}h${n(-2 * metre)}Z" fill="${cloth}"/><path d="M${n(x - 1 * metre)} ${n(low + 0.2 * metre)}h${n(2 * metre)}" stroke="${trim}" stroke-width="${n(0.08 * metre)}"/>` +
    knots
  );
}

/** A colour of the feast: lit from the front after dark, as the lamps do it. */
function dish(evening: Evening, color: string, y: number, lit = 0.62): string {
  const { strength } = evening;
  const seen = paint(evening, color, y - 26, { lit });
  return mix(
    seen,
    mix(mix(color, "#ff9a3c", 0.44), "#1a1010", 0.14),
    0.75 * strength,
  );
}

/** A low table with a cloth on a long rug, and the feast on it. */
function drawTable(evening: Evening, { x, foot, metre: m }: Spot): string {
  const { long, tall, deep } = SIZE.table;
  const half = (long / 2) * m;
  const back = deep * 0.17 * m;
  const top = foot - tall * m;
  const color = (hex: string, lit?: number) => dish(evening, hex, foot, lit);
  const rug =
    `<path d="M${n(x - half - 0.7 * m)} ${n(foot + 0.24 * m)}l${n(0.35 * m)} ${n(-0.5 * m)}h${n(2 * half + 0.7 * m)}l${n(0.35 * m)} ${n(0.5 * m)}Z" fill="${color("#a52a2c")}"/>` +
    `<path d="M${n(x - half - 0.55 * m)} ${n(foot + 0.12 * m)}h${n(2 * half + 1.1 * m)}" stroke="${color("#e6b24a")}" stroke-width="${n(0.09 * m)}" stroke-dasharray="${n(0.24 * m)} ${n(0.16 * m)}"/>`;
  const cloth =
    `<path d="M${n(x - half)} ${n(top)}l${n(0.15 * m)} ${n(-back)}h${n(2 * half - 0.3 * m)}l${n(0.15 * m)} ${n(back)}Z" fill="${color("#fff8ea", 0.8)}"/>` +
    `<path d="M${n(x - half)} ${n(top)}h${n(2 * half)}v${n(0.28 * m)}h${n(-2 * half)}Z" fill="${color("#e4dccb", 0.4)}"/>` +
    `<path d="M${n(x - half)} ${n(top + 0.2 * m)}h${n(2 * half)}" stroke="${color("#c8322c", 0.5)}" stroke-width="${n(0.1 * m)}"/>`;
  const y = top - 0.4 * back;
  const heap = (at: number, wide: number, high: number, hex: string) => {
    const cx = x + at * m;
    return `<path d="M${n(cx - (wide / 2) * m)} ${n(y)}q${n(0.08 * m)} ${n(-high * m)} ${n((wide / 2) * m)} ${n(-high * m)}t${n((wide / 2) * m)} ${n(high * m)}Z" fill="${color(hex, 0.75)}"/><path d="M${n(cx - (wide / 2 + 0.05) * m)} ${n(y)}h${n((wide + 0.1) * m)}l${n(-0.12 * m)} ${n(0.1 * m)}h${n(-(wide - 0.14) * m)}Z" fill="${color("#2f8fa6", 0.6)}"/>`;
  };
  return (
    rug +
    cloth +
    heap(-1.95, 0.7, 0.36, "#d99a40") +
    heap(-1.2, 0.44, 0.24, "#f3ead6") +
    heap(-0.5, 0.52, 0.27, "#c23a30") +
    drawSamovar(evening, { x: x + 0.42 * m, y }, m) +
    heap(1.25, 0.44, 0.24, "#f3ead6") +
    heap(1.95, 0.7, 0.36, "#d99a40")
  );
}

/** The brass urn that the tea comes from. */
function drawSamovar(evening: Evening, { x, y }: Point, m: number): string {
  const color = (hex: string, lit: number) => dish(evening, hex, y, lit);
  const [body, bright] = [color("#c98f34", 0.55), color("#ffe39a", 0.95)];
  return (
    `<path d="M${n(x - 0.16 * m)} ${n(y)}h${n(0.32 * m)}l${n(-0.06 * m)} ${n(-0.14 * m)}q${n(0.2 * m)} ${n(-0.12 * m)} ${n(0.14 * m)} ${n(-0.46 * m)}h${n(-0.48 * m)}q${n(-0.06 * m)} ${n(0.34 * m)} ${n(0.14 * m)} ${n(0.46 * m)}Z" fill="${body}"/>` +
    `<path d="M${n(x - 0.1 * m)} ${n(y - 0.6 * m)}h${n(0.2 * m)}v${n(-0.18 * m)}h${n(-0.2 * m)}Z" fill="${body}"/>` +
    `<path d="M${n(x - 0.12 * m)} ${n(y - 0.54 * m)}q${n(-0.02 * m)} ${n(0.24 * m)} ${n(0.06 * m)} ${n(0.34 * m)}" fill="none" stroke="${bright}" stroke-width="${n(0.08 * m)}"/>`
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
    return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(r)}" fill="url(#${uid}steam)" fill-opacity="${n((0.95 - 0.7 * t) * (1 - 0.5 * strength))}"/>`;
  }).join("");
  return (
    footShade(x, foot + 0.04 * m, m, 0.8) +
    light(
      evening,
      { x, y: foot - 0.2 * m },
      { color: "#ffb55a", wide: 0.2, glow: 1.5 * m },
    ) +
    fire +
    `<path d="${legs}" stroke="${iron}" stroke-width="${n(0.09 * m)}"/>` +
    `<path d="M${n(x - half)} ${n(rim)}q${n(0.04 * m)} ${n(0.52 * m)} ${n(half)} ${n(0.52 * m)}t${n(half)} ${n(-0.52 * m)}Z" fill="${iron}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(half * 1.06)}" ry="${n(0.13 * m)}" fill="${bright}"/><ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(half * 0.9)}" ry="${n(0.085 * m)}" fill="${color("#f3ecda", 0.8)}"/>` +
    steam
  );
}
