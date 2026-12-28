import { hash } from "../land/canvas";
import { type Lane, lane, type Pier } from "../land/lane";
import type { Part } from "../land/porch";
import { ease } from "../noise";
import { mix, n } from "../svg";
import { BULB, type Evening, glowOf, light, RED } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import type { Point } from "./room";
import type { Festive, Layer, Scene } from "./scene";

/** Sizes in metres. */
const SIZE = {
  /** The clay pot, from side to side. */
  pot: 0.58,
  rope: 0.026,
  /** A marigold, from one to the next on the rope, and a mango leaf below it. */
  flower: 0.066,
  gap: 0.112,
  leaf: 0.17,
  bulb: 0.055,
} as const;

/** The pot hangs over the middle of the lane, so many units a metre. */
const METRE = 139;
const X = 832;
/** How far above our eyes the rope is where the pot hangs, in units. */
const KNOT = 63;

/** Janmashtami: a painted pot of curd on a rope high over a lane. */
export const handi: Festive = {
  place: () => lane,
  isLate: true,
  draw(scene) {
    const { evening } = scene;
    const own = (one: Evening) =>
      isLit(scene) ? one : { ...one, strength: 0 };
    return [
      { defs: shades(own(evening)) + glowOf(evening) },
      scene.onNear(lane, (one, near) => drawWalls(own(one), near)),
      // The pot is much closer than all the rest, so no shade lies over it.
      above(scene.onNear(lane, (one, near) => drawLine(own(one), near))),
    ];
  },
};

const above = ({ land }: Layer): Layer => ({ over: land });

/** The feast is at midnight. A while later the bulbs go out. */
const isLit = ({ minute, isDay }: Scene) =>
  minute >= 12 * 60 || (!isDay && minute < 60);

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

/** The colours that go over the pot, and the light on the walls. */
function shades({
  uid,
  strength,
  horizon,
  k,
  spots: { lamp },
}: Evening): string {
  const day = 1 - strength;
  const stop = (at: number, color: string, share: number) =>
    `<stop offset="${at}" stop-color="${color}" stop-opacity="${n(share)}"/>`;
  const side = 26 * Math.max(-1, Math.min(1, 1.8 * lamp.right * day));
  return (
    `<radialGradient id="${uid}clay" gradientUnits="userSpaceOnUse" cx="${n(side)}" cy="-16" r="66">${stop(0, "#fff3d0", 0.34 + 0.08 * day)}${stop(0.3, "#ffe0a8", 0.12)}${stop(0.55, "#3a0a1c", 0)}${stop(1, "#3a0a1c", 0.5 + 0.12 * day)}</radialGradient>` +
    `<linearGradient id="${uid}pane" gradientUnits="userSpaceOnUse" x1="0" y1="${n(horizon + 86 * k)}" x2="0" y2="${n(horizon + 172 * k)}">${stop(0, "#ffd084", 0.95)}${stop(0.4, "#f7b45e", 0.7)}${stop(1, "#f0a04c", 0)}</linearGradient>` +
    `<radialGradient id="${uid}soft">${stop(0.45, "#3a3340", 0.22)}${stop(1, "#3a3340", 0)}</radialGradient>` +
    `<radialGradient id="${uid}warm">${stop(0, "#ffd08a", 0.95)}${stop(0.45, "#f7a35c", 0.5)}${stop(1, "#d9703c", 0)}</radialGradient>`
  );
}

/** Light and shadow on the walls, and the bulbs along them. */
const drawWalls = (evening: Evening, near: Lane) =>
  drawWarmth(evening, near) +
  drawShadow(evening, near) +
  drawBulbs(evening, near);

/** The rope over the lane, and the pot in its middle. */
function drawLine(evening: Evening, { piers }: Lane): string {
  const { horizon, k } = evening;
  const knot = { x: X, y: horizon - KNOT * k };
  return (
    drawRope(evening, [tieOf(piers[0]), knot, tieOf(piers[1])], piers) +
    drawPot(evening, knot, METRE * k)
  );
}

/** Where the rope goes around a pier, on its side toward the lane. */
const tieOf = ({ from, to, top, foot }: Pier): Point => ({
  x: from < 800 ? to : from,
  y: top + 0.42 * (foot - top),
});

const boxPath = ({ from, to, top, foot }: Part) =>
  `M${n(from)} ${n(top)}H${n(to)}V${n(foot)}H${n(from)}Z`;

/** After dark the bulbs light the walls, and there is light in the windows. */
function drawWarmth(evening: Evening, near: Lane): string {
  const { uid, strength, horizon, k } = evening;
  if (strength === 0) return "";
  const { front, side, panes, end, piers } = near;
  const [first, second] = piers;
  const wall = `${boxPath({ ...front, foot: end })}${boxPath(first)}`;
  const house = `M${side.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z${boxPath(second)}`;
  const pool = (
    clip: string,
    [cx, cy]: [number, number],
    [rx, ry]: [number, number],
    share: number,
  ) =>
    `<ellipse clip-path="url(#${uid}${clip})" cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry * k)}" fill="url(#${uid}warm)" fill-opacity="${n(share * strength)}"/>`;
  return (
    `<clipPath id="${uid}wall"><path d="${wall}"/></clipPath><clipPath id="${uid}house"><path d="${house}"/></clipPath>` +
    pool("wall", [X, horizon - 30 * k], [260, 170], 0.95) +
    pool("wall", [X, horizon - 10 * k], [130, 100], 0.5) +
    pool("house", [second.from, horizon - 40 * k], [150, 150], 0.55) +
    `<path d="${panes.map(boxPath).join("")}" fill="url(#${uid}pane)" fill-opacity="${n(strength)}"/>` +
    edges(evening, near)
  );
}

/** The slabs on both walls catch the light, which shows their shape. */
function edges({ strength }: Evening, { front, side }: Lane): string {
  const [a, b] = side;
  const y = front.top + 0.03 * front.metre;
  return `<path d="M${n(front.from - 4)} ${n(y)}H${n(a[0] - 5)}M${n(a[0] - 4)} ${n(a[1] + 4)}L${n(b[0])} ${n(b[1] + 5)}" stroke="#ffc48a" stroke-width="6" stroke-opacity="${n(0.5 * strength)}"/>`;
}

/** In the Sun the pot throws a soft shadow on the front across the lane. */
function drawShadow(evening: Evening, { front }: Lane): string {
  const { strength, horizon, k, spots, uid } = evening;
  const { direct, up } = spots.lamp;
  const share = (1 - strength) * ease(0.15, 0.6, direct[0]);
  if (share === 0) return "";
  // Farther to the side it would not look like the shadow of this pot.
  const x = X - 14 + 0.45 * castOf(evening) * front.metre;
  const y = horizon + (20 + 20 * up) * k;
  const r = 0.64 * SIZE.pot * front.metre;
  return (
    `<clipPath id="${uid}front"><path d="${boxPath({ ...front, foot: horizon + 200 * k })}"/></clipPath>` +
    `<ellipse clip-path="url(#${uid}front)" cx="${n(x)}" cy="${n(y)}" rx="${n(r)}" ry="${n(0.88 * r)}" fill="url(#${uid}soft)" fill-opacity="${n(share)}"/>`
  );
}

const BULBS = [BULB, "#ffc65a", RED, BULB, "#ffc65a", "#6fd0a0"];

/** Bulbs hang in bows along the slabs on both walls. */
function drawBulbs(evening: Evening, { front, piers, side }: Lane): string {
  const { strength, k } = evening;
  const [first] = piers;
  const edge = front.top + 0.05 * front.metre;
  const ways: [Point, Point, number][] = [];
  const stop = 938;
  for (let i = 0; i < 4; i++) {
    const step = (stop - first.from) / 4;
    ways.push([
      { x: first.from + i * step, y: edge },
      { x: first.from + (i + 1) * step, y: edge },
      14 * k,
    ]);
  }
  const [a, b] = side;
  ways.push([
    { x: a[0], y: a[1] + 7 * k },
    { x: b[0], y: b[1] + 8 * k },
    14 * k,
  ]);
  const cord = ways
    .map(
      ([p, q, sag]) =>
        `M${n(p.x)} ${n(p.y)}Q${n((p.x + q.x) / 2)} ${n((p.y + q.y) / 2 + 2 * sag)} ${n(q.x)} ${n(q.y)}`,
    )
    .join("");
  const r = (SIZE.bulb / 2) * front.metre;
  const bulbs = ways.flatMap(([p, q, sag], i) =>
    Array.from({ length: 5 }, (_, j) => {
      const t = (j + 0.5) / 5;
      const x = p.x + (q.x - p.x) * t;
      const y = p.y + (q.y - p.y) * t + sag * 4 * t * (1 - t) + 0.7 * r;
      const color = BULBS[(i * 5 + j) % BULBS.length];
      return (
        light(evening, { x, y }, { color, wide: r, glow: 26 }) +
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${mix(paint(evening, color, y), color, strength)}"/>`
      );
    }),
  );
  return `<path d="${cord}" fill="none" stroke="${tone(evening, "#4a4038", edge)}" stroke-width="1.2"/>${bulbs.join("")}`;
}

/** The rope from pier to pier, with all that hangs from it. */
function drawRope(
  evening: Evening,
  [from, knot, to]: [Point, Point, Point],
  piers: Pier[],
): string {
  const { k, seed, isRaining } = evening;
  const metre = METRE * k;
  const wide = SIZE.rope * METRE;
  const hemp = tone(evening, "#b98d4f", knot.y);
  const dark = tone(evening, "#6f4c25", knot.y);
  const d = `M${n(from.x)} ${n(from.y)}L${n(knot.x)} ${n(knot.y)}L${n(to.x)} ${n(to.y)}`;
  const rope =
    `<path d="${d}" fill="none" stroke="${dark}" stroke-width="${n(wide)}"/>` +
    `<path d="${d}" fill="none" stroke="${hemp}" stroke-width="${n(0.72 * wide)}" stroke-dasharray="4 1.4"/>`;
  // It goes three times around each pier, and its end hangs down.
  const loops = piers
    .map((pier) => {
      const { x, y } = tieOf(pier);
      const way = x === pier.to ? -1 : 1;
      const [a, b] = [pier.from - 0.6, pier.to + 0.6];
      const turns = [-6, 0, 6]
        .map(
          (off, i) =>
            `M${n(a)} ${n(y + off + 2 - i)}Q${n((a + b) / 2)} ${n(y + off + 3)} ${n(b)} ${n(y + off + i)}`,
        )
        .join("");
      const tail = `M${n(x + way * 2)} ${n(y)}q${n(way * 7)} 10 ${n(way * 3)} 25`;
      return (
        `<path d="${turns}${tail}" fill="none" stroke="${dark}" stroke-width="4"/><path d="${turns}${tail}" fill="none" stroke="${hemp}" stroke-width="2.4" stroke-dasharray="4 1.2"/>` +
        `<path d="M${n(x)} ${n(y - 7)}L${n(x + way * 5)} ${n(y + 7)}M${n(x + way * 5)} ${n(y - 6)}L${n(x)} ${n(y + 7)}" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>` +
        `<path d="M${n(x)} ${n(y - 7)}L${n(x + way * 5)} ${n(y + 7)}M${n(x + way * 5)} ${n(y - 6)}L${n(x)} ${n(y + 7)}" stroke="${hemp}" stroke-width="3.2" stroke-linecap="round"/>`
      );
    })
    .join("");
  const parts: string[] = [];
  const ribbons: string[] = [];
  [from, to].forEach((end, half) => {
    const long = Math.hypot(end.x - knot.x, end.y - knot.y) / metre;
    const count = Math.floor((long - 0.1) / SIZE.gap);
    const at = (t: number): Point => ({
      x: knot.x + (end.x - knot.x) * t,
      y: knot.y + (end.y - knot.y) * t,
    });
    // A planet or the Moon that goes down behind the rope stays free.
    const places = Array.from({ length: count }, (_, i) =>
      at((0.1 + (i + 0.5) * SIZE.gap) / long),
    ).filter((p) =>
      evening.taken.discs.every(
        ({ x, y, radius }) =>
          Math.abs(p.x - x) > radius + 6 || p.y > y + radius + 8,
      ),
    );
    places.forEach((p, i) => {
      parts.push(leaf(evening, p, 16 * (hash(i, half, seed) - 0.5), metre));
    });
    places.forEach((p, i) => {
      if (i % 3 === 1) parts.push(strand(evening, p, metre, 5));
      parts.push(flower(evening, p, i, metre));
    });
    // Paper would not last in the rain.
    if (!isRaining)
      places.forEach((p, i) => {
        if (i > 0 && i % 3 !== 1)
          ribbons.push(ribbon(evening, p, half * 3 + i, metre));
      });
  });
  return ribbons.join("") + rope + loops + parts.join("");
}

const MARIGOLD = ["#ff8a14", "#ffc21f"];

function flower(evening: Evening, { x, y }: Point, i: number, metre: number) {
  const r = (SIZE.flower / 2) * metre;
  const color = MARIGOLD[i % 2];
  return (
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${tone(evening, mix(color, "#c04a08", 0.35), y)}"/>` +
    `<circle cx="${n(x)}" cy="${n(y - 0.12 * r)}" r="${n(0.72 * r)}" fill="${tone(evening, color, y, { by: 1.4, dim: 0 })}"/>`
  );
}

/** Marigolds on a thread, one below the other. */
const strand = (evening: Evening, p: Point, metre: number, count: number) =>
  Array.from({ length: count }, (_, i) =>
    flower(
      evening,
      { x: p.x, y: p.y + (i + 1) * 0.86 * SIZE.flower * metre },
      i + 1,
      metre,
    ),
  ).join("");

/** A mango leaf that hangs from the rope. */
function leaf(evening: Evening, { x, y }: Point, turn: number, metre: number) {
  const long = SIZE.leaf * metre;
  const half = 0.17 * long;
  return `<g transform="translate(${n(x)} ${n(y)})rotate(${n(turn)})"><path d="M0 0C${n(1.5 * half)} ${n(0.3 * long)} ${n(1.1 * half)} ${n(0.7 * long)} 0 ${n(long)}C${n(-1.1 * half)} ${n(0.7 * long)} ${n(-1.5 * half)} ${n(0.3 * long)} 0 0Z" fill="${tone(evening, "#3f8a3a", y)}"/><path d="M0 2V${n(0.86 * long)}" stroke="${tone(evening, "#9cc46a", y)}" stroke-width=".9"/></g>`;
}

const PAPER = [
  "#e8338a",
  "#2a9fd6",
  "#ffd02e",
  "#7a4fd0",
  "#22a884",
  "#f0503a",
];

/** A strip of thin paper that the wind moves a little. */
function ribbon(evening: Evening, { x, y }: Point, i: number, metre: number) {
  const color = PAPER[i % PAPER.length];
  const long = (0.42 + 0.16 * hash(i, 4, evening.seed)) * metre;
  const wide = 0.045 * metre;
  const off = (0.03 + 0.05 * hash(i, 5, evening.seed)) * metre;
  const line = (way: number) =>
    `C${n(x + way + off)} ${n(y + 0.3 * long)} ${n(x + way - off)} ${n(y + 0.6 * long)} ${n(x + way + off)} ${n(y + long)}`;
  return `<path d="M${n(x)} ${n(y)}${line(0)}" fill="none" stroke="${tone(evening, color, y)}" stroke-width="${n(wide)}"/>`;
}

/** The pot is drawn as if it was 100 across, around the middle of its belly. */
const BODY =
  "M-21 -43C-24 -34 -50 -28 -50 0C-50 27 -28 43 0 43C28 43 50 27 50 0C50 -28 24 -34 21 -43Z";

/** The pot in its net of rope, with a coconut on top and flowers at its neck. */
function drawPot(evening: Evening, knot: Point, metre: number): string {
  const { uid } = evening;
  const size = (SIZE.pot * metre) / 100;
  const y = knot.y + 108 * size;
  const color = (hex: string, by = 1, dim = 0.05) =>
    tone(evening, hex, y - 20, { by, dim });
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
    `<clipPath id="${uid}pot"><path d="${BODY}"/></clipPath>` +
    `<g clip-path="url(#${uid}pot)"><path d="${BODY}" fill="${color("#d8402a")}"/>` +
    band(0, 17, "#1687a0") +
    band(-10, 3, "#ffd23c") +
    band(10, 3, "#ffd23c") +
    dots +
    teeth(-13, -10, "#fff4dc") +
    teeth(13, 11, "#fff4dc") +
    `<path d="${BODY}" fill="url(#${uid}clay)"/></g>`;
  const rim =
    `<path d="M-27 -48Q0 -40 27 -48L25 -41Q0 -33 -25 -41Z" fill="${color("#b8331f")}"/>` +
    `<ellipse cy="-48" rx="27" ry="5" fill="${color("#fffaf0", 1.2)}" stroke="${color("#b8331f")}" stroke-width="2.4"/>`;
  const cord = (d: string) =>
    `<path d="${d}" fill="none" stroke="${color("#6f4c25")}" stroke-width="4"/><path d="${d}" fill="none" stroke="${color("#c79a58")}" stroke-width="2.4"/>`;
  const net = cord("M0 -108L-28 -46M0 -108L28 -46");
  // Leaves lie around the mouth, and the coconut stands clear of them.
  const top = [-52, 52, -122, 122, -88, 88]
    .map(
      (turn) =>
        `<path transform="translate(${turn < 0 ? -12 : 12} -49)rotate(${turn})" d="M0 0C9 -8 8 -20 0 -33C-8 -20 -9 -8 0 0Z" fill="${color(Math.abs(turn) === 88 ? "#58a544" : "#3f8a3a")}" stroke="${color("#2c6a2e")}"/>`,
    )
    .join("");
  const nut =
    `<path d="M-6 -80Q-7 -90 -2 -97L0 -90L3 -97Q7 -90 6 -80Z" fill="${color("#d9b070")}"/>` +
    `<circle cy="-65" r="18.5" fill="${color("#8a5229")}"/><circle cx="-3" cy="-68" r="13" fill="${color("#a86d3c")}"/>` +
    `<path d="M-8 -80Q-16 -65 -8 -50M1 -83Q-3 -65 1 -47M9 -80Q16 -65 9 -50" fill="none" stroke="${color("#6b3f1e")}" stroke-width="1.7"/>`;
  const px = (x: number, at: number): Point => ({
    x: knot.x + x * size,
    y: y + at * size,
  });
  // A garland lies around the neck and hangs down in front.
  const garland = Array.from({ length: 11 }, (_, i) => {
    const x = -30 + 6 * i;
    return flower(evening, px(x, -40 + 9 * (1 - (x / 30) ** 2)), i, metre);
  }).join("");
  return (
    `<g transform="translate(${n(knot.x)} ${n(y)})scale(${size.toFixed(3)})">` +
    net +
    body +
    rim +
    top +
    nut +
    `<circle cy="-108" r="5.5" fill="${color("#c79a58")}" stroke="${color("#6f4c25")}" stroke-width="1.4"/></g>` +
    garland
  );
}
