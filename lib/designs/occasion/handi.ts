import { type Lane, lane, type Pier } from "../land/lane";
import type { Part } from "../land/porch";
import { ease } from "../noise";
import { clamp, mix, n } from "../svg";
import { BULB, type Evening, glowOf, light, RED } from "./lights";
import { flower, flowerShapes } from "./marigold";
import { castOf, lightOn, paint } from "./paint";
import type { Point } from "./room";
import type { Festive, Layer, Scene } from "./scene";

/** Sizes in metres. */
const SIZE = {
  /** The clay pot, from side to side. A real one is hardly ever wider. */
  pot: 0.42,
  rope: 0.022,
  /** From one thing on the rope to the next, and the room beside the pot. */
  gap: 0.088,
  beside: 0.15,
  leaf: 0.13,
  /** Flowers on a thread, and strips of paper. */
  strand: { count: 6, gap: 0.042 },
  strip: { long: 0.35, wide: 0.036 },
  bulb: 0.045,
} as const;

/** Janmashtami: a painted pot of curd on a rope high over a lane. */
export const handi: Festive = {
  place: () => lane,
  isLate: true,
  draw(scene) {
    const strength = lightsAt(scene);
    const own = (one: Evening) => ({ ...one, strength });
    return [
      { defs: glowOf(scene.evening) },
      scene.onNear(lane, (one, near) => drawWalls(own(one), near)),
      // The pot is much closer than all the rest, so no shade lies over it.
      above(scene.onNear(lane, (one, near) => drawLine(own(one), near))),
    ];
  },
};

const above = ({ land }: Layer): Layer => ({ over: land });

/**
 * How far the bulbs are up. They come on before the Sun is down, because all
 * colours are alike in its last light. The feast is at midnight, and an hour
 * later they go out.
 */
const lightsAt = ({ altitude, minute, isDay }: Scene) =>
  minute >= 12 * 60 || (!isDay && minute < 60) ? ease(5, -2, altitude) : 0;

/**
 * No light goes lower, as a share of the height of the horizon. On a short
 * screen without a line of weather the columns of words begin there.
 */
const LOWEST = 0.732 / 0.665;

/** A colour by day, and in the warm light of the bulbs after dark. */
const tone = (
  evening: Evening,
  color: string,
  y: number,
  { way = 0, by = 1, dim = 0.1 } = {},
) =>
  mix(
    paint(evening, color, y, { lit: lightOn(evening, way) * by, open: 1.12 }),
    mix(mix(color, "#ffb765", 0.12), "#2a1020", dim),
    0.92 * evening.strength,
  );

const stop = (at: number, color: string, share: number) =>
  `<stop offset="${n(at)}" stop-color="${color}" stop-opacity="${n(share)}"/>`;

/** A round light or shadow at a place, in the colours of its stops. */
const roundAt = (id: string, { x, y }: Point, r: number, stops: string) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(x)}" cy="${n(y)}" r="${n(r)}">${stops}</radialGradient>`;

/** Light and shadow on the walls, and the bulbs along them. */
const drawWalls = (evening: Evening, near: Lane) =>
  drawWarmth(evening, near) +
  drawShadow(evening, near) +
  drawBulbs(evening, near);

/** The rope over the lane, and the pot on it. */
const drawLine = (evening: Evening, near: Lane) =>
  `<defs>${flowerShapes(evening)}</defs>` +
  drawRope(evening, near) +
  drawPot(evening, near.hook);

const boxPath = ({ from, to, top, foot }: Part) =>
  `M${n(from)} ${n(top)}H${n(to)}V${n(foot)}H${n(from)}Z`;

/**
 * After dark the bulbs light the walls, and there is light in the windows. Each
 * wall keeps its own colour in it, or the two houses would look like one.
 */
function drawWarmth(evening: Evening, near: Lane): string {
  const { uid, strength, horizon } = evening;
  if (strength === 0) return "";
  const { front, side, panes, piers, hook } = near;
  const { metre } = front;
  const [first, second] = piers;
  const wall = boxPath({ ...front, to: side[0][0] }) + boxPath(first);
  const house = `M${side.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z${boxPath(second)}`;
  const end = LOWEST * horizon;
  // Brightest around the pot. At its edges the wall is nearly as dark as the
  // night, or it would be a bright block below a quiet sky. It reaches a little
  // farther to where the shadow of the pot is.
  const heart = { x: hook.x - 18, y: hook.y + 0.42 * metre };
  // The house close to us hides a part of the second window.
  const glass = panes
    .map((pane) => ({
      ...pane,
      to: Math.min(pane.to, side[0][0]),
      foot: Math.min(pane.foot, end),
    }))
    .filter(({ from, to, top, foot }) => to > from && foot > top);
  const fill = (id: string, d: string) =>
    `<path d="${d}" fill="url(#${uid}${id})" fill-opacity="${n(strength)}"/>`;
  return (
    `<defs>` +
    roundAt(
      `${uid}cream`,
      heart,
      1.12 * metre,
      stop(0, "#cf935a", 0.95) +
        stop(0.36, "#aa6c40", 0.8) +
        stop(0.66, "#6d4232", 0.42) +
        stop(1, "#3a2428", 0),
    ) +
    roundAt(
      `${uid}lip`,
      heart,
      1.1 * metre,
      stop(0.35, "#ffcf9a", 0.62) + stop(1, "#ffcf9a", 0),
    ) +
    roundAt(
      `${uid}teal`,
      { x: second.from + 6, y: second.foot + 0.08 * metre },
      0.8 * metre,
      stop(0, "#2f938c", 0.9) +
        stop(0.45, "#1f6a6d", 0.55) +
        stop(1, "#123c46", 0),
    ) +
    `<linearGradient id="${uid}pane" gradientUnits="userSpaceOnUse" x1="0" y1="${n(end - 0.36 * metre)}" x2="0" y2="${n(end)}">${stop(0, "#ffc766", 0.72)}${stop(0.4, "#ffab48", 0.6)}${stop(1, "#f0a04c", 0)}</linearGradient></defs>` +
    fill("cream", wall) +
    fill("teal", house) +
    fill("pane", glass.map(boxPath).join("")) +
    edges(evening, near)
  );
}

/** The slabs on both walls catch the light, which shows their shape. */
function edges(
  { uid, strength }: Evening,
  { front, side, piers }: Lane,
): string {
  const [a, b] = side;
  const half = 0.028 * front.metre;
  const y = n(front.top + half);
  // The pier stands on it, so its end is before that.
  return `<path d="M${n(piers[0].from - 5)} ${y}H${n(a[0] - 3)}M${n(a[0] - 3)} ${n(a[1] + 1.4 * half)}L${n(b[0])} ${n(b[1] + 1.6 * half)}" stroke="url(#${uid}lip)" stroke-width="${n(2 * half)}" stroke-opacity="${n(strength)}"/>`;
}

/** From here on the bulbs are stronger than the last light of the Sun. */
const BULBS_WIN = 0.75;

/**
 * Which side the light on the pot comes from: -1 left, 1 right. After dark that
 * is the house close to us, where the string of bulbs is nearest.
 */
const sideOf = ({ strength, spots: { lamp } }: Evening) =>
  strength > BULBS_WIN || lamp.right > 0 ? 1 : -1;

/** The pot with all that is above it, as one shape, 100 across like the pot. */
const DROP =
  "M0 -96C-10 -66 -50 -42 -50 0C-50 27 -28 43 0 43C28 43 50 27 50 0C50 -42 10 -66 0 -96Z";
/** Its shadow is several of them, one in the other, so its edge is soft. */
const SOFT = [1.14, 1.07, 1, 0.93, 0.86, 0.79, 0.72];

/**
 * The pot hangs before the wall, so its shadow is lower and to the side, but it
 * begins behind the pot. Apart from it, it would look like a stain. No coconut can
 * be told in it, or it would look like somebody's head and shoulders.
 */
function drawShadow(evening: Evening, { front, side, hook }: Lane): string {
  const { strength, spots, uid } = evening;
  const { direct, up } = spots.lamp;
  const { metre } = front;
  const isLit = strength > BULBS_WIN;
  const share = isLit
    ? 0.13 * ease(BULBS_WIN, 1, strength)
    : 0.17 * (1 - strength) * ease(0.15, 0.6, direct[0]);
  if (share < 0.02) return "";
  const aside = -sideOf(evening) * (0.27 + 0.05 * Math.abs(castOf(evening)));
  const down = (0.09 + 0.06 * up) * metre;
  // The wall is farther off than the pot, so all of it is a little smaller.
  const size = (SIZE.pot * metre) / 100;
  const x = hook.x + aside * metre;
  const y = hook.y + down + (POT * SIZE.pot * hook.metre) / 100;
  const each = 1 - (1 - share) ** (1 / SOFT.length);
  const drops = SOFT.map(
    (by) =>
      `<path transform="translate(${n(x)} ${n(y)})scale(${(size * by).toFixed(3)})" d="${DROP}"/>`,
  ).join("");
  // The shadow of the rope goes up to both sides as far as the wall does.
  const top = y - 96 * size;
  const wall = { ...front, to: side[0][0], top: front.top + 0.1 * metre };
  const long = 4 * (top - wall.top);
  const rope = `M${n(x - long)} ${n(wall.top)}L${n(x)} ${n(top)}L${n(x + long)} ${n(wall.top)}`;
  const color = isLit ? "#1f131c" : "#3a3340";
  return (
    `<clipPath id="${uid}front"><path d="${boxPath(wall)}"/></clipPath>` +
    `<g clip-path="url(#${uid}front)"><g fill="${color}" fill-opacity="${each.toFixed(3)}">${drops}</g><path d="${rope}" fill="none" stroke="${color}" stroke-width="2.6" stroke-opacity="${n(0.4 * share)}"/></g>`
  );
}

const BULBS = [BULB, "#ffc65a", RED, "#6fd0a0"];

/** Bulbs hang in bows along the slabs on both walls, four on each bow. */
function drawBulbs(evening: Evening, { front, side }: Lane): string {
  const { strength } = evening;
  const { metre } = front;
  const [a, b] = side;
  const y = front.top + 0.055 * metre;
  const step = (a[0] - front.from) / 3;
  const sag = 0.1 * metre;
  const bows: [Point, Point][] = [0, 1, 2].map((i) => [
    { x: front.from + i * step, y },
    { x: front.from + (i + 1) * step, y },
  ]);
  bows.push([
    { x: a[0], y: a[1] + 0.07 * metre },
    { x: b[0], y: b[1] + 0.08 * metre },
  ]);
  const cord = bows
    .map(
      ([p, q]) =>
        `M${n(p.x)} ${n(p.y)}Q${n((p.x + q.x) / 2)} ${n((p.y + q.y) / 2 + 2 * sag)} ${n(q.x)} ${n(q.y)}`,
    )
    .join("");
  const r = (SIZE.bulb / 2) * metre;
  const bulbs = bows.flatMap(([p, q]) =>
    BULBS.map((color, j) => {
      const t = (j + 0.5) / BULBS.length;
      const x = p.x + (q.x - p.x) * t;
      const at = p.y + (q.y - p.y) * t + sag * 4 * t * (1 - t) + 0.7 * r;
      if (x > 1000 + r) return "";
      const glass = mix(paint(evening, color, at), color, strength);
      return (
        light(evening, { x, y: at }, { color, wide: r, glow: 8 * r }) +
        `<circle cx="${n(x)}" cy="${n(at)}" r="${n(r)}" fill="${glass}"/>`
      );
    }),
  );
  return `<path d="${cord}" fill="none" stroke="${tone(evening, "#4a4038", y)}" stroke-width="1.2"/>${bulbs.join("")}`;
}

/** Where the rope goes around a pier, on its side toward the lane. */
const tieOf = ({ from, to, top, foot }: Pier, isLeft: boolean): Point => ({
  x: isLeft ? to : from,
  y: top + 0.45 * (foot - top),
});

/** What hangs on the rope, again and again from the pot outward. */
const ROUND = ["leaf", "strand", "strip"] as const;

/** The rope from pier to pier, with all that hangs from it. */
function drawRope(evening: Evening, { piers, hook }: Lane): string {
  const wide = SIZE.rope * (hook.metre / evening.k);
  const hemp = tone(evening, "#b98d4f", hook.y);
  const dark = tone(evening, "#6f4c25", hook.y);
  const ends = piers.map((pier, i) => ({ pier, tie: tieOf(pier, i === 0) }));
  const [from, to] = ends.map(({ tie }) => tie);
  const rope = (d: string, w = wide) =>
    `<path d="${d}" fill="none" stroke="${dark}" stroke-width="${n(w)}"/>` +
    `<path d="${d}" fill="none" stroke="${hemp}" stroke-width="${n(0.72 * w)}" stroke-dasharray="4 1.4"/>`;
  const line = rope(
    `M${n(from.x)} ${n(from.y)}L${n(hook.x)} ${n(hook.y)}L${n(to.x)} ${n(to.y)}`,
  );
  const things = ends.flatMap(({ pier, tie }, half) =>
    placesOn(evening, hook, tie, pier.metre).map((p, i) => {
      const thing = ROUND[i % ROUND.length];
      const isGold = i % 2 === 0;
      const head = flower(evening, p, isGold);
      if (thing === "leaf") return leaves(evening, p) + head;
      if (thing === "strand") return strand(evening, p, isGold) + head;
      // Paper would not last in the rain.
      const color = PAPER[(Math.floor(i / ROUND.length) + half) % 2];
      return (evening.isFalling ? "" : strip(evening, p, color)) + head;
    }),
  );
  const ties = ends.map(({ pier, tie }, i) =>
    knot(rope, pier, tie, i ? 1 : -1),
  );
  return line + ties.join("") + things.join("");
}

type Place = Point & { metre: number };

/**
 * Where things hang between the pot and a pier, all equally far apart. A planet
 * or the Moon that goes down behind the rope stays free.
 */
function placesOn(
  { taken }: Evening,
  hook: Place,
  tie: Point,
  metre: number,
): Place[] {
  const long = Math.hypot(tie.x - hook.x, tie.y - hook.y);
  const places: Place[] = [];
  // What is nearer to us looks larger, and so does the way to the next one.
  for (let off = SIZE.beside * hook.metre; off < long - 0.05 * metre; ) {
    const t = off / long;
    const own = hook.metre + (metre - hook.metre) * t;
    places.push({
      x: hook.x + (tie.x - hook.x) * t,
      y: hook.y + (tie.y - hook.y) * t,
      metre: own,
    });
    off += SIZE.gap * own;
  }
  return places.filter((p) =>
    taken.discs.every(
      ({ x, y, radius }) =>
        Math.abs(p.x - x) > radius + 7 || p.y > y + radius + 9,
    ),
  );
}

/** The rope goes three times around a pier, and its end hangs down. */
function knot(
  rope: (d: string, wide: number) => string,
  { from, to, top, foot }: Pier,
  { x, y }: Point,
  way: number,
): string {
  const step = 0.17 * (foot - top);
  const turns = [-step, 0, step]
    .map(
      (off, i) =>
        `M${n(from - 0.6)} ${n(y + off + 2 - i)}Q${n((from + to) / 2)} ${n(y + off + 3)} ${n(Math.min(1001, to + 0.6))} ${n(y + off + i)}`,
    )
    .join("");
  const tail = `M${n(x + way * 3)} ${n(y)}q${n(way * 7)} ${n(1.6 * step)} ${n(way * 3)} ${n(4 * step)}`;
  const cross = `M${n(x)} ${n(y - 1.3 * step)}L${n(x + way * 6)} ${n(y + 1.3 * step)}M${n(x + way * 6)} ${n(y - 1.2 * step)}L${n(x)} ${n(y + 1.3 * step)}`;
  return rope(turns + tail, 3.8) + rope(cross, 5);
}

/** Marigolds on a thread, one below the other. */
const strand = (evening: Evening, p: Place, isGold: boolean) =>
  Array.from({ length: SIZE.strand.count }, (_, i) => {
    const y = p.y + (i + 1) * SIZE.strand.gap * p.metre;
    return flower(evening, { ...p, y }, i % 2 === 0 ? !isGold : isGold);
  }).join("");

/** Two mango leaves that hang from the rope. */
function leaves(evening: Evening, { x, y, metre }: Place): string {
  const long = SIZE.leaf * metre;
  const half = 0.17 * long;
  const shape = `M0 0C${n(1.5 * half)} ${n(0.3 * long)} ${n(1.1 * half)} ${n(0.7 * long)} 0 ${n(long)}C${n(-1.1 * half)} ${n(0.7 * long)} ${n(-1.5 * half)} ${n(0.3 * long)} 0 0Z`;
  const rib = tone(evening, "#9cc46a", y);
  return [17, -17]
    .map((turn, i) => {
      const green = tone(evening, i ? "#4a9440" : "#34752f", y);
      return `<g transform="translate(${n(x)} ${n(y)})rotate(${turn})"><path d="${shape}" fill="${green}"/><path d="M0 2V${n(0.86 * long)}" stroke="${rib}" stroke-width=".9"/></g>`;
    })
    .join("");
}

const PAPER = ["#e8338a", "#2a8fd6"];

/** A strip of thin paper. The same wind moves all of them. */
function strip(evening: Evening, { x, y, metre }: Place, color: string) {
  const [long, wide] = [SIZE.strip.long * metre, SIZE.strip.wide * metre];
  const off = 0.035 * metre;
  const d = `M${n(x)} ${n(y)}C${n(x + off)} ${n(y + 0.3 * long)} ${n(x - off)} ${n(y + 0.62 * long)} ${n(x + 0.6 * off)} ${n(y + long)}`;
  return `<path d="${d}" fill="none" stroke="${tone(evening, color, y)}" stroke-width="${n(wide)}"/>`;
}

/** How far below the rope its middle is, in the measure of the pot. */
const POT = 98;

/** The pot is drawn as if it was 100 across, around the middle of its belly. */
const BODY =
  "M-21 -43C-24 -34 -50 -28 -50 0C-50 27 -28 43 0 43C28 43 50 27 50 0C50 -28 24 -34 21 -43Z";

/** The pot in its net of rope, with a coconut on top and flowers at its neck. */
function drawPot(evening: Evening, hook: Place): string {
  const { uid, strength, spots } = evening;
  const size = (SIZE.pot * hook.metre) / 100;
  const y = hook.y + POT * size;
  const day = 1 - strength;
  const lit = sideOf(evening);
  const bright = {
    x: 26 * (day > 0.5 ? clamp(1.8 * spots.lamp.right, -1, 1) : 0.7 * lit),
    y: -18,
  };
  const clay = roundAt(
    `${uid}clay`,
    bright,
    66,
    stop(0, "#fff3d0", 0.34 + 0.08 * day) +
      stop(0.3, "#ffe0a8", 0.12) +
      stop(0.55, "#3a0a1c", 0) +
      stop(1, "#3a0a1c", 0.52 + 0.1 * day),
  );
  const color = (hex: string, by = 1, dim = 0.05) =>
    tone(evening, hex, y - 20, { by, dim });
  const rimlight = `<linearGradient id="${uid}rim" gradientUnits="userSpaceOnUse" x1="${50 * lit}" y1="-22" x2="${10 * lit}" y2="8">${stop(0, "#fff0c8", 0.5 + 0.3 * strength)}${stop(0.6, "#ffd890", 0.25)}${stop(1, "#ffd890", 0)}</linearGradient>`;
  /** A band around it. We look at it from a little above. */
  const band = (at: number, wide: number, hex: string) =>
    `<path d="M-54 ${at - 4}Q0 ${at + 8} 54 ${at - 4}" fill="none" stroke="${color(hex)}" stroke-width="${wide}"/>`;
  const on = (x: number, at: number) => at + 2 - 6 * (x / 54) ** 2;
  // Toward the sides the pattern gets narrower, as it goes around.
  const round = (count: number) =>
    Array.from({ length: count }, (_, i) => {
      const angle = (((i + 0.5) / count) * 2 - 1) * 1.45;
      return { x: 50 * Math.sin(angle), wide: Math.cos(angle) };
    });
  const dots = round(9)
    .map(
      ({ x, wide }) =>
        `<ellipse cx="${n(x)}" cy="${n(on(x, 0))}" rx="${n(4.4 * wide)}" ry="4.4" fill="${color("#ffffff", 1.2)}"/>`,
    )
    .join("");
  const teeth = (at: number, tall: number, hex: string) =>
    `<path d="${round(11)
      .map(
        ({ x, wide }) =>
          `M${n(x - 5.6 * wide)} ${n(on(x, at))}h${n(11.2 * wide)}L${n(x)} ${n(on(x, at) + tall)}Z`,
      )
      .join("")}" fill="${color(hex)}"/>`;
  const body =
    `<defs>${clay}${rimlight}<clipPath id="${uid}pot"><path d="${BODY}"/></clipPath></defs>` +
    `<g clip-path="url(#${uid}pot)"><path d="${BODY}" fill="${color("#d8402a")}"/>` +
    band(0, 17, "#1687a0") +
    band(-10, 3, "#ffd23c") +
    band(10, 3, "#ffd23c") +
    dots +
    teeth(-13, -10, "#fff4dc") +
    teeth(13, 11, "#fff4dc") +
    `<path d="${BODY}" fill="url(#${uid}clay)"/>` +
    // Light from the side runs along one edge of it, and only there.
    `<path d="${BODY}" fill="none" stroke="url(#${uid}rim)" stroke-width="9"/></g>`;
  const rim =
    `<path d="M-27 -48Q0 -40 27 -48L25 -41Q0 -33 -25 -41Z" fill="${color("#b8331f")}"/>` +
    `<ellipse cy="-48" rx="27" ry="5" fill="${color("#fffaf0", 1.2)}" stroke="${color("#b8331f")}" stroke-width="2.4"/>`;
  const cord = (d: string) =>
    `<path d="${d}" fill="none" stroke="${color("#6f4c25")}" stroke-width="4"/><path d="${d}" fill="none" stroke="${color("#c79a58")}" stroke-width="2.4"/>`;
  const net = cord(`M0 ${-POT}L-28 -46M0 ${-POT}L28 -46`);
  // Leaves lie around the mouth, and the coconut stands clear of them.
  const top = [-52, 52, -122, 122, -88, 88]
    .map(
      (turn) =>
        `<path transform="translate(${turn < 0 ? -12 : 12} -49)rotate(${turn})" d="M0 0C9 -8 8 -20 0 -33C-8 -20 -9 -8 0 0Z" fill="${color(Math.abs(turn) === 88 ? "#58a544" : "#3f8a3a")}"/>`,
    )
    .join("");
  const nut =
    `<path d="M-4 -80Q-5 -86 -2 -90L0 -86L2 -90Q5 -86 4 -80Z" fill="${color("#d9b070")}"/>` +
    `<circle cy="-65" r="18.5" fill="${color("#8a5229")}"/><circle cx="-3" cy="-68" r="13" fill="${color("#a86d3c")}"/>` +
    `<path d="M-8 -80Q-16 -65 -8 -50M1 -83Q-3 -65 1 -47M9 -80Q16 -65 9 -50" fill="none" stroke="${color("#6b3f1e")}" stroke-width="1.7"/>`;
  // A garland lies around the neck and hangs down in front.
  const garland = Array.from({ length: 9 }, (_, i) => {
    const x = -31 + 7.75 * i;
    const at = {
      x: hook.x + x * size,
      y: y + (-41 + 10 * (1 - (x / 31) ** 2)) * size,
      metre: hook.metre,
    };
    return flower(evening, at, i % 2 === 0);
  }).join("");
  return (
    `<g transform="translate(${n(hook.x)} ${n(y)})scale(${size.toFixed(3)})">` +
    net +
    body +
    rim +
    top +
    nut +
    `<circle cy="${-POT}" r="5.5" fill="${color("#c79a58")}" stroke="${color("#6f4c25")}" stroke-width="1.4"/></g>` +
    garland
  );
}
