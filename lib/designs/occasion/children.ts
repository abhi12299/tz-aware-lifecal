import { hash } from "../land/canvas";
import { LENS } from "../land/near";
import {
  facesOf,
  onPost,
  onSide,
  onTop,
  type Parapet,
  parapet,
  type Spot,
} from "../land/parapet";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree, type Point, type Taken } from "./room";
import type { Festive, Scene } from "./scene";

/**
 * Children's Day in Korea, Taiwan and elsewhere: large pinwheels in painted pots
 * on the wall of our terrace, balloons on its post, and chalk drawings below.
 */

/** Sizes in metres. */
const METRES = {
  pot: { tall: 0.1, wide: 0.13 },
  stick: 0.012,
  balloon: 0.27,
  plane: 0.3,
};

interface Pinwheel {
  /** How far off it stands, and half its width. */
  away: number;
  half: number;
  /** The front of its paper, and the back that is folded over. */
  papers: [front: string, back: string][];
  pot: [clay: string, dots: string];
}

const RED = "#e8352b";
const YELLOW = "#ffc51f";
const BLUE = "#2378d8";
const GREEN = "#1fa65a";
const PINK = "#f2609c";
const VIOLET = "#7b45b8";
const ORANGE = "#f77f1e";
const TEAL = "#16a3a8";

const PINWHEELS: Pinwheel[] = [
  {
    ...{ away: 2.22, half: 0.158 },
    papers: [
      [RED, YELLOW],
      [YELLOW, ORANGE],
      [BLUE, "#8cc8ff"],
      [GREEN, "#a8e08a"],
    ],
    pot: ["#2f7fd0", "#fff6dc"],
  },
  {
    ...{ away: 2.96, half: 0.155 },
    papers: [
      [PINK, "#ffd0e0"],
      [VIOLET, "#cda8f0"],
    ],
    pot: ["#f0b429", "#e0402f"],
  },
  {
    ...{ away: 3.92, half: 0.15 },
    papers: [
      [ORANGE, "#ffe08a"],
      [TEAL, "#a6ecdf"],
    ],
    pot: ["#d9483a", "#fff6dc"],
  },
];

const BALLOONS: { at: [number, number]; color: string }[] = [
  { at: [-0.17, 0.66], color: RED },
  { at: [0.13, 0.72], color: YELLOW },
  { at: [-0.04, 0.93], color: BLUE },
];

export const children: Festive = {
  place: () => parapet,
  draw(scene) {
    const { evening, isDry, isFalling, isFlying, onNear } = scene;
    return [
      { defs: roundOf(evening) },
      onNear(parapet, (own, wall) => drawWall(own, wall, { isDry, isFalling })),
      ...(isFlying ? [{ sky: drawPlane(scene) }] : []),
    ];
  },
};

type Tone = (color: string, open?: number) => string;

/** A colour on the wall. After dark the light from the door behind us is on it. */
function toneOf(evening: Evening, y: number): Tone {
  const lit = 0.2 + 0.8 * lightOn(evening, 0);
  return (color, open = 1) =>
    mix(
      paint(evening, color, y, { lit, open }),
      mix(color, "#ffb566", 0.16),
      0.93 * evening.strength,
    );
}

const place = ({ x, y }: Point) => `${n(x)} ${n(y)}`;
const outline = (corners: [x: number, y: number][]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

function drawWall(
  evening: Evening,
  wall: Parapet,
  { isDry, isFalling }: Pick<Scene, "isDry" | "isFalling">,
): string {
  const { strength } = evening;
  return (
    (strength > 0 ? doorlight(evening, wall) : "") +
    // Rain washes chalk away, and nobody leaves balloons out in it.
    (isFalling ? "" : drawChalk(evening, wall)) +
    (isDry ? drawBalloons(evening, wall) : "") +
    placeWheels(evening, wall)
      .reverse()
      .map((one, i) => drawPinwheel(evening, one, i))
      .join("")
  );
}

/** Warm light from the open door behind us, on all sides that we see. */
function doorlight(evening: Evening, wall: Parapet): string {
  const { uid, strength } = evening;
  const { top, slab, side, post, cap } = facesOf(wall);
  const face = (corners: [number, number][], share: number) =>
    `<path d="${outline(corners)}" fill="url(#${uid}door)" fill-opacity="${n(share * strength)}"/>`;
  const { y } = onTop(wall, wall.far);
  const end = 0.752 * (evening.horizon / 0.665);
  return (
    `<linearGradient id="${uid}door" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y)}" x2="0" y2="${n(end)}"><stop offset="0" stop-color="#ffc788"/><stop offset=".45" stop-color="#f3a864" stop-opacity=".72"/><stop offset="1" stop-color="#e08a4a" stop-opacity="0"/></linearGradient>` +
    face(post, 0.42) +
    face(cap, 0.7) +
    face(side, 0.4) +
    face(slab, 0.52) +
    face(top, 0.78)
  );
}

interface Placed extends Pinwheel {
  at: Spot;
  hub: Point;
  /** Half its width in units. None if there is only room for its pot. */
  r: number;
}

/** Each stands where no planet, no name and neither Sun nor Moon is behind it. */
function placeWheels({ taken }: Evening, wall: Parapet): Placed[] {
  const placed: Placed[] = [];
  const big: Taken = { ...taken, stars: [], lines: [] };
  for (const one of PINWHEELS) {
    const sized = (size: number, shifts: number[]) =>
      shifts.map((shift): Placed => {
        const at = onTop(wall, Math.max(2.2, one.away + shift));
        const r = one.half * size * at.metre;
        const high = METRES.pot.tall * at.metre + 1.38 * r;
        return { ...one, at, r, hub: { x: at.x, y: at.y - high } };
      });
    const isApart = ({ at, r }: Placed) =>
      placed.every((other) => Math.abs(at.x - other.at.x) > r + other.r - 9);
    // A large one before a dotted line is better than a small one beside it.
    const best = [1, 0.8, 0.62]
      .flatMap((size) => [
        ...[taken, big].map((sky) => ({ sky, size, shifts: [0, 0.1, -0.1] })),
        { sky: big, size, shifts: [0.26, -0.26, 0.4] },
      ])
      .map(({ sky, size, shifts }) =>
        sized(size, shifts).find(
          (p) => isApart(p) && isFree(sky, p.hub, p.r, p.r),
        ),
      )
      .find((found) => found);
    placed.push(best ?? { ...sized(1, [0])[0], r: 0 });
  }
  return placed;
}

/** One pinwheel on its stick in a painted pot. */
function drawPinwheel(
  evening: Evening,
  { at, hub, r, papers, pot }: Placed,
  i: number,
): string {
  const { strength, seed, hour } = evening;
  const { x, y, metre } = at;
  const tone = toneOf(evening, hub.y);
  // They turn in the wind, so each hour finds them in another place. The stick
  // is always seen between two blades.
  const turn = 5 + 34 * hash(Math.floor(hour), i + 3, seed + 821);
  const blade = (d: string, color: string, quarter: number) =>
    `<path d="${d}" transform="rotate(${90 * quarter})" fill="${color}"/>`;
  const p = (...values: number[]) => values.map((v) => n(v * r)).join(" ");
  // A square of paper, cut from its corners. Every second tip is at the hub.
  const back = `M0 0L${p(0, -0.98)}Q${p(0.46, -1.06)} ${p(0.74, -0.68)}Q${p(0.5, -0.24)} 0 0Z`;
  const fold = `M0 0C${p(0.02, -0.4)} ${p(0.26, -0.72)} ${p(0.74, -0.68)}Q${p(0.5, -0.24)} 0 0Z`;
  const crease = `M0 0L${p(0, -0.98)}Q${p(0.16, -0.6)} 0 0Z`;
  const blades = [0, 1, 2, 3]
    .map((quarter) => {
      const [front, other] = papers[quarter % papers.length];
      return (
        blade(back, tone(front), quarter) +
        blade(crease, tone(mix(front, "#1a1030", 0.24)), quarter) +
        blade(fold, tone(other, 1.05), quarter)
      );
    })
    .join("");
  const pin = `<circle r="${n(0.095 * r)}" fill="${tone("#fffaf0")}"/><circle r="${n(0.045 * r)}" fill="${tone("#b03028")}"/>`;
  const wide = Math.max(1.6, METRES.stick * metre);
  const rim = y - METRES.pot.tall * metre;
  const stick = `<path d="M${n(x)} ${n(rim)}L${place(hub)}" stroke="${tone("#f3ead8")}" stroke-width="${n(wide)}"/><path d="M${n(x + 0.3 * wide)} ${n(rim)}L${n(hub.x + 0.3 * wide)} ${n(hub.y)}" stroke="#3a2a30" stroke-opacity=".3" stroke-width="${n(0.4 * wide)}"/>`;
  const aside = castOf(evening) * 0.11 * metre;
  const shadow = `<ellipse cx="${n(x + aside)}" cy="${n(y - 0.004 * metre)}" rx="${n((0.062 + 0.02 * Math.abs(castOf(evening))) * metre)}" ry="${n(0.016 * metre)}" fill="#1d1a22" fill-opacity="${n(0.34 - 0.1 * strength)}"/>`;
  const potted = drawPot(evening, at, pot, i);
  if (r === 0) return shadow + potted;
  return (
    shadow +
    stick +
    potted +
    `<g transform="translate(${place(hub)})rotate(${n(turn)})">${blades}${pin}</g>`
  );
}

/** A small pot with dots that a child painted on it, and grass inside. */
function drawPot(
  evening: Evening,
  { x, y, metre }: Spot,
  [clay, dots]: Pinwheel["pot"],
  salt: number,
): string {
  const { spots } = evening;
  const tone = toneOf(evening, y);
  const { tall, wide } = METRES.pot;
  const [w, h] = [(wide / 2) * metre, tall * metre];
  const top = y - h;
  const grass = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8 - 0.5;
    const lean = 0.05 * (hash(i, salt, 31) - 0.5) + 0.05 * t;
    const long = 0.035 + 0.04 * hash(i, salt, 32);
    return `M${n(x + 1.5 * t * w)} ${n(top + 1)}q${n(0.2 * lean * metre)} ${n(-0.7 * long * metre)} ${n(lean * metre)} ${n(-long * metre)}`;
  }).join("");
  const body = `M${n(x - 0.9 * w)} ${n(top + 0.2 * h)}L${n(x - 0.68 * w)} ${n(y - 0.03 * h)}Q${n(x)} ${n(y + 0.1 * h)} ${n(x + 0.68 * w)} ${n(y - 0.03 * h)}L${n(x + 0.9 * w)} ${n(top + 0.2 * h)}Z`;
  const rim = `M${n(x - w)} ${n(top)}H${n(x + w)}V${n(top + 0.24 * h)}H${n(x - w)}Z`;
  const isRight = spots.lamp.right < 0;
  const dark = `M${n(x + (isRight ? 0.2 : -0.2) * w)} ${n(top)}H${n(x + (isRight ? 1 : -1) * w)}V${n(top + 0.24 * h)}L${n(x + (isRight ? 0.68 : -0.68) * w)} ${n(y)}H${n(x + (isRight ? 0.15 : -0.15) * w)}Z`;
  const spotsOn = [-0.52, 0, 0.52]
    .flatMap((t, i) => [
      { x: x + t * w, y: top + (i === 1 ? 0.5 : 0.46) * h },
      ...(i < 2 ? [{ x: x + (t + 0.26) * 0.86 * w, y: top + 0.76 * h }] : []),
    ])
    .map(
      (p) =>
        `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(0.095 * w)}" fill="${tone(dots)}"/>`,
    )
    .join("");
  return (
    `<path d="${grass}" fill="none" stroke="${tone("#5aa63c")}" stroke-width="${n(0.009 * metre)}" stroke-linecap="round"/>` +
    `<path d="${body}" fill="${tone(clay)}"/>` +
    spotsOn +
    `<path d="${rim}" fill="${tone(mix(clay, "#ffffff", 0.22))}"/>` +
    `<path d="${dark}" fill="#1a1030" fill-opacity="${n(0.2 * (1 - 0.6 * evening.strength))}"/>`
  );
}

const roundOf = ({ uid, spots }: Evening) =>
  `<radialGradient id="${uid}round" cx="${spots.lamp.right > 0 ? ".66" : ".34"}" cy=".3" r=".85"><stop offset=".35" stop-color="#1b1430" stop-opacity="0"/><stop offset="1" stop-color="#1b1430" stop-opacity=".36"/></radialGradient>`;

/** From side to side of the landmark, as in a mirror if the wall is. */
function landmarkOf({ spots: { landmark, near } }: Evening): [number, number] {
  if (!landmark) return [-1, -1];
  const { from, to } = landmark;
  return near?.isFlipped ? [1000 - to, 1000 - from] : [from, to];
}

/** Three balloons on strings that are tied around the post. */
function drawBalloons(evening: Evening, wall: Parapet): string {
  const { uid, taken, hour, seed, spots } = evening;
  const { x, y, metre } = onPost(wall);
  const w = (METRES.balloon / 2) * metre;
  const { post } = facesOf(wall);
  const knot = { x, y: y + 0.09 * metre };
  const wind = 0.1 + 0.16 * hash(Math.floor(hour), 5, seed + 822);
  const [from, to] = landmarkOf(evening);
  const ways = [-wind, 0.04, 0.2].flatMap((lean) =>
    [1, 0.84, 0.7].map((share) =>
      BALLOONS.map(({ at: [dx, up], color }) => ({
        x: x + (dx + lean * up) * metre,
        y: y - (0.66 * share + up - 0.66) * metre,
        color,
      })),
    ),
  );
  const fits = (all: (typeof ways)[number], sky: Taken) =>
    all.every(
      (p) =>
        isFree(sky, p, 1.1 * w) && (p.x + w < from - 10 || p.x - w > to + 10),
    );
  // They may hide a small star, like the wall, but no line and no disc.
  const placed =
    ways.find((all) => fits(all, taken)) ??
    ways.find((all) => fits(all, { ...taken, stars: [] }));
  if (!placed) return "";
  const tone = toneOf(evening, y - metre * 0.5);
  const strings = placed
    .map(
      (p) =>
        `M${n(p.x)} ${n(p.y + 1.4 * w)}Q${n(p.x + 0.3 * (knot.x - p.x) + 0.05 * metre)} ${n((p.y + knot.y) / 2)} ${place(knot)}`,
    )
    .join("");
  const way = spots.lamp.right > 0 ? 1 : -1;
  const balloons = [...placed].reverse().map((p) => {
    const skin = `M0 ${n(w * 1.36)}C${n(-w * 0.7)} ${n(w * 0.85)} ${n(-w)} ${n(w * 0.35)} ${n(-w)} ${n(-w * 0.1)}A${n(w)} ${n(w * 1.08)} 0 0 1 ${n(w)} ${n(-w * 0.1)}C${n(w)} ${n(w * 0.35)} ${n(w * 0.7)} ${n(w * 0.85)} 0 ${n(w * 1.36)}Z`;
    return `<g transform="translate(${place(p)})rotate(-6)"><path d="M0 ${n(1.3 * w)}l${n(0.14 * w)} ${n(0.18 * w)}h${n(-0.28 * w)}Z" fill="${tone(mix(p.color, "#1a1030", 0.25))}"/><path d="${skin}" fill="${tone(p.color)}"/><path d="${skin}" fill="url(#${uid}round)"/><ellipse cx="${n(0.36 * w * way)}" cy="${n(-0.46 * w)}" rx="${n(0.17 * w)}" ry="${n(0.28 * w)}" transform="rotate(${20 * way})" fill="#fff" fill-opacity=".5"/></g>`;
  });
  const band = `<path d="M${n(post[0][0])} ${n(knot.y)}H${n(post[1][0])}" stroke="${tone("#fffaf0")}" stroke-width="${n(Math.max(1.4, 0.012 * metre))}"/>`;
  return `<path d="${strings}" fill="none" stroke="${tone("#fffaf0")}" stroke-width="1.1"/>${band}${balloons.join("")}`;
}

/** How much wider than high they drew, as the wall is seen from its end. */
const STRETCH = 2.3;

/** What children drew on the side of the wall: a sun and flowers. */
function drawChalk(evening: Evening, wall: Parapet): string {
  const { words } = wall;
  const tone = toneOf(evening, evening.horizon);
  /** A point beside the middle of a drawing, in metres. */
  type Pen = (right: number, down: number) => Point;
  const line = (points: Point[], isClosed = false) =>
    `M${points.map(place).join("L")}${isClosed ? "Z" : ""}`;
  const around = (pen: Pen, x: number, y: number, r: number, count: number) =>
    Array.from({ length: count }, (_, i) => {
      const a = (2 * Math.PI * (i + 0.5)) / count;
      return pen(x + r * Math.cos(a), y + r * Math.sin(a));
    });
  const sun = (pen: Pen) => {
    const [near, far] = [around(pen, 0, 0, 0.07, 9), around(pen, 0, 0, 0.1, 9)];
    const rays = near.map((p, i) => line([p, far[i]])).join("");
    return [[line(around(pen, 0, 0, 0.046, 16), true) + rays, "#ffd84d"]];
  };
  const flower = (color: string) => (pen: Pen) => {
    const petals = around(pen, 0, 0, 0.034, 5).map((_, i) => {
      const a = (2 * Math.PI * i) / 5 - Math.PI / 2;
      const [x, y] = [0.036 * Math.cos(a), 0.036 * Math.sin(a)];
      return line(around(pen, x, y, 0.021, 9), true);
    });
    const stem =
      line([pen(0, 0.06), pen(-0.004, 0.13)]) +
      line([pen(0, 0.115), pen(0.035, 0.085)]);
    return [
      [stem, "#8fdc7c"],
      [petals.join(""), color],
    ];
  };
  const drawings: [number, number, (pen: Pen) => string[][]][] = [
    [3.72, 0.165, flower("#ff9cc4")],
    [2.98, 0.185, sun],
    [2.5, 0.148, flower("#ffffff")],
  ];
  return drawings
    .map(([away, down, draw]) => {
      const { metre } = onSide(wall, away, 0);
      const pen: Pen = (right, below) =>
        onSide(wall, away - STRETCH * right, down + below);
      if (words && pen(-0.1, 0).x < words.right + 24) return "";
      return draw(pen)
        .map(
          ([d, color]) =>
            `<path d="${d}" fill="none" stroke="${tone(color, 1.6)}" stroke-width="${n(0.013 * metre)}" stroke-linecap="round" stroke-linejoin="round"/>`,
        )
        .join("");
    })
    .join("");
}

/** A paper plane that somebody has thrown from here. */
function drawPlane({ evening }: Scene): string {
  const { taken, spots, horizon, k, seed, hour } = evening;
  const { landmark } = spots;
  const size = (METRES.plane * LENS * k) / 4.6;
  const pick = (i: number, salt: number) =>
    hash(i * 5 + salt, Math.floor(hour), seed + 823);
  const spot = Array.from({ length: 60 }, (_, i) => ({
    // Not behind the balloons.
    x: (spots.near?.isFlipped ? 470 : 230) + 300 * pick(i, 1),
    y: horizon - (120 + 130 * pick(i, 2)) * k,
  })).find(
    (p) =>
      isFree(taken, p, 0.6 * size, 0.6 * size + 8) &&
      p.y + size < taken.skyline(p.x - size, p.x + size) &&
      !(landmark && p.x > landmark.from - size && p.x < landmark.to + size),
  );
  if (!spot) return "";
  const tone = toneOf(evening, spot.y);
  // It flies away from the wall it was thrown from.
  const way = spots.near?.isFlipped ? 1 : -1;
  const s = size;
  const d = (...points: [number, number][]) =>
    `M${points.map(([x, y]) => `${n(x * s)} ${n(y * s)}`).join("L")}Z`;
  // The far wing, the fold below that one holds, and the near wing.
  return `<g transform="translate(${place(spot)})scale(${way} 1)rotate(-12)"><path d="${d([0.5, 0], [-0.44, -0.27], [-0.34, 0.01])}" fill="${tone("#e6edf5", 1.05)}"/><path d="${d([0.5, 0], [-0.34, 0.01], [-0.28, 0.24])}" fill="${tone("#8595ad")}"/><path d="${d([0.5, 0], [-0.32, 0.03], [-0.58, 0.16])}" fill="${tone("#ffffff", 1.15)}"/></g>`;
}
